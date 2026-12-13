// La libreta — el Home del producto, como modelo puro.
//
// Sin React, sin red, sin almacenamiento: igual que `preferencias.ts`. Quién la
// guarda es `libreta-store.ts`; quién la pinta es `app/page.tsx`.
//
// PRINCIPIOS QUE ESTE ARCHIVO PROTEGE (§4 de PROJECT_STATE):
//   · El formato lo pone la familia: el separador se detecta, no se declara.
//   · El trabajo del usuario no se pierde jamás — por eso cada línea tiene id
//     estable y nada se reescribe al comprar.
//   · La unidad es la LÍNEA, no la lista. Anotar nunca es "hacer una lista".
//   · Al comprar la libreta no se vacía: se RESUELVE. Lo comprado se va; lo que
//     no, se queda con la marca de por qué sigue ahí.

import { loQueSaca, naturalezaDe, sinEncabezado, type Lectura } from "@/lib/contexto";

export type OrigenLinea = "escrita" | "pegada" | "captura" | "menu" | "repetida" | "dictada";

export type Linea = {
  id: string;
  texto: string;
  ts: number;
  origen: OrigenLinea;
  // Solo la trae lo leído de una captura: es lo que permite explicar su monto
  // sin preguntar nada. El texto libre nunca sabe cuánto.
  cantidad?: number;
  unidad?: "kg" | "un" | "l";
  // Viene de «Repetir esta compra» (2026-12-11): el producto que se compró y
  // cuántos, en la unidad de la tienda. Se usa al resolver y no se pregunta.
  sku?: string;
  cantidadVenta?: number;
  // Sobrevivió a una compra anterior. Se dice en lápiz, sin fecha y sin reproche.
  quedo?: boolean;
  // El veredicto de la familia sobre una línea dudosa. `undefined` = todavía no
  // se lo hemos preguntado; nunca se rellena solo.
  esCompra?: boolean;
};

export type Libreta = { version: 1; lineas: Linea[] };

export const libretaVacia = (): Libreta => ({ version: 1, lineas: [] });

let contador = 0;
const nuevoId = () => `l${Date.now().toString(36)}${(contador++).toString(36)}`;

