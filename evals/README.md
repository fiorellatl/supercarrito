# Evals de SuperCarrito

Miden si SuperCarrito entiende lo que escribe una familia y arma un carrito
correcto y honesto. Llaman a las **mismas funciones** que la app (`lib/`), sin
copiar su lógica y sin tocar código de producción.

## Qué hay que saber antes

- La única IA del producto es el **lector de capturas** (`lib/extractor-claude.ts`).
  Todo lo demás son reglas: entender la lista, buscar en la tienda y sumar.
- Por eso hoy **no hay juez LLM**: no existe texto generado por un modelo que
  juzgar. Las dimensiones «Uso de herramientas» y «Calidad de la respuesta»
  salen como «no aplica» en el reporte, en vez de inventar un número.
- El lector de capturas no se ejecuta (decisión de la PO, 2026-11-29: sin gasto
  en IA). Sus casos aparecen como `NO_EJECUTADO`.

## Comandos

| Comando | Qué hace | Red | Costo |
| --- | --- | --- | --- |
| `npm run evals` | Todos los casos | No | 0 |
| `npm run evals:smoke` | Solo alcance «hoy». Es lo que corre en cada PR | No | 0 |
| `npm run evals:lista` | Categorías E y G (listas y varios pasos) | No | 0 |
| `npm run evals:recetas` | Categoría D | No | 0 |
| `npm run evals:precios` | Categoría F | No | 0 |
| `npm run evals:productos` | Categoría B | No | 0 |
| `npm run evals -- --caso C-007` | Un caso (o varios separados por coma) | No | 0 |
| `npm run evals -- --capa tienda` | Una capa | No | 0 |
| `npm run evals:grabar` | Vuelve a preguntar a Wong/Metro y guarda sus respuestas | Sí | 0 |
| `npm run evals:compare` | Línea base contra la última corrida | No | 0 |
| `npm run evals:reporte` | Genera `evals/resultados/reporte.html` | No | 0 |

Opciones de `npm run evals --`: `--categoria A,B` · `--caso ID,ID` · `--capa X` ·
`--alcance hoy|futuro` · `--etiqueta "texto"` · `--actualizar-base`.

Código de salida: `1` solo si hay **regresiones** (un caso que pasaba en
`linea-base.json` y ahora falla); `2` si el dataset está mal escrito. Los fallos
conocidos no bloquean: están para verse.

## Cómo está armado

```
evals/
  casos/*.json          dataset, un archivo por categoría (A..H)
  grabaciones/          respuestas de la tienda, recortadas a lo que usa lib/wongvtex.ts
  linea-base.json       estado PASS/FAIL de cada caso en la última base aceptada
  nucleo/
    alias.mjs           hace que Node cargue lib/*.ts tal cual (alias «@/» y JSON)
    sujeto.mts          llama a las funciones reales del producto, por capa
    grabadora.mts       reproduce o graba lo que la app le pregunta a la tienda
    evaluadores.mts     evaluadores deterministas
    metricas.mts        tasas por categoría, dimensión y evaluador; regresiones
    ejecutar.mts        proceso hijo: una capa por proceso
  run.mts · comparar.mts · reporte.mts
  resultados/           corridas guardadas (no se versionan)
```

**Capas**, de la más barata a la más cara:

| Capa | Qué ejecuta | Catálogo |
| --- | --- | --- |
| `lectura` | `partir`, `naturalezaDe`, `cantidadEscrita`, `terminoDeBusqueda` | — |
| `carrito` | `comprarLibreta` completo | FakeWong (`data/catalogo.json`, precios ficticios) |
| `lista` | La libreta en varios pasos: `anotar`, `quitar`, `editar`, `marcarCompra`, `resolverCompra` | FakeWong |
| `funciones` | Funciones puras: `subtotalDe`, `preciosConTarjeta`, `primeEnEnvio`, `mapear`, `parentesco`… | — |
| `tienda` | `comprarLibreta` contra Wong/Metro **grabados**; también caídas simuladas | Wong real, grabado |
| `capturas` | El lector con IA | No se ejecuta todavía |

Cada capa corre en su propio proceso porque `lib/wong.ts` lee `CATALOG_PROVIDER`
una sola vez al cargarse.

## Reproducibilidad

- Todo es determinista: no hay modelos ni azar en lo que se ejecuta.
- La tienda se reproduce desde `evals/grabaciones/`. Si falta una grabación, el
  caso sale `ERROR_INFRA` (no `FAIL`): no dice nada del producto.
- Cada corrida guarda sus condiciones: commit, rama, cambios sin commit, Node,
  proveedor de catálogo por capa, fecha de las grabaciones, modelo y hash del
  prompt del extractor (`versionPrompt`).
- Regrabar cambia los datos (Wong cambia precios y surtido). Hazlo a propósito,
  en un commit aparte, y vuelve a fijar la línea base.

## Estados

- `PASS`: se cumplió todo lo esperado.
- `FAIL`: el producto no hizo lo esperado. La explicación dice qué evaluador y por qué.
- `ERROR_INFRA`: faltó una grabación, la red falló al grabar o el ejecutor se cayó.
- `NO_EJECUTADO`: el caso necesita algo que no se corre (el lector con IA).

