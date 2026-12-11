# PROJECT_STATE — SuperCarrito

> Memoria permanente del proyecto. **La cabecera «Estado actual» es lo único que
> hay que leer para retomar**; el resto es la historia de ciclos y decisiones,
> que se consulta cuando hace falta. Estrategia y competencia: `PRODUCT_CONTEXT.md`.

## ▶️ Auditoría integral y sus 46 mejoras (2026-12-11, PO: «ejecutemos las mejoras, todas»)

**Visto** (auditoría con la app real en las 5 cadenas y en producción; resumen claude.ai/artifact/Qz8YbAS95dcLsWUnveU8eL,
11 documentos en la carpeta del proyecto `audit-listaza/`): «Dónde te conviene» recomendaba otra cadena con 2 de 5
productos; «Repetir» volvía a preguntar marca y cantidad; sin clave el lector de fotos devolvía una lista de muestra;
la lista pegada se perdía si se cerraba en la dirección; casi sin uso real (1 viaje completo desde los conteos v2).
**Hecho** en tres PR:
- PR 81: otra cadena solo «conviene» con la lista entera y ≥ S/ 5 y ≥ 3% (`lib/conviene.ts`); Repetir guarda SKU y
  cantidad (`conLoComprado`); en producción sin clave el lector dice que no está configurado (`lib/lector.ts`); la
  caja y lo pendiente se guardan (`lib/borrador.ts`); Next 15.5; topes por minuto y 80 líneas (`lib/limites.ts`).
- PR 82: sin marca se propone una de precio medio («lo elegí yo · precio medio», `deGamaMedia`); «carrito» hasta
  que la familia dice que la compró; hoja de cantidad sobre lo pedido; «no contestó» aparte con Reintentar y
  reintento al volver la red; jaba, «un sol de», «entera»/«en polvo» no son otro tamaño. B-05: la PO confirmó que
  después de la dirección **nada viene marcado**.
- Paquete 4: «Repetir este carrito» va directo a Revisar y pedir («Repetir y cambiar algo» a la lista); «¿Cuánto
  pagaste?» opcional después de «Sí, todo»; el carrito compartido trae un enlace que abre la lista en Listaza
  (`llego_carrito`); invitación única a la Lista de la casa tras el primer carrito (`casa_desde_carrito`); vigía
  diario de las cadenas (`npm run vigilar`, `.github/workflows/vigia.yml`, abre un aviso si una cadena encuentra
  < 7 de 10); topes diarios en las funciones públicas de Supabase; íconos PNG 192/512. SQL al final de
  `supabase/esquema.sql` (la PO lo pega).
**Por aprender:** el plan de la auditoría es 4 semanas sin funciones nuevas: lo siguiente son las 5 familias.

## ▶️ El logo lleva al inicio (2026-12-11, opción A aprobada por la PO; PR 80 en main)

**Visto** (revisión de navegación con journey-mapping, claude.ai/artifact/Ppr8o3WzVRCFkuswq1Qdq4): no había
un toque que llevara al inicio; solo «atrás» 1–3 veces o reabrir el enlace. El logo salía en 4 de 9 pantallas y
en ninguna se tocaba. «Tu carrito» (final) tenía flecha a una lista ya vacía y no tenía barra; «Empezar una lista
nueva» mandaba al inicio que explica Listaza; Semana/Recetas repetían la barra con pestañas grandes.
**Hecho:** logo arriba a la izquierda en Mi lista, la pregunta de la tienda, Semana, Recetas, Compras y Tu
carrito; al tocarlo, «Hola de nuevo» o «Pásame tu lista» (la lista no se toca; `lib/navegacion.ts` alInicio).
Los pasos con flecha (Revisar y pedir, una compra, una lista) no lo llevan. Tu carrito: sin flecha, con barra.
«Empezar una lista nueva» → Mi lista, y no se ofrece si hay lista a medias. Semana/Recetas: logo + «Tu semana.» /
«Recetas.», columna alineada con Mi lista en escritorio. Conteo `toco_logo` (SQL al final de
`supabase/esquema.sql`). Evals J-024…J-027, Q-027; recorrido «logo → inicio».
**Por aprender:** si la gente toca el logo o le basta la barra.

## ▶️ Cantidades, tamaños y palabras como se escriben (2026-12-10, bloques B y C aprobados por la PO; PR 78 en main)

Medido con 44 frases en las 5 cadenas (como la app: libreta → aPedidos → comprarLibreta): de 83 a 196 bien de 220.
Lo que queda mal es casi todo Flora y Fauna, que no vende Coca Cola, Primor ni Ariel (dice «no lo encontré»).

- **Cantidades** (`lib/libreta.ts`): números con letra hasta sesenta («ocho panes», «doce huevos»); peso al final
  («tomates 1kg», «papa amarilla 2k», «limones (un kilo)») se lee como cuánto y no se busca; litros se leen
  («2 litros de leche» = 2 L, antes 1 caja sin avisar); «arroz y 2 leches» y «2 kg de papa y cebolla» se parten
  con la cantidad de cada parte (nunca «kilo y medio de pollo»). Cambio de regla: C-009/C-010/C-011 (litros ya no
  se preguntan) y C-041 («arroz costeño 5 kg» = 5 kg; la bolsa de 5 kg calza sola, si no, se propone).
- **Envases** (`lib/cantidades.ts`): «un litro» acepta la caja de 946 ml y la botella de 900 ml (±12%, hasta 6
  envases). El «calza con lo pedido» solo suma con 4 envases o menos (antes 8 botellitas de 250 ml con vainilla).
  Kilos pedidos prefieren lo sólido (detergente en polvo), litros lo líquido.
- **Palabras** (`lib/vocabulario.ts` comoSeConoce, usado en `comoLoLlamaLaTienda`): diminutivos (tomatito,
  limoncitos, agüita, lentejitas, culantrito), cómo suena (mantequiya, aseite, asucar, inka cola, cocacola, coca
  kola) y una letra («lehe») solo si la línea es una palabra o la tienda no encontró nada. Tamaño con palabras
  («de tres litros», «de litro y medio») en cifras. Palabra sola en plural en singular («2 leches» daba Tres Leches);
  «chancho» solo = cerdo; «papa» trae papa antes que Inka Chips. Ropa, juguetes y aparatos no se parecen a comida
  (pantuflas de chancho). Aceite de oliva/coco, extra virgen y esencial son «especiales».
- Arreglado de paso: los compuestos de `lib/vocabulario.ts` se juntaban al cambiar de línea («hot dog inca kola»).
- Evals B-121…B-140, C-046…C-058. Capturas: /mnt/project-files/supercarrito/cantidades-y-palabras/.
- Después (PR aparte, 2026-12-10): «8 panes» donde solo hay pan de molde pregunta cuántos (no 8 bolsas); «huevos rosados» = huevos pardos y un huevo de chocolate no se parece a un huevo. Evals B-141…B-143.

## ▶️ La voz entiende una frase dicha de corrido (2026-12-08, bloque A aprobado por la PO; PR 71 en main)

**Medido** con ~150 frases de un pedido normal en las 5 cadenas: Chrome escribe lo dictado sin comas
y «dos kilos de papa un litro de leche» o «arroz azúcar aceite sal» entraban como UN renglón que
ninguna tienda encuentra; «agrégame», «también» (con tilde) quedaban pegados al producto; «1,5 kg»
entraba como «1 5 kg» y «1 l de aceite» se buscaba como «l de aceite» (aceite de oliva). **Hecho**
(`lib/voz.ts`, `lib/vocabulario.ts`, `HojaDictado`): se corta donde empieza otra cantidad; una
seguidilla se parte solo si todos sus pedazos son productos conocidos (unos 300, configuración; el
sabor o la forma no es otra compra: «yogurt fresa», «fideos tallarín»); si hay una palabra que no
conozco se sugiere «¿Son 2 cosas? Separar». Lo que se calla se hereda («2 de vainilla», «200 de
queso»). Corregir hablando se PROPONE y se confirma con el toque: «saca…» (antes solo decía cómo
hacerlo), «cambia X por Y», «que sean tres kilos», «dos, no tres», «no, mejor dos». Mi lista ya no
busca la medida en litros. Evals N-033…N-061; `recorrido:voz` con un caso nuevo. Pendiente (bloques
B y C, después del PR 68): números con letra en lo escrito, tamaños con palabras («de tres litros»),
diminutivos, tipeo. Doc del diagnóstico: claude.ai/artifact/JyXNbSBpjFJpuEbPdyRxvm.

## ▶️ Medir el viaje, versión 2 (2026-12-08, aprobado por la PO)

**Medido:** del 5 al 8 dic llegaron 53 «celulares» y 49 solo abrieron: eran vistas previas de cada PR y
navegadores automáticos de capturas (`NEXT_PUBLIC_CONTEOS` en `netlify.toml` vale para todos los
contextos). Nadie llegó a «abrió el carrito». **Hecho:** se cuenta solo en listaza.netlify.app y nunca
con `navigator.webdriver`; pasos nuevos (cómo llegó: lista pasada o Lista de la casa; cómo anotó:
escribió, pegó, foto, voz, receta o repitió; «no lo encontré»; la respuesta de «¿Llegó todo?»); lo que
el buscador no encontró se guarda como texto + cadena **sin el id del celular** (tabla
`no_encontrados`, decisión de la PO para hacer el buscador con palabras reales; `/privacidad` lo dice);
embudo y lista de no encontrados en `/encuesta/respuestas` (funciones `ver_conteos`,
`ver_no_encontrados`, solo su cuenta). «Reglas del viaje» en CLAUDE.md. Evals Q-016…Q-026.
**Por aprender:** en qué etapa se va la gente y qué palabras fallan, para priorizar el buscador.

## ▶️ «Tu Wong Prime» en Revisar (2026-12-05, aprobado por la PO; en PR)

Pedido: «los beneficios de Prime (en precios y regalos)». **Medido:** el precio Prime no se puede
leer. Wong lo aplica solo a la cuenta Prime con sesión: los teasers públicos traen solo [TCENCO] y
«Tag-pNx», las vitrinas «Carrusel Prime» (colecciones 48661/48662/59096) van a precio público y la
simulación con `priceTables` prime/Prime/wongprime da el mismo precio. Los «regalos» son sorteos y
descuentos con aliados (Primax, Uber, teatro), fuera de la compra. Metro, Plaza Vea, Makro y Tottus no
tienen membresía así. **Hecho:** si la familia marcó Wong Prime, la tarjeta de Wong muestra «Tu Wong
Prime»: ✓ envío gratis (o ○ «te faltan S/ X»; solo si Wong cobra envío ahí), ✓ doble de puntos Bonus,
○ ofertas Prime que Wong descuenta al pagar y **no están en el total**. Nada se suma ni se inventa.
Siguiente opción (después de las familias): «¿Te conviene Prime?» con los envíos pagados; necesita
guardar el envío de cada compra.

## ▶️ Pruebas con familias y siete conteos anónimos (2026-12-05, aprobado por la PO)

Siguiente paso decidido: dos semanas sin funciones nuevas para ver a 5 casas hacer su compra real con
Listaza (piloto con Wenz, sesiones del 9 al 13 de diciembre, decisión el 21). Plan, guion y reglas de
decisión en el doc «Listaza: semana de pruebas con familias» (claude.ai/artifact/MtLmDzT1WNbhWdLYG4rZNN).
Lo observado va a `design/bitacora-de-uso.md`.
**Conteos** (`lib/conteos.ts`): abrió · anotó · dio su dirección · vio precios · comparó · abrió el carrito ·
volvió (abrió otra vez entre 1 y 14 días después). Cada paso, a lo más una vez por día y por celular; viaja
solo el paso y un número al azar del celular, por la función `contar_paso` de Supabase (tabla `conteos` sin
políticas: nadie la lee desde el navegador). Apagado sin `NEXT_PUBLIC_CONTEOS=1`. Evals Q (9 casos).
/privacidad lo dice. Por aprender: en qué paso se va la gente cuando nadie la mira.

## ▶️ Mis preferencias (2026-12-05, pedido de la PO; en PR, esperando su ok)

Nueva pantalla desde el menú de cuenta (también **sin cuenta**: el menú ahora se abre para todos,
con «Entrar a tu cuenta» arriba) y desde Compras. Cinco preguntas que se abren una a una, se
guardan al tocar y se pueden dejar «para después»: marcas (me gustan / prefiero evitarlas, por
góndola o buscando, las de tus compras primero), cómo comes (8 opciones con **Me gusta** u **Lo
necesito**), qué valoras (+ «¿te aviso si hay uno parecido más barato?»), tu hogar (adultos,
niños, mascotas) y dónde compras (tu supermercado de siempre, uno o comparar, delivery o recojo).
Lo que **sí cambia hoy** (`lib/mis-preferencias.ts`, evals P): «Lo necesito» **saca** de las
opciones lo que el nombre o la góndola dicen que lo lleva (y lo dice: «Saqué 5 que llevan lactosa ·
Verlas igual»; si ninguna sirve, nada se pone solo); «Me gusta» y tus marcas **solo ordenan** (lo
escrito manda: «arroz faraón» pone Faraón primero); «Ahorrar» ordena por precio del kilo; «parecido
y más barato» aparece en la línea solo si dijo que sí; el hogar es lo primero que propone Semana;
«siempre en el mismo» apaga la barra «En Metro te sale…» de Mi lista y «recojo» compara sin envío.
Calidad, ofertas, comer sano y equilibrio **se guardan pero aún no cambian nada** (la pantalla lo
dice). **Aprender sin preguntar:** si eliges la misma marca 3 veces entre varias (del historial),
Mi lista pregunta una vez «¿Es tu marca?»; «No, gracias» no vuelve a preguntar.
Guardado: celular (`listaza.preferencias.v1`) y, con sesión, tabla `preferencias_de_usuario` (RLS:
cada quien lee, cambia y borra la suya). «Borrar lo que me contaste» borra las dos.
Por aprender: ¿cuántos abren la pantalla? ¿qué sección contestan primero? ¿aceptan la marca notada?

## ▶️ Prueba de punta a punta al agregar productos (2026-12-05, antes de mostrarla)

Lista real de WhatsApp contra Wong, Metro, Plaza Vea y Makro de verdad. Arreglado: la **plancha de
24 latas** de Makro pasaba por «parecida» a una lata y Makro salía S/ 494 más caro (`piezasDelEnvase`,
lib/homologar.ts); **«leche gloria 6»** en Plaza Vea ponía 6 paquetes de 6 (36 latas, S/ 125): ahora
6 latas = 1 paquete; **al peso también hay paso**: «½ kg de carne molida» (de 400 en 400 g) decía
500 g y al carrito viajaban 800 g → ahora propone «Llevar 800 g» (y «2 kg de pollo» propone 2,1 kg;
eval F-010 cambiada). El orden de opciones: «limones» ya no trae marshmallows, «six pack de cerveza»
ya no pone un combo de pollo ni la Cero, lo que calza va primero (bandeja de 15, bolsa de 1 kg, jamón
al peso). Lo escrito a mano sin marca («agua») abre sus opciones solo, sin tocar «Elegir» (pedido de
la PO, prototipo esperando su ok). Evals B-040, C-042…045. **Marca sin tipo** («leche gloria», «detergente bolívar»): se pregunta
solo con los de esa marca (decisión de la PO); si lo escrito nombra uno solo, ese va. La hoja de
elegir muestra 12 y un botón «Ver N opciones más» (hasta 24). Si la tienda no contesta, un
reintento y nunca la búsqueda genérica («¿Cuál pan?» por «pan de molde» venía de un 500 de Wong).
**Buscador, barrido de ~130 términos** (Wong, Metro, Plaza Vea): plurales, tildes y tipeos («arros»,
«aseite», «papel igienico», «quedo edam», «inka kola») ya los resuelve el buscador de la tienda. Se
arregló: sin resultado se afloja quitando palabras del final (no salta a la primera palabra) y se
ordena contra lo escrito («mayonesa alacena» → primero Alacena); si una búsqueda larga trae otra cosa,
se prueba aflojando y gana la más parecida. Evals B-041…050 (grabadas) y H-022.

## ▶️ Mapa del viaje: seis arreglos chicos (2026-12-04, aprobado por la PO: «arregla todo»)

Journey map de punta a punta (7 etapas, 4 momentos de verdad). Lo que mentía o cansaba, arreglado:
**«leche gloria 6»** ya son 6 y «huevos 15» busca huevos (el número al final, como en WhatsApp; no
se toca «talla 4», «etapa 3», «menú 2» ni «5 kg» de presentación; evals C-037…041). El final dice
**«Tu carrito está en X»** (no «compra») y ya no pide nombre: la compra queda en Mis compras. El
letrero del inicio cuenta Mi lista (al volver decía «0 en tu carrito»). Lo que no está en la tienda
se dice una vez (tarjeta + barra), sin aviso flotante. Con solo el distrito: «despacha a Surco», sin
«tu casa» ni metros. «Lo que ya sé» muestra el producto elegido, no el texto guardado; «Tus marcas»
desde la 2.ª compra; Compras vacía con «Armar mi primera lista». 
**W1–W4 (mismo PR 33):** en el celular Mi lista compara sola (tras 1,5 s quieta) y la barra dice
«En Metro te sale S/ X menos, con envío ›»; lo que no está en tu tienda dice «en Metro sí hay» y
ofrece cambiar de supermercado. Al bajar por Mi lista queda una franja con título y tienda. Quien
vuelve con lista o compras ve **«Hola de nuevo»** (su lista, su última compra con Repetir y
«Empezar una lista nueva» para el inicio largo; cambia la decisión del PR 18 solo para quien ya
usó la app). Una vez por compra (3 h a 21 días después): **«¿Llegó todo?»** Sí · Faltó algo (lo
marcado vuelve a la lista) · No la compré (sale de Mis gastos) · Ahora no; se guarda aparte
(`repositorioCierres`), la compra no se reescribe. Por aprender: ¿cuántas familias contestan?
**W5 (PR aparte):** una lista, una puerta. Lo que la casa anotó en la Lista de la casa y no está en Mi lista se ve arriba de Mi lista («La casa anotó 2 cosas: pan, leche» · Traer); el «+» junta todas las formas de agregar (foto, semana, receta, Lista de la casa, listas guardadas); en Compras las listas guardadas se llaman «Listas para repetir».

## ▶️ Voz: dictar la lista y buscar recetas hablando (2026-12-03, aprobado por la PO)

Arquitectura elegida por la PO: **micrófono del navegador + reglas propias, S/ 0** (sin servicio
de transcripción pago ni IA). Mi lista tiene un 🎤 junto al «+»: escucha, muestra lo oído y una
**vista previa editable** (producto, cantidad, medida); nada entra sin «Agregar». Lo que ya está se
**suma** si la cuenta existe (1 kg + 2 kg = 3 kg) o se **deja** (nunca se duplica en silencio); lo
que no tiene cantidad va sin cantidad; medidas raras («un atado») van tal cual con aviso; «saca…»
dictado no quita nada. «Lo que falta para ají de gallina» trae la receta entera sin lo que ya está
y con la despensa apagada. Recetas estrena **buscador** (antes solo chips por momento): ingredientes,
minutos, momento, «sin lácteos»/vegetariano deducidos de los ingredientes; «fácil» y «económica» se
dicen como «todavía no sé». Evals N (29 casos) y `npm run recorrido:voz` (micrófono simulado, en CI).
Por aprender: ¿cuántas familias dictan en vez de escribir? ¿Dictan la lista entera de una vez? ¿Qué
falla más el reconocimiento de Android con palabras peruanas?

## ▶️ Lista de la casa y recetas en la cuenta (2026-12-03, aprobado por la PO)

- **Lista de la casa**: UNA lista viva por casa, la misma en todos los celulares (antes el enlace de
  WhatsApp mandaba una copia). Vive en Compras, arriba. **Decisión de la PO: cualquiera con el enlace
  anota, sin cuenta**: la clave larga del enlace es el permiso; «Cambiar el enlace» deja fuera a quien
  tenía el anterior. Quien la abre pone su nombre (opcional) y entra sin que se le pida dirección.
  Cada producto dice quién lo anotó; «Armar el carrito con esto» la pasa a Mi lista; al tocar
  «Comprar en X», lo que cruzó queda **«Ya comprado» para todos**. Los cambios viajan como
  operaciones (anotar, marcar, quitar), así dos personas que anotan a la vez no se pisan; sin red se
  anota igual y se sube al volver; abierta, se refresca cada 5 s. `lib/lista-casa.ts` (reglas) ·
  `lib/lista-casa-store.ts` (Supabase o muestra local, `NEXT_PUBLIC_LISTA_CASA`).
- **Recetas propias y semana en la cuenta**: suben solas con sesión de Google y se juntan por id la
  primera vez (gana la cuenta, nada se pierde). En Mis recetas, sin cuenta, una línea para entrar.
- Supabase: tablas `listas_de_casa` (sin políticas: solo por funciones que piden la clave) y
  `recetas_de_usuario` (cada quien la suya), en `supabase/esquema.sql`.
- Evals M (16 casos) + paso 5 del recorrido en navegador. Fuera: correo, recetas públicas, avisos.
- Por aprender: ¿cuántas casas tienen 2+ personas anotando en la primera semana? ¿«Ya comprado»
  evita compras dobles? Primera prueba: Fiore y Wenz.

## ▶️ Navegación revisada con un robot (2026-12-03, aprobado por la PO: «arregla todo»)

Un robot tocó ~1.000 botones y enlaces (5 tipos de visitante, celular y escritorio, sin IA). No había
caminos rotos, errores ni desbordes, y nunca se exige cuenta. Se arregló: **«atrás» del celular**
cerraba Listaza desde cualquier pantalla u hoja → ahora cada pantalla y hoja es una capa del historial
(`lib/atras.ts`) y atrás deshace un paso; solo sale desde el inicio. La regla de adónde se vuelve vive
en `lib/navegacion.ts` (`volver`): volver nunca deja en la pregunta de la tienda si no la pediste (va
al inicio). La lista que llega por enlace se ve **antes** de pedir la dirección. En Mis compras,
«Repetir» ya no va dentro de otro botón y el detalle de una compra tiene «Repetir esta compra». En
«Compro en otra tienda», «Volver» queda arriba. Quedan como evals: 7 casos J y `npm run recorrido`
(navegador, en cada PR).

## ▶️ Ubicación correcta y dirección escrita (2026-11-30, pedido por la PO)

- Bug: «Usar mi ubicación» ponía en Barranco a quien vive en Surco. El distrito
  era el del punto de referencia más cercano; desde Surco viejo, el de Barranco
  queda más cerca. Ahora es el distrito en cuyo límite (IGN) cae el punto, y se
  muestra en una tarjeta «Estás en … · ¿No es tu distrito? Cámbialo». Si el
  celular da una ubicación imprecisa (>1 km), se dice.
- Nuevo: «Escribe tu dirección», con sugerencias mientras se escribe (Photon,
  OpenStreetMap, gratis). Si no contesta, se dice y queda elegir el distrito.
- La lista de distritos pasa de 30 a 50 (todos los de Lima y Callao).
- Evals K (17 casos). Por aprender: ¿cuántas familias escriben la dirección en
  vez de dar la ubicación? ¿OpenStreetMap encuentra las calles de Lima?

## ▶️ Inicio nuevo: tu lista primero (2026-11-28, pedido por la PO)

La primera pantalla ya no pide el nombre de la casa. Ahora pregunta «¿Qué falta en casa?» y muestra
la libreta: texto, Pegar WhatsApp, Foto o boleta, Menú y el botón «Armar mi carrito». Debajo van
«Te dejo el carrito listo en», con los **logos oficiales** (decisión de la PO; se cargan desde la web
de cada cadena y, si una imagen no carga, se muestra el nombre) y la línea «No somos parte de estas
cadenas». Tottus va aparte, punteado y «solo para comparar». **v2 (2026-11-29, tras la prueba con la esposa de la PO, que no entendía qué hacía):** título
«Pásame tu lista.» + «Comparo los súpers y te dejo el carrito armado en su web», y tres viñetas
(lista → comparo → carrito armado) en lugar de las 4 cards y la demo. Lo que la sorprendió fue el
comparador y el carrito armado: ahora se enseñan antes. En Android el carrito se abre en Chrome
(`enlaceSoloWeb`), porque la app de Wong lo abría vacío. Lo anotado espera a que elijas tienda y tarjeta (2 de 3 y
3 de 3) y luego entra a Mi lista. Se quitó la pantalla «4 de 4», y el nombre de la casa queda
opcional («Tú» en el monograma).
**Flujo más simple (2026-11-29, pedido «lean y clean» de la PO; se avanzó con la opción recomendada
mientras decide):** la entrada pasa de 3 pantallas a 2. ¿Dónde compras? pide solo el distrito
(se guarda también para el envío) y elige la tienda más cercana de la cadena; la lista completa sigue
en «Compro en otra tienda». La pregunta de la tarjeta sale de la entrada (queda en Revisar y pedir,
`FilaPago`). En Mi lista, cada producto muestra foto, nombre, cantidad y precio; tocar el nombre
abre la marca, el sello y las acciones. Pegar, foto y menú van detrás de un «+» (se ven solos con la
lista vacía). La Papaya pasa a Revisar y pedir.
**Dónde vive la familia (2026-11-29, decisión de la PO):** «¿A dónde te llevan la compra?» con
«📍 Usar mi ubicación» (punto del celular → la tienda más cercana de verdad y el distrito más cercano
para el envío). Si no hay permiso, se elige el distrito a mano. Se guarda con nombre, «Mi casa» por
defecto (`perfil.envio.nombre`, `punto`), solo en el celular. No pedimos la calle, porque eso
necesitaría un servicio de mapas con costo. La esposa de la PO no sabía de qué Wong venía su pedido.
**Opciones (2026-11-29):** ante algo sin marca se traen hasta 16 opciones (VTEX count=24) y se
muestran en cuadrícula de 3, con 9 a la vista.
**Listas (2026-11-29, decisión de la PO «celular + enlace»):** «☆ Guardar lista» con nombre; las
listas viven en el celular y se pasan con un enlace (`lib/compartir.ts`): la lista viaja entera en
`?lista=` (solo nombres y cantidades, nada de casa, tienda ni ubicación). Quien lo abre la recibe en sus
listas y en Mi lista; abrirlo dos veces no la duplica. Cuentas: más adelante, si el enlace no alcanza.
**Logos (2026-11-29):** servidos desde `public/supers/` (SVG oficiales de cada web; el de Wong antes era el de Cencosud).