// El separador se detecta, no se declara: saltos de línea, comas, punto y coma,
// guiones y viñetas. Todo mezclado es válido — si la familia tiene que pensar
// CÓMO escribirlo, ya perdimos.
//
// Lo que NO se toca, a propósito: mayúsculas, tildes, faltas, emojis y el
// «mami» del principio. Su desorden es suyo y sobrevive tal cual hasta el
// momento de comprar.
//
// Dos trampas medidas por los evals (2026-11-29): la coma decimal («1,5 kilos
// de pollo») no separa, y «1.5 kg» no es la viñeta «1.» de una lista
// numerada: la viñeta siempre va seguida de un espacio.
// La cabecera que WhatsApp pone a cada mensaje no es de la familia: es la hora,
// la fecha y quién lo mandó. Se quita antes de partir, y lo que venía detrás
// queda como su propia línea. Antes «[10:05, 2/8/2026] Mamá: arroz» se leía
// entera como «la fecha del mensaje» y el arroz se perdía (evals, 2026-11-29).
// iPhone: «[10:05, 2/8/2026] Mamá: » o «[2/8/26, 10:05:12 a. m.] Mamá: ».
// Android (exportado): «2/8/26, 10:05 - Mamá: ».
const HORA_WA = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?\s*m\.?)?`;
const FECHA_WA = String.raw`\d{1,2}\/\d{1,2}\/\d{2,4}`;
const CABECERA_WA = new RegExp(
  String.raw`(?:\[\s*(?:${HORA_WA},?\s*${FECHA_WA}|${FECHA_WA},?\s*${HORA_WA})\s*\]|(?:^|(?<=\n))\s*${FECHA_WA},?\s+${HORA_WA}\s*[-–])\s*[^:\n\]]{1,40}:[ \t]*`,
  "gi"
);

export function partir(texto: string): string[] {
  return (texto ?? "")
    .replace(CABECERA_WA, "\n")
    .split(/[\n;]+|,(?!(?<=\d,)\d)(?![^(]*\))/g)
    .map((t) => t.replace(/^\s*(?:[-–—*•]|\d+[.)](?=\s))\s*/, "").trim())
    .filter(Boolean);
}

// Separar la compra de la conversación vive en `lib/contexto.ts`: es una
// decisión con reglas propias y merecía su casa. Se re-exporta desde aquí
// porque, para el resto del producto, sigue siendo «lo que sabe la libreta».
export { esContexto, naturalezaDe, sinEncabezado } from "@/lib/contexto";
export type { Lectura, Naturaleza } from "@/lib/contexto";

// Qué es esta línea, contando lo que la familia haya dicho de ella.
//
// Una regla es una sospecha; `esCompra` es un hecho. Cuando la familia se toma
// la molestia de decirnos «esto sí es una compra», ninguna lista de palabras
// tiene autoridad para contradecirla —ni ahora ni la próxima semana—.
export function lecturaDe(linea: Linea): Lectura {
  if (linea.esCompra === true) return { naturaleza: "compra", motivo: "" };
  if (linea.esCompra === false)
    return { naturaleza: "contexto", motivo: "dijiste que no era una compra" };
  // Lo que viene de una compra que ya existió (una captura de boleta o de
  // carrito, o «Repetir») es compra por definición. Sus nombres son los largos
  // del catálogo —«Galletas con Chips de Cacao Sin Azúcar»— y el filtro de
  // conversación los plegaba como «frase» (prueba con Wong real, 2026-11-26).
  if (linea.origen === "captura" || linea.origen === "repetida") return { naturaleza: "compra", motivo: "" };
  return naturalezaDe(linea.texto);
}

// La familia responde a la duda. Es la única señal que necesitamos para no
// volver a preguntarlo por esta línea.
export function marcarCompra(libreta: Libreta, id: string, esCompra: boolean): Libreta {
  return {
    ...libreta,
    lineas: libreta.lineas.map((l) => (l.id === id ? { ...l, esCompra } : l)),
  };
}

export function anotar(
  libreta: Libreta,
  texto: string,
  origen: OrigenLinea = "escrita",
  extra?: { cantidad?: number; unidad?: "kg" | "un" | "l"; sku?: string; cantidadVenta?: number }
): Libreta {
  const nuevas = partir(texto).map((t) => ({
    id: nuevoId(),
    texto: t,
    ts: Date.now(),
    origen,
    ...extra,
  }));
  if (nuevas.length === 0) return libreta;
  return { ...libreta, lineas: [...libreta.lineas, ...nuevas] };
}

// «saca la cebolla»: qué líneas de la lista nombra. Se compara lo que se
// compra (sin cantidad, sin «mami compra», sin tildes), en singular o plural.
// Nunca se quitan solas: la pantalla pregunta «¿Quito cebolla de tu lista?»
// (propuesta aprobada por la PO, 2026-11-29).
const comoSeCompra = (t: string) =>
  quitarCantidadInicial(sinEncabezado(t) || t)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const singular = (t: string) => t.split(" ").map((w) => w.replace(/(?<=[aeiou])s$|(?<=[^aeiou])es$/, "")).join(" ");

// La misma comparación, para quien necesita saber si «papas» ya está en la
// lista como «2 kg de papa» (lo dictado, lib/voz.ts).
export function claveDeCompra(texto: string): string {
  return singular(comoSeCompra(texto));
}

export function lineasQueSaca(libreta: Libreta, ordenId: string): Linea[] {
  const orden = libreta.lineas.find((l) => l.id === ordenId);
  const objetivo = orden && loQueSaca(orden.texto);
  if (!objetivo) return [];
  const buscado = singular(comoSeCompra(objetivo));
  return libreta.lineas.filter(
    (l) => l.id !== ordenId && lecturaDe(l).naturaleza === "compra" && singular(comoSeCompra(l.texto)) === buscado
  );
}

// «Sí, quitar»: se van las líneas que nombra y la orden misma, que ya cumplió.
export function sacar(libreta: Libreta, ordenId: string): Libreta {
  const fuera = new Set([ordenId, ...lineasQueSaca(libreta, ordenId).map((l) => l.id)]);
  return { ...libreta, lineas: libreta.lineas.filter((l) => !fuera.has(l.id)) };
}

export function quitar(libreta: Libreta, id: string): Libreta {
  return { ...libreta, lineas: libreta.lineas.filter((l) => l.id !== id) };
}

export function editar(libreta: Libreta, id: string, texto: string): Libreta {
  const limpio = texto.trim();
  if (!limpio) return quitar(libreta, id);
  return {
    ...libreta,
    lineas: libreta.lineas.map((l) => (l.id === id ? { ...l, texto: limpio } : l)),
  };
}

// Deshacer un pegado: quita el último bloque que entró junto. Nunca borra nada
// que la familia escribiera a mano.
export function deshacerUltimoBloque(libreta: Libreta, cuantas: number): Libreta {
  if (cuantas <= 0) return libreta;
  return { ...libreta, lineas: libreta.lineas.slice(0, -cuantas) };
}

// Comprar no vacía la libreta: la resuelve.
//
// Se va lo que efectivamente se compró; sobrevive lo que no —lo agotado, lo que
// se quitó del carrito, lo que quedó pendiente de cantidad— marcado con `quedo`
// para que la interfaz pueda decir "quedó de la semana pasada" sin usar fechas.
// La distancia entre lo que pensó y lo que compró es la señal más limpia que
// tenemos, y se pierde si aquí borramos todo.
export function resolverCompra(libreta: Libreta, compradas: string[]): Libreta {
  const fuera = new Set(compradas.map((t) => t.trim().toLowerCase()));
  return {
    ...libreta,
    lineas: libreta.lineas
      .filter((l) => !fuera.has(l.texto.trim().toLowerCase()))
      // Solo lo que de verdad íbamos a comprar puede «quedar pendiente». Al
      // contexto y a lo dudoso no se les reprocha nada: nunca prometimos
      // buscarlos.
      .map((l) => (lecturaDe(l).naturaleza === "compra" ? { ...l, quedo: true } : l)),
  };
}

// Lo que se manda al motor. Una línea es una línea: no se agrupa, no se ordena
// y no se reescribe.
//
// Sale SOLO lo que es una compra. Lo dudoso se queda en tierra hasta que la
// familia lo confirme: preguntar por «gracias» es lo que devolvía un sofá cama.
// «arroz y 2 leches», «2 kg de papa y cebolla»: cada parte con SU cantidad
// (2026-12-10). Antes la línea entera viajaba con la primera cantidad: «2 kg de
// papa y cebolla» se buscaba como «papa y cebolla» y salían unas Inka Chips de
// cebolla, y en «arroz y 2 leches» el 2 se perdía. Solo se parte si alguna parte
// dice cuánto (sin cantidades, el motor ya parte por la «y»), y nunca en «kilo y
// medio de pollo» ni en «inca kola de litro y medio».
const Y_DE_LISTA = /\s+(?:y|e)\s+(?!medi[oa](?:\s*[).]?\s*$|\s+de\b))|\s*\+\s*/i;
function partesConCantidad(texto: string): string[] | undefined {
  const partes = texto.split(Y_DE_LISTA).map((t) => t.trim()).filter(Boolean);
  if (partes.length < 2) return undefined;
  if (!partes.some((p) => cantidadEscrita(sinEncabezado(p) || p))) return undefined;
  return partes;
}

export function aPedidos(libreta: Libreta) {
  return libreta.lineas
    .filter((l) => lecturaDe(l).naturaleza === "compra")
    .flatMap((l) => (l.cantidad == null && l.esCompra !== true ? (partesConCantidad(l.texto) ?? [l.texto]) : [l.texto]).map((texto) => ({ ...l, texto })))
    .map((l) => {
      // La cantidad se lee sin el encabezado: «mami compra 2 kg de pollo».
      const leida =
        l.cantidad != null ? { cantidad: l.cantidad, unidad: l.unidad } : cantidadEscrita(sinEncabezado(l.texto) || l.texto);
      const envase = l.cantidad == null ? envaseSinCuenta(sinEncabezado(l.texto) || l.texto) : undefined;
      // «Sí es compra» sobre una línea dudosa: la familia confirmó ESA línea
      // como una compra. Se busca entera, sin partirla por la «y» («lomos de
      // atún en agua y sal» es un producto, no dos). Evals E-017, 2026-11-29.
      const entera = l.esCompra === true ? { entera: true } : {};
      return { texto: l.texto, ...(leida ?? {}), ...(envase ? { envase } : {}), ...entera };
    });
}

// La cantidad que la familia escribió al empezar la línea: «2 kg de papa»,
// «500 g de carne», «3 leches». Antes se ignoraba y «2 kg de papa» salía como
// una bolsa de 1 kg sin avisar (prueba de punta a punta, 2026-11-26). El texto
// no se toca: solo se lee. Lo que no encaja en estas formas no se adivina.
//
// Formas habladas añadidas tras los evals (2026-11-29): «una docena» (12),
// «media docena» (6), «1 kg y medio» y «kilo y medio» (1,5 kg). Antes «una
// docena de huevos» era UN huevo y «1 kg y medio» era 1 kg, sin avisar.
//
// Una sola gramática para leer la cantidad (aquí) y para quitarla de lo que se
// busca (`quitarCantidadInicial`, que usa lib/cart.ts): si fueran dos, un día
// se leería una cantidad y se buscaría otra.
// Con letra, hasta sesenta (2026-12-10): «ocho panes» se buscaba como «ocho
// panes» y Wong daba un panetón; «doce huevos» no encontraba nada.
const CON_LETRA: Record<string, number> = {
  un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, "dieciséis": 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, veinticuatro: 24, veinticinco: 25, treinta: 30, cuarenta: 40,
  cincuenta: 50, sesenta: 60,
};
const NUMERO = String.raw`\d+(?:[.,]\d+)?|1\/2|medio|media|${Object.keys(CON_LETRA).sort((a, b) => b.length - a.length).join("|")}`;
// «un cuarto» es un cuarto de kilo, como se pide en el mercado. Los envases
// que se cuentan («dos tarritos», «una lata») son piezas. «una bolsa» NO está:
// una bolsa de pan no dice cuántos panes, y eso se pregunta.
const ENVASE = String.raw`tarritos?|tarros?|latas?|latitas?|botellas?|frascos?|potes?|cajas?|cajitas?|paquetes?|sobres?|unidades?|unid|und`;
// Litros y mililitros se QUITAN de lo que se busca («1 l de aceite» se buscaba
// como «l de aceite» y traía aceite de oliva; 2026-12-08), pero no se leen como
// cantidad: ver el aviso de `cantidadEscrita`.
const UNIDAD = String.raw`kg|kgs|kilos?|k|g|gr|grs|gramos|docenas?|jabas?|cuartos?|${ENVASE}|litros?|lts?|l|mililitros?|ml`;
// «leche gloria x2», como se escribe en WhatsApp. Solo números chicos: «x24»
// suele ser el pack, no cuántos.
const SUFIJO_X = /\s+x\s*([1-9]|1[0-2])\s*$/i;
// «leche gloria 6», «huevos 15», «pan 10 und»: el número al final, como se
// escribe en WhatsApp. Antes se perdía: «leche gloria 6» entraba como 1 leche
// sin avisar y «huevos 15» se buscaba con el 15 pegado y no se encontraba
// (mapa del viaje, 2026-12-04). Solo enteros de 1 a 60, sueltos o con un envase
// que se cuenta; «talla 4», «etapa 3» o «n° 2» son parte del producto, y «5 kg»
// al final suele ser la presentación («arroz costeño 5 kg»): no se tocan.
const SUFIJO_NUMERO = new RegExp(
  String.raw`(?<!\b(?:talla|etapa|tipo|modelo|nro|n°|nº|no|numero|número|serie|pack|paquete|x|men[uú]|plato|receta|combo|opci[oó]n|semana|d[ií]a|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\.?)\s+([1-9]\d?)\s*(?:${ENVASE})?\.?\s*$`,
  "i"
);
function sufijoCantidad(texto: string): number | undefined {
  const t = texto.trim();
  const x = t.match(SUFIJO_X) ?? t.match(SUFIJO_NUMERO);
  if (!x) return undefined;
  const n = Number(x[1]);
  // Sin nada antes del número no hay producto: «15» solo no es una compra.
  if (!t.slice(0, x.index).trim() || n < 1 || n > 60) return undefined;
  return n;
}

// «tomates 1kg», «papa amarilla 2k», «limones (un kilo)», «detergente ariel 2
// kilos»: el peso al final, como se escribe en WhatsApp (2026-12-10). Antes
// «tomates 1kg» se buscaba con el «1kg» pegado y Wong no traía nada. Se lee
// como cuánto se quiere: si la tienda vende la bolsa de ese peso («arroz
// costeño 5kg»), es una bolsa; si vende al peso, son esos kilos.
const SUFIJO_PESO = new RegExp(
  String.raw`(?<=\S)\s*\(?\s*(?:de\s+)?(\d+(?:[.,]\d+)?|1\/2|medio|media|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s*(kg|kgs|kilos?|k|g|gr|grs|gramos)(\s+y\s+medio)?\.?\s*\)?\s*$`,
  "i"
);
function sufijoPeso(texto: string): number | undefined {
  const t = texto.trim();
  const m = t.match(SUFIJO_PESO);
  if (!m || !t.slice(0, m.index).trim() || /^\s*\d/.test(t)) return undefined;
  const n = PALABRAS[m[1].toLowerCase()] ?? Number(m[1].replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const kg = (/^g/i.test(m[2]) ? n / 1000 : n) + (m[3] ? 0.5 : 0);
  return kg > 0 && kg <= 50 ? kg : undefined;
}

const PREFIJO = new RegExp(
  String.raw`^\s*(?:(${NUMERO})\s*(${UNIDAD})?|(kilo|docena))(\s+y\s+medio)?\.?\s+(?:de\s+)?(?=\S)`,
  "i"
);
const PALABRAS: Record<string, number> = { "1/2": 0.5, medio: 0.5, media: 0.5, ...CON_LETRA };

// Lo que se busca en la tienda, sin la cantidad del principio.
// «un sol de perejil», «S/ 2 de culantro»: en el mercado se pide por plata. No
// es una cantidad que podamos convertir: se busca el producto y se pregunta
// cuánto (QA-09, 2026-12-11). Antes se buscaba «un sol de perejil».
const POR_PLATA = /^\s*(?:(?:un|1|dos|2|tres|3|cinco|5)\s+sol(?:es)?|s\/\s*\d+(?:[.,]\d+)?)\s+(?:de\s+)?(?=\S)/i;
export function porPlata(texto: string): boolean {
  return POR_PLATA.test(texto);
}

export function quitarCantidadInicial(texto: string): string {
  if (POR_PLATA.test(texto)) return texto.replace(POR_PLATA, "");
  const sinPrefijo = texto.replace(BOLSA, "").replace(PREFIJO, "");
  // El número del final solo se quita si se leyó como cantidad (y si no había
  // ya una al principio: «2 leche gloria 6» no se adivina).
  if (sinPrefijo !== texto.replace(BOLSA, "")) return sinPrefijo.replace(SUFIJO_X, "");
  if (sufijoPeso(sinPrefijo)) return sinPrefijo.replace(SUFIJO_PESO, "").trim();
  return sufijoCantidad(sinPrefijo) ? sinPrefijo.replace(SUFIJO_X, "").replace(SUFIJO_NUMERO, "") : sinPrefijo;
}

// «una bolsa de pan francés»: la familia dijo cuánto, pero en una medida que no
// se puede contar (¿cuántos panes trae una bolsa?). No se convierte en «1 pan»:
// la línea queda pendiente preguntando cuántos (decisión de la PO, 2026-11-29:
// «Preguntar cuántos panes»).
const BOLSA = /^\s*((?:una|un|dos|tres|\d+)\s+(?:bolsas?|bolsitas?))\s+(?:de\s+)?(?=\S)/i;
export function envaseSinCuenta(texto: string): string | undefined {
  return texto.trim().match(BOLSA)?.[1].toLowerCase();
}

export function cantidadEscrita(texto: string): { cantidad: number; unidad: "kg" | "un" | "l" } | undefined {
  if (envaseSinCuenta(texto) || POR_PLATA.test(texto)) return undefined;
  const m = texto.trim().toLowerCase().match(PREFIJO);
  if (!m) {
    const kg = sufijoPeso(texto);
    if (kg) return { cantidad: kg, unidad: "kg" };
    const n = sufijoCantidad(texto);
    return n ? { cantidad: n, unidad: "un" } : undefined;
  }
  const [, num, unidadEscrita, sola, yMedio] = m;
  const n = num ? (PALABRAS[num] ?? Number(num.replace(",", "."))) : 1;
  const u = unidadEscrita ?? sola;
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const extra = yMedio ? 0.5 : 0;
  // Litros (2026-12-10): «2 litros de leche» eran UNA caja de 946 ml sin
  // avisar. Ahora viajan como litros y lib/cantidades.ts cuenta los envases
  // (2 cajas de 946 ml), o propone si no calza.
  if (u && /^(?:l|lts?|litros?|ml|mililitros?)$/.test(u)) {
    const l = (/^m/.test(u) ? n / 1000 : n) + extra;
    return l > 0 && l <= 50 ? { cantidad: l, unidad: "l" } : undefined;
  }
  if (u && /^docena/.test(u)) return { cantidad: (n + extra) * 12, unidad: "un" };
  // «una jaba de huevos» = 30, como se vende en el mercado (QA-09, 2026-12-11).
  if (u && /^jaba/.test(u)) return { cantidad: (n + extra) * 30, unidad: "un" };
  if (u && /^cuarto/.test(u)) return { cantidad: (n + extra) * 0.25, unidad: "kg" };
  if (u && new RegExp(`^(?:${ENVASE})$`).test(u)) {
    if (yMedio || !Number.isInteger(n) || n > 60) return undefined;
    return { cantidad: n, unidad: "un" };
  }
  if (!u) {
    // «medio pollo», «un pan»: sin unidad no sabemos si es kilo o pieza.
    if (num === "medio" || num === "media" || yMedio || !Number.isInteger(n) || n > 60) return undefined;
    return { cantidad: n, unidad: "un" };
  }
  return { cantidad: (/^g/.test(u) ? n / 1000 : n) + extra, unidad: "kg" };
}

export function origenLegible(origen: OrigenLinea): string {
  return origen === "pegada"
    ? "de lo que pegaste"
    : origen === "captura"
      ? "de la captura"
      : origen === "menu"
        ? "del menú"
        : origen === "repetida"
          ? "de tu compra anterior"
          : origen === "dictada"
            ? "lo dictaste tú"
        : "lo escribiste tú";
}