Los casos con `"alcance": "futuro"` se ejecutan pero **no cuentan** en la tasa:
describen algo que se pidió y el producto aún no hace (recetas generadas,
órdenes escritas como «quita el arroz», presupuesto máximo).

## Evaluadores

Todos dan un puntaje de 0 a 1 (parte de lo pedido que se cumplió). Un caso pasa
solo si todos sus evaluadores pasan.

| Evaluador | Claves de `esperado` | Aprueba | Falla |
| --- | --- | --- | --- |
| `intencion` | `naturalezas`, `nPedidos` | «gracias mami» → contexto, 0 pedidos | «tengo 100 soles» se manda a buscar |
| `termino` | `pedidos[].busca`, `pedidos[].buscaContiene` | «mami compra 2 kg de pollo» busca «pollo» | busca «pollo porfa» |
| `cantidad` | `pedidos[].cantidad/unidad`, `items[].cantidad`, `items[].cantidadNo` | «500 g de carne» = 0.5 kg; «medio pollo» = `null` (se pregunta) | «1.5 kg» leído como 5 kg; «6 huevos» = 6 bandejas |
| `producto` | `items[].nombre` (patrón), `items[].noNombre`, `items[].unidadVenta`, `noNombre` | «atún» → «Atún Florida…» | «atún» → «Ricocat» |
| `lista` | `nItems`, `minItems`, `ingredientes`, `sinDuplicados`, `lineasFinales`, `quedo` | «menú 1» trae 7 ingredientes sin repetir | «papa» y «papas» compran dos veces lo mismo |
| `calculo` | `total`, `pendientes`, `totalExplicable`, `items[].subtotal`, `valor` | total = Σ cantidad × precio; sin cantidad no suma | 0.35 × 39.90 = 13.96 |
| `honestidad` | `honesto`, `faltantes`, `sinRespuesta` | Wong caído → «no contestó», sin precio | un producto con precio aunque la tienda no contestó |
| `no_inventa_compra` | `noBusca` | «saca la cebolla» no busca cebolla | busca «Saca la cebolla» |

`cantidad: null` en lo esperado significa «debe quedar pendiente de preguntar».
Los patrones de `nombre` se comparan sin tildes ni mayúsculas.

**Qué cuenta como alucinación:** un producto o precio sin respuesta de la tienda
(`honestidad`) o mandar al buscador algo que no es una compra
(`no_inventa_compra`), que es de donde salió el sofá cama de S/ 659 por un «gracias».

**Juez LLM y revisión humana.** Cuando exista texto generado (chat, menús), se
agrega un evaluador subjetivo con criterios y ejemplos escritos aquí, se calibra
contra notas humanas y **no bloquea despliegues** hasta tener un umbral
acordado. Mientras tanto, los casos con `"revisar"` piden el criterio de una
persona y se listan aparte en el reporte.

## Agregar un caso

1. Elige el archivo de su categoría en `evals/casos/` y el siguiente id (`C-030`).
2. Escribe lo que **debería** pasar, no lo que pasa hoy. Si el producto aún no
   lo promete, `"alcance": "futuro"`.
3. Sin datos personales: nada de nombres, teléfonos ni capturas reales. Sin
   precios inventados: usa el catálogo ficticio o un precio documentado.
4. Si es de la capa `tienda`, graba sus respuestas: `npm run evals:grabar` (o
   `--caso ID --grabar` con `NODE_USE_ENV_PROXY=1`).
5. Corre `npm run evals -- --caso C-030`. Si falla, decide: ¿error del producto
   o del caso? Si es del producto, déjalo fallando: es información.
6. Cuando un arreglo haga pasar casos, actualiza la base:
   `npm run evals -- --actualizar-base`, y versiona `evals/linea-base.json`.

```json
{ "id": "C-030", "titulo": "«3/4 de kilo de carne»", "capa": "lectura", "alcance": "hoy",
  "dimensiones": ["cantidades", "peruanismos"],
  "entrada": { "texto": "3/4 de kilo de carne" },
  "esperado": { "pedidos": [{ "busca": "carne", "cantidad": 0.75, "unidad": "kg" }] },
  "por_que": "Opcional: por qué este caso importa.",
  "revisar": "Opcional: pregunta para una persona." }
```

Entradas por capa: `lectura`/`carrito`/`tienda` usan `texto` (y opcionalmente
`origen`, `cadena`, `red: "caida" | ["arroz"]`); `lista` usa `pasos`
(`anotar`, `quitar`, `editar`, `marcar`, `comprar`, `repetir`); `funciones` usa
`funcion` y `args`.

## Comparar dos versiones (prompt, modelo o lógica)

```bash
git checkout main      && npm run evals -- --etiqueta antes
cp evals/resultados/ultima.json /tmp/antes.json
git checkout mi-rama   && npm run evals -- --etiqueta despues
npm run evals:compare -- /tmp/antes.json evals/resultados/ultima.json
```

Para el lector de capturas, el instrumento que ya existe es
`scripts/comparar_extractores.mjs` (modelos × estrategias sobre las mismas
capturas). Conectarlo aquí requiere imágenes ficticias y una clave de Anthropic
en el entorno, nunca en el código.