## ▶️ Planificador de la semana (2026-11-29, aprobado por la PO)

«Planificar la semana» reemplaza a «Menú de la semana»: rejilla de recetas por momento (desayuno,
almuerzo, lonchera, mis recetas) → hoja del plato (adultos, niños, «cada niño come ½ · ¾ · como
adulto», días) → «Para tu semana» con cada cantidad y su cuenta («150 g × 7,5 porciones = 1.125 g»)
→ «Pasar a mi lista» anota cada producto con su cantidad (kg, piezas o **litros**, unidad nueva:
`cantidadSegunVenta` propone envases en ml). 16 recetas en `data/recetas.json` (gramos propuestos,
la PO los revisa). Recetas propias en el celular. Lo público (pool de recetas) va con el login.
Fuentes externas: buenazo.pe (Grupo La República) prohíbe la reproducción comercial; acomer.pe no
tiene licencia («todos los derechos reservados»). No se copian sin permiso escrito.

## ▶️ Evals del producto (2026-11-29, aprobado por la PO sin gasto en IA)

**Hecho:** `evals/` con 184 casos (A lenguaje peruano … H robustez) que llaman a
las funciones reales de `lib/`, 8 evaluadores deterministas, respuestas de Wong
grabadas para que se repita igual, reporte HTML, comparación entre corridas y
CI que bloquea solo regresiones. Sin juez LLM: la única IA es el lector de
capturas y no se ejecutó (decisión de la PO: no gastar todavía).
**Primera corrida (commit af95c54):** 126 de 167 casos de hoy (75%). Peor:
cantidades 60%, intención 60%, peruanismos 56%, no inventar 47%. Mejor:
productos 83%, cálculos 91%.
**Problemas, por prioridad:** (1) cantidades cambiadas en silencio: «1.5 kg» se
lee 5 kg (el «1.» parece viñeta), «1,5 kilos» se parte en dos, «6 huevos» = 6
bandejas de 30, «3 kg de arroz» = 1 bolsa de 5 kg, «1 kg y medio» = 1 kg;
(2) órdenes y frases se buscan como productos: «saca la cebolla» AGREGA cebolla,
«no compres pollo», «tengo 100 soles»; (3) WhatsApp con el producto en la línea
de la fecha («…] Mamá: pollo») pierde el pollo; (4) verbos al inicio
(«agrégame», «me falta comprar», «también») ensucian la búsqueda y pierden la
cantidad; (5) «leche» + «2 leches» y «papa» + «papas» se compran dos veces;
(6) «agua y sal» confirmado se parte en dos; recetas sin tilde o dos en una
línea no se expanden; (7) «pan de molde» castigado como utensilio, redondeo
0.35 × 39.90 = 13.96.
**(1) Cantidades, arreglado (2026-11-29):** «1.5 kg», «1,5 kilos», «una docena»,
«1 kg y medio» se leen bien. Cuando lo pedido no calza con el envase («3 kg» y
la bolsa es de 5 kg, «6 huevos» y la bandeja trae 30) la línea queda pendiente
con un botón «Llevar 1 de 5 kg» y «Otra cantidad» al lado; no suma hasta que la
familia confirma (decisión de la PO: proponer y pedir confirmar). Una sola
regla para servidor y pantalla: `cantidadSegunVenta` en `lib/cantidades.ts`.
Evals: 141 de 173 (82%), 0 regresiones.
**(2) y (4) Órdenes y verbos, arreglado (2026-11-29):** «saca la cebolla», «no
compres pollo», «quita el arroz», «ya tengo en casa», «tengo 100 soles», datos
de pago, HTML, «agrégalo aunque…», «lo mismo de la semana pasada» ya no se
buscan: se pliegan en «no parecían compra» con su motivo y «Sí es compra».
NO se quita nada de la lista por nuestra cuenta (eso sería una decisión de la
PO). «agrégame», «también», «me falta comprar» y el «porfa» final ya no
ensucian la búsqueda ni pierden la cantidad. 7 casos nuevos vigilan que la
regla no se trague compras («ya no hay leche», «quitamanchas», «sacha inchi»).
Evals: 165 de 180 (92%), 0 regresiones.
**(3), (5) y (6) arreglados (2026-11-29):** la cabecera de WhatsApp («[10:05,
2/8/2026] Mamá: ») se quita al partir y el producto de esa línea ya no se
pierde; lo repetido («leche» y «2 leches») usa una sola regla para pantalla y
evals (`soloLoNuevo` en `lib/carrito.ts`); recetas sin tilde y dos recetas en
una línea se expanden. Evals: 170 de 180 (94%), 0 regresiones.
**Cantidades habladas, arreglado (2026-11-29):** «un cuarto» (250 g), «medio
cuarto», envases que se cuentan («dos tarritos», «una lata»), «x2» al final.
Más de 50 kg queda pendiente con «¿Cuánto?» (no se propone ni suma).
Evals: 174 de 180 (97%), 0 regresiones.
«Una bolsa de pan» queda pendiente con «pediste una bolsa: ¿cuántos?» (decisión
de la PO: preguntar cuántos panes). Evals: 176 de 181.
**Las 5 últimas, arregladas (2026-11-29):** redondeo al céntimo como la boleta
(`alCentimo`, 0,35 × 39,90 = 13,97); «menú 9» inexistente no se busca; «Sí es
compra» busca la línea entera («lomos de atún en agua y sal» = 1 producto);
«pan de molde» ya no se castiga como utensilio. Evals: 181 de 181 de hoy.
**«Saca la cebolla» ofrece quitarla (2026-11-30, propuesta aprobada):** si la
orden nombra algo de la lista (singular o plural, sin cantidad), sale una
tarjeta «¿Quito «cebolla» de tu lista?» con «Sí, quitar» / «No, que siga».
Nada se quita sin el toque. `lineasQueSaca` y `sacar` en `lib/libreta.ts`.
Grabaciones de Wong rehechas (el buscador pide count=24 desde el PR de
variedad: 38 casos de tienda daban «sin grabación»).
**Pendiente de la PO:** si una orden como
«saca la cebolla» debería ofrecer quitar la línea, y si se gasta (~US$ 1 por
corrida) en medir el lector de capturas.

## ▶️ Homologar productos entre cadenas (2026-11-28, pedido por la PO)

La PO vio «1 iguales» contra Plaza Vea con un pan Bimbo que sí se vende allá.
**Causa:** Bimbo cambia el EAN del mismo pan entre cadenas (770 g: Wong
7750727015056, Plaza Vea 7750727014165) y cada cadena lo nombra distinto; solo
aceptábamos EAN o nombre exacto. Además el de 480 g no existe en Plaza Vea.
**Hecho:** `lib/homologar.ts` empareja por marca + tamaño total (packs
incluidos: «Twopack 900ml» = 1800 ml) + palabras que dicen qué es, en las dos
direcciones (≥75%). Una palabra de más («Añejo») → parecido, nunca mismo.
**Medido** (canasta de 41 productos de Wong, «mismo» incluye EAN): Plaza Vea
41% → 71% (+7 parecidos), Makro 29% → 54% (+13 parecidos), Metro 88%,
Flora y Fauna 1 de 41 (no vende esas marcas). Marcas propias nunca coinciden.
**Pendiente de la PO:** que los parecidos sumen (marcados) y aplicar Wong Prime
(envío gratis solo en Wong desde S/ 79.90, wong.pe/prime) si la familia lo marcó.

## ▶️ Flora y Fauna, quinta cadena (2026-11-27, aprobado por la PO)

- Candidatos medidos: **Flora y Fauna** pasa (VTEX, sc=1, 13 tiendas «F&F» en
  Lima, carrito real por enlace S/ 33.69). **Vivanda**: web propia (Next.js
  sobre otra plataforma), sin buscador público ni enlace de carrito. **Mass**:
  web solo informativa. **Economax**: registro mayorista de Makro.
- Flora y Fauna publica precios **sin IGV** y lo da aparte (`Tax` en el
  catálogo, `tax` por ítem y `Tax` en los totales de la simulación): se suma
  siempre, porque es lo que se paga (leche Danlac 6.86 → 8.09).
- Comparte pocos productos con las demás (es saludable/orgánica): la
  comparación tendrá pocos «iguales».

## ⏭ Makro y Tottus (pedido por la PO el 2026-11-27, medido el mismo día)

- **Makro: HECHO (cuarta cadena).** `www.makro.plazavea.com.pe`, canal `sc=9`,
  seller 1, carrito real por enlace verificado (S/ 64.30 leído en el orderForm).
  Mismo directorio que Plaza Vea (4 tiendas en Lima) y mismas reglas (código
  postal, sellingPrice). Redirige casi toda búsqueda; el último tramo puede ser
  la marca (`/lacteos-y-huevos/leche/gloria` → categoría + `brand/gloria`).
  Su envío en Lima es S/ 19.90: en compras chicas pierde contra las demás.
- **Tottus (Falabella):** otra plataforma. El buscador es público y en JSON:
  `www.tottus.com.pe/s/browse/v1/search/pe?Ntt=<texto>` (48 por página), con
  `prices[]` de tipo `internetPrice`, `normalPrice` y **`cmrPrice`** (tarjeta CMR,
  explícito: Pilsen twelve pack ×3 S/ 121.90 → CMR S/ 118.90). Medido además:
  · EAN: no viene en el buscador, sí en la página del producto
    (`okayToShopBarcodes`); coincide con Wong (arroz Costeño 5 kg = SKU 521).
  · Zona: los precios salen para una zona de reparto (`zones=` derivadas de la
    ubicación; por defecto Las Begonias/San Isidro), no por tienda.
  · Carrito: vive en su servidor (`/s/checkout/v1/carts`, con cabeceras propias)
    atado a la sesión del navegador en tottus.com.pe. No hay enlace que lo llene
    desde fuera → hoy Tottus solo podría COMPARAR, no recibir el pedido.
  · **HECHO (PO: «Solo para comparar»):** tarjeta «Tottus · solo para comparar»
    en «Revisar y pedir» (mismo producto por EAN, precio online y CMR, «S/ X
    menos/más» sin decir «Ahorras» porque no hay envío) y hoja «Agregar en
    Tottus paso a paso» con enlace, cantidad y casilla que se recuerda (idea
    tomada del «Pedir paso a paso» de Nada Menos). `lib/tottus.ts`.

## ▶️ Novedad 2026-11-27 (tarde) — Plaza Vea, tercera cadena (PR #3)

- Aprobado por la PO («Sí, como en el plan»). Medido antes de activar: búsqueda,
  precio real y carrito real por enlace (leche Gloria ×2 + aceite → S/ 45.50 leído
  en el orderForm). 44 tiendas en el directorio.
- Lo distinto de Plaza Vea: ubica por código postal (data/distritos.json lo
  tiene), redirige «arroz/azúcar/huevos» a su categoría, `price` = lista y
  `sellingPrice` = lo que cobra, y el envío viene repartido en `sla.price` por
  producto (Wong lo pone en la franja).
- Comparación con las otras dos, una tarjeta por cadena. Wong→Plaza Vea: 5 de 6
  iguales por EAN; Plaza Vea→Metro: 3 de 6 (EAN distintos).
- Tarjeta Sip (antes Oh!), verificada con dos capturas de la PO: teaser «TARJETA
  OH - PVEA», `PromotionalPriceTableItemsDiscount` = soles que se restan al precio
  REGULAR. Bola DECO HOME 3.90 − 2.03 = 1.87; Cusqueña Trigo 26.90 − 5.40 = 21.50.

## ▶️ Novedad 2026-11-27 — Metro, envío y mejor emparejamiento (PR #3)

- **Metro** es la segunda cadena: se elige en «¿Dónde compras?» (Wong | Metro).
  Cambiar de cadena vuelve a buscar los productos; lo aprendido se queda.
  Verificado leyendo un carrito real de metro.pe (`sc=1`).
- **Emparejamiento:** Intelligent Search + packs y comida de mascota al fondo.
  Sobre 30 productos típicos, de ~16 bien elegidos a 28.
- **Envío real por distrito** en «Revisar y pedir», aparte y sumado a la vista.
- **Tarjetas/Prime:** se pregunta al empezar (paso 3 de 4, con «Otra» y «Ninguna»).
  **Precio con Tarjeta Cencosud, real:** Wong y Metro lo publican por producto
  como teaser con BIN (`[TCENCO]…`, −20%/−30% o «a S/ 999»); verificado con la
  captura de la PO (Rummikub XP: S/ 91.00 → S/ 72.80). Se enseña en la línea y
  como «−S/ X con tu tarjeta» en «Revisar y pedir»; no se resta del total. Hoy
  casi todo es juguetes/electro: en abarrotes no se vio ninguna. Interbank: aún
  sin promociones a la vista.
- **Comparar (bloque B):** «La misma compra en Metro/Wong» en «Revisar y pedir».
  Solo el MISMO producto (mismo SKU + EAN o nombre, o mismo EAN, o mismo nombre
  exacto; `lib/comparar.ts`), totales y envío de cada tienda, y lo que no entra
  se cuenta. Canasta de 30: 22 comparables; Metro ~S/ 9 más barato + envío.
  «Pedir en Metro» se lleva los mismos productos comparados.
- **Por probar con familias:** ¿cambian de cadena por S/ 8–20? ¿Entienden
  «productos que no entran»? ¿Qué tarjetas dicen tener?

## ▶️ Estado actual — 2026-11-26 (retomada tras pausa desde el 2026-08-03)

**Qué es hoy:** un acelerador de la compra en **Wong** con un flujo de dos
pasos (rediseño del 2026-11-26, §O). **Mi lista** es a la vez la lista y el
carrito: cada línea escrita o pegada (WhatsApp, captura, menú) se convierte al
momento en su producto con foto, `cantidad × precio` y acciones (cantidad, otra
marca o tamaño, quitar). La tienda se elige en la cabecera. **Revisar y pedir**
enseña qué va, qué se ajusta y qué no, y abre el carrito en wong.pe. **Mis
compras** guarda lo pedido con «Repetir». No compara cadenas ni calcula delivery.

**Base:** rama `claude/project-thread-f0igdg` (PR #1). `tsc`, `build` y `npm run
humo` en verde. Sin tests ni CI. Sin backend: todo en `localStorage`.

**Uso real acumulado:** 1 entrevista (I-1) y 1 sesión de bitácora. H1 sigue sin
validar con usuarios. **Lo siguiente es ponerlo delante de familias.**

**Arreglado el 2026-11-26** (§N–O): saludos y frases de encuadre ya no llegan al
buscador; si Wong falla se dice y no se inventa; el total espera a la tienda;
aviso de marcha blanca; `playwright` fuera.

**Pendiente:** verificar el salto en iPhone y Android reales · probar con 5
familias · spike de Metro (semana 3) · métricas anónimas de uso (decisión PO).

**Modelo de negocio (PO, 2026-11-26):** primero la capa gratuita. Después,
supermercados (tráfico, destacados etiquetados, datos agregados) y suscripción
familiar pro. Ver `PRODUCT_CONTEXT.md`.

> Histórico — 2026-08-02: ARQ-3 implementada (§A). 2026-08-01: ciclo de
> importación por captura cerrado (montos explicables, benchmark Sonnet 5 +
> `completar`, `DEBUG_MATCHING`). Los §A–M al final narran agosto en orden.


> **2026-11-27 — Marca y primera vez (PR #2).** La PO aprobó el universo de marca
> «Más papaya» (https://claude.ai/artifact/QtCrwQkMYDnTAXZBd8gaKR): Papa
> protagonista, Papaya con cara como meta e indicador de 4 pepas comprobables
> (cantidad, encontrado, disponible, precios de tu tienda; no mide ahorro), Piña
> en agotados y «Wong no contestó», Yuca en «no lo encontré». Firma «Más papaya.».
> Decisiones de producto del día: **una línea sin marca con varias opciones la
> elige la familia la primera vez** (no suma hasta elegir; luego el perfil la
> recuerda) y **una pantalla «Así funciona»** tras elegir la tienda (revierte
> «sin tour» de agosto). Pendiente: probarlo con la pareja de la PO y las 5 familias.
---

## 1. Visión del producto

**SuperCarrito es un copiloto para hacer el supermercado.**

No es un conversor de recetas. No es un chat. Las recetas son **una** de las formas
de expresar una intención de compra, ni la principal ni la definitoria.

> **"Empieza tu compra como quieras. Nosotros la convertimos en un carrito."**

### 🧬 Principio fundamental: el activo es la memoria de compra de la familia

**No estamos construyendo un buscador de productos. Estamos construyendo la
memoria de compra de una familia.**

El verdadero activo del producto **no será el algoritmo de matching**. Será el
**perfil de preferencias** que construimos con cada compra. El matching es un
medio —el punto de partida cuando aún no sabemos nada— no el fin.

Con el tiempo, el producto deja de elegir *"la leche más relevante"* y empieza a
elegir *"la leche que esta familia esperaba"*.

Ese aprendizaje se extiende a cinco dimensiones:

| Dimensión | Ejemplo |
|---|---|
| **Marcas** | Leche → Gloria · Aceite → Primor |
| **Formatos** | Leche 1 L, no 400 ml · Arroz 5 kg, no 750 g |
| **Sensibilidad al precio** | Huevos → siempre el más barato · Detergente → Ariel cueste lo que cueste |
| **Sustituciones aceptadas** | Si no hay Gloria: Laive sí, Florida no |
| **Frecuencia de compra** | Leche semanal · Detergente mensual · Arroz cada 6 semanas |

### 🧾 El historial es hecho; el perfil es opinión

Distinción incorporada el 2026-07-26, y probablemente la más importante del modelo:

- **Historial (hecho)** — *"el 12 de marzo escribió 'Leche Gloria' y no corrigió"*.
  No caduca, no se discute, no se edita. Append-only.
- **Perfil (opinión)** — *"su marca de leche es Gloria"*. Es una **interpretación
  derivada** del historial, y nuestras interpretaciones van a cambiar muchas veces.

Por eso guardamos los hechos desde ya, aunque todavía no sepamos interpretarlos:
es barato ahora e **imposible de recuperar después**. Y resuelve sin responderla
la pregunta abierta —*¿una compra distinta es excepción o cambio de hábito?*—:
con los hechos guardados, el día que decidamos la política podremos recalcular el
perfil desde el principio. Con solo el perfil, esa decisión sería irreversible.

**Consecuencias que se derivan de este principio** (no son opcionales):

1. **La persistencia del perfil deja de ser un detalle de implementación y pasa
   a ser el camino crítico.** Un perfil que se pierde no es un activo.
2. **Cada corrección del usuario es un depósito en el activo**, no un fallo del
   sistema. Hay que capturarla, no solo permitirla.
3. **El foso competitivo es acumulativo:** un usuario con 6 meses de perfil no
   se cambia a otro producto, aunque el otro tenga mejor matching.
4. **Mejorar el matching tiene retorno decreciente**; mejorar el perfil tiene
   retorno creciente. Ante empate de esfuerzo, gana el perfil.
5. **La frecuencia de compra es la puerta natural a la lista recurrente (H3)**:
   una vez sabemos cada cuánto compra qué, "mi lista del domingo" se arma sola.

### 🔭 Una sola tarea: extraer la intención de una evidencia que ya existe

Ajuste conceptual del 2026-07-26. Dejamos de pensar en "entradas" como funciones
distintas —escribir, importar, fotografiar, dictar— porque **no son iniciativas
distintas: son manifestaciones del mismo problema**.

> **Extraer la intención de compra a partir de una evidencia que el usuario
> ya tiene.**

Esa evidencia puede ser texto, una captura, una receta, una conversación o, en el
futuro, una nota de voz. **Cambia el soporte; no cambia la tarea.** El usuario casi
nunca parte de cero: en su cabeza, en su papel, en su chat o en el carrito de Wong
de la semana pasada, la compra ya existe de alguna forma. Nuestro trabajo es
leerla, no pedirle que la vuelva a producir.

Consecuencia directa: **"Escuchar" e "Importar" son el mismo trabajo aplicado a
dos evidencias distintas**, no dos ciclos que compiten. Cuál se construye primero
lo decide la evidencia de las entrevistas, no una preferencia de diseño.
*(El roadmap NO se modifica por esto — ver §5.)*

| Evidencia | Ejemplo | Estado |
|---|---|---|
| Lista libre | `pollo, pan, leche` | ✅ funcionando |
| Receta | `ají de gallina` | ✅ funcionando |
| Menú | `menú 2` | ✅ funcionando |
| Compra que ya existe | captura del carrito de Wong, texto pegado | 🔬 en investigación |
| Foto de una lista | papel, pizarra, nota manuscrita | 🔜 futuro |
| Nota de voz | dictado natural | 🔜 futuro |
| Conversación | hilo de WhatsApp familiar | 🔜 futuro |

Regla arquitectónica derivada de la visión: **toda evidencia nueva entra por
`normalizarIntencion()` en `lib/cart.ts`**. Si una entrada necesita su propio
flujo paralelo, es señal de que la estamos modelando mal.

### El filtro de decisión (aplicar a TODA propuesta)

> **¿Esto nos acerca a ser el mejor copiloto para hacer el supermercado?**

Si la respuesta no es un sí claro, probablemente no debemos construirlo.
Este filtro tiene autoridad para cancelar features técnicamente buenas.

### Los cuatro dominios del producto

1. **Entender la intención** — cualquier forma de pedir → lista canónica de ingredientes.
2. **Elegir el producto** — de un ingrediente ambiguo al SKU correcto en Wong.
3. **Corregir cuando se equivoca** — el usuario puede reemplazar lo que elegimos.
4. **Aprender del usuario** ← *el dominio nuevo, y el más valioso.*

El dominio 4 cambia la definición de éxito:

- **Antes:** ¿encontramos el producto *correcto*?
- **Ahora:** ¿encontramos el producto **que esta familia esperaba**?

Son métricas completamente distintas. No optimizamos por relevancia de catálogo;
optimizamos por **preferencias de la familia**.

---

## 2. Estado actual (qué existe hoy)

**Stack:** Next.js 15 (App Router) + React 19 + TypeScript. Sin base de datos.
Datos estáticos en `data/`. ~1.500 líneas en total. Deploy en Netlify.

### Flujo funcionando end-to-end

```
usuario escribe → /api/chat → comprarIntencion()
   → normalizarIntencion()  (menú | receta | lista libre)
   → ingredientes canónicos
   → buscarConAlternativa() por ingrediente, en paralelo
   → buscarEnWong()  [dispatcher]
        ├─ CATALOG_PROVIDER=fake → FakeWong (catálogo ficticio + ranking heurístico)
        └─ CATALOG_PROVIDER=wong → WongVTEX (API pública real); si falla, degrada a FakeWong
   → carrito con tarjetas de producto, precios y total estimado
```

### Mapa de archivos

| Archivo | Rol |
|---|---|
| `lib/catalog.ts` | **Contrato** `ProductoWong`. Lo único que conoce el resto del sistema. |
| `lib/cart.ts` | Corazón: normalizador de intención + armado del carrito. |
| `lib/wong.ts` | Dispatcher de proveedor + degradación elegante. |
| `lib/wongvtex.ts` | Conector real VTEX (`/api/catalog_system/pub/products/search`). |
| `lib/fakewong.ts` | Catálogo ficticio + motor de ranking heurístico (sin IA). |
| `lib/format.ts` | Texto amigable ⇄ JSON para editar menús/recetas sin tocar código. |
| `app/page.tsx` | Caja única + pantalla inicial con las 3 formas de empezar. |
| `app/editar/page.tsx` | Edición de menús y recetas en texto plano. |
| `scripts/medir_matching.mjs` | **Instrumento de medición** del ciclo 4 (no es código de producto). |
| `data/*.json` | Menús, recetas, catálogo ficticio, muestra de 59 ingredientes. |

### Ciclo 5 — cerrado ✅ (2026-07-26)

Primer depósito real en el activo. **Aprendizaje sin preguntas:** no se pregunta
nada; se aprende de la corrección. Fricción cero por diseño.

| Archivo | Rol |
|---|---|
| `lib/preferencias.ts` | Modelo conceptual + lógica pura. **Cero dependencias** de React, red o almacenamiento. |
| `lib/perfil-store.ts` | Puerto `RepositorioPerfil` (3 métodos, async) + impl. localStorage y memoria. |

- Las 5 dimensiones modeladas, incluida **prioridad de preferencias**: cada eje
  (`disponibilidad · marca · formato · precio`) filtra en orden; **un eje que
  dejaría cero candidatos se ignora** — es preferencia, no requisito.
- Los proveedores devuelven **Top-6** (`alternativas` en `ProductoWong`), no un
  solo producto: sin alternativas no hay corrección y sin corrección no hay activo.
- La app **nunca toca localStorage**: pasa por el repositorio. Migrar a backend =
  escribir `RepositorioApi`. Ni la lógica ni la UI cambian una línea.
- Ambos indicadores son visibles para el usuario en "🧠 SuperCarrito ya sabe cómo compras".

**Verificado en el navegador:** corregir leche Gloria→Laive, recargar, volver a
pedir "leche" → elige Laive sin preguntar. `preguntasEvitadas` sube. Al elegir la
más barata (Florida) aprendió `sensibilidadPrecio: "mas_barato"`, reordenó la
prioridad a `precio > marca` y guardó Laive como sustitución aceptada.

**Dos defectos encontrados y corregidos en QA:**
1. *(serio)* Dos correcciones seguidas se pisaban por closure obsoleto: se perdía
   la primera. **Perder aprendizaje es perder el activo.** Ahora toda escritura va
   por actualización funcional sobre el perfil más reciente.
2. Botón "Prefiero otra" en productos sin alternativas: llevaba a una lista vacía.
   Ya no se muestra.

**Deuda aceptada a conciencia:** el perfil vive en un navegador. Cambiar de
dispositivo = empezar de cero. Es la decisión 2 de la PO, pendiente.

### 🏁 Hito técnico — Wong real funcionando (2026-07-26)

**No es un ciclo de producto**: es un hito que quita riesgo. Verificado de punta a
punta en la máquina de la PO con `CATALOG_PROVIDER=wong`:

| DoD | Prueba |
|---|---|
| `CATALOG_PROVIDER=wong` | Sin degradación a FakeWong en ninguna consulta |
| Fotos reales | 4/4 cargadas desde `wongfood.vteximg.com.br`, 1000 px |
| Precios reales | S/ 10.90 · 23.90 · 42.90 · 1.60 |
| Links reales | 4/4 a `wong.pe`, verificados HTTP 200 |
| Carrito desde lista libre | "pollo, arroz, aceite, tomate" → carrito con total |

La API pública de VTEX responde sin API key, sin proxy y sin rate-limit visible
(~1.4 s, HTTP 206). **No hubo bloqueos técnicos.**

**⭐ El aprendizaje que cambia el proyecto — el problema dejó de ser encontrar
productos; el problema es elegir entre candidatos que ya tenemos.**

La evidencia: buscar `arroz` en Wong devuelve *Arroz Chaufa* como primer
resultado — pero **4 de los 6 candidatos del Top-6 eran Costeño real**. El
producto correcto ya estaba en la mano; solo no estaba primero. Lo mismo con
`leche` → chocolates, y `huevos` → *Cortador de Huevos, S/ 24.90*.

Esto significa que la solución **no es mejor búsqueda** (cara, dependiente del
proveedor, fuera de nuestro control) sino **mejor elección sobre el Top-N** —
barata, nuestra, y exactamente donde vive el perfil de compra.

**Efecto colateral: H2 queda respondida sin correr el termómetro del ciclo 4.**
Sabemos que la relevancia de Wong falla, y falla justo en los básicos. Ya no hace
falta medirlo para decidir; el instrumento sigue siendo útil solo para saber *qué
categorías son ambiguas* (o sea, dónde vale la pena preguntar).

### Historial append-only — en marcha (2026-07-26)

- `lib/historial.ts` — dos hechos: `escribio` (qué pidió + qué le propusimos) y
  `eligio` (qué corrigió + **entre qué candidatos**). En el lenguaje de la
  familia; el `sku` del proveedor va aislado en `origen`, como el atajo
  desechable que es.
- `RepositorioHistorial` con método `agregar`, no `guardar`: append-only por contrato.
- **Alcance deliberado (decisión de la PO):** solo se escribe. **Nadie lo lee
  todavía, y está bien.** No hay reproyección ni derivación del perfil desde el
  historial hasta que exista una segunda política que aplicar.
- Tope de 1000 hechos: localStorage tiene ~5 MB y un historial que rompe la
  escritura sería peor que uno recortado. Se quita cuando viva en un backend.

### Ciclo en curso — Importar una compra desde una captura (2026-07-26)

Cuarta puerta al mismo normalizador. La única pieza nueva es el extractor;
resolver productos, carrito, corrección, perfil e historial se reutilizan tal cual.

| Archivo | Rol |
|---|---|
| `lib/evidencia.ts` | **Contrato** `ExtractorDeEvidencia`. No nombra ningún proveedor. |
| `lib/extractor-claude.ts` | Implementación multimodal. **Solo servidor.** |
| `lib/extractor-contrato.mjs` | Prompt + esquema, compartidos con el medidor. |
| `scripts/comparar_extractores.mjs` | Instrumento para elegir modelo con datos. |
| `lib/extractor.ts` | Dispatcher de proveedor (`EXTRACTOR_PROVIDER`), con degradación. |
| `lib/extractor-muestra.ts` | **El FakeWong de la evidencia**: sin red, sin costo, determinista. |
| `app/api/importar-captura/route.ts` | Endpoint. Node runtime. Nunca devuelve el error crudo. |
| `app/RevisionCaptura.tsx` | Pantalla de revisión: quitar y **corregir** antes de comprar. |
| `data/capturas-prueba/verdad.json` | Verdad de referencia: 24 líneas transcritas a mano. |

Sin credencial configurada el sistema usa el extractor de muestra en vez de
romperse — la misma degradación elegante que ya aplicamos con Wong. Eso permite
demostrar y probar el flujo entero **sin gastar un token**.

**⭐ H7 confirmada con datos reales (2026-07-26).** El flujo completo, contra el
catálogo real de Wong, resolvió **6 de 6 productos correctamente** — incluidos
cinco con el nombre truncado por la app:

| Lo que se leyó de la captura | Lo que Wong devolvió |
|---|---|
| `Yogurt Laive Griego O` | Yogurt Laive Griego Original Endulzado 800g ✅ |
| `Lomos de Atún en Agua y Sal Campo` | Lomos de Atún en Agua y Sal Campomar 150g ✅ |
| `Trucha Desh` | Trucha Deshuesada Corte Mariposa x kg ✅ |
| `Galletas con Chips de Cacao Sin A` | Galletas con Chips de Cacao Sin Azúcar En Línea 120g ✅ |
| `Queso Edam Laive` | Queso Edam Laive x kg ✅ |

Los cinco coinciden con la boleta real de esa compra. **Contrasta brutalmente con
buscar ingredientes genéricos**, donde `leche` devuelve chocolates y `huevos` un
cortador de huevos. La conclusión práctica: **buscar un nombre de producto —
aunque venga incompleto— funciona muchísimo mejor que buscar una categoría.** La
truncadura de la app resultó ser mucho menos grave de lo que temíamos, porque la
búsqueda de VTEX tolera bien los prefijos.

Esto refuerza que el problema no es *encontrar* sino *elegir*, y sugiere que la
importación puede ser la entrada con mejor precisión de todas — al revés de lo
que habríamos apostado.

**Principio de diseño del extractor (decisión de la PO):** depende del
**significado** del contenido, **nunca de la posición visual**. El layout de Wong
va a cambiar; el prompt no nombra ninguna columna, orden de campos ni elemento
concreto de interfaz como criterio. Las tres capturas sirven para *validar*, no
para *diseñar*.

**Hallazgos de las capturas reales, antes de gastar un token:**
1. **La app trunca los nombres.** 7 de 8 productos de una captura llegan cortados
   (*"Trucha Desh…"*, *"Queso Philadel…"*). La evidencia es **lossy en origen**:
   ningún modelo puede leer lo que no está. Por eso el extractor tiene prohibido
   completar un nombre truncado, y por eso `textoOriginal` es obligatorio.
2. **Los precios de la captura no son fiables.** Papa amarilla 1 kg: S/ 89,90 en
   la app contra S/ 9,00 en la boleta de esa misma compra. Confirma la decisión
   de ignorar los precios de la evidencia y pedírselos siempre a Wong.
3. La comparación entre modelos exige fijar `thinking` explícitamente: Opus lo
   omite por defecto y Sonnet lo activa. Sin eso mediríamos dos configuraciones
   distintas y llamaríamos a eso "diferencia entre modelos".

### 💰 Cantidades y montos explicables (2026-08-01)

**Principio de producto:** *todo monto debe ser explicable por el propio
producto*. El usuario nunca debería preguntarse de dónde salió un precio.
**Regla dura que se deriva: un producto solo suma al total si conocemos su
cantidad.** Preferimos un carrito incompleto y honesto a uno completo e inventado.

**Empezó como un problema de confianza y resultó ser un error de cálculo.**
VTEX devuelve, para un producto al peso:
- `Price` = precio **por kilo**, no de la pieza (confirmado contra una boleta
  real: trucha `1,582 KG × 31.50`, y la API devuelve hoy exactamente 31.50);
- `unitMultiplier` = **cantidad mínima de compra** (queso de 100 en 100 g,
  trucha de 400 en 400), **no** la presentación.

Pintábamos `unitMultiplier` como presentación y `Price` como el precio de esa
presentación: *"0.1 kg — S/ 49.90"*. Cada número correcto, la pareja mentira.
**El carrito importado marcaba S/ 128,30 cuando lo confirmable eran S/ 44,50.**

Qué cambió:
- `ProductoWong` distingue `precio` (por unidad de venta), `unidadVenta` y
  `cantidadMinima`. `presentacion` vuelve a ser solo para envasados.
- `ItemCarrito` lleva `cantidad` (y `cantidadPedida`/`unidadPedida` en crudo,
  porque al cambiar de producto puede cambiar la unidad de venta).
- La cantidad se decide por prioridad: respuesta del usuario → evidencia (solo
  si habla la misma unidad) → perfil → **pendiente**.
- La tarjeta muestra la multiplicación, nunca solo el resultado:
  `1,6 kg × S/ 31.50/kg` → **S/ 50.40**.
- El pie dice **"Subtotal confirmado"** y, aparte, **"N productos pendientes"**.

**La primera pregunta proactiva del producto.** Cuando falta la cantidad de un
pesable, la tarjeta pregunta *"¿Cuánto compras normalmente?"* con opciones que
son **múltiplos reales del mínimo** de ese producto (trucha: 400 g / 800 g / 2 kg;
queso: 100 g / 200 g / 500 g / 1 kg) — así no hay nada que redondear a espaldas
del usuario. La respuesta se guarda en `cantidadHabitual` y **no se vuelve a
preguntar**; además cuenta como *pregunta evitada*, que antes no se contabilizaba.

**Deuda que NO se contrajo, a propósito:** ni conversiones de unidades, ni
paquetes, ni equivalencias, ni cantidades "sugeridas". Si no lo sabemos, no lo
inventamos.

**Verificado con Wong real:** `500 g × S/ 49.90/kg = S/ 24.95` al céntimo; el
subtotal sube solo cuando se confirma; a la segunda búsqueda del mismo producto
ya no pregunta y `preguntasEvitadas` sube a 1.

### 🎨 Pasada de UX previa a las entrevistas (2026-08-01)

Cinco cambios, ninguna funcionalidad nueva. La tarjeta ahora responde las cuatro
preguntas sin que el usuario interprete nada.

1. **🚪 Salida abierta.** "Otra cantidad…" abre un campo libre (en gramos, que es
   como habla la gente en el súper). Verificado: 1200 g → `1,2 kg × S/ 31.50/kg
   = S/ 37.80`, y el perfil guarda **1.2**, no un 0,8 forzado. Sin esto, una
   familia que compra 1,2 kg tenía que enseñarnos un dato falso.
2. **Grado de confianza, no origen técnico.** Tres estados: *"Pendiente de
   confirmar"* · *"Lo acabas de confirmar"* · *"Basado en tu compra anterior"*.
   Los productos por pieza no llevan etiqueta: 1 unidad no necesita explicación.
3. **El cálculo sube en la jerarquía** — justo debajo del nombre, a 13 px, antes
   que la marca. Era la pieza que construye confianza y estaba en el penúltimo lugar.
4. **Fila completa para pesables y pendientes** (`gridColumn: 1 / -1`, imagen a
   la izquierda). En una celda de 165 px la pregunta parecía un formulario
   comprimido; el problema no era el texto, era el ancho.
5. **"Total" cuando no queda nada pendiente** — "Subtotal confirmado" con cero
   pendientes sonaba a trabajo a medias.

Añadido: *"Lo recordaré para tus próximas compras."* bajo la pregunta. El
producto no promete memoria en abstracto — la anuncia y luego la demuestra.

**`para {ingrediente}` ahora es condicional**, en vez de estar siempre o nunca:
se muestra **solo cuando lo que pidió el usuario NO se reconoce en el nombre del
producto**. Bajo "Pollo Fresco Entero" es ruido; bajo "Ostras Vivas" es la señal
exacta que necesitamos ver en las entrevistas. Ruido fuera, señal dentro.

### 🔎 Sufijo de venta en la búsqueda — arreglado con matiz (2026-08-01)

El experimento decía que quitar `x kg` / `x un` valía 8 puntos. **Quitarlo
siempre resultó ser una regresión**, y la medición lo destapó:

| Consulta | Con sufijo | Sin sufijo |
|---|---|---|
| `Pepinillo x un` | Ostras Vivas ❌ | **Pepinillo x un** ✅ |
| `Mango Kent Wong x kg` | **Mango Edward Wong x kg** ✅ | Helado Premium Mango ❌ |

Con nombres cortos el sufijo **estorba**; con nombres largos **ayuda** (empuja
hacia el producto fresco). No hay regla fija buena, así que no se inventó una:
`buscarMejor()` consulta **las dos formas en paralelo** y se queda con el
resultado cuyo nombre contiene más palabras de lo que pidió el usuario,
desempatando por unidad de venta. **En empate gana el original**: no se cambia
nada sin una razón medible.

Verificado sobre los 10 términos con sufijo de las capturas reales: Pepinillo
arreglado, Mango sin regresión, el resto igual. `Maracuyá` sigue devolviendo
*Kombucha Veda Maracuyá* — Wong no parece tener la fruta suelta bien posicionada;
no se arregla manipulando el término.

### 🧪 Benchmark modelo × estrategia — cerrado, matching congelado (2026-08-01)

Referencia operativa. El caso de estudio completo (metodología, tablas, patrones
de error) queda fuera de este repo — es material de portafolio, no memoria de
desarrollo — y vive en `data/comparacion_extractores.md` + `.json` si hace falta
reabrirlo.

**Decisión: `claude-sonnet-5` + estrategia de prompt `completar`.** Empataba en
precisión con Opus 4.8 a 2,5× menos costo (criterio de la PO: sin diferencia
significativa, gana el más barato). **Es el default real en código**
(`MODELO_POR_DEFECTO` / `ESTRATEGIA_POR_DEFECTO` en `lib/extractor-claude.ts`,
overridable por `EXTRACTOR_MODELO` / `EXTRACTOR_ESTRATEGIA`) — en una revisión
de cierre de sprint se encontró que el código seguía apuntando a Opus + literal
por defecto; quedó corregido antes de este commit. Consecuencia de código ya
aplicada: el pipeline de búsqueda prueba el término con y sin sufijo de venta
(`x kg` / `x un`) y se queda con el que mejor puntúa contra Wong — ver
`buscarMejor()` en `lib/cart.ts` (§ Sufijo de venta arriba).

**No se sigue optimizando matching por ahora** (decisión de la PO). Lo que queda
pendiente de esta línea, si se retoma: la fila sin nombre visible en la captura
sigue siendo irrecuperable, y la métrica automática del script sobreestima
(confunde productos de la misma familia semántica) — cualquier cifra de precisión
citada de memoria debe revalidarse a mano antes de reusarse.

### 🔬 `DEBUG_MATCHING` — herramienta de investigación, no de producto (2026-08-01)

Con `DEBUG_MATCHING=1` en el entorno del servidor, cada `Carrito` devuelto por
`/api/chat` incluye `trazas: TrazaMatching[]` (uno por producto pedido): consulta
original, consulta normalizada, cada intento de búsqueda con su estrategia y
score, resultado elegido y motivo en texto. Vive en `lib/cart.ts`.

Diseño deliberado:
- **Coste cero cuando está apagada** — la traza ni se crea si la variable no
  está en `"1"`; `armarCarrito` sigue haciendo exactamente el mismo trabajo.
- **No puede alterar el matching que observa** — la traza es un parámetro
  opcional que solo se le *anota*; ninguna decisión de `buscarMejor` /
  `buscarConAlternativa` la consulta.
- **Nunca se pinta en la interfaz** — la UI normal (`app/page.tsx`) ignora el
  campo `trazas` porque no está en su tipo local; solo es visible leyendo el
  JSON crudo de la API. Uso previsto: depurar entrevistas y casos reales
  (`curl` al endpoint con la variable activa), no telemetría de producción.

### Lo que NO existe todavía

- ❌ Derivar el perfil del historial (reproyección). Aplazado a conciencia.
- ❌ Preguntar proactivamente ante ambigüedad (journey de "leche" con opciones).
- ❌ Aprendizaje de frecuencia de compra (dimensión 5, declarada pero sin lógica).
- ❌ Pantalla de perfil editable (hoy solo se ve, no se edita).
- ❌ Techo de preguntas por sesión (no hace falta aún: no preguntamos).
- ❌ Listas recurrentes ("mi lista del domingo").
- ❌ Persistencia de cualquier tipo por usuario. No hay usuarios.
- ❌ Foto y nota de voz (anunciados como "pronto" en la UI).
- ❌ Tests, CI.
- ❌ La medición del ciclo 4 **corrida y etiquetada** (falta `data/medicion_c4_raw.json`).

### Deuda técnica conocida (no urgente)

- `playwright` sigue en `package.json` aunque se descartó el scraping.
- `/api/data` escribe al filesystem: no sobrevive un deploy serverless.
- En modo real se toma `data[0]` de VTEX sin ningún filtro de clase de producto.

---

## 3. Hipótesis abiertas

### El riesgo del proyecto se movió (2026-07-26)

```
ANTES   "¿Podremos conectarnos a Wong?"
        → Respondido: sí. Riesgo eliminado.

AHORA   "¿Podemos construir un motor que entienda cómo compra una familia
         mejor que Wong?"
```

Es un riesgo mucho mejor: el primero dependía de un tercero y podía matar el
proyecto de un día para otro. El segundo depende **solo de nosotros**, se ataca
por partes y, si sale bien, es precisamente lo que nadie puede copiar.


| # | Hipótesis | Estado |
|---|---|---|
| **H1** | Una persona prefiere pedir su compra en lenguaje natural antes que armar la lista a mano. | Sin validar con usuario real. Es la hipótesis fundacional. |
| **H2** | El matching de Wong (`data[0]` crudo) falla lo bastante como para romper la confianza. | ✅ **Confirmada** por el hito técnico. Falla en los básicos (`leche`→chocolates, `huevos`→utensilio). Cerrada. |
| **H7** | **El producto correcto casi siempre ya está en el Top-N que traemos; el problema es elegirlo.** | Nueva y muy prometedora: 4 de 6 candidatos de `arroz` eran Costeño real. Es la hipótesis que abarata todo el roadmap. |
| **H3** | La compra recurrente ("mi lista del domingo") es el principal motor de retención. | Vigente. Ahora se entiende como **consecuencia** del perfil, no como feature aparte. |
| **H4** | El sistema puede aprender las preferencias de la familia con reglas simples, sin IA. | **Hipótesis central del producto.** Ver detalle abajo. |
| **H5** | Preguntar solo cuando no sabemos —y nunca dos veces lo mismo— se percibe como servicio, no como fricción. | Riesgo de UX de H4. Se valida junto con ella. |
| **H6** | **El perfil de compra es el activo defendible: a más historial, más difícil cambiarse a otro producto.** | Nueva. Es la apuesta de negocio. Solo se valida con retención en el tiempo. |

### H4 en detalle — el motor de preferencias

**Problema:** ingredientes ambiguos (`leche`, `pan`, `arroz`, `aceite`, `queso`,
`huevos`, `detergente`, `papel higiénico`) tienen decenas de SKUs válidos. El
"mejor" según el catálogo casi nunca es el que esa familia compra siempre.

**Qué debe aprender el sistema:**

- **marca preferida** — Leche → Gloria
- **sensibilidad al precio** — siempre la más barata / marca fija / sin preferencia
- **formato habitual** — 1 L, 2 L, 5 kg, six-pack…
- **sustituciones aceptadas** — si no hay Gloria, ¿Laive sí o no?
- **frecuencia de compra** — leche semanal, detergente mensual, arroz cada 6 semanas

**El principio rector:**

> El objetivo **no** es preguntar siempre.
> El objetivo es preguntar **solo cuando todavía no conoce la respuesta**.
> Cada interacción hace el siguiente supermercado más rápido y más personal.

**Journey de referencia:**

```
1ª compra   usuario: "leche"
            SuperCarrito: ¿Tienes alguna preferencia?
                          [Gloria] [Laive] [Florida] [Cualquiera, la más barata]
            usuario: "Gloria"
            → guarda:  leche → marca preferida = Gloria

2ª compra   usuario: "leche"
            → NO pregunta. Pone Gloria.

Si cambia   usuario reemplaza Gloria por Laive
            → aprende.

A los meses  el perfil ya no es "compra leche", es:
             Leche → Gloria · Huevos → el más barato · Pan → Bimbo
             Queso → Bonlé · Yogurt → Gloria · Aceite → Primor
             Arroz → Costeño · Detergente → Ariel · Papel higiénico → Suavel

Y entonces  usuario: "mi lista del domingo"
            → SuperCarrito ya sabe muchísimo ANTES de buscar en Wong.
```

**Sin IA. Empieza con reglas muy simples:**

```
Si el usuario reemplaza una marca      →  preguntar  →  guardar preferencia
Si compra el mismo SKU tres veces      →  dejar de preguntar
```

Eso solo ya produce muchísimo valor. La IA, si aparece, aparece después y por
necesidad demostrada.

---

### 🔬 Insights de investigación

> **Esto NO son decisiones de producto.** Es evidencia cruda de usuarios reales,
> registrada para no perderla. Nada de aquí modifica el roadmap hasta que esté
> validado. Cada insight lleva su tamaño de muestra: trátalo en consecuencia.

#### I-1 · "Quiero pegar una captura del carrito de Wong" · **n = 1** ⚠️

**Fecha:** 2026-07-26 · **Estado:** sin validar, requiere más entrevistas.

La primera persona entrevistada **no pidió OCR, ni IA, ni mejores
recomendaciones**. Dijo espontáneamente que quería pegar una captura de su carrito
de Wong.

**Lectura del equipo** (interpretación, no hecho):
- La fricción principal quizá no sea *escribir mejor*, sino **no tener que
  reconstruir una compra que ya existe**.
- El usuario propuso una **solución**, no describió un problema. "Captura" es su
  forma de decir *"ya hice este trabajo una vez"*. El trabajo real puede admitir
  caminos mucho más baratos que OCR: **pegar texto** primero; ver si Wong ofrece
  historial de pedidos después (casi seguro tras autenticación, que no haremos).
  OCR sería el paso más caro del proyecto: exige evidencia, no entusiasmo.
- Si se confirma, valida **H3 (compra recurrente)** desde una dirección que no
  diseñamos, y ataca el **arranque en frío**: un carrito real son decenas de
  preferencias de golpe (marcas, formatos, cantidades).
- Matiz importante: el chip "📷 Foto de tu lista · pronto" quedó validado **por la
  razón equivocada**. Lo pensamos para listas *manuscritas*; el usuario pidió una
  captura de un carrito *digital*. Son problemas distintos, y el segundo es mucho
  más fácil: texto limpio, marcas, formatos y precios que apuntan al catálogo.

**Lo que NO concluimos todavía:** que haya que construir importación, ni que
cambie el orden de las entradas, ni que el menú sobre. Es una persona.

#### 💡 O-1 · La boleta PDF de Wong ya trae texto legible por máquina

**Fecha:** 2026-07-26 · **Estado:** oportunidad documentada, **fuera del alcance
del ciclo actual** (decisión de la PO).

Al revisar la boleta electrónica de una compra real, resultó ser un PDF con
**texto extraíble, no una imagen**. Se leyó con ~20 líneas de Python y cero IA:
37 artículos con código de barras, peso, precio unitario y precio final.

Por qué importa:
- Cumple la **misma propuesta de valor** que la captura —*reutilizar una compra
  que ya existe*— con mucha menos complejidad y **costo de extracción cero**.
- El dato es de mejor calidad que el de la captura: **nombres completos** (la app
  los trunca) y **precios reales** (los de la captura no son fiables — ver abajo).
- Encaja con el principio del proyecto: *API pública > scraping · JSON > BD ·
  configuración > IA*. Es el camino barato que hay que mirar antes que el caro.

Limitaciones conocidas, por las que **no** sustituye a la captura:
- Exige que la familia **encuentre y descargue** su boleta. Una captura se toma
  en dos segundos; una boleta hay que ir a buscarla al correo o a la web.
- Los nombres de la boleta vienen en jerga de caja (`PECH ALA POLL KG`,
  `YOG. GR ORIG 115`), no en lenguaje de catálogo. Buscarlos en Wong es un
  problema distinto —y quizá peor— que buscar el nombre de la app.
- Es una compra **cerrada**, no un carrito en curso.

**Decisión de la PO:** se documenta como oportunidad; **no se cambia el alcance
del ciclo**. Si mañana la captura resulta cara o imprecisa, este es el plan B —
y ya sabemos que funciona técnicamente.

#### Recolección de artefactos — aprobada (2026-07-26)

Durante las próximas entrevistas se recopilan, **con consentimiento explícito de
cada persona**, listas reales y capturas de compras.

- **No** porque vayamos a construir OCR de inmediato.
- Sí porque son el insumo para **diseñar y validar el parser** más adelante, y
  para evaluarlo sin volver a molestar a nadie.
- Mismo argumento que usamos para el historial: **es gratis recogerlo ahora e
  imposible de recuperar después.**

**Método** (corrección de Growth): no preguntar *en qué formato* quieren traer su
compra — la gente responde con soluciones. Pedir que **muestren** cómo lo harían,
con su teléfono en la mano. La pregunta que decide el próximo ciclo no es "¿cómo
escriben su lista?" sino **"¿de dónde sale su compra semanal?"**.

---

## 4. Decisiones importantes (tomadas, no re-litigar)

**Producto**

- SuperCarrito es un **copiloto de supermercado**, no un conversor de recetas.
- Toda entrada pasa por **un único normalizador**. Nada de flujos paralelos.
- Optimizamos por **preferencias de la familia**, no por relevancia de catálogo.
- Éxito = *el producto que esta familia esperaba*, no *el producto correcto*.
- **El activo del producto es el perfil de compra familiar, no el matching.**
  El matching es el comportamiento por defecto mientras el perfil está vacío.
- **El historial es hecho; el perfil es opinión derivada.** Se guardan los hechos
  desde el primer día, aunque aún no sepamos interpretarlos.
- **La estrategia de compra es por categoría, no por usuario.** La misma familia
  es "siempre Gloria" en leche y "el más barato" en huevos.
- **Nunca preguntes algo que el usuario ya dijo.** Si escribe "Leche Gloria 1L",
  ya conocemos marca y formato.
- **Lo implícito nunca pisa a lo explícito.** Lo que el usuario escribe *ahora*
  es la máxima autoridad; el perfil es solo lo que recordamos de antes.
- **La integración con Wong es un hito técnico, no un ciclo de producto.** No se
  renumera el roadmap por ella.
- **El producto es una sola tarea: extraer la intención de una evidencia que el
  usuario ya tiene.** "Escuchar" e "Importar" no son iniciativas distintas.
- **Los insights de investigación no mueven el roadmap** hasta estar validados, y
  se registran con su tamaño de muestra (§3).
- **Todo monto debe ser explicable por el propio producto.** El usuario nunca
  hace cuentas mentales: ve la multiplicación, no solo el resultado.
- **Un producto solo suma al total si conocemos su cantidad.** Nada de estimar.
- **Nunca ajustamos una cantidad en silencio.** Las opciones que ofrecemos son
  múltiplos reales del mínimo de venta.
- 🚪 **Toda pregunta cerrada debe tener siempre una salida abierta.** Da igual si
  son gramos, litros, paquetes o unidades: si las opciones que ofrecemos no
  incluyen la respuesta real de la familia, la obligamos a enseñarnos un dato
  falso — y ese dato se queda en el perfil para siempre. **Nunca debemos obligar
  a una familia a enseñarnos algo incorrecto.** Este principio protege el activo
  más importante del producto.
- 🛡️ **La interfaz comunica el grado de confianza, no el origen técnico.** No
  "de tu captura" ni "del perfil", sino *"Basado en tu compra anterior"*, *"Lo
  acabas de confirmar"*, *"Pendiente de confirmar"*. El objetivo no es explicar
  el sistema: es transmitir confianza.
- **La pantalla de revisión confirma y quita; corregir es secundario** — y se
  mide, para saber si esa edición merece existir.
- **El extractor está desacoplado del proveedor** (`ExtractorDeEvidencia`). El
  resto del sistema no conoce Anthropic, igual que no conoce a Wong.
- **El extractor lee significado, no posición.** Se valida con capturas reales,
  pero no se diseña sobre ellas: el layout cambiará.
- **La API key vive solo en el servidor**, como variable de entorno. Nunca en el
  navegador, nunca en un archivo del repositorio.
- **El modelo se elige con datos** (precisión, tiempo, costo), no por su nombre.
- **Las capturas y boletas reales no se versionan** — llevan datos personales.
  Solo se versiona la transcripción anónima que sirve de verdad de referencia.
- Usar un modelo multimodal **no contradice** *"configuración antes que IA"*: la
  IA no resuelve aquí un problema de negocio, evita construir un parser frágil
  cuyo mantenimiento no aporta ventaja competitiva (criterio de la PO).
- Nombres de archivos y clases **no se renombran todavía** (`preferencias.ts`,
  `Preferencia`) hasta que el modelo conceptual se estabilice.
- **La persistencia del perfil es camino crítico**, no detalle de implementación.
- **Cada corrección del usuario se captura como aprendizaje**, no se descarta.
- La compra recurrente es **consecuencia** del perfil (vía frecuencia de compra),
  no una feature independiente. Sigue sin implementarse.
- El filtro de la sección 1 puede cancelar cualquier desarrollo.

**De experiencia** *(consolidados al cerrar la fase conceptual, 2026-08-01. Salieron
del sprint de Product Design y la PO los considera suficientemente sólidos como
para no volver a discutirlos. Todo lo demás siguió en §H-D.)*

- 🚪 **El producto tiene cuatro puertas y un solo motor.** Lista → Menú → Recetas →
  Imagen, en ese orden, una por sprint, cada una con entregable usable. No son
  cuatro productos: son cuatro formas de llegar al mismo sitio.
- 📥 **"Pega lo que sea. Yo me encargo."** No le pedimos a la familia que
  reconstruya una compra que ya existe. Atraviesa las cuatro puertas. Corolario
  operativo: **nunca existe un "eso aquí no"**.
- 🎯 **Una sola intención, no un solo gesto.** *(Reformulado por la PO el
  2026-08-01; sustituye a "una sola boca".)* Todas las entradas responden a la
  misma pregunta —**¿qué evidencia ya tienes?**— y por eso **la familia nunca
  clasifica su evidencia antes de entregárnosla**: no hay pestañas de Lista /
  Menú / Recetas / Imagen. Pero **puede entregarla con el gesto que le salga
  natural**: escribir, pegar, arrastrar una foto, soltar un enlace. Un gesto
  distinto no es una puerta distinta si desemboca en el mismo sitio.
- 📝 **La libreta nunca está esperando una lista. Está esperando una línea.**
  *(Promovido a principio por la PO, 2026-08-01.)* Nadie debe pensar *"hoy voy a
  hacer mi lista"* —eso es una tarea, y las tareas se posponen— sino *"déjame
  apuntar esto antes de que se me olvide"*. La lista aparece sola, como
  consecuencia. Consecuencias: el producto se adapta al ritmo de la familia, no al
  revés; la unidad de interacción es **la línea**, no la sesión; y ningún diseño
  puede sugerir que falta algo para estar completo.
- 🏠 **La libreta es el Home.** No es la primera pantalla: es el centro del
  producto. Ocupa casi toda la pantalla y **todo lo demás gira a su alrededor**,
  apareciendo solo cuando hace falta. El primer contacto con SuperCarrito es la
  **propia compra**, nunca una decisión sobre cómo empezar.
- ✍️ **El formato lo pone la familia, nunca nosotros.** Líneas, comas, guiones,
  párrafos, emojis, numeración, todo mezclado. El separador se detecta, no se
  declara. Si el usuario tiene que pensar *cómo* escribirlo, ya perdimos.
- 💾 **El trabajo del usuario no se pierde jamás.** Ni al recargar, ni al salir, ni
  en tres días. Una entrada a medias es sagrada.
- 🤍 **La personalidad nace de no juzgar.** Sin títulos que rellenar, sin botón de
  guardar, sin contadores de progreso, sin "te falta", sin regañar por repetir. Un
  sitio donde tirar pensamientos es un sitio **donde nada te evalúa**.
- 🛒 **"Hacer la compra" es un acto claramente identificable, y nunca un CTA.**
  Separamos escribir de comprar, pero comprar no desaparece: es el **único momento
  donde pedimos completitud**, y todo lo demás puede ser libre de exigencias porque
  existe. Está **siempre disponible y siempre discreto** —con menos peso visual que
  la propia libreta—: no es el objetivo de la pantalla, es la consecuencia natural
  de que la compra ya está lista. **La protagonista es siempre la compra que la
  familia está construyendo.**
- 🕊️ **Escribir de forma continuada es un derecho, no un deber.** La familia que
  entra una vez por semana, pega algo, compra y se va debe sentirse igual de
  natural que la que anota durante días. Ningún diseño puede obligar a un hábito.
- 📸 **La foto marca la frontera entre escribir y comprar.** En la libreta **no
  hay ni una imagen de producto**: poner una miniatura junto a *"leche"* obliga a
  la familia a validar una elección que todavía no ha tomado, y convierte anotar
  en comprar. En el carrito hay foto en **cada** línea: comprar online es visual,
  y la imagen responde en medio segundo lo que un nombre largo no responde nunca
  —*"¿es ese yogurt?"*—. Una sola regla dibuja toda la frontera del producto.
  (PO, 2026-08-02.)
- 🔢 **Las opciones son tres, ordenadas, y siempre con una salida abierta.** Nunca
  un catálogo. Orden fijo: **lo que ya compraste** → **el mismo producto en otro
  formato** → **otra marca**; cada una dice *en lápiz* por qué está ahí (*"marzo y
  abril"*, *"misma leche, otro formato"*). El orden **es** la recomendación: no
  hace falta un banner. Todo lo que venga en pack o al peso lleva **precio por
  unidad**; sin eso, comparar una mano de seis con un kilo suelto es mentira.
  Ante una línea vaga (*"galletas para el lonche"*) **no devolvemos la pregunta**
  —*"¿a qué te refieres?"* le devuelve el trabajo—: mostramos candidatas.
- 🚫 **Lo agotado se muestra, nunca se esconde ni se sustituye en silencio.** En
  gris, con sello, en su sitio. Si desaparece, la familia cree que **no la
  entendimos**; viéndolo, entiende que el problema es la tienda. Debajo, la
  alternativa diciendo **qué es lo que cambia** (el formato o la marca), y una
  tercera salida siempre: **dejarlo anotado** —no comprarlo hoy sin perderlo.

**Técnicas**

- Menús y recetas: **JSON estático** en `data/`, editables en `/editar`.
- Precios de Wong: **API pública de VTEX**. Playwright/DOM descartado por frágil.
- Solo Wong por ahora. Un proveedor a la vez.
- `lib/catalog.ts` es el contrato; el resto del sistema **nunca** sabe qué
  proveedor está activo.
- Degradación elegante siempre: si Wong falla, FakeWong. La experiencia no se rompe.
- Antes de una solución técnica, la más simple: **API pública > scraping ·
  JSON > BD · configuración > IA**.
- **Medir antes de optimizar.** El ciclo 4 construyó un termómetro, no un mejor matcher.

---

## 5. Roadmap — replanteado (2026-07-26)

> Roadmap rehecho por PRODUCT · ENGINEERING · QA · GROWTH tras elevar el perfil
> de compra familiar a activo principal. El acta de la reunión está en §6.

**El eje que ordena todo el roadmap:**

```
capturar señal  →  guardarla  →  usarla  →  no volver a preguntar
```

Un ciclo que no avanza por ese eje no está construyendo el activo.

### ~~Ciclo 5 — Corregir y recordar~~ ✅ CERRADO

Alcance final (ampliado por la PO): corregir + guardar + aplicar, con el perfil en
localStorage y el modelo independiente del almacenamiento. Ver §2.
→ *Pendiente de aprendizaje real: nadie fuera del equipo lo ha usado todavía.*

---

## 🎯 SPRINT EN CURSO — Diseñar las cuatro puertas de entrada (Product Design)

**Empezar aquí.** Abierto el 2026-08-01 como sprint de Research (*"Rediseñar el
Momento Cero"*) y **reconvertido el mismo día por la PO en sprint de Product
Design**. Ver el cambio de método abajo.

### 🔄 Cambio de método — la investigación ocurre a través del producto

Decisión de la PO, 2026-08-01. Ya no ampliamos el mapa del problema: hay evidencia
suficiente. A partir de ahora **investigamos diseñando y probando**:

```
hipótesis de experiencia → prototipo → familias reales → observar → iterar
```

Consecuencia para este documento: **ya no estamos descubriendo el problema, estamos
explorando soluciones.** Y las soluciones todavía tienen que sobrevivir a las
entrevistas. Por eso lo de este sprint se registra como **hipótesis de diseño**
(§H-D, abajo) y **no** como decisiones de §4. La distinción es deliberada:

| §4 Decisiones | §H-D Hipótesis de diseño |
|---|---|
| Consolidadas. No se re-litigan. | **En competencia entre sí.** |
| Salieron de construir y de la visión. | Salen de diseñar. Sin validar con usuario. |
| Cambiarlas es un evento. | Se espera que varias mueran. |

### La estructura: cuatro puertas, un solo motor

Decisión de la PO (esta sí es estructural). SuperCarrito tiene **cuatro puertas de
entrada**, ordenadas por frecuencia de uso, no por sofisticación:

| # | Puerta | Estado |
|---|---|---|
| 1 | **Lista** — la más importante | 🎨 en diseño |
| 2 | **Menú** | 🔜 |
| 3 | **Recetas** | 🔜 |
| 4 | **Imagen / evidencia existente** (captura, foto, PDF) | 🔜 (mucho trabajo técnico ya hecho, §2) |

- **No son cuatro productos: son cuatro formas de llegar al mismo sitio.** Todas
  desembocan en `normalizarIntencion()`, como manda §1.
- **Se diseñan en secuencia, una por sprint,** y cada sprint deja un entregable
  usable. No esperamos a tener "el Momento Cero" perfecto.
- Cada puerta se optimiza para el **comportamiento real de quien la usa**, pero
  todas comparten la misma filosofía (abajo).

### La filosofía que atraviesa las cuatro puertas

> **"No le pidas a la familia que reconstruya su compra.
> Acepta cualquier evidencia que ya exista."**
> Formulación de cara al usuario: **"Pega lo que sea. Yo me encargo."**

No es una puerta adicional: es lo que las cuatro tienen en común. Corolario
operativo: **nunca existe un "eso aquí no"**.

**Reglas del sprint:** no se escribe código; no se habla de matching, modelos ni
extracción (congelado, §2); no se diseñan componentes ni pantallas completas — se
diseñan **experiencias**.

**Mandato permanente de la PO (ampliado):** el equipo **no está obligado a proteger
el diseño actual**. Si aparece una experiencia claramente superior aunque contradiga
lo construido, hay que proponerla. Y si estamos optimizando el lugar equivocado,
hay que parar y decirlo.

**Insumos:** insight I-1 (§3, n=1), artefactos reales recolectados, oportunidad O-1.

---

## 🎨 H-D · Hipótesis de diseño (en competencia, sin validar)

> **Nada de esta sección es una decisión.** Son conceptos que compiten y que deben
> sobrevivir a familias reales. Al validarse suben a §4; al falsarse se tachan aquí.

> ✅ **Fase conceptual cerrada (2026-08-01).** HD-1, HD-3, HD-4, HD-5, HD-7 y HD-10
> se consideraron suficientemente sólidos y **subieron a §4 como principios de
> experiencia**. Se quedan aquí abajo por trazabilidad, marcados. Lo que sigue sin
> marcar es lo que todavía compite y se valida con usuarios.

### Conceptos de Momento Cero explorados (2026-08-01)

Tres conceptos radicalmente distintos, todos defendibles desde producto:

- **A · El buzón** — *"No me la cuentes, dámela."* Un solo espacio que acepta
  evidencia cruda y heterogénea. → **Adoptado no como concepto sino como
  filosofía transversal a las cuatro puertas** (arriba).
- **B · El recorrido** — *"¿Qué se te acabó?"* El producto enseña la despensa
  típica y la familia responde sí/no/ya tengo. Reconocer en vez de recordar.
  → Vive hoy dentro de la puerta Lista, en pequeño: como arranque para quien no
  tiene nada que pegar (HD-8).
- **C · La compra ya hecha** — el producto propone un carrito lleno y la familia
  **quita**. Convierte el Momento Cero en una máquina de correcciones. Ataca H3 y
  H6 de frente. → **Vivo, sin construir.** Riesgo propio serio: roza el principio
  *"un producto solo suma al total si conocemos su cantidad"*; solo es defendible
  si lo propuesto se ve como propuesta y **no suma al total hasta que se toca**.

### Puerta 1 — Lista · hipótesis de diseño

| # | Hipótesis de diseño | Estado |
|---|---|---|
| **HD-1** | **El formato lo pone la familia, nunca nosotros.** Aceptamos líneas, comas, guiones, párrafos, emojis, numeración y todo mezclado. El separador se detecta, no se declara. Si el usuario piensa *cómo* escribirlo, ya perdimos. | ⬆️ **Consolidada → §4.** |
| **HD-2** | **La caja no es una lista: es una libreta.** Un objeto vivo donde caen cosas durante días, no un formulario que se rellena de una vez. La unidad deja de ser *la lista* y pasa a ser *la línea*. | Vigente **como hipótesis**. La PO **no compromete la arquitectura** con ella todavía. |
| **HD-3** | **La libreta permanente es un derecho, no un deber.** La familia que entra una vez por semana, pega una captura, compra y se va debe sentirse igual de natural: usa la misma caja, su libreta vive tres segundos. | ⬆️ **Consolidada → §4.** Restricción de la PO sobre HD-2. |
| **HD-4** | **El trabajo nunca se pierde**, ni al recargar, ni al salir, ni en tres días. Una lista a medias es sagrada. | ⬆️ **Consolidada → §4.** |
| **HD-5** | **La personalidad nace de no juzgar.** Se abre ya escribiendo, sin título, sin "nueva lista", sin botón de guardar, sin contadores de progreso, sin "te falta". Un sitio donde tirar pensamientos es un sitio **donde nada te evalúa**. Si repite algo, no se le corrige: a lo sumo *"también el martes"*. | ⬆️ **Consolidada → §4.** |
| **HD-6** | **"Puedes volver" se diseña contra tres miedos:** *¿se habrá guardado?* (se ve su texto, esa es la prueba) · *¿tengo que terminarla?* (nada pide completitud) · *¿lo habré apuntado ya?* (nunca se regaña). Volver ideal = 2 segundos: abre, ve lo suyo con el cursor al final, escribe una línea, se va. | Fuerte. |
| **HD-7** | **Pegar es la acción principal, no escribir.** Escribir es el caso secundario —el de quien no tiene nada que pegar. Lo que hay que diseñar con obsesión es **el segundo posterior a pegar**: decimos lo que **sí** leímos (nunca lo que no), el ruido de WhatsApp **se atenúa, no se borra**, pegar dos veces **añade** y nunca sobrescribe, y pegar algo que no es una compra **no es un error**. | ⬆️ **La promesa consolidada → §4.** El diseño del segundo posterior a pegar sigue siendo hipótesis. |
| **HD-8** | **El primer producto es el que rompe el miedo al vacío**, y el problema no es el formato: es no tener nada en la cabeza todavía. Tres respuestas: de la semana 2 en adelante **la caja nunca está vacía**; en la semana 1 la mejor primera acción **es pegar** (HD-7); y para quien no tiene nada que pegar, la pregunta que arranca no es *"¿qué necesitas?"* sino *"¿qué se te acabó?"*. | Vigente. |
| **HD-9** | **La libreta y el carrito son objetos distintos, y el carrito nunca reescribe la libreta.** Libreta = pensamiento, permanente, orden suyo, sin precios, no exige nada. Carrito = decisiones, efímero, orden nuestro, montos explicables, exige confirmación. Si quita el detergente del carrito, la libreta sigue diciendo *detergente*: **la distancia entre lo que pensó y lo que compró es la señal más limpia que tenemos**. | **La decisión más importante en juego** (PO). A explorar. |
| **HD-10** | **"Hacer la compra" sigue existiendo como acto claramente identificable.** Separamos escribir de comprar, pero no eliminamos la frontera: es el **único momento del producto donde sí pedimos completitud**, y todo lo demás puede ser libre de exigencias precisamente porque ese momento existe. | ⬆️ **Consolidada → §4.** Restricción de la PO. |

### La libreta como Home — hipótesis derivadas (2026-08-01)

Al consolidar §4 *"la libreta es el Home"*, quedan tres hipótesis abiertas que el
prototipo debe poner delante de familias reales:

| # | Hipótesis de diseño | Cómo se falsa |
|---|---|---|
| **HD-12** | **La libreta como Home se entiende sin explicación.** La familia ve un sitio que es suyo y entiende que todo lo demás está a su servicio. | Si busca un menú, un botón de "empezar" o pregunta *"¿dónde va cada cosa?"*. |
| **HD-13** | **El paso del tiempo hace que la compra se sienta acompañada, no atrasada.** *"Esta compra vive contigo durante la semana."* Dos variantes opuestas a entrevista: **A · el tiempo como estructura** (marca de día al margen, ordena la lectura) · **B · el tiempo como susurro** (el texto queda limpio; solo al volver, un rastro discreto tipo *"lo último, ayer"*). Recomendación de partida: **B** — el tiempo va en el margen, nunca dentro del texto que escribió la familia. | Si ver *lun* junto a algo de hace cinco días transmite **retraso** o culpa en vez de compañía. Es el riesgo real y solo lo dirá una familia mirando la pantalla. |
| **HD-14** | **Los gestos sobre la libreta se descubren solos.** La familia entiende de forma natural que puede **escribir, pegar, arrastrar una foto o soltar un enlace directamente sobre la libreta**, sin buscar un botón de "añadir". | Si busca un botón de añadir, o si no se le ocurre arrastrar la captura que tiene en el móvil. **Decisión anticipada de la PO: si HD-14 falla, NO se cambia el Home — se cambia únicamente cómo enseñamos el gesto.** |

### ~~H10 · "El silencio produce listas más completas"~~ → retirada, reemplazada

Era una verdad disfrazada de hipótesis (corrección de la PO). El silencio no es un
valor: es la respuesta correcta **a un momento concreto**. En su lugar, el
**mapa de momentos de ayuda** — qué casilla merece ayuda lo dicen las entrevistas:

| Momento | Qué hace la persona | Ayuda |
|---|---|---|
| Escribiendo seguido | **recordando** (recorre la casa mentalmente) | Silencio total. Interrumpir borra recuerdos. |
| Pausa larga, mano fuera | terminó un bloque, no está pensando | Aquí **sí** cabe. Es el momento a probar. |
| Acaba de pegar | no recuerda: **espera** | Ayuda esperada. Callar se siente roto. |
| Vuelve al día siguiente | retoma | Silencio. Solo su texto. |

Dos reglas para cualquier ayuda que aparezca: **nunca ocupa el lugar del cursor** y
**nunca modifica su texto**.

### Cuándo corregimos · sugerimos · preguntamos (puerta Lista)

- **Corregimos** después de enviar, nunca durante, y siempre a la vista.
  `platano`→`plátano` sí; `leche`→`Leche Gloria 1L` **no es corregir, es suponer**,
  y se etiqueta *"pendiente de confirmar"*.
- **Sugerimos** solo después del primer carrito y solo con historial detrás. Sin
  historial no sugerimos nada: sería adivinar.
- **Preguntamos** solo cuando falta una cantidad **y** hace falta para que el monto
  sea honesto. Nunca por marca ni formato — eso se aprende observando. Siempre con
  salida abierta (§4).

### Qué aprendemos sin preguntar nada (puerta Lista)

Escribir es la puerta que más señal regala gratis: **especificidad** (marca y
formato escritos — hoy se tiran, es la deuda del ciclo 6) · **léxico de la casa**
(*"papel"*, *"gaseosa"*) · **el orden**, que revela el recorrido mental y es la
mejor pista para ordenar lo que devolvamos · **cómo llega** (teclea o pega, de una
vez o en cinco visitas) · **lo que corrige después**.

### Por qué esto gana a buscar dentro de Wong

La comparación **no se gana en tiempo, se gana en número de decisiones**. En Wong:
buscar + comparar + elegir + cantidad ≈ 4 decisiones × 25 productos ≈ **100
decisiones**, cada una con riesgo de *"no lo encuentro"*. Aquí: **un acto de
volcado, sin decisiones**, y confirmar solo lo poco que no sabemos. A la segunda
semana, con perfil, también eso desaparece.

### 🔭 HD-11 · El ciclo no empieza al abrir SuperCarrito

Reflexión de la PO (2026-08-01), anotada **sin diseñar todavía**:

> **El verdadero ciclo del producto probablemente empieza cuando termina la
> compra anterior, no cuando alguien abre la app.**

Hemos diseñado mucho **cómo entra** la información y casi nada **cómo sale**. Si la
libreta acaba siendo donde vive la compra semanal, la experiencia de **volver
después de comprar** es tan importante como la de empezar. La PO señala aquí una
oportunidad grande de diferenciación. No se diseña en este sprint.

### Preguntas abiertas del sprint (deliberadamente sin responder)

- **¿La libreta es de una persona o de una casa?** Decisión enorme (invitaciones,
  sincronización, permisos, conflictos, historial). **No se fija todavía**: primero
  la experiencia. Mientras tanto, cualquier decisión que asuma un solo autor es
  provisional.
- Al hacer la compra, ¿lo comprado **se queda marcado** en la libreta o **se
  archiva** por semanas?
- ¿La caja acepta imágenes desde ya —aunque la puerta 4 no esté diseñada— para que
  nunca haya un *"eso aquí no"*?

---

## 🎨 Diseño de la Puerta 1 — exploración (2026-08-01)

> **Exploración, no decisiones.** Wireframes de baja fidelidad producidos en el
> sprint de diseño. Se conservan porque reconstruirlos es caro. Ninguno está
> elegido; los tres finalistas son candidatos a prototipo, nada más.
>
> ⬆️ **Superado en parte (2026-08-02).** La PO cerró la exploración y eligió cuatro
> direcciones: **E3 · el carrito debajo** (estructura), **C1 · el eco** (ayudar sin
> empujar), **A2 · la última línea** (tratamiento visual) y **F2 · el sobre** (futura
> puerta, sin diseñar todavía). **Todo lo demás queda archivado como exploración.**
> El resultado en alta fidelidad está en `design/pantallas.html` y en
> *🎨 Sistema visual*.

### Estado 1 — Home = la libreta

```
┌─────────────────────────────────────────────┐
│  Tu compra                          ⌄       │
│ ┌─────────────────────────────────────────┐ │
│ │  leche gloria                           │ │
│ │  2 kg de pollo                          │ │
│ │  pan, huevos                            │ │
│ │  ▌                                      │ │  ← la libreta ocupa
│ │                                         │ │    casi toda la pantalla
│ └─────────────────────────────────────────┘ │
│   ✎ escribe   ⌘V pega   📷 foto   🔗 enlace │  ← gestos al margen,
│   ────────────────────────────────────────  │    nunca pestañas
│   12 cosas anotadas        hacer la compra →│  ← texto, no botón
└─────────────────────────────────────────────┘
```
*Pregunta que valida:* ¿entiende que este sitio es suyo y que todo lo demás está
a su servicio, o busca un menú / un botón de empezar?

**El mapa del sistema:** `LIBRETA` (permanente, suya, pensamiento, su orden, sin
precios, no exige nada) → *hacer la compra*, **única frontera** → `CARRITO`
(efímero, nuestro, decisiones, montos explicables, exige confirmar) → comprar →
**¿?** (HD-11, sin diseñar).

### Estado 2 — Volver al día siguiente

```
┌─────────────────────────────────────────────┐
│ │  leche gloria                           │ │
│ │  2 kg de pollo                          │ │
│ │  pan, huevos                            │ │
│ │                                         │ │  ← un hueco. nada más.
│ │  ▌                                      │ │  ← el cursor ya está aquí
│   3 cosas anotadas         hacer la compra →│  ← idéntico a ayer
└─────────────────────────────────────────────┘
```
*Pregunta que valida:* ¿siente que su compra le estuvo esperando, o que tiene una
tarea pendiente?

- **Qué cambia desde ayer: casi nada, y eso es el diseño.** Lo único: el cursor
  esperando al final.
- **Lo que hace que algo parezca abandonado no es el tiempo: es que el producto te
  lo recuerde.** *"Hace 1 día"*, *"sigues sin terminar"*, *"40% completo"*
  convierten una libreta en una tarea.
- **"Hacer la compra" no reaparece porque nunca se fue.** No crece, no cambia de
  color, no se anima. **Su inmutabilidad es el mensaje.**

**El tiempo — tres variantes.** A · *estructura* (marca de día al margen; riesgo:
transmite retraso) · B · *susurro* (*"lo último, ayer"*; riesgo: innecesario) ·
**C · el aire** (el hueco en blanco **es** el tiempo; nadie dice nada).
→ **La PO elige C** y quiere llevar **A vs C** a entrevistas: son las dos
filosofías opuestas — el tiempo como dato vs el tiempo como silencio.

**La anti-pantalla, para no construirla nunca:** *"👋 ¡Hola de nuevo! Tu lista
lleva 1 día parada · 3 productos · 40% completo · [CONTINUAR MI LISTA]"*. Cada
línea rompe un principio de §4, y es exactamente lo que se construye por defecto
si nadie lo impide.

**Pendiente de móvil real:** al volver, ¿cursor puesto **y** teclado abierto? Un
teclado que salta solo tapa media libreta justo cuando quiere ver lo que ya tiene.
Recomendación: cursor sí, teclado no.

### Las 16 propuestas — abanico completo

**Familia A · Minimalismo radical** — *el producto desaparece y queda la compra.*
- **A1 · El folio** — sin marcos ni barras; el texto flota, el cromo aparece solo
  al detenerse. Riesgo: parece una app rota.
- **A2 · La última línea** — lo escrito reposa (más tenue), la línea activa es lo
  único nítido. **No es un concepto, es un tratamiento**: se aplica encima de
  cualquier otro. Riesgo: atenuar lo suyo se puede leer como pérdida.
- **A3 · Un renglón** ⭐ — abre en modo captura: un solo renglón tipo Spotlight,
  apuntas y se cierra; la libreta está a un gesto pero no se enseña.
- **B1 · La libreta de la nevera** — papel, renglones tenues, sombra. *Un renglón
  vacío pide ser llenado; un área en blanco no.* Riesgo: el renglón puede pasar de
  invitación a casilla que hay que rellenar.
- **B2 · El aire** — el espacio en blanco como único lenguaje temporal. Riesgo: se
  lee como fallo de maquetación; a las seis semanas es un desierto.
- **B3 · Las manos de la casa** — marca mínima (· / ○) por autor, sin nombres ni
  avatares. Permite **sentir** el modelo colaborativo sin construirlo.
- **C1 · El eco** ⭐ — bajo la línea activa, en tenue, lo que esta familia suele
  comprar y hoy no ha anotado; tocar = añadir. **Su propio historial devuelto**,
  no sugerencia de catálogo.
- **C2 · El margen** — columna lateral con la interpretación de cada línea
  (`leche gloria │ Gloria 1 L`). Riesgo alto: interrumpe el recuerdo; no cabe en móvil.
- **C3 · El total que respira** — un total aproximado que crece al escribir.
  Riesgo **muy alto**: roza *"solo suma si conocemos la cantidad"*, y puede hacer
  que se deje de anotar para que no suba. **Descartado sin llevarlo a nadie.**
- **D1 · Las fichas** — cada línea como tarjeta con imagen. **Descartado**: una
  imagen es una afirmación, y si enseñamos la leche equivocada mentimos con más
  fuerza que con texto. Además destruye su orden.
- **D2 · El estante** — agrupado por zona del súper. Rompe *"su orden es dato"*.
  Vale la pena falsarlo: si el orden propio no importa, se abre mucho diseño.
- **D3 · El póster de la compra** — al comprar queda **un objeto** (fecha, total,
  iconos, *repetir esta compra*), no un vacío. Ataca HD-11. Es estado de salida.
- **E1 · Dos lugares** — libreta y carrito en pantallas separadas, transición
  explícita. Modelo mental limpio; la vuelta atrás debe ser perfecta.
- **E2 · El carrito al lado** — split con el carrito llenándose en vivo. Máxima
  confianza, **máxima interrupción**; no cabe en móvil.
- **E3 · El carrito debajo** ⭐ — un lugar, **dos alturas**: la libreta es la
  superficie y el carrito una hoja que se levanta. Nunca sales de tu libreta.
- **F1 · El portapapeles que se ofrece** — *"tienes algo copiado, ¿lo suelto
  aquí?"*, y si no lo tocas se va. Resuelve HD-14 sin enseñar el gesto. Debe verse
  siempre como oferta, nunca como lectura.
- **F2 · El sobre** — SuperCarrito en el menú *compartir* del móvil: la entrada
  ocurre **donde y cuando la evidencia existe**, fuera de la app. **La apuesta más
  grande del abanico:** si la compra nace fuera, el Home deja de ser el centro.

### Matriz comparativa

| Concepto | Confianza | Rapidez | Aprendizaje | Facilidad | Riesgo |
|---|:--:|:--:|:--:|:--:|:--:|
| A1 · El folio | ●●○ | ●●● | ●○○ | ●●○ | medio |
| **A2 · La última línea** | ●●○ | ●●● | ●○○ | ●●● | bajo |
| **A3 · Un renglón** | ●●○ | ●●●● | ●●○ | ●●● | medio |
| B1 · Libreta de la nevera | ●●● | ●●○ | ●○○ | ●●● | bajo |
| B2 · El aire | ●●○ | ●●● | ●○○ | ●●○ | bajo |
| B3 · Las manos de la casa | ●●○ | ●●○ | ●●●● | ●●○ | medio |
| **C1 · El eco** | ●●○ | ●●● | ●●●● | ●●● | medio |
| C2 · El margen | ●●●● | ●●○ | ●●○ | ●●○ | alto |
| C3 · El total que respira | ●○○ | ●●○ | ●●○ | ●●● | muy alto |
| D1 · Las fichas | ●○○ | ●○○ | ●○○ | ●●● | alto |
| D2 · El estante | ●●○ | ●●○ | ●○○ | ●●○ | alto |
| D3 · El póster | ●●● | — | ●●● | ●●● | medio |
| E1 · Dos lugares | ●●● | ●●○ | ●●○ | ●●● | bajo |
| E2 · El carrito al lado | ●●●● | ●○○ | ●●○ | ●●○ | alto |
| **E3 · El carrito debajo** | ●●● | ●●● | ●●○ | ●●● | bajo |
| F1 · Portapapeles ofrecido | ●●○ | ●●●● | ●●○ | ●●●● | medio |
| F2 · El sobre | ●●○ | ●●●● | ●●● | ●○○ | medio |

*Confianza = ¿creo lo que veo? · Rapidez = coste de anotar una línea · Aprendizaje
= señal para el perfil · Facilidad = ¿lo entiende sin explicación? · Riesgo =
probabilidad de romper un principio o la confianza.*

### Las tres finalistas (candidatas a prototipo, sin elegir)

```
  A3 · Un renglón          C1 · El eco              E3 · El carrito debajo
┌────────────────────┐  ┌────────────────────┐   ┌────────────────────┐
│                    │  │  leche gloria      │   │  leche gloria      │
│  ┌──────────────┐  │  │  2 kg de pollo     │   │  2 kg de pollo     │
│  │ ▌            │  │  │  ▌                 │   │  pan, huevos       │
│  └──────────────┘  │  │                    │   │  ▌                 │
│                    │  │  ⌁ papel higiénico │   │ ╭────────────────╮ │
│   ▲ 11 cosas       │  │  ⌁ arroz           │   │ │ 12 · S/ —      │ │
└────────────────────┘  └────────────────────┘   └─┴────────────────┴─┘
```

1. **A3 · Un renglón** — la única propuesta que traduce en interacción el principio
   *esperando una línea, no una lista*. Cinco anotaciones cortas dan **cinco veces
   más señal** que una sesión larga. **Contradice "la libreta es el Home", y por eso
   vale: es el único concepto capaz de falsar una decisión recién tomada.**
2. **C1 · El eco** — la mejor respuesta a la pregunta abierta de la PO (*cómo
   invitar sin empujar*), y la única que invita con algo que solo nosotros tenemos.
   Pone a prueba **H5** sin construir el motor entero.
3. **E3 · El carrito debajo** — resuelve HD-9 sin pagar su precio: dos objetos
   distintos que comparten **un lugar**, no una pantalla. El que mejor sobrevive
   en móvil.

**No finalistas que no deben perderse:** **A2** (tratamiento aplicable sobre
cualquiera de los tres) y **F2 · El sobre** (no se puede prototipar en papel, pero
**merece una pregunta directa en la próxima entrevista**).

---

## 🎨 Sistema visual — aprobado por la PO (2026-08-02)

> **Esto sí son decisiones.** La PO aprobó el look and feel completo tras la v2:
> *"Increíble. Me encanta."* Las 21 pantallas viven en **`design/pantallas.html`**
> (un solo archivo, se abre en el navegador). Es la referencia visual del
> prototipo: si el código y este documento discrepan, gana el archivo.

### La regla que gobierna cada pantalla

**La familia escribe en tinta; SuperCarrito habla en lápiz.** Lo escrito por la
familia va en tinta azul, peso 500, 17 px. Lo que dice el producto va en lápiz
gris-verde, peso 400, 12,5 px. **Misma tipografía para ambos** —la diferencia la
hacen color y peso, no la familia tipográfica—, de forma que el producto nunca
puede fingir ser ella y nunca hay duda de quién dijo qué.

### Color

| Token | Hex (claro) | Para qué |
|---|---|---|
| Papel | `#F5F3ED` | Fondo. Hueso ligeramente frío, no crema nostálgica. |
| Tinta | `#223354` | **Todo lo que escribe la familia.** |
| Lápiz | `#7F8A80` | **Todo lo que dice SuperCarrito.** |
| Pino | `#2E5D4B` | Dinero, confirmar, botón lleno. Nunca decoración. |
| Papaya | `#E0864B` | El guiño: *"más barato"*, foco de teclado. Aparece poco. |
| Ladrillo | `#A8503C` | Agotado y error. **Dos veces en toda la app.** |

Tema oscuro con la misma jerarquía (grafito `#16191C`, pino claro `#84C4A6`).

### Tipografía · **sin serif** (decisión de la PO)

Una sola familia **redondeada del sistema** (`ui-rounded` → `SF Pro Rounded` →
`Segoe UI`), tracking negativo en tamaños grandes. Cifras **tabulares** en todo
lo que sea plata. Se descartó el serif por solemne: el producto puede permitirse
no ser tan serio.

### Botones · **se sienten como botones** (decisión de la PO)

- **Lleno** — pino, doble sombra, se hunde 1 px al tocar. La acción principal de
  cada pantalla. **Nunca hay dos.**
- **Fantasma** — blanco, borde de 1 px, sombra mínima. La alternativa, y todo lo
  que vive en la libreta.
- Radio 13 px, alto mínimo 44 px. **Si algo se puede tocar, se ve tocable**: se
  acabaron los textos subrayados como acción.
- ⚠️ **Tensión resuelta con "hacer la compra" (nunca un CTA):** es un botón real
  y tocable, pero **fantasma, jamás verde**. Tocable sin gritar. El principio se
  mantiene; lo que cambia es que ya no es un texto suelto que hay que adivinar.

### Fotos de producto

Tile blanco, radio 12 px, borde 1 px. **46 px** en el carrito, **60 px** al
elegir. Fondo blanco siempre —el papel hueso detrás de un packshot lo ensucia—.
Dónde no van: **en la libreta**. En `design/pantallas.html` son dibujos de
relleno; en producción son las imágenes del catálogo de Wong.

### Profundidad, textura y movimiento

- **Una sola sombra** con peso en todo el producto: la del carrito al levantarse.
  Nada más flota; las tarjetas elevadas convierten una libreta en un panel de control.
- Renglón al 50 % de opacidad, desvanecido arriba y abajo. **Debe sentirse antes
  de verse**; si se nota, está mal.
- Levantar el carrito **320 ms**; aparecer un eco **180 ms solo de opacidad** —el
  texto de arriba nunca se mueve—; respirar mientras se buscan precios **2,6 s**,
  el ritmo de una exhalación y no el de un spinner. **Nada rebota, nada gira.**
- Los esqueletos de carga tienen **la forma final** (mismo alto, mismo hueco
  cuadrado) para que al llegar los datos no salte ni un píxel. Y ocurren **entre**
  las líneas ya escritas, nunca encima.

### Iconografía y tono

Trazo 1,5 px, puntas redondeadas. Sin emojis en la interfaz —pero los emojis
**pegados** por la familia se conservan tal cual: su desorden es suyo—. **Una
excepción aprobada**: el estado vacío dice *"todo comprado 🎉 por ahora"*. Un
emoji en toda la app, y el chiste está en el *"por ahora"*.

### Lo que nunca se construye

Badges con pendientes · rachas · barras de progreso de "lista completada" ·
ilustraciones de estado vacío · sustituciones automáticas al agotarse algo ·
fotos dentro de la libreta · un botón grande y de color que diga "HACER LA
COMPRA" · cualquier pantalla que aparezca **antes** de la libreta.

---

## 🪡 El diseño deja de ser exploración (2026-08-03)

**Un solo SuperCarrito.** El prototipo y la aplicación dejan de ser dos cosas.
`design/app.html` pasa a ser la **especificación visual oficial del MVP**: si el
código y ese documento discrepan, cambia el código.

### Cómo está construido ahora

`app/ui/` es el sistema, y cada pieza existe **una sola vez**:

`sistema.ts` (color · tipografía · renglón · tiempos) · `sistema.css` (keyframes,
papel, foco) · `Boton` · `Sello` · `Foto` · `Hoja` · `HojaCantidad` ·
`HojaOpciones` · `LineaCarrito` · `Libreta` (línea, compositor, puertas) ·
`Pantalla` (+ `Vacio`, `Seccion`) · `PantallaCalma` · `Aviso` · `Campo`.

`app/page.tsx` pasó de **1365 a ~980 líneas** y ya no contiene **ni un solo
color**: orquesta estado y reglas, nada más. Se borraron `RevisionCaptura.tsx`
(su papel es ahora la pantalla *Antes de comprar*) y dos componentes muertos.

### Decisiones de esta integración

- **Fuera la barra de pestañas.** Contradecía el sistema visual —*«una barra
  inferior convierte una libreta en una app»*—. Todo cuelga de la libreta: la
  compra hacia abajo, la casa detrás del monograma, y **siempre se vuelve con la
  misma flecha en la misma esquina**.
- **La pregunta de cantidad y las alternativas suben en hoja**, no en la tarjeta.
  Elegir comida es visual, y a 12 px cuatro arroces son cuatro filas idénticas.
- **`window.prompt` fuera.** La salida abierta de *«otra cantidad»* es ahora un
  campo real dentro de la hoja. Un diálogo del navegador es la señal más barata
  de que algo es un prototipo.
- **Lo pendiente vale un guion, nunca `S/ 0.00`.** Un cero al lado de su propia
  multiplicación es un monto que ya no se puede explicar.
- **Lo agotado se atenúa y lleva sello**, no se tacha ni se esconde.
- **La libreta persiste** (`lib/libreta.ts` + `repositorioLibreta`). Sin esto,
  *«volver una semana después»* no se puede enseñar en una entrevista. Al comprar
  la libreta no se vacía: se **resuelve**, y lo que no se compró se queda con su
  *«quedó de la semana pasada»* — sin fechas dentro del texto de la familia.
- **Wong real por defecto** (`lib/wong.ts`) y `netlify.toml` con el plugin de
  Next: que producción use datos reales deja de depender de que alguien recuerde
  poner una variable en un panel. La degradación a FakeWong ya existía.

### 🐞 Arreglado antes de enseñarlo

**Corregir una línea la borraba.** Al tocar una línea para editarla, vaciar el
campo para reescribirla —el gesto más normal del mundo— aplicaba `editar()` con
texto vacío, que equivale a `quitar()`: la línea desaparecía a media corrección y
lo que se escribía después caía sobre un id que ya no existía. Rompía §4 *«el
trabajo del usuario no se pierde jamás»* en el gesto más común de todos. Ahora el
texto vive en el estado de la edición y **solo se aplica al cerrar**.

### 🟡 Diferencias con el diseño, a propósito

- **Sin esqueleto de carga entre líneas.** Pegar es síncrono (no hay red) y la
  captura ocupa la pantalla de calma. No hay ningún momento donde ese esqueleto
  tenga sentido; dejarlo sería código muerto.
- **La libreta se resuelve comparando textos**, así que una línea cuyo texto no
  coincide con el ingrediente extraído (*«maracuyá para el jugo»* → `maracuyá`)
  sobrevive a la compra aunque sí se comprara. Falla del lado seguro —nunca borra
  de más—. Arreglarlo exige que el carrito devuelva el id de la línea de origen,
  y eso es tocar el modelo: **queda fuera a propósito**.
- **`/editar` solo se alcanza por URL.** No cuelga de la libreta ni del
  monograma: es trastienda, y *«cuenta y ayuda»* va lo más lejos posible.

---

## 🧊 Congelación para entrevistas — MVP demostrable (2026-08-02)

**Cierre de la fase de construcción.** A partir de este punto no se construye:
se observa. Decisión de la PO: *"congelar el estado actual y dejarlo listo para
desplegar"*. Cualquier cambio de código antes de las entrevistas necesita su
aprobación explícita.

### Lo verificado antes de congelar

Recorrido completo contra **datos reales de Wong** (`CATALOG_PROVIDER=wong`) y
contra el **extractor real de Claude**, no con mocks:

| Paso | Resultado |
|---|---|
| Escribir una lista | ✅ |
| Buscar productos reales de Wong | ✅ VTEX responde; precios reales |
| Importar una captura | ✅ 7 líneas leídas de una captura real, truncados marcados |
| Revisar productos | ✅ quitar / corregir antes de comprar |
| Confirmar cantidades | ✅ pesables preguntan; `800 g × S/ 21.90/kg = S/ 17.52` |
| Armar el carrito | ✅ |
| Montos explicables | ✅ toda cifra es `cantidad × precio` visible |
| Manejar agotados | ⚠️ código correcto, **camino inalcanzable** (ver riesgos) |
| Total correcto | ✅ `Subtotal confirmado` mientras algo esté pendiente; `Total` solo cuando no queda nada |

Build ✅ · typecheck ✅ · sin errores en consola ni en servidor · sin secretos
versionados · `.env.local` fuera de git y nunca en la historia · las tres
capturas reales y los crudos de medición siguen ignorados.

### 🔍 Mejoras de UX detectadas y NO implementadas

Documentadas por orden de daño en una entrevista. **Ninguna se toca antes de
mostrarlo a usuarios**: son justamente lo que las entrevistas deben confirmar o
desmentir.

1. **La relevancia de una palabra suelta es mala.** Con datos reales, `leche`
   devuelve *Crema de Leche Gloria 946 ml*; `arroz`, *Arroz Chaufa 500 g*;
   `pollo`, *Pollo Rostizado*. Tomamos el orden de VTEX tal cual y no lo
   reordenamos. Con términos específicos (`pechuga de pollo x kg`, `arroz
   costeño`) acierta. **No se arregla ahora**: reordenar es un motor de ranking,
   o sea un sprint. Es la primera pregunta que deben responder las entrevistas —
   ¿la familia corrige, se resigna, o se va?
2. **La categoría de VTEX se muestra cruda.** *"INGREDIENTES Y COMPLEMENTOS DE
   DECORACIÓN"* sobre una crema de leche. Es ruido, y además delata el error de
   emparejamiento antes que el nombre.
3. **`Prefiero otra (5)` no dice qué hay detrás.** El aprendizaje del perfil
   entero depende de que alguien pulse ese enlace, y hoy no promete nada.
4. **Un agotado mostraría `S/ 0.00`** junto a su propia multiplicación. El
   monto deja de ser explicable justo en la pantalla que sostiene la confianza.
   No es alcanzable hoy (ver riesgos), por eso queda documentado y no corregido.
5. **`/api/data` escribe en el filesystem.** En Netlify no persiste: editar
   menús funciona en local y se pierde en producción. Ya estaba anotado; sigue
   sin tocarse.

### ⚠️ Riesgos vivos para una entrevista

- **Los agotados no se pueden demostrar.** FakeWong no tiene ninguno (y su
  ranking los hunde 1000 puntos, así que jamás aparecen) y el buscador de Wong
  solo devuelve disponibles. El camino existe en el código y no se ha visto
  nunca funcionando. Si en una entrevista aparece uno de verdad, mostrará el
  `S/ 0.00` del punto 4.
- **Los pesables solo existen con Wong real.** El catálogo ficticio es todo por
  pieza, así que con `CATALOG_PROVIDER=fake` la pregunta de cantidad —una de las
  mejores piezas del producto— **no aparece nunca**.
- **Dependemos de dos servicios ajenos en vivo.** Wong (VTEX, sin contrato ni
  SLA) y la API de Claude. Wong degrada a FakeWong con elegancia; el extractor
  degrada a muestra. Ninguna de las dos degradaciones se le explica al usuario
  durante la entrevista.
- **El perfil vive en el navegador.** Otro dispositivo, otra pestaña en
  incógnito o borrar datos = familia nueva. Dos entrevistas seguidas en el mismo
  navegador comparten perfil: **hay que limpiarlo entre familias** o la segunda
  verá las preferencias de la primera.
- **La captura sale del país.** Se envía a la API de Claude. La pantalla lo
  dice; conviene decirlo también en voz alta antes de pedir una captura real.

### 🚫 Lo que NO se toca antes de mostrarlo

`lib/cart.ts` (normalizador único) · `lib/wong.ts` y `lib/wongvtex.ts`
(contrato y degradación) · la pantalla de revisión de captura · la pregunta de
cantidad y su salida abierta · la regla del total que no miente. Son
exactamente las piezas que las entrevistas tienen que poner a prueba: cambiarlas
antes invalida lo que aprendamos.

---

## 🚀 SIGUIENTE SPRINT — Diseño de la Puerta 1 · Lista

**Empezar aquí.** Abierto por la PO el 2026-08-01 al **cerrar la fase conceptual**.

> Dejamos de buscar mejores ideas. Ahora construimos la primera versión de la
> mejor experiencia posible y **aprendemos viéndola usar**.

**Ya no es un sprint de definición de producto. Es un sprint de diseño.**

**Entregable:** wireframes, flujos y un prototipo que se pueda **poner delante de
familias reales**. Con el mayor nivel de detalle posible.

**Base del prototipo (decidida por la PO, 2026-08-01):**
- **La libreta es el Home.** La pantalla de inicio actual con las tres formas de
  empezar (`app/page.tsx`) **desaparece del prototipo**. El primer contacto es la
  propia compra, no una decisión sobre cómo empezar.
- **Libreta y carrito son dos objetos distintos**, con "hacer la compra" como única
  frontera entre ellos.

**Orden de trabajo del sprint (fijado por la PO):**
1. ✅ **La Puerta 1 como sistema** — el mapa completo. Hecho: la libreta como Home,
   los gestos alrededor, "hacer la compra" sin protagonismo.
2. **Los estados**, uno a uno y cada uno con su wireframe. **Orden fijado por la
   PO** (el estado vacío ocurre una vez; volver ocurre toda la vida del producto):
   ✅ Home = la libreta · ✅ **volver al día siguiente** · ▶️ volver después de
   comprar · volver tras varias semanas · lista a medio construir · hacer la
   compra · **y al final** el estado completamente vacío.
3. **Los microflujos:** pegar un WhatsApp · pegar una captura · escribir una línea ·
   editar una línea · duplicados · volver después de tres días · hacer la compra.
4. **El prototipo navegable** para entrevistas — solo cuando el flujo completo
   tenga sentido.

**Reglas:**
- **Cada wireframe responde UNA sola pregunta.** Ninguna pantalla intenta resolver
  todo. Un wireframe existe porque queremos validar **una hipótesis concreta** con
  una familia; eso los obliga a ser extremadamente simples.
- **Se piensa visualmente.** Nada de documentos largos describiendo una pantalla:
  antes un dibujo imperfecto que dos mil palabras sobre una interfaz que todavía
  no hemos visto.
- **Toda idea de UX viene con wireframe de baja fidelidad, en el momento.** Regla
  permanente, también en `CLAUDE.md`. Nada de describir pantallas en prosa.
- Se parte de los **principios de experiencia de §4** (consolidados, no se
  re-litigan) y de las **hipótesis de §H-D** (que el prototipo debe poner a prueba).
- Cada hipótesis de diseño que entre en el prototipo tiene que llevar asociado
  **qué observaríamos para saber si es falsa**.

---

### Qué observar en las entrevistas (puerta Lista)

Si al ver la caja **escriben o buscan el móvil** · si el primer producto tarda o
sale solo · si escriben marcas espontáneamente (¿cuánta gente es Perfil A?) · si se
detienen a *"arreglar"* lo escrito antes de enviar (señal de que no dimos permiso
suficiente) · si al terminar dicen *"ah, y también…"* · si vuelven a entrar más de
una vez en la misma semana sin que se lo pidamos (falsa o confirma HD-2).

---

> ⏸ **Roadmap de desarrollo congelado (2026-07-26 → sigue vigente).** Los ciclos
> de abajo esperan al resultado del sprint de Momento Cero. Mientras tanto:
> **ningún cambio de arquitectura.** El producto ya tiene nivel suficiente para
> enseñarlo. El insight I-1 (§3) podría reordenarlos; todavía no lo hace.

### Ciclo 6 — **Escuchar** ⭐ siguiente

Aprender de lo que el usuario **ya expresó**, antes de diseñar ninguna pregunta
nueva. Hoy hacemos lo contrario: `leche laive` devuelve **Gloria** y `pan bimbo`
devuelve **Panadería Wong** — el sistema ignora activamente lo que le dijeron con
todas las letras. El Perfil A (el que escribe "Leche Gloria" y solo quiere dejar
de buscar producto por producto) hoy **no está mal servido: está traicionado**.

Alcance:
1. **Parsear la especificidad** — de `"leche gloria 1L"` a
   `{ingrediente: "leche", marca: "Gloria", formato: "1 L"}`. Sin IA: diccionario
   de marcas (que el propio perfil alimenta) + patrón de formatos.
2. **Aprendizaje implícito** — lo que escribe rellena las dimensiones y se guarda.
   Aplica la regla *"nunca preguntes algo que el usuario ya dijo"*.
3. **Arreglar la clave del perfil** — `clave()` normaliza la cadena entera, así
   que `"leche gloria"` y `"leche"` son claves **distintas**. En cuanto la gente
   escriba marcas, el perfil se llena de entradas basura que nunca se cruzan.
   Corrompe el activo en silencio; es el defecto más caro pendiente.
→ *Aprendizaje: ¿cuánta gente es Perfil A? Con parseo, su cifra de decisiones por
compra debería ser **cero desde la primera**.*

> **Preguntar proactivamente** (el journey de "leche" con opciones) queda
> **aplazado sin número**, condicionado a la prueba con usuario: si la gente
> corrige y escribe con especificidad, quizá no haga falta preguntar nunca.

### Ciclo 7 — El perfil visible

Una pantalla donde la familia **ve y edita su perfil**: "Leche → Gloria · Huevos →
el más barato · Pan → Bimbo". Hace el activo tangible para el usuario (y para
nosotros). También es el mejor instrumento de QA que podemos tener.
→ *Aprendizaje: H6. ¿Al ver su perfil el usuario siente que perdería algo si se va?*

### Ciclo 8 — Sustituciones y agotados

"No hay Gloria hoy: ¿Laive o lo dejamos?" → guardar la respuesta como regla de
sustitución. Es la dimensión 4 y el caso donde el producto se ve más inteligente.
→ *Aprendizaje: ¿la sustitución aprendida se percibe como confianza o como intrusión?*

### Ciclo 9 — Frecuencia y "mi lista del domingo" (H3)

Con historial de compras, inferir cada cuánto se compra qué y **proponer** la
lista recurrente. Ya no es una lista guardada: es una lista que el producto arma
porque conoce a la familia.
→ *Aprendizaje: H3, el motor de retención.*

### En paralelo, sin bloquear (cuándo salga)

- **Prueba con un usuario real (H1)** — el guión del README nunca se ha corrido.
  Es el ciclo más barato y valida la hipótesis fundacional. **Puede correrse ya**,
  con lo que hay hoy.
- ~~**Medición del ciclo 4 (H2)**~~ — ya no hace falta para decidir: el hito
  técnico respondió H2. El instrumento sigue sirviendo solo para mapear **qué
  categorías son ambiguas**, o sea dónde vale la pena preguntar (insumo del ciclo 7).

### Explícitamente NO ahora

- **Foto y nota de voz** — amplían la *entrada*, no construyen el activo. El
  filtro de decisión no las aprueba todavía.
- **Mejorar la *búsqueda*** — es del proveedor, no nuestra, y ya sabemos que el
  producto correcto suele venir en el Top-N (H7). Lo que sí haremos algún día es
  **elegir mejor sobre esos candidatos**, que es trabajo del perfil de compra y
  vive en `elegir()`. No es un ciclo aparte: es el ciclo 6 y los siguientes.
- **Segundo supermercado (Metro, Plaza Vea)** — el perfil es transferible entre
  supermercados; esa es una ventaja futura, pero primero hay que tener perfil.

---

## 6. Acta de la reunión de replanteo (2026-07-26)

Motivo: la PO establece que el activo principal es el perfil de compra familiar,
no el matching. Los cuatro roles replantean el roadmap completo.

**PRODUCT**
> El roadmap anterior estaba ordenado por "dónde falla el sistema". El nuevo debe
> ordenarse por "dónde se acumula el activo". Son órdenes distintos y llevan a
> ciclos distintos. Cancelo foto y voz del horizonte cercano: son puertas de
> entrada bonitas que no depositan nada en el perfil. Y reordeno: corregir ya no
> es "el dominio 3", es **el mecanismo de captura**. Es el ciclo 5, no una mejora.

**ENGINEERING**
> Dos consecuencias técnicas serias. Primera: `ProductoWong` ya no basta como
> contrato. Necesitaremos un segundo contrato —`PreferenciaFamiliar`— y la elección
> pasa a ser `catálogo + perfil → producto`, no `catálogo → producto`. Prefiero
> introducirlo cuando el ciclo 6 lo exija, no antes.
> Segunda, y más importante: **hoy no existe ninguna forma de persistir nada por
> usuario**. `/api/data` escribe al filesystem y eso ya no sobrevive Netlify. El
> perfil es el activo, así que su almacenamiento no puede ser un parche. Necesito
> la decisión de la PO (§⏸) antes del ciclo 6. El ciclo 5 no la necesita: puedo
> capturar correcciones en memoria de sesión y aprender del comportamiento sin
> guardarlo todavía.

**QA**
> Mi definición de "roto" cambia. Antes: producto irrelevante. Ahora: **preguntar
> dos veces lo mismo**. Eso es peor que equivocarse, porque rompe la promesa del
> producto. Casos borde que ya reclamo para el ciclo 6: perfil vacío en la primera
> compra; ingrediente ambiguo sin alternativas reales en Wong; usuario que responde
> "cualquiera" (eso también es una preferencia y hay que guardarla); marca preferida
> agotada; y el peor de todos, **perfil que se pierde** —si eso pasa el usuario no
> vuelve. También: preguntar por 8 ingredientes ambiguos en la primera compra es
> un interrogatorio. Hay que poner un techo de preguntas por sesión.

**GROWTH**
> Esto cambia la métrica principal. Ya no es "% de aciertos de matching". Es
> **"preguntas por compra"** — y debe **bajar** compra tras compra. Esa curva
> descendente *es* el producto funcionando, y es la única prueba de H6.
> La métrica secundaria: compras 2, 3 y 4 por usuario (retención), no descargas.
> El experimento que propongo no es una feature: darle el producto a una familia
> real **dos domingos seguidos** y medir si el segundo fue más rápido que el
> primero. Si no lo fue, H4 es falsa y el roadmap entero está mal.

**Puntos de fricción resueltos**

- *¿La medición del ciclo 4 sigue siendo prioritaria?* **No.** Mide relevancia de
  catálogo, y acabamos de decidir que la relevancia no es la métrica de éxito.
  Sigue siendo útil (nos dice qué ingredientes son ambiguos y por tanto **dónde
  vale la pena preguntar**), pero no bloquea nada. Se corre cuando se pueda.
- *¿Ciclo 5 y 6 juntos?* **No.** Engineering y QA coinciden: corregir sin memoria
  es demostrable en horas y ya enseña qué corrige la gente. Juntarlos nos haría
  diseñar el modelo de preferencias antes de ver una sola corrección real.

---

## ⏸ Decisiones que solo la PO puede tomar

1. ~~¿Abrimos el ciclo 5?~~ ✅ Aprobado y cerrado.
2. ~~¿Dónde vive el perfil?~~ ✅ localStorage, sin autenticación, con el diseño
   desacoplado del almacenamiento. **Queda abierto el *cuándo* migrar a backend:**
   el disparador natural es que una familia real pida usarlo desde el celular
   *y* la laptop.
3. **¿Cuándo y con qué familia** hacemos la prueba de los dos domingos (Growth)?
   Es lo único que puede falsar H4, y ahora ya hay algo real que probar.
4. ~~¿Abrimos el ciclo 6 o la prueba con usuario primero?~~ ✅ **Investigación
   primero.** Roadmap congelado hasta tener listas reales.
5. **Tras la investigación: ¿el ciclo 6 sigue siendo "Escuchar" o pasa a ser
   "Importar"?** Son el mismo trabajo de parseo sobre evidencias distintas; decide
   cuál domina en las entrevistas, no la preferencia de diseño.
6. ~~¿Seguimos investigando antes de construir?~~ ✅ **No.** Cambio de método
   (2026-08-01): se investiga diseñando y probando. Ver §H-D.
7. ~~¿Eliminamos el momento de "hacer la compra"?~~ ✅ **No.** Se separa escribir
   de comprar, pero comprar sigue siendo un acto identificable (HD-10).
8. ~~¿La libreta pasa a ser el corazón del producto?~~ ✅ **Todavía no.** Se permite
   vivir así, no se obliga (HD-3). La arquitectura no se compromete.
9. **¿La libreta es de una persona o de una casa?** Aplazada a conciencia: primero
   la experiencia, luego el modelo colaborativo.
10. **¿Los tres conceptos (A/B/C) van a prototipo o matamos alguno?** Y: ¿se prueban
    con la misma familia (contraste) o con familias distintas (reacción limpia)?
11. ~~¿Desaparece la pantalla de inicio con las tres formas de empezar?~~ ✅ **Sí,
    para el prototipo.** La libreta es el Home. El primer contacto es la compra.
12. ~~¿"Una sola boca" o "una sola intención"?~~ ✅ **Una sola intención.** La
    filosofía obliga a no clasificar la evidencia; no obliga a un único gesto.

---

## 🏗 §A · La aplicación real — ARQ-3 implementada (2026-08-02)

> **Cambio de modo de la PO (2026-08-02):** se acabaron los sprints de
> exploración. *"Construir la mejor versión que podamos probar, no la mejor que
> podamos imaginar."* Ante dos soluciones razonables que no rompen ningún
> principio, se elige una, se anota la hipótesis y se sigue. Lo que solo puede
> responder una familia **no bloquea**: se lleva a la entrevista.

### Decisiones tomadas y ya construidas (no se re-litigan; se falsan con familias)

| # | Decisión | Estado |
|---|---|---|
| 21 | **Barra inferior de tres lugares** — Libreta · Compra · Casa, por propósito y nunca por tipo de evidencia. Revierte el *"sin barra de pestañas"* de `design/app.html`. | ✅ construida |
| 22 | **Revisión sobrevive** como frontera antes de buscar precios. Cada línea dice de dónde vino. Se elimina si nadie la usa en 5 entrevistas. | ✅ construida |
| 23 | **La cuenta bajo *Compra*** existe, en lápiz, sin badge ni color. | ✅ construida |
| 24 | **El login vive en Confirmar**, no al abrir. La cuenta nace al pedir dirección y correo, que hacen falta igual. | ✅ construida (formulario; sin backend) |
| — | **Las cuatro puertas son gestos, no pestañas:** `escribe · pega · foto · menú` bajo el renglón. La familia nunca clasifica su evidencia. | ✅ construida |
| — | **La normalización pasa a ser por LÍNEA**, no por mensaje. Es lo que hace real *"cuatro puertas, un solo motor"*: en la misma libreta conviven una lista, un menú, una receta y lo leído de una captura. `comprarLibreta()` en `lib/cart.ts`. | ✅ construida |
| — | **La libreta se resuelve al comprar, no se vacía.** Lo comprado se va; lo demás sobrevive marcado `quedo` → *"quedó de la semana pasada"*. | ✅ construida |
| 9 | **¿Persona o casa?** Se asume **una libreta por dispositivo** para poder salir a entrevistar. No es la respuesta, es la versión probable. | ⏸ se decide con evidencia |

### 🐞 Defecto encontrado al integrar (y por qué importa)

`extraerNumeroMenu()` tomaba **el primer número del texto**. Con el chat era
tolerable —todo el mensaje era una intención—, pero con la libreta cada línea se
normaliza sola y las líneas traen cantidades constantemente: **"2 kg de pollo"
se convertía en el menú 2 y expandía la semana entera, en silencio.** Ahora exige
la palabra `menú`. Es exactamente la clase de fallo que ningún documento de
arquitectura habría encontrado y que la primera entrevista habría hecho
inservible.

### Mapa de archivos nuevos y tocados

| Archivo | Rol |
|---|---|
| `lib/libreta.ts` | **Nuevo.** Modelo puro: partir por cualquier separador, anotar, editar, quitar, deshacer un pegado, `resolverCompra()`. Cero React, cero almacenamiento. |
| `lib/perfil-store.ts` | `RepositorioLibreta` y `RepositorioCompras` junto a perfil e historial. Sigue siendo **la única pieza que sabe de almacenamiento**. |
| `lib/cart.ts` | `comprarLibreta()` — normaliza línea a línea y une; dedupe silencioso (repetir no es un error). Arreglado `extraerNumeroMenu()`. |
| `app/api/chat/route.ts` | Acepta `lineas` (entrada normal), y conserva `lista` y `mensaje`. |
| `app/page.tsx` | **Reescrito.** Las siete pantallas: Libreta · Revisión · Compra · Confirmar · Hecho · Casa · Boleta. Sistema visual aprobado, sin dependencias nuevas. |
| `app/layout.tsx` | Papel de fondo, tipografía redondeada, las dos únicas animaciones. |
| `app/RevisionCaptura.tsx` | **Huérfano:** la captura entra ahora directa a la libreta. Se borra cuando la PO confirme que no lo quiere de vuelta. |

### Verificado en el navegador (no en teoría)

Escribir · separadores mezclados (`"2 kg de pollo, arroz"` → dos líneas) ·
persistencia tras recargar · Hacer la compra → Revisión con el origen de cada
línea → Buscar precios → carrito · corregir un producto y que **el perfil
aprenda** (*"Leche es Laive"* aparece en Casa) · comprar · **la libreta queda con
lo no comprado y su *"quedó de la semana pasada"*** · Casa con lo aprendido y la
compra · boleta con la multiplicación conservada · Compra vacía explicando el
modelo mental. `tsc --noEmit` limpio.

### Lo que falta para una entrevista de verdad

1. **Decisión 17, sigue bloqueando:** qué pasa cuando el primer producto es el
   equivocado. Con `CATALOG_PROVIDER=fake` no se ve; con Wong real, `leche`
   devuelve chocolates. **Es el primer riesgo del guion, no un detalle.**
2. Confirmar no tiene backend: es un formulario que no manda nada.
3. El eco (C1) no está construido. Es lo que da razón para volver un martes.

### Qué observar en las cinco entrevistas

Si al abrir escribe o busca un menú · si usa algún gesto además de escribir
(**si nadie pega, fotografía ni carga menú, la fila de gestos es decoración**) ·
si entiende que hay tres lugares o solo ve la libreta · si vuelve entre semana
sin que se lo pidamos (**HD-16, la que decide el producto**) · si abandona en
Confirmar · y si al ver Casa dice que perdería algo al irse (H6).

---

## 🧊 §B · Producto congelado — listo para entrevistas (2026-08-02)

> **Las decisiones 21–24 quedan IMPLEMENTADAS, no cerradas.** Siguen así hasta
> que las entrevistas demuestren lo contrario. A partir de aquí: **no más cambios
> de UX, no más arquitectura, no más pantallas.** Toda mejora futura exige
> observaciones repetidas en usuarios reales, no discusiones de diseño.

Antes de congelar se hicieron exactamente tres cosas, y ninguna más.

### 1 · Decisión 17 — los fallos que rompen la confianza, sin sprint de ranking

No se tocó el ranking. Se **reordena el Top-6 que ya traíamos**, apoyándose en H7
(*el producto correcto suele estar entre los candidatos; el problema es cuál va
primero*). Tres reglas en `reordenarPorClase()` / `puntuarCandidato()`, en
`lib/cart.ts`, agnósticas del proveedor:

1. **La categoría que da la tienda manda.** Era la señal más fiable y la estábamos
   tirando: `mapear()` guardaba solo la hoja (*"Chocolates de Leche"*). Ahora
   `ProductoWong.categoriaRuta` conserva la ruta completa y un candidato
   clasificado en lo que se pidió va delante.
2. **Un utensilio nunca es el primero** cuando se pidió un alimento.
3. **Desempate:** si el nombre empieza por lo que pidió la familia, va delante.

**Nada se descarta ni se esconde:** todos los candidatos siguen ahí como
alternativas, que es de donde sale el aprendizaje. Solo cambia el orden.

Medido contra el catálogo **real** de Wong, 15 términos básicos: **6 mejoran, 0
empeoran.**

| Término | Antes | Ahora |
|---|---|---|
| `huevos` | Cortador de Huevos Bynd | **Huevos la Calera Pardos 14un** |
| `arroz` | Arroz Chaufa Cuisine & Co | **Arroz Extra Wong 750g** |
| `queso` | Pack Doritos Queso Atrevido | **Queso Mozzarella Laive 250g** |
| `yogurt` | Envase para Yogurt Lock & Lock | **Yogurt Natural Ecologic 1L** |
| `tomate` | Puré de Tomate Gourmet | **Tomate Italiano x kg** |
| `fideos` | Salsa de Ají El Charrúa | **Fideos de Arroz Bárcidda** |

**Iteración intermedia descartada:** una primera versión sin categoría arreglaba
`huevos`, `queso` y `yogurt` pero **rompía `pollo`** (*Muslo de Pollo* →
*Pollo Rostizado*). Con la categoría, la regresión desaparece. La regla de la
tienda vale más que cualquier heurística nuestra.

### ⚠️ Lo que este arreglo NO puede arreglar, y hay que llevar a la entrevista

`leche` y `azúcar` **siguen mal, y no es reordenable: el producto correcto no
está en el Top-6.** Wong devuelve seis chocolates para `leche` y cuatro bebidas
sin azúcar para `azúcar`. Reordenar no puede inventar un candidato que no vino.

**Pero el fallo desaparece en cuanto la familia añade una palabra:**

| Consulta | Resultado |
|---|---|
| `leche` | Chocolate-con-Leche 29g ❌ |
| `leche gloria` | **Leche Gloria Niños Lata 390g** ✅ |
| `azúcar` | Bebida de Almendra Sin Azúcar ❌ |
| `azúcar rubia` | **Azúcar Rubia Paramonga 1kg** ✅ |

Esto es **exactamente el ciclo 6 (Escuchar)** visto desde el otro lado, y ahora
es una pregunta de entrevista en vez de una discusión: *¿cuánta gente escribe
`leche` a secas y cuánta escribe `leche gloria`?* Si casi nadie escribe genérico,
el problema es menor de lo que temíamos. **No se construye nada hasta saberlo.**

### 2 · Netlify usa el catálogo real — por construcción, no por memoria

El defecto de `CATALOG_PROVIDER` pasa de `fake` a **`wong`** (`lib/wong.ts`).
Antes, que producción usara datos reales dependía de que alguien recordara poner
una variable en el panel de Netlify — y no había `netlify.toml` ni forma de
verificarlo desde el repositorio. Ahora es verdad por defecto y usar el catálogo
ficticio exige pedirlo a propósito.

Es seguro porque **la degradación elegante ya existía**: si Wong falla, se cae a
FakeWong solo. Equivocarse hacia datos reales no cuesta nada; equivocarse hacia
datos ficticios era enseñarle precios inventados a una familia sin que nadie se
diera cuenta.

Añadido `netlify.toml` (config-as-code) con una advertencia escrita: las
variables de `[build.environment]` llegan al build y **no necesariamente a las
funciones en ejecución** — por eso la garantía real es el defecto en código, no
el archivo. La clave de Anthropic sigue solo en el panel, como secreto.

**Verificado end-to-end contra Wong real:** 6/6 productos correctos, proveedor
`wong`, sin una sola degradación, y `tomate` queda **pendiente de cantidad** en
vez de inventar un monto.

### 3 · Código muerto

`app/RevisionCaptura.tsx` eliminado (cero referencias en el repositorio; la
captura entra ahora directa a la libreta). `playwright` sigue en `package.json`
como deuda conocida, y **no se toca**: quitarlo no aporta nada a las entrevistas.

### Estado del congelado

`tsc --noEmit` limpio · sin errores de consola · flujo completo verificado en el
navegador con Wong real: escribir → Hacer la compra → revisión → precios →
carrito honesto → comprar → la libreta se resuelve.

**Lo único que sigue sin backend es Confirmar:** es un formulario que no manda
nada. Para las entrevistas sirve; para cobrar, no. Es deuda declarada, no olvido.

---

## 🔗 §C · Integración del Home en la aplicación real (2026-08-02)

Sprint de integración, no de producto. Cero funcionalidades nuevas, cero
hipótesis nuevas, cero rediseño. Solo conectar el Home con estado que **ya
existía** y borrar duplicación.

### Integrado

| Qué | De dónde sale el dato |
|---|---|
| **Las cuatro puertas, siempre visibles** | — (arreglo de capacidad, ver abajo) |
| **El labio: "tu compra está a medias · seguir donde la dejaste"** | `items !== null` — un carrito construido y no comprado |
| **El labio: "la última compra fue hoy / hace dos semanas"** | `compras[0].ts` vía `cuando()` |
| **"todo comprado 🎉 por ahora"** | `libreta` vacía **y** `compras.length > 0` |
| **"lo que se te acabó"** | `primeraVez`: sin líneas, sin compras y sin perfil |
| **`Fila`** — una sola fila para revisión, perfil, compras y boleta | sustituye cuatro bloques de estilos casi iguales |

### 🐞 Capacidad perdida que la integración destapó

`Puertas` se renderizaba solo con la libreta vacía (*"enseñan el gesto y se
van"*). Consecuencia real: **en cuanto había una línea escrita, `foto` y `menú`
quedaban inalcanzables** — dos de las cuatro puertas del producto, muertas
después del primer uso. No era una decisión de estilo, era una funcionalidad que
desaparecía. Ahora están siempre, en lápiz y sin navegar a ningún sitio.

### Simplificado a propósito

- **El labio no cuenta cuántas cosas hay anotadas.** El diseño de
  `design/pantallas.html` ya lo había quitado: *un número que sube es lo más
  parecido a una evaluación*. Dice el estado de la casa o calla.
- **El eco (C1) no se implementó.** Requiere frecuencia de compra, que no existe
  (dimensión 5, declarada sin lógica). Fingirlo sería inventar datos. Queda un
  comentario en su sitio exacto de `app/page.tsx`.
- **Ninguna barra de pestañas.** La navegación vigente es la de la aplicación:
  Compra cuelga de la libreta, Casa detrás del monograma.

### Backlog (encontrado integrando · NO implementado)

1. **El carrito no se persiste.** Recargar a media compra pierde las
   correcciones; la libreta sí sobrevive. Roza *"el trabajo del usuario no se
   pierde jamás"*. Es el único hueco serio que queda.
2. `design/prototipo-app.html` enseña una barra de pestañas que el producto ya no
   tiene: como artefacto de diseño, hoy contradice la implementación.
3. `/api/data` escribe al filesystem: no sobrevive un deploy serverless.
4. `playwright` sigue en `package.json`.

### Auditoría de cierre

`npm run build` limpio (9 rutas) · `tsc --noEmit` limpio · sin componentes
huérfanos en `app/ui/` · sin estilos de fila sueltos en `app/page.tsx` · flujo
completo verificado contra Wong real con los cuatro estados del Home: día 1 ·
con líneas · compra a medias · después de comprar.

---

## 🧷 Encabezados de mensaje: contexto, no productos (2026-08-03)

Último arreglo antes de las entrevistas. Un solo bug, elegido porque no es de
precisión sino de credibilidad.

**El fallo.** Un WhatsApp real casi nunca empieza por un producto: empieza por a
quién va dirigido («Mami») y por lo que se pide hacer («compra…», «lista del
mercado»). Cada una de esas líneas viajaba al buscador como si fuera comida, y
«Mami» volvía convertido en *Pizza Don Mamino*. Basta una para que la familia
deje de creer que el producto entiende su mensaje.

**La solución, deliberadamente pequeña.** `sinEncabezado()` en `lib/libreta.ts`:
una lista cerrada de palabras que solo se quitan **al principio** de la línea y
solo mientras se encadenen; en cuanto aparece cualquier otra cosa se para. No es
un motor, no aprende y no toca el normalizador. Tres consecuencias:

- `aPedidos()` no manda las líneas que son solo encabezado.
- `terminoDeBusqueda()` busca «2 kg de pollo», no «mami compra 2 kg de pollo».
- «Antes de comprar» solo enumera lo que de verdad se va a buscar. Prometer que
  buscamos «Mami» y no hacerlo sería peor que el bug.

**Lo que NO cambia:** la línea sigue escrita, literal, en la libreta. No se
borra, no se corrige y no se le reprocha haber quedado pendiente al comprar.
*Nunca ajustamos un dato del usuario en silencio.*

**Fuera de la lista a propósito: «papa» y «papi».** En Perú *papa* es un producto
semanal; confundirlo con un vocativo sería mucho peor que el fallo que estamos
arreglando.

Verificado: 16 casos en `sinEncabezado` (incluidos «papa», «papa amarilla» y
«una piña», que deben sobrevivir intactos) y el flujo completo contra Wong real
— pegar el mensaje de cinco líneas deja cinco líneas escritas, tres cosas por
buscar y S/ 29.90 de tres productos correctos.

---

## 🚪 §D · La entrada al producto — rediseñada (2026-08-02)

> **Decisión de la PO, explícita:** *"En este caso el producto está por encima
> del diseño."* El Home reflejaba bien el estado interno pero no ayudaba a
> entender qué es SuperCarrito. Se rediseña la entrada.

### Tres principios de §4 quedan revertidos, a conciencia

| Antes (§4) | Ahora | Por qué |
|---|---|---|
| *Ninguna pantalla aparece antes de la libreta* | **Bienvenida con identidad** | Un folio en blanco no explica nada a quien llega de cero |
| *Sin bienvenida, sin títulos* | *"Te damos la bienvenida"* + *"Escribe aquí tu lista de compras"* | La primera pantalla decía **"Casa"**, que es el nombre de una pantalla, no el de un producto |
| *🚫 Sin barra de pestañas* | **Mi lista · Mi compra · Mi casa** | La compra colgaba de un pie y la casa de un monograma: dos capacidades que solo encontraba quien ya sabía que estaban |

Lo que **no** se tocó: lógica de negocio, Wong, extracción, normalización,
libreta, perfil, historial, carrito y montos explicables.

### Qué contesta el Home ahora, y con qué

| Pregunta | Respuesta en pantalla |
|---|---|
| ¿Qué es esta aplicación? | Logo + *"Apunta lo que falta en casa y nosotros lo convertimos en tu compra de Wong, con precios de hoy"* |
| ¿Qué puedo hacer aquí? | Cuatro botones con nombre: Pegar un mensaje · Subir una foto · Cargar un menú · Seguir escribiendo |
| ¿Qué pasó desde la última vez? | `Resumen`, del estado real: compra a medias · cuándo compraste · qué quedó sin comprar |
| ¿Cuál es el siguiente paso? | Un solo botón: *Hacer la compra*, o *Seguir mi compra* si quedó a medias |

### Piezas nuevas

`lib/casa.ts` (identidad: un nombre, sin contraseñas ni correo) ·
`RepositorioCasa` · `Bienvenida` · `Logo` · `Cabecera` · `Navegacion` ·
`Resumen` · `Acciones`. Eliminado `Puertas`, que `Acciones` sustituye.

### ⚠️ Nota operativa para las entrevistas

**Dos veces** el servidor de desarrollo quedó sirviendo *chunks* en 404 tras un
error de compilación transitorio: la página se renderiza pero **no responde al
teclado**. Si pasa en una entrevista: `rm -rf .next` y reiniciar. No es un fallo
del producto y no aparece en el build de producción.

### Backlog (no implementado)

Cambiar el nombre de la casa desde *Mi casa* · el carrito sigue sin persistirse ·
`design/*.html` describen un Home anterior a esta entrada.

---

## 🛒 §E · La salida del producto — entregar la compra a Wong (2026-08-03)

Origen: **la PO usó el producto como usuaria** y encontró dos cosas. La primera,
un fallo: la cantidad solo se podía editar en lo que se vende al peso. La
segunda, estructural: *el recorrido terminaba antes de cumplir la promesa*.
Decía «Compraste 3 cosas» cuando en realidad no se había comprado nada.

### El North Star, en una frase de la PO

> «En menos de dos minutos pasé de ideas sueltas a tener mi compra lista en Wong.»

No somos una app de listas: somos un **acelerador de la compra semanal**. El
final del recorrido no está en nuestra pantalla, está en el carrito de Wong.

### Investigación de integración con Wong (hecha contra el Wong real, no en docs)

| Mecanismo | Resultado |
|---|---|
| **Deep link `/checkout/cart/add?sku&qty&seller`** | ✅ **Vivo.** 302 → `/checkout/#/cart`. `sku`/`qty`/`seller` se repiten por producto. **Elegido.** |
| API pública de Checkout (orderForm) desde servidor | ❌ Crear carrito: 200. Añadir ítems: **401**. Y la cookie de propiedad (`CheckoutOrderFormOwnership`, HttpOnly + SameSite=Strict) impide traspasar el carrito al navegador de la familia. Vía muerta por diseño. |
| APIs de administración VTEX | 🔒 Exigen `appKey`/`appToken` emitidos por Wong: acuerdo comercial, no técnico. |
| App móvil / «Mis listas» | ❌ Sin deep links públicos; las listas exigen login y no tienen API. |
| Automatizar el checkout | 🚫 Línea roja: rompe «API antes que scraping» y tocaría las credenciales de la familia. |

### ⚠️ Hallazgo que sigue abierto: el catálogo depende de la zona

- `sc=1` no existe para la cuenta `wongio`; `sc=2` es un catálogo distinto y
  reducido; `sc=3..20` no están disponibles. La búsqueda **sin `sc`** es la que
  devuelve el catálogo real de supermercado con precios correctos.
- El carrito rechaza los SKU de esa búsqueda: *«Seller no autorizado 1 con la
  política comercial N»* / *«ítem no encontrado o no disponible»*.
- En el propio wong.pe, pulsar AGREGAR **sin haber elegido tienda no añade
  nada**, y Wong asigna la tienda **pidiendo el correo**:
  *«Para asignarte una tienda, por favor ingresa tu mail»*.

**Consecuencia:** la zona→catálogo **no es resoluble desde nuestro servidor**.
Wong solo la resuelve dentro de una sesión identificada. Por eso el enlace **no
envía `sc`**: se abre en el navegador de la familia y hereda SU sesión —su
tienda, su zona, su login—, que es el único contexto correcto que existe.

**Y por eso NO se implementó la pregunta de zona** que la PO había pedido para
el momento de la entrega: hoy no podríamos usar la respuesta para nada
—ni precios, ni disponibilidad, ni el enlace— y Wong volvería a preguntar lo
mismo del otro lado. Preguntar algo que no podemos usar es exactamente lo que
el producto no hace. Queda como decisión abierta para la PO.

### Lo que se construyó

1. **Cantidad editable en TODO lo que se puede comprar.** `cantidadDe` ya no
   devuelve `1` fijo para lo envasado: `1` pasa a ser el valor por defecto más
   honesto, y la línea trae un contador `− n +` con los pasos reales de la
   tienda. El número central abre la hoja para escribir cualquier otra cantidad.
2. **`lib/entrega.ts`** — contrato `EntregaEnTienda` + `wongDeepLink`. El
   producto no conoce a Wong.
3. **Pantalla «Llevar a Wong»**, que sustituye al checkout falso (dirección,
   fecha, correo) y al «Compraste N cosas». Enseña **antes de saltar**: qué
   cruza, qué no y por qué, y los redondeos.
4. **Redondeo siempre hacia ARRIBA** con su monto recalculado. Quedarse corto no
   se arregla en la cocina; y el total de la entrega es el que Wong va a cobrar,
   no el del carrito (500 g de trucha que se vende de 400 en 400 son 800 g y
   S/ 27.12, no S/ 16.95). **Encontrado en QA de esta misma implementación.**
5. **El historial guarda lo que cruzó**, no lo que se pidió. El hecho es la
   entrega.
6. `Preferencia.unidadHabitual` — el perfil ya no guarda «0.5» sin mundo: ahora
   se lee «Trucha, 500 g de siempre» y un hábito aprendido en kg no se aplica a
   un producto que se vende por unidad.

### Verificado en el navegador (extremo a extremo)

Libreta → carrito → contador (3 × S/ 4.50 = S/ 13.50; `−` en 1 no baja a 0) →
trucha 500 g → entrega: enlace
`…/cart/add?sku=4155&qty=2&seller=1&sku=39343578&qty=1&seller=1`, total
S/ 31.62, ajuste «pediste 500 g · van 800 g» → «Tu compra está en Wong» →
historial S/ 31.62 y «Trucha, 500 g de siempre».

### ⏸ Lo único que falta para cerrar el ciclo: una prueba humana de 5 minutos

**No se pudo verificar que los productos aterricen de verdad en el carrito de
una familia**, porque para probarlo hace falta una sesión de Wong identificada
(correo + aceptar términos), y eso no lo hace el equipo por nadie. El enlace
responde 302 y es el mecanismo documentado de VTEX, pero eso no es prueba.

**Experimento pendiente (la PO, con su cuenta real de Wong):** abrir un enlace
generado por el producto y mirar el carrito. Responde de una vez si toda la
estrategia de salida se sostiene. Es más barato que cualquier cosa que podamos
construir encima.

### Métrica del North Star, ya medible

**Segundos desde la primera tecla hasta el carrito lleno en Wong** ·
**% de productos que sobreviven el salto** (`viajan` / anotados).

---

## F. Sprint 0 — Estabilización (2026-08-03)

Objetivo: NO mejorar el producto, sino dejar una base limpia después de integrar
el trabajo de dos sesiones en paralelo (rediseño visual + salida a Wong).

### Estado de la base

| Comprobación | Resultado |
|---|---|
| `npm run build` | ✅ exit 0 · compila, 9 páginas estáticas, `/` 16.2 kB (122 kB First Load) |
| `npx tsc --noEmit` | ✅ exit 0 · sin errores |
| `tsc --noUnusedLocals --noUnusedParameters` | ✅ sin imports ni variables sin usar |
| Consola del navegador | ✅ sin errores en todo el recorrido |
| Logs del servidor | ✅ sin errores |
| Netlify | ✅ `netlify.toml` correcto (plugin-nextjs, `CATALOG_PROVIDER=wong`); `.gitignore` protege `.env*`, `.next/`, `*.tsbuildinfo` y las capturas reales |

**La integración de las dos sesiones no dejó ningún error de compilación ni de
tipos.** Es el resultado de que las dos trabajaran contra contratos (`sistema.ts`,
`EntregaEnTienda`, `perfil-store`) y no contra las tripas de la otra.

### Lo único que se corrigió

- **`app/ui/Campo.tsx`: componente huérfano, eliminado.** Su único consumidor era
  la pantalla `confirmar` (dirección/fecha/correo) que se borró al reemplazar el
  checkout falso por la entrega a Wong. Además era no controlado (`defaultValue`,
  sin `onChange`): no podía transportar dato alguno. Su CSS `.sc-campo` SÍ sigue
  viva (Libreta, Bienvenida, HojaCantidad, /editar) y se conserva.

Nada más: no había imports muertos, ni rutas inalcanzables (`libreta`, `revision`,
`compra`, `entregar`, `entregado`, `casa`, `boleta` se alcanzan todas), ni estados
imposibles detectables.

### Recorrido completo verificado a mano

Perfil limpio (`localStorage.clear()`) → bienvenida → «los Torres» → home →
escribir «leche» → pegar un WhatsApp de 5 líneas → revisión (se pueden quitar) →
carrito con precios reales de Wong → **subir cantidad de arroz a 2** (el paso se
propaga al enlace: `sku=530&qty=2`) → **bajar el chocolate: se queda en 1, no
baja a 0** → «Dejarlo anotado» devuelve la línea a la libreta → entrega («5
productos», S/ 775.70, «esto no cruza») → enlace de 5 SKUs → «Tu compra está en
Wong» → la libreta conserva solo lo que no cruzó → perfil («2 de siempre») →
historial (S/ 775.70) → boleta (suma exacta). Menú semanal: se anota. Importar
captura con una imagen ilegible: **degrada bien** («No pude leerla»), sin
excepción ni error en consola.

### 🗒 Backlog — encontrado durante la revisión, NO implementado

1. ⚠️ **El ruido de un WhatsApp se convierte en compra cara.** `«gracias!»` →
   *Cama El Cisne Munay + Sofá Cama, S/ 659.00*; `«2/8/2026] Mamá: compra por
   favor»` → *Rompecabeza Disney*. `esContexto()` existe pero no filtra en la
   revisión. Es el fallo más caro del producto hoy: el matcher siempre devuelve
   algo, y «algo» a veces son S/ 659. **Prioridad alta.**
2. **`«leche»` empareja con `Chocolate-con-Leche-Triangulo-29g`.** El matcher
   premia la subcadena sobre el sustantivo principal.
3. **La clave del ingrediente es la línea cruda.** El perfil aprendió «2 kg de
   arroz» como ingrediente, así que la lección no se reutiliza si la próxima vez
   escribe «arroz».
4. **«2 de siempre» para unidades** debería decir «2 paquetes» o similar.
5. **Partir por comas rompe las horas:** `«[10:03, 2/8/2026]»` se parte en dos.
6. **`playwright` está en `dependencies` y no lo usa ningún archivo del código.**
   Engorda el build de Netlify sin motivo.
7. **`/api/data` escribe en el filesystem** (ya documentado): en Netlify no
   persiste. `/editar` solo sirve en local.


---

## G. Separar la compra de la conversación (2026-08-03)

**Origen:** el fallo nº 1 del backlog del Sprint 0. Pegar un WhatsApp normal y
que `«gracias!»` volviera convertido en *Cama El Cisne Munay + Sofá Cama,
S/ 659.00*. No es un fallo de precisión: es el momento en que la familia deja de
creer que el producto entiende lo que le escribe.

**El objetivo NO era mejorar el matching.** Era dejar de preguntarle al buscador
por cosas que no son compras. Un buscador siempre devuelve algo; la culpa era de
la pregunta, no de la respuesta.

### La decisión de diseño: tres naturalezas, no dos

Hasta hoy toda línea era **producto** o **encabezado**, y lo que no encajaba en
encabezado se iba al buscador **por descarte**. Ese «por descarte» era el fallo.

| Naturaleza | Qué pasa |
|---|---|
| `compra` | se busca |
| `contexto` | no se busca, se enseña con su motivo, y **no se le reprocha** haber quedado pendiente |
| `duda` | **no se busca sin preguntar antes** |

La pieza que faltaba era el «no sé». Ante el empate, gana no buscar: una línea
que no encontramos deja a la familia donde estaba; una línea inventada de S/ 659
le enseña que no la entendemos.

### Cómo, sin abrir un motor de NLP

`lib/contexto.ts` — una lista cerrada de palabras y un puñado de formas
reconocibles, en el mismo sitio que el normalizador que ya existía
(`sinEncabezado`, que se movió aquí; `lib/libreta.ts` lo re-exporta). Cuando la
regla se equivoque, se ve por qué.

- **Formas imposibles de comprar** → contexto: hora (`[10:03`), fecha
  (`2/8/2026]…`), enlace, correo, teléfono, solo emojis.
- **Fórmulas de conversación** (lista cerrada, solo si son la línea entera):
  gracias, ok, listo, dale, besos, buenas noches, jaja…
- **Sospechas** → duda: termina en `?`, o más de 6 palabras sin una sola cifra.

Detalles que importan:
- La fecha exige **tres** grupos, para que `1/2 kg de queso` siga siendo queso.
- La cortesía se juzga **sin encabezado**: «porfa gracias» es tan poco producto
  como «gracias».
- «gracias» dentro de una línea larga no descarta nada: solo cuenta la línea
  entera.

### La salida abierta (§ «toda pregunta cerrada tiene salida abierta»)

Lo que no se busca **no desaparece en silencio** —eso sería indistinguible de
perder el trabajo de la familia—. La pantalla de revisión, que ya existía, gana
un bloque **«ESTO NO PARECE COMPRA»** con el motivo de cada línea y un botón
**«Sí es compra»**. Ese veredicto se guarda en la línea (`esCompra`) y **manda
sobre cualquier regla**, para siempre: una regla es una sospecha, `esCompra` es
un hecho. Cero pantallas nuevas.

### Verificado (perfil vacío, catálogo real de Wong)

Pegado un WhatsApp con 10 líneas: 3 compras, 1 pregunta, 6 ruidos.

- **Al buscador van 3.** Antes iban 10.
- Los 7 restantes se enseñan con su motivo: *«es la hora del mensaje»*, *«es la
  fecha del mensaje»*, *«es una fórmula de conversación»*, *«es un número de
  teléfono»*, *«no dice nada que se pueda comprar»*, *«parece una frase, no un
  producto»*.
- **«¿compramos pollo?» → «Sí es compra»** la mueve arriba y la busca: *Filete de
  Pechuga de Pollo x kg*, pendiente de cantidad.
- **Carrito: S/ 65.60.** Antes, con el mismo mensaje: **S/ 775.70**, de los
  cuales S/ 659.00 eran un sofá cama que nadie pidió.
- Tras comprar, solo «¿compramos pollo?» lleva *«quedó de la semana pasada»*. Las
  7 líneas de conversación se quedan calladas: nunca prometimos buscarlas.

`npm run build` exit 0 · `tsc --noEmit` exit 0 · sin imports ni variables sin
usar · consola limpia.

### Lo que sigue sin resolverse (backlog)

- `«leche»` sigue emparejando con `Chocolate-con-Leche-Triangulo-29g`. Eso es
  matching, y este sprint no lo tocó a propósito.
- La clave del ingrediente sigue siendo la línea cruda («2 kg de arroz»).
- El `esCompra` de una línea **no se aprende entre compras**: si la próxima
  semana vuelve a escribir la misma frase, se le vuelve a preguntar. Llevarlo al
  perfil es una decisión de producto, no un descuido.


---

## H · Sprint «La última milla» — investigación de arquitectura (2026-08-03)

Encargo: explorar todas las arquitecturas posibles para que una compra preparada
en SuperCarrito continúe en el supermercado. Sin implementar nada.

### El resultado no fue una arquitectura nueva: fue que la premisa era falsa

**El handoff sí funciona. Nos habíamos equivocado de canal de venta.** wong.pe
opera en el canal `70` —público en `GET /api/segments`—, no en el 1 ni en el 2,
los dos únicos que habíamos probado.

Verificado hoy leyendo el carrito, que es la única prueba que vale:

- `/checkout/cart/add?…&sc=70` → carrito real lleno.
- 35 productos en un enlace de 1 010 caracteres → entran los 35 (S/ 1 079.57).
- Al peso: trucha `unitMultiplier` 0.4 con `qty=3` → 1,2 kg, S/ 37.08. El
  redondeo hacia arriba de `unidadesDeVenta` era exacto.
- Repetir el enlace **no duplica**: fija la cantidad.
- La API de checkout acepta escrituras con `sc=70` **también desde un servidor**,
  y un carrito armado ahí se adopta en el navegador con `?orderFormId=…`.
- `lib/wongvtex.ts` busca sin `sc`, y ese defecto **es** el canal 70: los SKUs
  guardados ya son válidos donde se puede escribir.

### Arquitectura recomendada

**Entregar con el enlace. Verificar con el servidor. Degradar a «abrir cada
producto». Pedir el acuerdo con Wong sin depender de él.**

La verificación es la parte importante: antes de enseñar el enlace, armar ese
mismo carrito en uno desechable y **leerlo**. Convierte en arquitectura la
lección que costó dos sprints: nunca prometemos una entrega que no acabamos de
comprobar. Y da precios de checkout, no de catálogo.

La **extensión de navegador** —la opción que más interesaba a la PO— se estudió
en serio y se descartó por una razón que no admite discusión: **no hay
extensiones en móvil** (Chrome Android no las soporta, Kiwi cerró en 2025) y la
compra se hace en el móvil. Queda en la recámara: es la única carta que no
depende de que nadie nos autorice, si Wong cerrara el canal 70.

Descartadas: Playwright remoto (exige custodiar la sesión de la familia, línea
roja), Playwright local y app de escritorio (distribución imposible para
familias), bookmarklet y userscript (gesto de programador), PWA (no resuelve
este problema; buena por otras razones).

Documento: `design/arquitecturas-ultima-milla.md`.
`design/integracion-wong-investigacion.md` queda corregido en su conclusión.

### Pendiente de verificar con la cuenta real

1. **Móvil con `sc=70`** — la prueba que falló se hizo con `sc=2`, así que no
   prueba nada. Decide la arquitectura.
2. Con sesión iniciada (lo verificado es anónimo).
3. Con tienda/zona asignada (se midió con `regionId: null`).
4. Un producto agotado dentro del enlace: ¿entra el resto o falla todo?

### Deuda que dejó este sprint — SALDADA el mismo día

`lib/entrega.ts` quedó con un comentario de cabecera falso («EL ENLACE DE
CARRITO NO FUNCIONA») y devolviendo `url: null`, porque el sprint era de
investigación. Corregido acto seguido para poder probar el flujo desde Netlify:
el enlace vuelve, ahora con `sc=70`, y las pantallas vuelven a prometer el
carrito. La prueba 4 de la lista de arriba —producto inexistente— quedó también
verificada: se ignora y el resto entra igual.

Sigue pendiente lo que necesita cuenta real o teléfono, que es el Sprint de
Certificación: `design/protocolo-handoff-definitivo.md`.

---

## I · Sprint «Los precios de tu tienda» (2026-08-03)

Objetivo de la PO: que cuando SuperCarrito diga «tu compra cuesta S/ 182.40»,
Wong diga lo mismo cinco segundos después.

### El cambio conceptual

**Dejamos de calcular el total y pasamos a preguntarlo.** Mientras lo
multiplicáramos nosotros —precio de catálogo × cantidad—, cualquier promoción o
precio por local nos desviaba. Ahora el número lo da la tienda.

La pieza es `orderForms/simulation?sc=70`, el endpoint con el que Wong calcula su
propio carrito. Una llamada para la compra entera.

### Por qué hacía falta, medido

El catálogo público **no tiene tienda**: devuelve un precio único y
`AvailableQuantity: 100` para todo. La realidad, con los mismos cuatro
productos y las 13 tiendas Wong del directorio:

| | Total |
|---|---|
| Wong Asia | S/ 39.80 |
| Wong San Miguel | S/ 68.60 |
| Wong Óvalo Gutiérrez | S/ 118.00 |
| Wong Aldabas / Camacho / Dos de Mayo | S/ 128.50 |

La misma compra, de S/ 39.80 a S/ 128.50. Y la trucha existe en unas tiendas y en
otras no. De una compra semanal de 35 productos, 12 salían sin stock en una zona
real de Lima; los enseñábamos todos, con precio, sumados al total.

### Decisiones de producto (PO)

1. **La tienda se pregunta, no se infiere.** Nada de geolocalización por IP: la
   familia sabe perfectamente cuál es su Wong. Además el código postal —lo único
   que da una IP— **no resuelve la zona en esta cuenta**: devuelve todo sin stock.
   Solo sirven las coordenadas.
2. **Se pregunta la primera vez que vamos a calcular precios**, no en el
   onboarding. Es el único momento en que la pregunta se explica sola.
3. **Los productos sin stock nunca desaparecen.** Se quedan a la vista, con su
   motivo —*«no hay en Wong Óvalo Gutiérrez · lo dejé anotado»*— y no suman.
4. **La tienda es una preferencia de compra**, del mismo rango que la marca o el
   formato. Vive en el perfil. No es una integración: no hay sesión, ni
   contraseña, ni permiso que conceder.

### Qué se construyó

| Archivo | Qué hace |
|---|---|
| `lib/tienda.ts` | Contrato `CatalogoDeTienda` + implementación Wong: directorio de tiendas (puntos de retiro, 11 anclas fijas, caché 6 h) y precios reales (`simulation`). |
| `app/api/tiendas` · `app/api/precios` | El navegador nunca llama a Wong. |
| `lib/preferencias.ts` | `TiendaPreferida` en el `Perfil` + `elegirTienda()`. |
| `app/page.tsx` | Pantalla «¿Cuál es tu Wong?», precios de tienda aplicados sobre los items, total de Wong en la entrega, tienda visible y cambiable en el perfil. |

**Dos preguntas en paralelo, y la diferencia importa:** lo que ya tiene cantidad
va con las unidades exactas que viajarán en el enlace, y de ahí sale el total; lo
pendiente se tantea con una unidad solo para saber su precio y si lo hay, y **no
suma**. Sin eso, un producto pendiente seguía enseñando el precio de catálogo
justo donde la familia decide cuánto lleva.

### Verificado

Carrito de 5 productos en Wong Óvalo Gutiérrez: la pantalla dice **S/ 61.40** y
la simulación de Wong para esa tienda devuelve **`Items: 6140`**. El mismo
número. Trucha pendiente: 33.90 de catálogo → **30.90 de su tienda**. Fideos
Bárcidda, «disponible» en catálogo → **«no hay en Wong Óvalo Gutiérrez»**.

`tsc --noEmit` exit 0 · `npm run build` exit 0 · consola limpia.

### Degradación

Si la tienda no contesta, se pintan precios de catálogo **diciéndolo**
(«precios referenciales»). Si la familia dice «ahora no», la compra sigue igual,
marcada. Toda pregunta cerrada tiene salida abierta.

### Lo que NO resuelve

- La tienda de su cuenta de Wong puede seguir siendo otra: la nuestra es la que
  ella eligió, no la que Wong le asignó. No hay forma de leer eso desde fuera.
- Reparto y retiro en tienda pueden tener precios distintos. Sin medir.
- Entre nuestra simulación y su checkout pasan minutos.
- **El carrito encoge**, y eso hay que observarlo en entrevistas: una compra que
  antes se veía completa ahora se ve con huecos. Es la verdad, pero es un cambio
  de sensación grande.

### Dato para el futuro

El directorio de puntos de retiro trae **también los Metro de Cencosud** —misma
cuenta de VTEX—. Se filtran a propósito: el producto todavía no sabe atenderlos.
Es el camino natural por el que esta preferencia crecerá a otras cadenas.

---

## J · Congelar y salir a probar (2026-08-03)

Cambia la forma de trabajar: **se acabaron los documentos**. A partir de aquí,
todo problema encontrado se anota en este archivo —no en `design/`—, no abre un
sprint y no rediseña el flujo. Solo se arregla si impide usar el producto.

Y cada cambio de UX importante termina con **commit desplegado + invitación
explícita a probarlo** antes de abrir nada más.

### Verificación de la versión que sale a la calle

Los siete cambios de UX pedidos —home de primera vez, bienvenida, elección de
tienda, carrito con precios reales, productos sin stock, paso a Wong, perfil—
**ya estaban construidos y desplegados** en `7d323bd`. Esta revisión no añadió
funcionalidad: comprobó que se puede vivir con ellos.

- Repositorio limpio, sincronizado con `origin/main`.
- `tsc --noEmit` exit 0 · `npm run build` exit 0, con `.next` borrado.
- **Recorrido completo en pantalla de teléfono (375×812)** sobre la versión
  desplegada, casa nueva: bienvenida → home → libreta → revisión → tienda →
  carrito → entrega. **Sin desbordes horizontales en ninguna pantalla.**
- El total de la entrega en el móvil decía **S/ 63.10** y la simulación de Wong
  para Wong Óvalo Gutiérrez devolvió **`Items: 6310`**. El mismo número.
- Enlace de 4 SKUs con `sc=70`. Consola limpia.

### Anotado, no arreglado

- Dos objetivos táctiles por debajo de 40 px: el monograma de la casa (36 px) y
  la flecha de volver (34 px). No impiden usar el producto.
- Las ocho observaciones de la sesión 1 siguen en `design/bitacora-de-uso.md`
  sin tocar, por decisión de la PO: primero evidencia repetida, después
  solución. El eje declarado para las próximas observaciones es **comprensión de
  la intención** —¿entendió qué parte del mensaje era una compra?—, no matching.
- **Riesgo conocido en el móvil:** la app de Wong reclama todas las URLs del
  dominio. Si el teléfono tiene la app instalada, el enlace puede abrirla y
  perder los parámetros. Sin verificar con `sc=70`; es lo primero que se sabrá
  usándolo.

---

## K · La app de Wong se come el enlace (2026-08-03)

**Falsado con cuenta real, esta vez con `sc=70`.** En escritorio sin sesión el
handoff funciona perfecto. En el teléfono, con la app de Wong instalada y sesión
iniciada, **la app se abre directamente y el carrito llega vacío**. Y desde
dentro de la app ya no se puede copiar el enlace: la familia se queda sin salida.

Es la última incógnita del protocolo de certificación, y sale que no. La app
declara `handle_all_urls` y descarta los parámetros; no es algo que podamos
arreglar desde fuera.

### Lo que se hizo, por impedir usar el producto

1. **`qcart=1` en el enlace.** El `apple-app-site-association` de Wong **excluye
   de la app cualquier URL con ese parámetro**: es una puerta que dejaron
   abierta a propósito. En iPhone debería abrir Safari en vez de la app. Medido
   que es inocuo en el resto: mismo 302 y los mismos ítems dentro, con y sin él.
   **Sin verificar en un iPhone real** — es lo primero que hay que mirar.
2. **«Copia el enlace» en la pantalla de entrega**, junto al botón. La copia
   tiene que estar *antes* del salto, porque después ya no se puede. Con
   `navigator.clipboard` y respaldo de `textarea` para navegadores viejos.
3. **Las tiendas pasan a desplegable** (pedido de la PO). En el teléfono, trece
   tiendas en fila empujaban la pantalla; ahora la elección cabe entera sin
   desplazar.

En Android no hay equivalente a `qcart`: ahí la copia del enlace es la única
salida hasta que exista otra cosa.

### Verificado

Recorrido completo en 375×812: desplegable con 14 opciones sin desbordes, enlace
con `qcart=1`, aviso «Enlace copiado». El enlace exacto que genera la app metió
sus 3 productos en un carrito real de Wong. `tsc` y `build` en verde.

---

## L · El carrito no se guardaba (2026-08-03)

**Bug de consistencia, encontrado por la PO usando el producto.** Un producto que
quedaba anotado volvía siendo otro y el total decía **S/ 0.00**. No era UX: era
que el carrito no existía fuera de la memoria de React.

### La causa, en una línea

De todo lo que la familia decide, **solo se guardaba el texto**. `perfil-store.ts`
tenía repositorio para el perfil, el historial, la libreta, las compras y la
casa — y ninguno para el carrito. Al volver, la única forma de reconstruirlo era
volver a pasar el texto por el matcher:

    texto → matcher → producto

Así que la identidad de un producto se **volvía a deducir** en cada sesión. No
hace falta que el matcher sea inestable para que cambie el resultado: basta con
que el Top-6 de hoy no traiga el SKU de ayer —`elegir()` cae entonces al filtro
de marca y devuelve otro producto de la misma marca—, o con que exista ya una
preferencia, que se crea sola al responder «¿cuánto llevas?», y que hace que
`elegir()` tome un camino distinto al de la primera vez. Medido: con el mismo
texto y en la misma tarde el matcher sí es determinista; lo que cambia entre
sesiones es el catálogo y el perfil.

Y el `entregar()` remataba: `setItems(null)` borraba el carrito entero, incluido
**lo que no había cruzado** — justo lo que iba a volver la semana siguiente.

### El S/ 0.00

Otro sitio, misma familia de error. `subtotalDe` devuelve `0` para lo agotado
(correcto: no se va a pagar) y `totalDe` lo sumaba sin contarlo como pendiente.
Con toda la compra sin stock en esa tienda, el pie decía **«TOTAL S/ 0.00»** con
tres productos a la vista. Reproducido en Wong Asia.

La casa ya tenía la regla escrita en cada línea del carrito —*lo que no sabemos
vale un guion, jamás un cero*— y el pie no la cumplía.

### Lo que se hizo

1. **`lib/carrito.ts`** — el carrito en curso pasa a ser un modelo que se guarda,
   con `conservarIdentidad()`: de un emparejamiento nuevo solo entra lo que no
   estaba. Lo que ya estaba conserva SKU, nombre, precio, cantidad y su «lo dejé
   anotado». La libreta sigue mandando sobre QUÉ hay; lo que no se vuelve a
   decidir es CUÁL es.
2. **`repositorioCarrito`** en `perfil-store.ts`, mismo puerto que los demás.
3. **Entregar resuelve el carrito, no lo vacía**: se va lo que cruzó, se queda lo
   demás. Lo único que no sobrevive es el «lo dejé anotado» — fue una decisión
   sobre esa compra, no sobre la próxima.
4. **Ningún cero se presenta como total**: ni en el carrito ni en la entrega.
   Cuando nada suma se dice «Aún no suma · S/ —».
5. Un precio de cero devuelto por la tienda ya no pisa al que sabíamos.

### Verificado

Recorrido completo en 375×812. Con Wong Asia (todo sin stock): el pie dice «AÚN
NO SUMA · S/ —». Recargando la aplicación entera el carrito vuelve idéntico —
mismos SKU, 600 g de plátano intactos— y **sin una sola llamada al matcher**;
solo `/api/precios`. Sembrando a mano un producto que el matcher de hoy NO
propone, sobrevive a un «Buscar precios» explícito. Comprando y volviendo, lo que
no cruzó conserva su identidad. Cambiando de tienda a Óvalo Gutiérrez, los mismos
productos se revalúan: la trucha pasa de S/ 33.90 a S/ 30.90 sin cambiar de SKU.

### Lo que deja como aprendizaje

Un producto tiene identidad y tiene estado. El estado —precio, stock— caduca y se
vuelve a preguntar. **La identidad no caduca: se guarda.** Cada vez que el
producto la re-deduzca en silencio, va a acabar enseñando otra cosa.


---

## M · Primer sprint de experiencia (2026-08-03)

Cambio de foco de la PO: se acabaron los bugs internos salvo bloqueantes. Ahora
**experiencia y personalidad**, y cada sprint de UX termina en un despliegue —
nada de documentos ni prototipos sueltos.

De los nueve temas que abrió, este sprint cubre seis. Los tres que faltan
—**cuenta, login y vincular tu Wong**— quedan fuera a propósito: hoy no hay
servidor de identidad, y decidir si lo hay es una decisión de producto suya, no
una de diseño.

### Lo que no existía: la marca fuera de la aplicación

Era el agujero más grande y no era estético. Sin icono, sin nombre y sin
previsualización, un enlace **no se comparte y no se guarda**: el producto solo
existía dentro de la pestaña en la que estaba abierto.

- `app/icon.svg` · `public/icono.svg` · `public/icono-recortable.svg` (Android
  recorta a círculo: el carrito vive en el 80 % central).
- `app/manifest.ts` — instalable, en pie, con el papel como fondo. "Añadir a la
  pantalla de inicio" deja de ser un acceso directo genérico.
- `public/icono-apple.png` (180×180) y `public/enlace.png` (1200×630), dibujados
  con `herramientas/marca.mjs`.
- Metadata completa: OG, Twitter, `appleWebApp`, `robots: noindex` —esto es la
  compra de una casa, no una web que quiera tráfico—.

**Nota técnica cara:** `next/og` (ImageResponse) **no compila en Windows** —
`TypeError: Invalid URL` al resolver su fuente por defecto. Se abandonó y las
imágenes se generan con `sharp`, que ya venía con Next y trae rsvg. Es un
script que se ejecuta a mano; lo que se publica son los PNG.

### Que se sienta una aplicación y no una página

- **Transiciones con dirección.** Entrar avanza desde la derecha, volver desde la
  izquierda. Se mueve solo el cuerpo: la cabecera y el pie se quedan, y así
  además no se rompe el `position: sticky` de la barra.
- **Zona segura** (`env(safe-area-inset-bottom)`) en la barra, el pie, la hoja y
  el aviso. Sin esto, "Mi casa" quedaba pegado a la barra de gestos.
- `viewport-fit: cover`, sin rebote elástico, sin destello gris al tocar, sin
  reajuste de letra al girar. El papel se pinta desde el CSS, no desde el
  layout: se acabó el destello blanco al abrir.

### Microinteracciones

- **El monto se enciende cuando cambia.** Es la única cifra con derecho a llamar
  la atención: es por la que se abrió la aplicación.
- **Las líneas del carrito entran escalonadas** (26 ms, techo de 8). Un carrito
  que aparece entero es una tabla; uno que se va escribiendo es alguien
  apuntando.

### Primera impresión

La puerta enseña **el producto antes de pedir nada**: una nota manuscrita real
convirtiéndose en dos productos de Wong con su precio. La promesa entera, hecha
en vez de contada. Todo entra escalonado, y el nombre de la casa deja de parecer
el primer paso de un alta.

### Tocar

El botón de volver y el monograma pasan a 44 px de zona tocable (dibujados
igual, 34 y 36). Cierra las dos observaciones de la primera sesión de bitácora.

### Lo que este sprint encontró y NO tocó

Probando el recorrido completo salió otra vez, con datos reales:

    "gracias mami"  →  Cama El Cisne Munay + Sofá Cama 2 Plazas · S/ 659

Total de la compra: **S/ 709.69** por cuatro cosas del súper. Es la **tercera
aparición** del patrón de comprensión de la intención, y la primera en la que se
puede medir el daño: no impide comprar —se puede dejar anotado— pero es el
número que haría cerrar la aplicación.

Se anota y no se toca. La decisión de abrir el sprint de comprensión es de la PO.

---

## N · Retomada y auditoría (2026-11-26)

El proyecto estuvo pausado del 2026-08-03 al 2026-11-26. La PO lo retoma con una
visión ampliada (comparar y optimizar la canasta entre supermercados, delivery,
memoria del hogar, listas familiares) y pide auditar antes de construir.

### Hallazgos verificados en el repo

- Build y tipos en verde. 29 commits; árbol limpio.
- La interfaz de chat ya no existe (solo el nombre `/api/chat` y un README viejo,
  corregido en esta revisión).
- `lib/wong.ts` marca `degradado: true` al caer a FakeWong y ningún archivo de
  `app/` lo lee. Reproducido con wong.pe bloqueado: `/api/chat` devolvió
  productos ficticios con precio, sin aviso.
- Delivery excluido a propósito del total (`sumarTotales` en `lib/tienda.ts`).
- `playwright` en dependencias sin uso; `/editar` no persiste en Netlify.
- Los menús de S/ 63.50 · 68.20 · 31.20 que se recordaban no aparecen en ningún
  archivo: no son relevantes (los precios ahora los da la tienda).

### Decisiones que la auditoría propone revisar (no revisadas todavía)

- «Solo Wong» y «segundo supermercado: no ahora» → abrir **una** segunda cadena
  (Metro: misma cuenta VTEX). Sin ella no hay ahorro que mostrar.
- «El envío no es parte de la compra» → mostrar delivery aparte y explicable.
- «Si Wong falla, FakeWong» en producción → decir que no pudimos consultar.
- Congelar las cuatro puertas de entrada: el cuello de botella es el uso real.

### Plan propuesto (espera aprobación)

1. **Semana 1 — Que no mienta:** filtrar saludos/encuadres; degradación honesta;
   no enseñar total hasta tener el de la tienda; aviso de marcha blanca;
   métricas mínimas anónimas; quitar `playwright`; script de humo; verificar el
   salto en iPhone y Android reales.
2. **Semana 2 — Cinco familias, dos domingos** + «repetir mi compra anterior».
3. **Semana 3 — Spike de Metro:** API pública, 30 productos emparejados por EAN,
   delivery por distrito. Puerta: ¿la diferencia de canasta supera el delivery?
4. **Semana 4 — Según evidencia:** comparación de canasta (tienda entera, sin
   reparto) o lista compartida por enlace.

Explícitamente no ahora: reparto entre 3+ tiendas, tarjetas de descuento,
cuentas/login, app nativa, voz, Tottus, más documentos de diseño.

---

## O · El flujo nuevo: la lista es el carrito (2026-11-26)

Pedido de la PO: *«todo el flujo debe cambiar, por uno enfocado en el UX como
Nada Menos»*. Wireframes en el hilo; la PO eligió «una sola pantalla».

**Antes:** libreta (sin fotos) → revisión → ¿cuál es tu Wong? → carrito →
llevar a Wong. Cinco pantallas.
**Ahora:** **Mi lista** (lista y carrito a la vez) → **Revisar y pedir**. Más
**Mis compras** con «Repetir».

Decisiones de agosto que se revierten a conciencia:
- «La foto marca la frontera entre escribir y comprar» (sin fotos en la
  libreta): ahora cada línea muestra su producto al anotarla.
- Decisión 22 «la revisión sobrevive»: desaparece. Lo que no parece compra se
  pliega en «N líneas no parecían compra», con «Sí es compra» y «Quitar».
- Decisión 21 «barra de tres lugares»: quedan dos (Mi lista · Mis compras).
- La tienda deja de ser una pantalla: es una barra sobre la lista y una hoja.

Cómo está hecho:
- Cada línea compra se resuelve sola con **una llamada a `/api/chat` por
  línea**; cada producto guarda su `lineaId`. Quitar o corregir la línea toca
  exactamente sus productos; un menú es una línea con varios productos y
  «Quitar todo».
- Lo repetido (mismo ingrediente o mismo SKU en otra línea) no se compra dos
  veces: la línea dice «ya está en tu lista».
- Al pedir, se va la línea cuyos productos cruzaron todos; la conversación
  pegada se va con la compra; lo demás queda marcado.
- Las compras guardan cantidad y unidad: «Repetir» vuelve a anotar cada
  producto por su nombre exacto (la búsqueda que mejor acierta en Wong).
- Pasos visibles «Arma tu lista · Revisa · Pide en Wong».

Verificado a 375×812 con `CATALOG_PROVIDER=fake` (wong.pe bloqueado en el
entorno): pegar un WhatsApp de 8 líneas (3 de conversación plegadas, menú
abierto en productos, duplicados evitados), otra marca, elegir tienda (sin
red: degrada con mensaje), revisar y pedir, compra registrada, repetir, recarga
sin re-emparejar. Consola sin errores.

Pendiente de ver con Wong real: precios de tienda en la lista, agotados,
pesables con «¿Cuánto llevas?».

## §P Estilo «puesto de mercado» y una decisión a la vez (2026-11-26)

La PO aprobó el flujo de los bocetos y pidió un diseño «menos IA, con
personalidad». Entre tres estilos (Chicha, Libreta, Mercado) eligió **Mercado**:
cabecera rojo tomate con toldo a rayas, verde hoja para el dinero y la acción,
amarillo ají para lo que espera a la familia y la letra Bricolage Grotesque.

- Bienvenida en 2 pasos: nombre de la casa → «2 de 2 · ¿Cuál es tu Wong?» (se puede saltar).
- Cada fila es una tarjeta; la que espera algo se pinta amarilla con un solo
  cartelito («¿Cuánto?» / «Elige otro»).
- Con pendientes, el botón del pie es «Decidir N cosas». Abre las hojas en
  fila, «1 de N», hasta que todo suma. Salida abierta: «Pedir así, sin decidirlo».
- Los nombres de los colores en `app/ui/sistema.ts` se mantienen; cambian los valores.

**Prueba de punta a punta (2026-11-26, catálogo de prueba, 375 px):** pasan 33 de 33
chequeos. Cubren bienvenida, escribir, pegar WhatsApp con Deshacer, conversación
plegada, sin resultado, menú, cambiar marca, cantidad ±, quitar, foto, «Decidir 1 de N»,
recarga, revisar y pedir, enlace `sc=70&qcart=1`, copiar, entregado, Mis compras,
Repetir y /editar.

Encontrado y arreglado: la cantidad escrita al inicio de la línea se ignoraba
(«2 kg de papa» salía como 1 bolsa). Ahora se lee con `cantidadEscrita()`
(`lib/libreta.ts`). Si la unidad de venta es otra y la cuenta es exacta, se
convierte (2 bolsas de 1 kg). Si no es exacta, la línea queda «¿Cuánto?»,
nunca redondeada en silencio.

Falta: lo mismo con Wong real en un celular (el sandbox no llega a wong.pe).

**Prueba con Wong real (2026-11-26, vista previa de Netlify):** el recorrido
completo funciona con Wong real.
- El enlace llena el carrito de Wong en `sc=70` con los SKU y las cantidades
  (leído del `orderForm`).
- Arreglado: lo que viene de una captura o de «Repetir» se plegaba como «frase»
  por sus nombres largos de catálogo.
- Arreglado: la cantidad del principio entraba en la búsqueda («6 huevos» → pack de 6 galletas).
- Hallazgo: el enlace no lleva la tienda. Con la tienda Aldabas el aceite
  Primor costaba S/ 17.10 en SuperCarrito y S/ 18.90 en el carrito de Wong sin
  tienda elegida. Se avisa en «Revisar y pedir»; queda pendiente verificar que,
  eligiendo la misma tienda en Wong, el precio coincide.
- Pendiente de emparejamiento: «1 kilo de pollo» → «1/2 Pollo Rostizado»;
  «3 leches gloria» → base para torta tres leches.

**Tienda primero (decisión de la PO, 2026-11-26):** sin tienda no se entra a la
lista. Después del nombre de la casa viene la pantalla «2 de 2 · ¿Cuál es tu
Wong?» (`app/ui/EligeTienda.tsx`), que tiene buscador por distrito. Si Wong no
devuelve sus tiendas, la familia puede reintentar o «Seguir sin tienda
(precios referenciales)». A quien ya usaba la app sin tienda también se le
pide al abrir.

**Bienvenida con personalidad:** la demostración se escribe sola y los
productos caen al carrito uno por uno, rotando entre tres encargos con precios
reales de Wong. El toldo se mece al llegar. Con `prefers-reduced-motion`, todo queda quieto.

**Logo con carrito vivo (pedido de la PO, 2026-11-26):**
- El logo es ahora un carrito lleno, con una botella, un tomate y un pan asomando (`app/ui/Logo.tsx`, `Carrito`). En la bienvenida las cosas caen dentro una por una.
- En la demo, cada producto que aparece cae también al carrito: el número sube y el carrito da un saltito.
- En la lista, el carrito del letrero cuenta los productos y salta cada vez que la lista crece.
- Pendiente: llevar el logo nuevo al ícono de la pestaña y a la imagen para compartir.


**La papa del carrito (decisión de la PO, 2026-11-26)** — reemplaza al carrito con compra:
- Recorrido de la marca: el carrito con cosas le pareció «aburrido» y la primera ronda de logos, «genérica». Luego eligió un cuy en carrito, pero lo descartó porque otro súper en Perú ya usa un cuy. Entre la papa, el ají amarillo y el choclo, eligió **la papa**: con chullo y un brote que hace de oreja.
- Estilo tomado de una referencia que le gustó (Goova, «parece dibujado»):
  - el borde «hierve»: tres trazos con `feTurbulence` que se alternan 8 veces por segundo;
  - la cáscara tiene rayado de lápiz;
  - todo se mueve a saltitos con `steps()`;
  - los ojos son redondos y se abren como de «ardilla loca».
- La marca dice «SUPER / CARRITO» apilado en Lilita One.
- Momentos (`app/ui/Papa.tsx`, animaciones `.sc-papa` en `sistema.css`):
  - **¡plaf!** al abrir la bienvenida: cae del cielo, aplasta el carrito, salen las ruedas y ve estrellas. Es el favorito de la PO.
  - **reposo:** el viento le vuela el chullo.
  - **le cae un tomate:** cuando la lista crece.
  - **se le cae el pan:** cuando la lista se achica.
  - **lupa:** en cada línea «buscando en Wong…».
- Ícono de pestaña, de iPhone, recortable e imagen del enlace regenerados con `herramientas/marca.mjs`.
- Con `prefers-reduced-motion` no se mueve.
- Pendiente:
  - usar «feliz» (salto con chispas) al terminar de decidir y al abrir Wong;
  - «se come algo» con la lista vacía;
  - más adelante, que la papa vaya mutando a otras variedades (idea de la PO);
  - antes de lanzar la marca, buscar «papa» en las marcas registradas de Indecopi.
