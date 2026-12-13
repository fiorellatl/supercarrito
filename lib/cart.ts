import { promises as fs } from "fs";
import path from "path";
import { buscarEnWong, buscarPorTexto, type ProductoWong } from "@/lib/wong";
import { CADENA_POR_DEFECTO, type Cadena } from "@/lib/cadenas";
import { quitarCantidadInicial, sinEncabezado } from "@/lib/libreta";
import { alCentimo, cantidadSegunVenta } from "@/lib/cantidades";
import { piezasDelEnvase, tamanoTotal } from "@/lib/homologar";
import { clavePalabras, comoSeConoce, esProductoConocido } from "@/lib/vocabulario";

type Menus = Record<string, { nombre: string; platos: string[] }>;
type Recipes = Record<string, string[]>;

const DATA = path.join(process.cwd(), "data");

// Leemos del disco en cada request para que las ediciones en /editar se vean
// de inmediato en el chat (los import estáticos de JSON se cachean).
async function cargarDatos(): Promise<{ menus: Menus; recipes: Recipes }> {
  const [menus, recipes] = await Promise.all([
    fs.readFile(path.join(DATA, "menus.json"), "utf8"),
    fs.readFile(path.join(DATA, "recipes.json"), "utf8"),
  ]);
  return { menus: JSON.parse(menus), recipes: JSON.parse(recipes) };
}

// "Compra el menú 2" -> "2". Exige la palabra "menú": el número solo, no basta.
//
// Antes tomaba el primer número del texto, y con el chat era tolerable porque
// todo el mensaje era UNA intención. Con la libreta cada línea se normaliza por
// separado y las líneas traen cantidades constantemente — "2 kg de pollo",
// "6 huevos", "papel higiénico x12"—, así que aquella regla convertía una
// cantidad en un menú entero **en silencio**. Encontrado al integrar la
// libreta, 2026-08-02.
export function extraerNumeroMenu(mensaje: string): string | null {
  const match = mensaje.match(/\bmen[uú]\s*(?:n[.º°]?\s*)?(\d+)\b/i);
  return match ? match[1] : null;
}

export type ResultadoMenu = {
  menu: string;
  platos: string[];
  ingredientes: string[];
};

async function armarListaDeMenu(mensaje: string): Promise<ResultadoMenu | null> {
  const numero = extraerNumeroMenu(mensaje);
  if (!numero) return null;

  const { menus, recipes } = await cargarDatos();
  const menu = menus[numero];
  if (!menu) return null;

  // Consolidar ingredientes de todos los platos, sin duplicados.
  const set = new Set<string>();
  for (const plato of menu.platos) {
    for (const ing of recipes[plato] ?? []) {
      set.add(ing);
    }
  }

  return {
    menu: menu.nombre,
    platos: menu.platos,
    ingredientes: [...set],
  };
}

// --- Normalizador de intención ---------------------------------------------
// El corazón del producto: no importa CÓMO llegue la intención de compra, la
// convertimos en una lista canónica de ingredientes. Hoy soportamos 3 formas;
// foto/voz vendrán después por esta misma puerta.
//
//   "menú 2"                -> menú (número) -> platos -> ingredientes
//   "ají de gallina"        -> receta (por nombre) -> ingredientes
//   "pollo, pan, aceite"    -> lista libre -> ingredientes tal cual
//
// Devuelve además un `titulo` legible para la cabecera del carrito.
export type Intencion = ResultadoMenu & { titulo: string };

// Palabras de relleno que la gente escribe pero no son ingredientes.
const RELLENO = new Set([
  "y", "e", "de", "un", "una", "unos", "unas", "el", "la", "los", "las",
  "necesito", "quiero", "comprar", "compra", "porfa", "porfavor", "para",
]);

function normalizarListaLibre(mensaje: string): string[] {
  const items = mensaje
    // comas, saltos, ";" o " y ", salvo «litro y medio» (antes salía un «medio
    // pavo» de «inca kola de litro y medio», 2026-12-10)
    .split(/[,\n;]+|\by\b(?!\s+medi[oa](?:\s*$|\s+de\b))/gi)
    .map((s) => s.trim().toLowerCase())
    .map((s) => s.replace(/^(un|una|unos|unas|el|la|los|las)\s+/i, "")) // "un pollo" -> "pollo"
    .filter((s) => s.length > 1 && /[a-záéíóúñ]/i.test(s) && !RELLENO.has(s));
  return [...new Set(items)]; // sin duplicados, preserva orden
}

export async function normalizarIntencion(mensaje: string): Promise<Intencion | null> {
  const texto = (mensaje ?? "").trim();
  if (!texto) return null;

  // 1) Menú por número.
  const menu = await armarListaDeMenu(texto);
  if (menu) return { ...menu, titulo: menu.menu };

  // 2) Receta por nombre (coincidencia flexible con data/recipes.json).
  // Sin tildes ni mayúsculas («aji de gallina»), y varias en una línea
  // («lomo saltado y ají de gallina»): solo si TODAS las partes son recetas;
  // «pan y leche» sigue siendo lista libre (evals, 2026-11-29).
  const { recipes } = await cargarDatos();
  const igual = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const receta = (parte: string) => Object.keys(recipes).find((n) => igual(n) === igual(parte));
  const partes = texto.split(/\s*(?:,|\by\b|\+)\s*/i).filter(Boolean);
  const platos = partes.map(receta);
  if (platos.length > 0 && platos.every(Boolean)) {
    const nombres = [...new Set(platos as string[])];
    const titulo = nombres.join(" y ");
    return {
      menu: titulo,
      titulo,
      platos: nombres,
      ingredientes: [...new Set(nombres.flatMap((n) => recipes[n] ?? []))],
    };
  }

  // 3) Lista libre.
  const ingredientes = normalizarListaLibre(texto);
  if (ingredientes.length === 0) return null;
  return { menu: "Tu lista", titulo: "Tu lista", platos: [], ingredientes };
}

export async function menusDisponibles(): Promise<string[]> {
  const { menus } = await cargarDatos();
  return Object.keys(menus);
}

// Resumen para la pantalla inicial: número + nombre + platos de cada menú.
// Se lee de data/ (no hardcodeado): editar en /editar se refleja aquí.
export type MenuResumen = { numero: string; nombre: string; platos: string[] };

export async function menusResumen(): Promise<MenuResumen[]> {
  const { menus } = await cargarDatos();
  return Object.entries(menus).map(([numero, m]) => ({
    numero,
    nombre: m.nombre,
    platos: m.platos,
  }));
}

// --- Wong: buscar cada ingrediente, con alternativa genérica (idea de Iris) ---

export type ItemCarrito = ProductoWong & {
  terminoUsado: string;
  alternativa: boolean; // se encontró usando un término más genérico

  // Cuánto vamos a comprar, en la `unidadVenta` del producto.
  // `undefined` = todavía no lo sabemos, y eso es un estado legítimo: un
  // producto sin cantidad NO suma al total. Preferimos un carrito incompleto
  // a un monto inventado.
  cantidad?: number;

  // La cantidad tal y como venía en la evidencia, antes de contrastarla con el
  // producto. Se conserva porque el usuario puede cambiar de producto y el
  // sustituto venderse en otra unidad: "1 un" no significa nada si el nuevo
  // producto va al peso.
  cantidadPedida?: number;
  unidadPedida?: "kg" | "un" | "l";
  envasePedido?: string; // «una bolsa»: se pregunta cuántos
};

// Una intención de compra: qué producto y, si se sabe, cuánto.
// `envase`: «una bolsa», una medida que no se puede contar. La línea queda sin
// cantidad y se pregunta cuántos.
export type Pedido = { producto: string; cantidad?: number; unidad?: "kg" | "un" | "l"; envase?: string };

// La cantidad que traía la evidencia solo sirve si habla la misma unidad que el
// producto. La captura dice "Queso Edam · 1 un" pero Wong lo vende al peso: esa
// cantidad no significa nada aquí, así que queda pendiente en vez de mentir.
// Un producto por pieza sin cantidad explícita es 1: no hay nada que preguntar.
function cantidadAplicable(p: ProductoWong, pedido: Pedido): number | undefined {
  const unidad = p.unidadVenta ?? "un";
  if (pedido.envase) return undefined;
  // «8 panes» son ocho panes sueltos; si la tienda solo tiene pan de molde (Flora y
  // Fauna, 2026-12-10), no son 8 bolsas: la línea pregunta cuántos.
  const pidio = limpiar(terminoDeBusqueda(pedido.producto));
  if (pedido.cantidad && pedido.cantidad > 1 && /^pan(?:es|cito|citos)?$/.test(pidio) && /\bmolde\b/.test(limpiar(p.nombre ?? ""))) return undefined;
  // Pedido con su unidad: la misma regla que la pantalla (lib/cantidades.ts).
  if (pedido.cantidad && pedido.unidad) return cantidadSegunVenta(p, pedido.cantidad, pedido.unidad, pedido.producto).cantidad;
  return unidad === "un" ? (pedido.cantidad && !pedido.unidad ? pedido.cantidad : 1) : undefined;
}

// El sufijo de venta ("x kg", "x un") ENVENENA la búsqueda de Wong cuando el
// nombre del producto es corto. Medido, no supuesto:
//
//   "Maracuyá x kg"  -> Gallina Sin Menudencia Sadia x kg
//   "Pepinillo x un" -> Ostras Vivas x un
//   "Pepinillo"      -> Pepinillo x un  ✅
//
// Con nombres largos ("Zapallito Italiano x un") es inofensivo, así que quitarlo
// siempre es seguro. Este arreglo determinista valía 8 puntos de precisión en el
// experimento del extractor — más que cambiar de modelo, y gratis.
// ...pero quitarlo SIEMPRE tampoco vale. Medido igual de bien:
//
//   "Mango Kent Wong x kg" -> Mango Edward Wong x kg  ✅
//   "Mango Kent Wong"      -> Helado Wong Premium Mango ❌
//
// Con nombres largos el sufijo AYUDA (empuja hacia el producto fresco); con
// cortos ESTORBA. No hay una regla fija buena, así que no la inventamos:
// buscamos las dos formas y nos quedamos con el resultado que de verdad se
// parece a lo que pidió el usuario. Es una búsqueda extra solo para los
// términos que traen sufijo, y todas van en paralelo.
const SUFIJO_DE_VENTA = /\s+(?:x|por)\s+(?:kg|kilo|kilos|un|und|unid|unidad|unidades)\.?\s*$/i;

export function terminoDeBusqueda(texto: string): string {
  // Y por delante, el encabezado del mensaje: "mami compra 2 kg de pollo" se
  // busca como "2 kg de pollo". Ver `sinEncabezado` — lista cerrada, solo al
  // principio, y solo para BUSCAR: la línea escrita no se toca.
  const sinCabeza = sinEncabezado(texto) || texto;
  // La cantidad del principio tampoco se busca: ya viaja aparte (ver
  // `cantidadEscrita` en lib/libreta.ts). Con ella dentro, Wong contestaba a
  // «6 huevos» con un pack de 6 galletas (prueba con Wong real, 2026-11-26).
  const sinCantidad = quitarCantidadInicial(sinCabeza);
  return sinCantidad.replace(SUFIJO_DE_VENTA, "").replace(/\s+/g, " ").trim() || texto.trim();
}

const ENVASE_DELANTE = /^\s*(?:six\s?pack|two\s?pack|tri\s?pack|pack|paquete|plancha|caja|cajita|latas?|latitas?|tarros?|botellas?|frascos?)\s+(?:de\s+)?(?=\S)/i;
// «atún en lata»: el envase dicho al final tampoco se le pregunta a la tienda.
// Wong contestaba «lata de atún» con 3 latas de atún y 10 de comida para gato,
// porque buscaba la palabra «lata» (medido el 2026-12-06). Con «atún» trae 40.
const ENVASE_DETRAS = /\s+en\s+(?:latas?|tarros?|botellas?|frascos?)\s*$/i;
const ENVASE_SIMPLE = /^\s*(?:latas?|latitas?|tarros?|botellas?|frascos?)\s+(?:de\s+)?(?=\S)/i;
const sinEnvase = (q: string) => q.replace(ENVASE_DELANTE, "").replace(ENVASE_DETRAS, "").trim() || q;

function unidadDelSufijo(texto: string): "kg" | "un" | undefined {
  const m = texto.match(SUFIJO_DE_VENTA);
  if (!m) return undefined;
  return /kg|kilo/i.test(m[0]) ? "kg" : "un";
}

const SIN_VALOR = new Set(["de", "del", "la", "el", "los", "las", "en", "y", "con", "para"]);
const limpiar = (s: string) =>
  (s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// «limones» busca limón: sin plural, para que la palabra calce con «Limón x kg»
// y con su categoría. Antes ganaba «Marshmellows Mr. Mallo Limones»
// (prueba de punta a punta, 2026-12-05).
const raiz = (w: string) => (w.length > 4 ? w.replace(/(?<=[^aeiou])es$|s$/, "") : w);
const clavesDe = (consulta: string) =>
  limpiar(terminoDeBusqueda(consulta))
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !SIN_VALOR.has(w))
    .map(raiz);

// ¿Cuánto se parece lo que devolvió Wong a lo que pidió el usuario?
function puntuarResultado(
  consulta: string,
  p: ProductoWong,
  unidadEsperada?: "kg" | "un"
): number {
  if (!p.encontrado) return -1;
  const claves = clavesDe(consulta);
  const nombre = limpiar(p.nombre ?? "");
  const aciertos = claves.filter((k) => nombre.includes(k)).length;
  let punto = claves.length > 0 ? aciertos / claves.length : 0;
  // Desempate: si el usuario dijo "x kg", preferimos algo que se venda al peso.
  if (unidadEsperada && (p.unidadVenta ?? "un") === unidadEsperada) punto += 0.15;
  return punto;
}

// --- Clase de producto: el arreglo mínimo de confianza (decisión 17) ---------
//
// NO es un motor de ranking, y no se abre ese sprint. Es una reordenación del
// Top-6 que YA traemos, apoyada en H7: *el producto correcto casi siempre está
// entre los candidatos; el problema es cuál va primero.*
//
// Ataca exactamente los tres fallos que rompen la confianza en el primer uso:
//   `huevos` → Cortador de Huevos · `leche` → chocolates · `pan` → moldes.
//
// Tres reglas, y ninguna más:
//   1. Si la TIENDA clasifica el producto en la categoría que se pidió, va
//      delante. Es la señal más fiable y ya venía en la respuesta: distingue un
//      arroz de un *combo de pollo con arroz chaufa* sin que inventemos nada.
//   2. Un utensilio nunca puede ser el primero cuando se pidió un alimento.
//   3. A igualdad, si el nombre empieza por lo que pidió la familia, va delante.
//
// Nada se esconde ni se descarta: los candidatos siguen todos ahí como
// alternativas, que es de donde sale el aprendizaje. Solo cambia el orden.
const UTENSILIO =
  /\b(cortador(?:a|es)?|rallador(?:a|es)?|molde(?:s)?|exprimidor(?:a|es)?|batidor(?:a|es)?|licuadora(?:s)?|pelador(?:a|es)?|mandolina(?:s)?|colador(?:es)?|escurridor(?:es)?|cocedor(?:a|es)?|hervidor(?:a|es)?|separador(?:a|es)?|sartenes?|sarten|olla(?:s)?|cuchillo(?:s)?|espatula(?:s)?|cucharon(?:es)?|batidora(?:s)?|tostadora(?:s)?|waflera(?:s)?|freidora(?:s)?|distribuidor(?:a|es)?|dispensador(?:a|es)?|dosificador(?:a|es)?|comederos?|bebederos?|palas?)\b/i;

// Las marcas de comida de mascota también: Plaza Vea daba un paté Felix por
// «menudencia» (2026-12-08).
const MASCOTA_MARCA = /\b(?:felix|whiskas|pedigree|mimaskot|dog chow|cat chow|purina|ricocan|ricocat)\b/;
const MASCOTA = /\b(?:mascotas?|perros?|perritos?|gatos?|gatitos?|cachorros?|ricocan|ricocat|felix|whiskas|pedigree|mimaskot|dog chow|cat chow|purina)\b/;
// «Paquete 6un» es como Plaza Vea y Makro escriben un pack («Leche Gloria Lata
// 390g Paquete 6un»): sin esto, «leche» salía con seis latas por defecto.
// Solo si cada envase dice cuánto trae (g, ml…) y son hasta 12: «Huevos Paquete
// 30un», «Servilletas Paquete 100un» o «Papel Higiénico Paquete 8un» son una
// sola cosa, no un pack.
const PAQUETE = /\bpaquete\s?(?:[2-9]|1[0-2])\s?un\b/;
const CON_TAMANO = /\d\s?(?:g|gr|kg|ml|l|lt)\b/;
const esPack = (nombre: string) => /\b(?:twopack|tripack|sixpack|pack)\b/.test(nombre) || (PAQUETE.test(nombre) && CON_TAMANO.test(nombre));


// --- Lo que la gente suele querer: base antes que derivado ------------------
//
// Pedido de la PO (2026-12-06): «quien busca atún busca latas de atún, no un
// paté de atún». Regla general, sin lista de productos: en el nombre de un
// producto, en español, la palabra que manda va primero. «Filete de Atún
// Florida» es atún; «Paté Sabor Atún», «Galletas de Arroz», «Chocolate con
// Leche» o «Distribuidor de Champú» no lo son: el atún, el arroz o la leche
// son su ingrediente o su sabor. Delante solo puede ir cómo se presenta
// (filete, trozos, lata, pack…), nunca otro producto.
const PRESENTACION = new Set([
  "filete", "filetes", "trozo", "trozos", "lomo", "lomos", "grated", "porcion", "porciones",
  "twopack", "tripack", "sixpack", "pack", "paquete", "lata", "latas", "bolsa", "caja", "botella",
  "frasco", "tarro", "doypack", "fourpack", "x",
]);
const palabrasDe = (s: string) => limpiar(s).split(/[^a-z0-9]+/).filter(Boolean);

// true = lo pedido es el producto; false = lo pedido es su ingrediente o sabor;
// undefined = el nombre no lo dice (otra palabra: «Shampoo» para «champú»).
function esElProducto(clave: string, nombre: string): boolean | undefined {
  const palabras = palabrasDe(nombre);
  const i = palabras.findIndex((w) => raiz(w) === raiz(clave));
  if (i < 0) return undefined;
  return palabras.slice(0, i).every((w) => PRESENTACION.has(w) || SIN_VALOR.has(w) || /^\d/.test(w));
}

// Versiones especiales: buenas para quien las pide, pero no la apuesta por
// defecto. Wong ponía primero «Coca Cola Sin Azúcar» para «gaseosa», Plaza Vea
// «Yogurt Griego» para «yogurt» y «Leche Light» para «leche». Quien las necesita
// lo dice en Mis preferencias (y ahí «lo necesito» deja solo esas).
// La leche condensada o chocolatada es leche, pero no la que se pide al decir «leche».
// Lo ya preparado tampoco: «bistec» traía un bistec apanado y «frejol», unos
// frejoles aderezados en lata (prueba con 119 productos, 2026-12-06).
// «Parcialmente descremado» es como se llama el yogurt Gloria de siempre: no cuenta.
const ESPECIAL = /\+ ?pro\b|\b(?:condensada|chocolatada|sabor (?:a )?chocolate|apanad[ao]s?|empanizad[ao]s?|aderezad[ao]s?|sin azucar|light|diet|sin lactosa|deslactosad[ao]|(?<!parcialmente )descremad[ao]|griego|skyr|kefir|quark|sin gluten|proteic[ao]|keto|sin sal|con miel|ninos|0%? azucar|aceite de (?:oliva|coco|sesamo|ajonjoli|palta|linaza)|extra virgen|aceites? esencial(?:es)?)\b/;

// ¿Qué tan buen candidato es, más allá del orden que trajo el proveedor?
type Contexto = { hayBase: boolean; haySuelto: boolean };
// Todas las palabras escritas están en el nombre: con «uva red globe» solo
// suben las Red Globe; con «uva», cualquiera.
function cubreLoPedido(loPedido: string, p: ProductoWong): boolean {
  return puntuarResultado(loPedido, p) >= 0.99;
}

function puntuarCandidato(consulta: string, p: ProductoWong, pedido?: Pedido, ctx: Contexto = { hayBase: false, haySuelto: true }): number {
  if (!p.encontrado) return -99;
  const nombre = limpiar(p.nombre ?? "");
  // «lata de atún»: la palabra «lata» no hace a un atún mejor que otro (Wong
  // escribe «Lata» en unos nombres y en otros no).
  const loPedido = consulta.replace(ENVASE_SIMPLE, "").replace(ENVASE_DETRAS, "").trim() || consulta;
  let punto = puntuarResultado(loPedido, p);

  const claves = clavesDe(consulta);

  // 1. Lo que dice la tienda. `arroz` → "Abarrotes/Arroz/…" gana a
  //    "Comidas y Rostizados/…"; `pollo` → "Cortes de Pollo" gana a un combo
  //    rostizado. Pesa más que todo lo demás porque es un dato, no una heurística.
  const ruta = limpiar(p.categoriaRuta ?? p.categoria ?? "");
  if (ruta && claves.some((k) => ruta.includes(k))) punto += 0.6;

  // 2. Un utensilio se va al fondo. No se borra: sigue siendo una alternativa,
  //    y quizá era justo lo que quería — pero nunca es la apuesta por defecto.
  //    «Pan de Molde» es pan, no un molde; y si la familia pidió el utensilio
  //    («molde para torta»), no se castiga (evals B-026/B-033, 2026-11-29).
  const sinPanDeMolde = nombre.replace(/\bpan(?:es)? de molde\b/g, "pan");
  if (UTENSILIO.test(sinPanDeMolde) && !UTENSILIO.test(limpiar(consulta))) punto -= 1.5;

  // 3. Desempate: en español el sustantivo principal del producto va primero.
  //    Lo que va delante puede ser solo la presentación: «Filete de Atún» empieza
  //    por atún igual que «Atún Claro Palacio de Oriente» (antes solo valía la
  //    segunda, y «atún» salía con una lata española de aceite de oliva).
  const nucleo = clavesDe(sinEnvase(terminoDeBusqueda(consulta)));
  if (nucleo.length > 0 && esElProducto(nucleo[0], p.nombre ?? "")) punto += 0.3;

  // 3b. Base antes que derivado: si entre los candidatos hay el producto mismo,
  //     lo que solo lo lleva de ingrediente o sabor va detrás («paté de atún»,
  //     «galletas de arroz», «chocolate con leche»). No aplica si lo escrito es
  //     la marca («gloria», «inca kola»). Nada se esconde: sigue como opción.
  if (ctx.hayBase && nucleo.length > 0 && esElProducto(nucleo[0], p.nombre ?? "") === false && !limpiar(p.marca ?? "").includes(nucleo[0]))
    punto -= 0.8;

  // 3c. La versión de siempre antes que la especial, salvo que se pida.
  if (ESPECIAL.test(nombre) && !ESPECIAL.test(limpiar(consulta))) punto -= 0.4;

  // 4. Un pack no es la apuesta por defecto si nadie pidió un pack. La tienda
  //    pone primero «Twopack Aceite Primor» y «Sixpack Leche Gloria»: es su
  //    forma de vender más, no lo que escribió la familia. Medido el 2026-11-27.
  //    Sigue ahí como alternativa, y la memoria de compra lo sube si es su formato.
  //    Solo si la tienda tiene también el suelto: en Makro todo el atún viene
  //    de 6 en 6, y castigarlos a todos ponía primero el único que no dice su
  //    tamaño («Grated de Atún Paquete 6un»).
  if (ctx.haySuelto && esPack(nombre) && !esPack(limpiar(consulta))) punto -= 0.5;

  // 5. La comida de mascota no es la apuesta por defecto si nadie habló de una
  //    mascota: «atún» traía un Ricocat y «pollo», un Purina. Mismo trato que
  //    el utensilio: al fondo, nunca fuera.
  //    Makro no la llama «Mascotas» sino «Comida para gatos»: vale la palabra.
  if ((/^mascotas\b/.test(ruta) || MASCOTA.test(ruta)) && !MASCOTA.test(limpiar(consulta))) punto -= 1.5;
  //    Y el snack de lo fresco: «camote» y «yuca» traían Inka Chips en Wong,
  //    Metro y Plaza Vea, porque su sección se llama «Chifles, Camotes, Yucas».
  //    Lo mismo la comida lista: «frejol» traía «Frejoles con Tocino».
  //    Solo la última sección: en Wong las galletas viven en «Galletas, Snacks y Golosinas».
  const seccion = ruta.split("/").filter(Boolean).pop() ?? "";
  if (/\b(?:snacks?|piqueos?|chifles|comidas (?:empacadas|preparadas|listas))\b/.test(seccion) && !/\b(?:snacks?|chips|hojuelas?|chifles?|piqueos?|fritas?)\b/.test(limpiar(consulta))) punto -= 1;
  //    Lo importado, después de lo de acá: «cerveza» traía primero Stella Artois
  //    (Wong), Heineken (Metro), Coronita (Plaza Vea) y Classe Royale (Makro),
  //    porque las tiendas ordenan por lo que venden caro (PO 2026-12-07).
  if (/\bimportad[oa]s?\b/.test(seccion) && !/\bimportad[oa]s?\b/.test(limpiar(consulta))) punto -= 0.5;
  //    Igual lo del auto: «champú» traía en Plaza Vea un champú para el carro.
  if (/\bauto(?:s|motriz)?\b/.test(ruta) && !/\b(?:auto|autos|carro|carros)\b/.test(limpiar(consulta))) punto -= 1.5;

  // 6. Lo que la familia sí pidió como pack («six pack de cerveza») va delante.
  const pidioPack = /\b(?:six\s?pack|two\s?pack|tri\s?pack|pack|paquete|plancha)\b/.test(limpiar(consulta));
  if (pidioPack && /\b(?:twopack|tripack|sixpack|pack|paquete|plancha)\b/.test(nombre)) punto += 0.5;

  // 7. Un combo («Pack Pollo Rostizado + Papas + Cerveza») no es lo que se
  //    pidió, ni una variante que cambia el producto («Cerveza Cero»). Al
  //    fondo, como el utensilio; nunca fuera.
  if (/\s\+\s/.test(p.nombre ?? "") && !/\+/.test(consulta)) punto -= 1;
  if (VARIANTE.test(nombre) && !VARIANTE.test(limpiar(consulta))) punto -= 0.5;

  // 7b. La fruta y la verdura de siempre se compran al peso: «uva» en Metro ponía
  //     primero una Shine Muscat de 800 g, la más cara por kilo, delante de la
  //     Red Globe x kg (2026-12-07). Si se pide un envase o una variedad, manda eso.
  if (/\b(?:frutas|verduras)\b/.test(ruta) && p.unidadVenta === "kg" && cubreLoPedido(loPedido, p)) punto += 0.3;

  // 8. Lo agotado no es la apuesta por defecto. Se sigue viendo, con su aviso.
  if (p.disponible === false) punto -= 0.3;

  // 9. Lo que calza con lo pedido: «huevos 15» → la bandeja de 15, «1 kg de
  //    azúcar» → la bolsa de 1 kg, «aceite primor 1L» → la botella más cercana
  //    al litro. Antes salía primero la de 30 o la de 5 kg y la línea quedaba
  //    pendiente con «Llevar 1 de 30» (prueba de punta a punta, 2026-12-05).
  //    Al peso, todo calza (lo que no da justo se propone de un toque): pedir
  //    «250 g de jamón» pone delante el jamón al peso, no el paquete de 200 g.
  //    Solo entre los que dicen todo lo escrito: «aceite primor 1L» no sube
  //    un aceite de oliva de 1 L por delante de los Primor.
  const cubreTodo = puntuarResultado(loPedido, p) >= 0.99;
  const alPeso = cubreTodo && pedido?.unidad === "kg" && p.unidadVenta === "kg";
  //    Solo cuenta si el envase dice cuánto trae: «6 huevos» contra unas
  //    claras de huevo de 500 g «calzan» por no decir nada (evals C-023).
  const diceCuanto =
    pedido?.unidad === "un" ? (tamanoTotal(p.nombre ?? "")?.unidad === "un" || !!piezasDelEnvase(p.nombre ?? "")) : true;
  //    Y solo si son pocos envases: «2 litros de leche» ponía primero ocho
  //    botellitas de 250 ml con sabor a vainilla, porque «calzaban» (2026-12-10).
  const cuantos = !alPeso && cubreTodo && diceCuanto && pedido?.cantidad && pedido.unidad ? cantidadSegunVenta(p, pedido.cantidad, pedido.unidad, pedido.producto).cantidad : undefined;
  if (alPeso || (cuantos != null && (pedido?.unidad === "un" || cuantos <= 4))) punto += 0.4;
  //    Kilos pedidos son algo sólido, litros algo líquido: «detergente ariel 2
  //    kilos» es el de polvo, no el líquido de 3,7 L.
  const contenido = pedido?.unidad === "kg" || pedido?.unidad === "l" ? tamanoTotal(p.nombre ?? "") : null;
  if (contenido && (contenido.unidad === "ml" ? pedido?.unidad === "kg" : contenido.unidad === "g" && pedido?.unidad === "l")) punto -= 0.3;
  // «six pack» es de 6: el de 12 va detrás.
  const piezasPedidas = pidioPack ? piezasDelEnvase(consulta) : null;
  if (piezasPedidas && piezasDelEnvase(p.nombre ?? "") === piezasPedidas) punto += 0.3;
  const quiere = tamanoTotal(limpiar(terminoDeBusqueda(consulta)));
  const tiene = quiere && tamanoTotal(p.nombre ?? "");
  if (cubreTodo && quiere && tiene && quiere.unidad === tiene.unidad) {
    const dif = Math.abs(tiene.valor - quiere.valor) / quiere.valor;
    if (dif <= 0.02) punto += 0.4;
    else if (dif <= 0.15) punto += 0.3;
  }

  return punto;
}

const VARIANTE = /\b(?:cero|zero|sin alcohol)\b/;

// --- «No lo encontré» antes que cualquier cosa -------------------------------
//
// Cuando el supermercado no tiene lo pedido, su buscador igual contesta algo:
// Makro daba un quitaesmalte para «curitas», un jamón para «pañitos húmedos»
// y unas papas al hilo para «hilo dental»; Plaza Vea, una empanada para
// «comida de perro» (prueba con 119 productos, 2026-12-06). Pedido de la PO
// (2026-12-07): decir «no lo encontré». Principio: carrito incompleto y honesto
// antes que completo e inventado.
//
// Se parece si el nombre trae más de la mitad de las palabras pedidas, o si
// entre el nombre, la marca y la sección de la tienda están todas. Los nombres
// distintos para lo mismo (champú → Shampoo) van en las palabras de la casa.
// Con tipeo también se parece: «aseite» es aceite (una letra de diferencia en
// palabras de 5 o más), igual que lo entiende el buscador de la tienda.
const SINONIMOS: Record<string, string[]> = {
  chancho: ["cerdo"],
  champu: ["shampoo"],
  panitos: ["toallitas"],
  frejol: ["frijol"],
  frejoles: ["frijoles"],
  bistec: ["bisteck"],
  palta: ["aguacate"],
  curitas: ["apositos", "banditas"],
  inka: ["inca"],
  // «manteca» en Lima muchas veces es mantequilla; «jabón de ropa» es el detergente;
  // «comida de perro» se vende como «alimento para perro».
  manteca: ["mantequilla"],
  jabon: ["detergente"],
  comida: ["alimento"],
};
function unaLetra(a: string, b: string): boolean {
  // La primera letra no se equivoca: «aseite» es aceite, pero «purita» no es «curita»
  // (Flora y Fauna daba unas rosquitas La Purita por «curitas», 2026-12-07).
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5 || a[0] !== b[0]) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
// Palabra entera (o su plural), no metida dentro de otra: «toyo» no es
// «Toyota» (Plaza Vea y Wong daban un Lego Toyota por «toyo», 2026-12-08).
// Una letra de más al final o al principio sí vale: «arros» → arroz, «2 leches»
// → leche, «igienico» → higiénico.
const esLaPalabra = (w: string, clave: string) =>
  w === clave ||
  raiz(w) === clave ||
  (w.length - clave.length === 1 && (w.startsWith(clave) || w.endsWith(clave))) ||
  (w.startsWith(clave) && w.slice(clave.length) === "es");
function aparece(clave: string, texto: string, palabras: string[]): boolean {
  if (palabras.some((w) => esLaPalabra(w, clave))) return true;
  if ((SINONIMOS[clave] ?? []).some((s) => texto.includes(s))) return true;
  return palabras.some((w) => unaLetra(w, clave));
}
const FUERA_DEL_SUPER = /^(?:calzado|moda|ropa|vestuario|jugueteria|juguetes|tecnologia|electro\w*|computo|computacion|deportes|muebles|dormitorio|libreria|ferreteria|automotriz)\b/;
function seParece(consulta: string, p: ProductoWong): boolean {
  const claves = clavesDe(sinEnvase(terminoDeBusqueda(consulta)));
  if (claves.length === 0) return true; // «té»: nada con qué medir, se respeta a la tienda
  const nombre = limpiar(p.nombre ?? "");
  const ruta = limpiar(p.categoriaRuta ?? p.categoria ?? "");
  const pedido = limpiar(consulta);
  // Lo que dice «sin alcohol» es lo contrario de alcohol; lo que lo trae solo
  // «con» («Queso de Cabra con … pimiento») lo lleva de ingrediente: ninguno es
  // lo pedido, salvo que la sección de la tienda lo diga (Flora y Fauna, 2026-12-07).
  const soloAcompana = (k: string) =>
    (new RegExp(`(?:\\bsin|\\b0%?) ${k}`).test(nombre) && !pedido.includes(`sin ${k}`) && !new RegExp(`\\b0%? ${k}`).test(pedido)) ||
    (!ruta.includes(k) &&
      !/\bcon\b/.test(pedido) &&
        !nombre.split(" con ")[0].includes(k) &&
        nombre.split(" con ").slice(1).join(" ").includes(k));
  if (claves.some(soloAcompana)) return false;
  // Comida de mascota solo si se pidió para la mascota.
  if ((MASCOTA.test(ruta) || /^mascotas\b/.test(ruta) || MASCOTA_MARCA.test(nombre)) && !MASCOTA.test(pedido)) return false;
  // Lo de la casa pedido («chancho», «leche») y la tienda contesta con ropa,
  // juguetes o aparatos: Plaza Vea daba unas pantuflas de chancho y un monitor
  // médico por «lehe» (2026-12-08). No se parece, salvo que la sección lo diga.
  const departamento = ruta.split("/").filter(Boolean)[0] ?? "";
  if (FUERA_DEL_SUPER.test(departamento) && claves.some((k) => esProductoConocido(k)) && !claves.some((k) => ruta.includes(k))) return false;
  // Y el huevo de chocolate no es un huevo: Wong daba un Kinder Joy por «huevos
  // rosados» (2026-12-10).
  if (claves.some((k) => raiz(k) === "huevo") && /chocolat|golosin|confiter/.test(ruta) && !/chocolat|sorpresa|kinder/.test(pedido)) return false;
  // «Sidra» en Navidad es la bebida, y la bebida se llama «Sidra …». El vinagre
  // de sidra, sus cápsulas, una salsa de sidra y menta o la mesa «Isidra» no lo
  // son (canasta navideña, 2026-12-11): mejor «no lo encontré».
  if (claves.includes("sidra") && !/^sidra\b/.test(nombre) && !/\bvinagre\b/.test(pedido)) return false;
  const palabras = palabrasDe(nombre);
  const enNombre = claves.filter((k) => aparece(k, nombre, palabras)).length;
  if (enNombre / claves.length > 0.5) return true;
  const todo = limpiar(`${p.nombre ?? ""} ${p.marca ?? ""} ${p.categoriaRuta ?? p.categoria ?? ""}`);
  return claves.every((k) => aparece(k, todo, palabrasDe(todo)));
}

// La misma frase dicha de otra forma, para cuando la tienda no contesta nada:
// «de» por «para» («jabón de ropa» → «jabón para ropa») y las palabras con su
// sinónimo de la tienda («comida» → «alimento»). Hasta dos; solo se usan si la
// primera búsqueda no trajo nada parecido, así que no cuestan en lo demás.
// Solo las que nombran lo mismo («curitas» → «apósitos» traía un pañal multiuso).
const OTRA_PALABRA: Record<string, string> = { comida: "alimento", chancho: "cerdo", manteca: "mantequilla" };
// Lo mismo con otro nombre, frase entera: si la tienda no vende «hot dog» con
// ese nombre, se le pregunta por «salchicha» (Flora y Fauna, 2026-12-08).
// «huevos rosados» son los pardos: Wong no los llama rosados (2026-12-10).
const OTRA_FRASE: Record<string, string> = { "hot dog": "salchicha", "huevos rosados": "huevos pardos", "huevo rosado": "huevos pardos" };
function reescrituras(texto: string): string[] {
  const base = terminoDeBusqueda(texto).toLowerCase().trim();
  const frase = OTRA_FRASE[limpiar(base)];
  if (frase) return [frase];
  // Una letra de diferencia con un producto conocido: «lehe gloria» → «leche gloria».
  const corregida = comoSeConoce(base, { unaLetra: true });
  if (limpiar(corregida) !== limpiar(base)) return [corregida];
  const conPara = base.replace(/\bde\b/g, "para");
  const palabras = (t: string) =>
    t.split(/\s+/).map((w) => OTRA_PALABRA[limpiar(w)] ?? w).join(" ");
  const salen = [conPara, palabras(conPara), palabras(base)];
  return [...new Set(salen)].filter((t) => t !== base).slice(0, 2);
}

// Reordena el Top-N devuelto por el proveedor. Es agnóstico del proveedor a
// propósito: FakeWong y WongVTEX pasan por aquí igual, y ninguno se nombra.
function reordenarPorClase(consulta: string, p: ProductoWong, pedido?: Pedido): ProductoWong {
  const { alternativas, ...cabeza } = p;
  if (!p.encontrado) return p;

  // Lo que no se parece a lo pedido no se ofrece como si lo fuera.
  const parecidos = [cabeza as ProductoWong, ...(alternativas ?? [])].filter((c) => !c.encontrado || seParece(consulta, c));
  if (parecidos.length === 0) {
    return { ingrediente: p.ingrediente, encontrado: false, motivo: "sin resultados", proveedor: p.proveedor };
  }
  const candidatos = parecidos;
  // ¿Trajo la tienda el producto mismo? Solo entonces el derivado va detrás.
  // ¿Y lo trajo suelto, sin paquete? Solo entonces el pack va detrás.
  const nucleo = clavesDe(sinEnvase(terminoDeBusqueda(consulta)));
  const hayBase = nucleo.length > 0 && candidatos.some((c) => c.encontrado && esElProducto(nucleo[0], c.nombre ?? ""));
  const haySuelto = candidatos.some(
    (c) => c.encontrado && !/\b(?:pack|paquete|twopack|tripack|sixpack)\b/.test(limpiar(c.nombre ?? "")) && (!hayBase || esElProducto(nucleo[0], c.nombre ?? "") === true)
  );
  // Lo que dice todo lo escrito (en el nombre, la marca o la sección) va antes:
  // Gloria llama «Reconstituida» a su leche de lata, que vive en «Leche
  // Evaporada»; sin esto, «leche evaporada gloria» empezaba por una UHT.
  const ordenados = candidatos
    .map((c) => conLoQueNoDice(consulta, c))
    .map((c, i) => ({ c, i, punto: puntuarCandidato(consulta, c, pedido, { hayBase, haySuelto }) - 0.3 * (c.noVi?.length ?? 0) }))
    // En empate manda el orden del proveedor: no cambiamos nada sin razón.
    .sort((a, b) => b.punto - a.punto || a.i - b.i)
    .map((x) => x.c);

  // Hasta 24 (pedido de la PO, 2026-11-29 y 2026-12-05: ante «pan de molde»
  // la familia quiere ver todos los panes de molde). Antes era el Top-6, luego 16.
  const [mejor, ...resto] = ordenados;
  return { ...mejor, alternativas: resto.slice(0, 23) };
}

// La palabra escrita que no dice NINGUNO de los resultados, si la hay.
function palabraQueNadieDice(p: ProductoWong): string | undefined {
  if (!p.encontrado) return undefined;
  const todos = [p, ...(p.alternativas ?? [])];
  return (p.noVi ?? []).find((w) => todos.every((c) => (c.noVi ?? []).includes(w)));
}

// Lo escrito que el producto no dice, con las mismas tolerancias que seParece
// (sinónimos, una letra). Se escribe como lo escribió la familia.
function conLoQueNoDice(consulta: string, c: ProductoWong): ProductoWong {
  if (!c.encontrado) return c;
  const texto = limpiar(`${c.nombre ?? ""} ${c.marca ?? ""} ${c.categoriaRuta ?? c.categoria ?? ""}`);
  const palabras = palabrasDe(texto);
  const escritas = sinEnvase(terminoDeBusqueda(consulta)).split(/\s+/).filter(Boolean);
  // Lo que va tras «sin» no se busca escrito: «harina sin preparar» no dice «preparar».
  const noVi = escritas.filter((w, i) => {
    if (i > 0 && limpiar(escritas[i - 1]) === "sin") return false;
    const k = clavesDe(w)[0];
    return !!k && !aparece(k, texto, palabras);
  });
  return noVi.length ? { ...c, noVi } : c;
}

// --- Instrumentación de matching (solo investigación) ------------------------
// NO es una funcionalidad del producto: es una herramienta para entender POR QUÉ
// el sistema eligió un producto durante las entrevistas. Se activa con
// DEBUG_MATCHING=1 en el servidor y nunca se pinta en la interfaz.
export const DEBUG_MATCHING = process.env.DEBUG_MATCHING === "1";

export type IntentoMatching = {
  estrategia: string;
  consulta: string;
  encontrado: boolean;
  resultado?: string;
  unidadVenta?: string;
  score?: number;
};

export type TrazaMatching = {
  consultaOriginal: string;
  consultaNormalizada: string;
  intentos: IntentoMatching[];
  elegido?: string;
  motivo: string;
};

function anotar(
  estrategia: string,
  consulta: string,
  p: ProductoWong,
  score?: number
): IntentoMatching {
  return {
    estrategia,
    consulta,
    encontrado: !!p.encontrado,
    resultado: p.nombre ?? p.motivo,
    unidadVenta: p.unidadVenta,
    score: score != null ? Math.round(score * 100) / 100 : undefined,
  };
}

// --- Palabras de la casa -----------------------------------------------------
//
// Hay palabras que en Lima quieren decir algo que la tienda no sabe. «Pan» es
// pan francés; Wong contestaba con un brioche de hamburguesa y Plaza Vea y
// Makro con panetones. Para esas, y solo para esas, se le pregunta a la tienda
// por lo que la gente quiere decir, en el orden que dijo la PO (2026-12-06):
// primero el pan francés, luego el de molde, luego el congelado. Es
// configuración, no IA: una palabra nueva se agrega aquí, con su porqué.
const PALABRAS_DE_LA_CASA: Record<string, string[]> = {
  pan: ["pan frances", "pan de molde", "pan congelado"],
  // Lo mismo con otro nombre en la tienda (prueba con 119 productos, 2026-12-06):
  // la menestra es «Frijol Canario» y «frejol» traía vainitas y frejoles con tocino;
  // Wong escribe «Bisteck» y «bistec» traía solo un bistec apanado.
  frejol: ["frijol", "frejol"],
  bistec: ["bisteck", "bistec"],
  champu: ["shampoo", "champu"],
  "panitos humedos": ["toallitas humedas", "panitos humedos"],
  // Makro no contesta «algodón» a secas, pero sí «algodón hidrófilo» y «algodón en
  // discos»; Wong contestaba «papel de baño» con pañuelos (2026-12-07).
  algodon: ["algodon", "algodon hidrofilo", "algodon en discos"],
  "papel de bano": ["papel higienico"],
  // Plaza Vea contesta «papa» con Inka Chips (2026-12-10).
  papa: ["papa amarilla", "papa blanca", "papa"],
};
const POR_GRUPO = 8;

async function buscarPalabraDeLaCasa(q: string, cadena: Cadena, pedido?: Pedido): Promise<ProductoWong | null> {
  const clave = limpiar(sinEnvase(q)).replace(/\s+/g, " ").trim();
  const grupos = PALABRAS_DE_LA_CASA[clave] ?? PALABRAS_DE_LA_CASA[raiz(clave)];
  if (!grupos) return null;
  const respuestas = await Promise.all(grupos.map((g) => buscarEnWong(g, cadena).catch(() => null)));
  const vistos = new Set<string>();
  const juntos: ProductoWong[] = [];
  respuestas.forEach((r, i) => {
    if (!r?.encontrado) return;
    const comoLoEscribio = (c: ProductoWong) => ({ ...c, ingrediente: q });
    const orden = reordenarPorClase(grupos[i], { ...comoLoEscribio(r), alternativas: r.alternativas?.map(comoLoEscribio) }, pedido);
    // Solo lo que de verdad es de ese grupo: el nombre o la sección de la
    // tienda dicen todas sus palabras («Pan Ciabatta Precocido» vive en
    // «Panes Congelados»). Flora y Fauna contesta «pan francés» con panes sin gluten.
    const palabras = clavesDe(grupos[i]);
    const delGrupo = [orden, ...(orden.alternativas ?? [])].filter((c) => {
      if (!c.encontrado) return false;
      const texto = limpiar(`${c.nombre ?? ""} ${c.categoriaRuta ?? c.categoria ?? ""}`);
      // Y que sea pan: «Croissant Francés» dice «francés», pero no es pan.
      return palabras.every((w) => texto.includes(w)) && esElProducto(palabras[0], c.nombre ?? "") === true;
    });
    for (const c of delGrupo.slice(0, POR_GRUPO)) {
      const id = limpiar(c.nombre ?? "");
      if (vistos.has(id)) continue;
      vistos.add(id);
      juntos.push({ ...c, alternativas: undefined });
    }
  });
  // Si la tienda no tiene ninguno de esos, se busca la palabra tal cual.
  if (juntos.length === 0) return null;
  const [mejor, ...resto] = juntos;
  return { ...mejor, alternativas: resto.slice(0, 23) };
}

// Busca con y sin sufijo cuando lo hay, y devuelve el mejor de los dos.
async function buscarMejor(
  termino: string,
  cadena: Cadena,
  traza?: TrazaMatching,
  pedido?: Pedido
): Promise<ProductoWong> {
  const limpio = terminoDeBusqueda(termino);

  // Toda respuesta del proveedor pasa por la reordenación por clase antes de
  // que nadie la mire: es una sola puerta, igual que el normalizador.
  // «six pack de cerveza pilsen»: el envase no se le pregunta a la tienda.
  // Plaza Vea solo devolvía un combo de pollo con cerveza (prueba de punta a
  // punta, 2026-12-05). La línea sigue llamándose como la escribió la familia,
  // y el orden sabe que pidió un pack porque mira lo escrito.
  const buscar = async (q: string) => {
    const casa = await buscarPalabraDeLaCasa(q, cadena, pedido);
    if (casa) return casa;
    const r = await buscarEnWong(sinEnvase(q), cadena);
    const comoLoEscribio = (c: ProductoWong) => ({ ...c, ingrediente: q });
    return reordenarPorClase(q, { ...comoLoEscribio(r), alternativas: r.alternativas?.map(comoLoEscribio) }, pedido);
  };

  // Sin sufijo de venta solo cambia la cantidad del principio («2 kg de pollo»),
  // y esa nunca se busca: con ella, Wong contestaba con comida de gato de 2 kg.
  const unidad = unidadDelSufijo(termino);
  if (limpio === termino.trim() || !unidad) {
    const r = await buscar(limpio);
    if (traza) {
      traza.intentos.push(anotar("directa", limpio, r));
      traza.motivo = "sin sufijo de venta: una sola consulta";
    }
    return r;
  }

  const [conSufijo, sinSufijo] = await Promise.all([buscar(termino), buscar(limpio)]);
  const pCon = puntuarResultado(termino, conSufijo, unidad);
  const pSin = puntuarResultado(termino, sinSufijo, unidad);

  if (traza) {
    traza.intentos.push(anotar("con sufijo", termino, conSufijo, pCon));
    traza.intentos.push(anotar("sin sufijo", limpio, sinSufijo, pSin));
    traza.motivo =
      pSin > pCon
        ? `gana "sin sufijo" (${pSin.toFixed(2)} > ${pCon.toFixed(2)})`
        : `empate o gana "con sufijo" (${pCon.toFixed(2)} >= ${pSin.toFixed(2)}); en empate se respeta el original`;
  }

  // Empate -> se queda el original: no cambiamos nada sin una razón medible.
  return pSin > pCon ? sinSufijo : conSufijo;
}

// --- Como se dice en casa, como lo llama la tienda ---------------------------
//
// Alejandra escribió «hotdog» y no salió nada; con «salchicha» sí (2026-12-08).
// Ninguna tienda entiende «hotdog» junto ni «chela», y «chela» hasta traía un
// limpiador de pisos Chema. Se busca con el nombre de la tienda; la línea sigue
// diciendo lo que escribió la familia. Configuración, no IA: una palabra nueva
// se agrega aquí, con su porqué.
const COMO_LO_LLAMA_LA_TIENDA: [RegExp, string][] = [
  // Junto, con guion o en plural: las tiendas escriben «Hot Dog».
  [/\bhot[\s-]?dogs?\b/gi, "hot dog"],
  // «chela» es cerveza; la tienda daba Chema Clean.
  [/\bchelas?\b/gi, "cerveza"],
  // «papitas» son las papas fritas de bolsa. «papita amarilla» sigue siendo papa.
  [/\bpapitas?\b(?!\s+(?:fritas?|amarillas?|blancas?|nativas?|huayro|canchan|perricholi|yungay|color|de\s+la\s+sierra))/gi, "papas fritas"],
  [/\bpapitas?\s+fritas?\b/gi, "papas fritas"],
  [/\bpapitas?\b(?=\s+(?:amarillas?|blancas?|nativas?|huayro|canchan|perricholi|yungay|color|de\s+la\s+sierra))/gi, "papa"],
  // La leche de tarro es la evaporada: con «tarro» Wong no traía nada.
  [/\b(?:leche\s+(?:de|en)\s+tarros?|tarros?\s+de\s+leche)\b/gi, "leche evaporada"],
  // Plaza Vea escribe «Beterraga»; con «betarraga» traía semillas.
  [/\bbetarragas?\b/gi, "beterraga"],
  // Las tiendas dicen «pechuga»; «pecho de pollo» no traía nada (2026-12-08).
  [/\bpechos?\s+de\s+pollo\b/gi, "pechuga de pollo"],
  // «conchitas» son conchas de abanico; traía canchita y una taza.
  [/\bconchitas?(?:\s+de\s+abanico)?\b/gi, "conchas de abanico"],
  // «pancito» es pan: así entra por el pan francés primero (palabras de la casa).
  [/\bpancitos?\b/gi, "pan"],
];
// El tamaño dicho con palabras, en cifras como lo escribe la tienda: «coca cola
// de tres litros» no traía nada en ninguna de las 5 cadenas, y «inca kola de
// litro y medio» daba la de 3 L (2026-12-08). «coca cola 3l» sí. Solo DESPUÉS
// del producto: «2 litros de leche» al principio es cuánto, no el tamaño.
const EN_CIFRA: Record<string, number> = { un: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, diez: 10, veinte: 20 };
const cifra = (n: string) => EN_CIFRA[n.toLowerCase()] ?? Number(n.replace(",", "."));
const litros = (n: number) => `${n}l`;
function tamanoEnCifras(texto: string): string {
  const N = String.raw`(\d+(?:[.,]\d+)?|un|uno|dos|tres|cuatro|cinco|seis|siete|ocho|diez|veinte)`;
  return texto
    .replace(/(?<=\S)\s+(?:de\s+)?(?:un\s+)?litro\s+y\s+medio\b/gi, " 1.5l")
    .replace(new RegExp(String.raw`(?<=\S)\s+(?:de\s+)?${N}\s+litros?\s+y\s+medio\b`, "gi"), (_, n) => ` ${litros(cifra(n) + 0.5)}`)
    .replace(new RegExp(String.raw`(?<=\S)\s+(?:de\s+)?${N}\s*(?:litros?|lts?)\b`, "gi"), (_, n) => ` ${litros(cifra(n))}`)
    .replace(/(?<=\S)\s+(?:de\s+)?medio\s+litro\b/gi, " 500ml")
    .replace(/(?<=\S)\s+de\s+litro\b/gi, " 1l");
}

const SOLA_SE_LLAMA: Record<string, string> = { chancho: "cerdo" };
export function comoLoLlamaLaTienda(texto: string): string {
  const dicho = tamanoEnCifras(COMO_LO_LLAMA_LA_TIENDA.reduce((t, [re, por]) => t.replace(re, por), texto));
  // Diminutivos y ortografía con la lista de productos conocidos (lib/vocabulario.ts):
  // «tomatito» → tomate, «mantequiya» → mantequilla, «cocacola» → coca cola.
  // Una letra de diferencia («lehe» → leche) solo si la línea es una palabra:
  // en una frase podría ser una marca. Si no, se prueba cuando la tienda no
  // encontró nada (ver `reescrituras`).
  const busca = terminoDeBusqueda(dicho).trim();
  const sola = busca.split(/\s+/).length === 1;
  let corregido = comoSeConoce(dicho, { unaLetra: sola });
  // Una sola palabra en plural se busca en singular: «2 leches» traía en Plaza
  // Vea una base repostera Tres Leches (2026-12-10).
  const plural = sola && /(?:[aeiou]s|[lnrdj]es)$/i.test(busca) && esProductoConocido(busca) ? clavePalabras(busca) : undefined;
  // Y la palabra sola que la tienda conoce por otro nombre: «chancho» traía en
  // Plaza Vea un tamal, en Makro un queso de chancho (que sí se busca así).
  const otroNombre = sola ? SOLA_SE_LLAMA[limpiar(plural ?? clavePalabras(busca))] : undefined;
  const cambio = otroNombre ?? (plural && plural !== limpiar(busca) ? plural : undefined);
  if (cambio && corregido.toLowerCase().endsWith(busca.toLowerCase())) corregido = corregido.slice(0, -busca.length) + cambio;
  // Sin cambiar mayúsculas ni tildes de lo que no se corrigió.
  return limpiar(corregido) === limpiar(dicho) ? dicho : corregido;
}

async function buscarConAlternativa(
  pedido: Pedido,
  cadena: Cadena,
  traza?: TrazaMatching
): Promise<ItemCarrito> {
  const dicho = comoLoLlamaLaTienda(pedido.producto);
  if (dicho === pedido.producto) return buscarComoSeEscribio(pedido, cadena, traza);
  const r = await buscarComoSeEscribio({ ...pedido, producto: dicho }, cadena, traza);
  // La línea sigue con las palabras de la familia.
  const suya = <T extends { ingrediente: string }>(c: T) => ({ ...c, ingrediente: pedido.producto });
  return { ...suya(r), alternativas: r.alternativas?.map(suya) };
}

// "ají amarillo" no está en Wong -> probamos con "ají". "carne de res" -> "carne".
// La traza es opcional y no cambia el resultado en absoluto: cuando existe, solo
// se le añaden anotaciones. Así la instrumentación no puede alterar el matching
// que se está observando.
async function buscarComoSeEscribio(
  pedido: Pedido,
  cadena: Cadena,
  traza?: TrazaMatching
): Promise<ItemCarrito> {
  const ingrediente = pedido.producto;
  // Se prueba con y sin sufijo de venta; el ingrediente que se le muestra al
  // usuario sigue siendo el suyo: no le cambiamos las palabras.
  let exacto = await buscarMejor(ingrediente, cadena, traza, pedido);
  // Si ningún resultado dice una de las palabras escritas, se prueba otra vez
  // con esa palabra al final: Plaza Vea contesta «leche evaporada gloria» con 24
  // leches Gloria sin una evaporada, y «leche gloria evaporada» con la evaporada
  // (2026-12-07). Si tampoco, la línea avisa qué palabra no vio.
  const faltante = palabraQueNadieDice(exacto);
  if (faltante && !exacto.degradado) {
    const escritas = sinEnvase(terminoDeBusqueda(ingrediente)).split(/\s+/).filter(Boolean);
    const otra = [...escritas.filter((w) => w !== faltante), faltante].join(" ");
    if (otra !== escritas.join(" ")) {
      const r = await buscarEnWong(otra, cadena);
      const suya = (c: ProductoWong) => ({ ...c, ingrediente: exacto.ingrediente });
      const res = reordenarPorClase(ingrediente, { ...suya(r), alternativas: r.alternativas?.map(suya) }, pedido);
      if (traza) traza.intentos.push(anotar("palabra al final", otra, res));
      if (res.encontrado && !(res.noVi ?? []).includes(faltante)) exacto = res;
    }
  }
  const encontradoTal = () => {
    if (traza) traza.elegido = exacto.nombre;
    return {
      ...exacto,
      terminoUsado: ingrediente,
      alternativa: false,
      cantidad: cantidadAplicable(exacto, pedido),
      cantidadPedida: pedido.cantidad,
      unidadPedida: pedido.unidad,
      envasePedido: pedido.envase,
    };
  };
  // Con muchas palabras la tienda a veces contesta otra cosa: «galletas soda
  // field extra crocantes» traía unas Field de vainilla. Si lo primero no
  // tiene ni la mitad de lo escrito, también se prueba aflojando, y gana el
  // que más se parece (2026-12-05).
  const nPalabras = clavesDe(ingrediente).length;
  const parecido = exacto.encontrado ? puntuarResultado(ingrediente, exacto) : 0;
  const flojo = exacto.encontrado && nPalabras >= 3 && parecido < 0.6;
  if (exacto.encontrado && !flojo) {
    if (traza) traza.elegido = exacto.nombre;
    return {
      ...exacto,
      terminoUsado: ingrediente,
      alternativa: false,
      cantidad: cantidadAplicable(exacto, pedido),
      cantidadPedida: pedido.cantidad,
      unidadPedida: pedido.unidad,
      envasePedido: pedido.envase,
    };
  }

  // La tienda no contestó: no es que no lo tenga. Buscar «pan» a secas por
  // «pan de molde» sería contestar otra pregunta; la línea dice «no contestó».
  if (exacto.degradado) {
    if (traza) traza.motivo += " · la tienda no contestó: sin alternativa genérica";
    return { ...exacto, terminoUsado: ingrediente, alternativa: false, cantidadPedida: pedido.cantidad, unidadPedida: pedido.unidad, envasePedido: pedido.envase };
  }

  // Antes de aflojar, la misma frase dicha de otra forma: la tienda a veces no
  // tiene nada para «jabón de ropa» y sí para «jabón para ropa» (Plaza Vea,
  // Makro), ni para «comida de perro» y sí para «alimento para perro» (Makro).
  // Es lo mismo que pidió la familia, así que vale como encontrado (2026-12-07).
  if (!exacto.encontrado) {
    for (const otra of reescrituras(ingrediente)) {
      const r = await buscarEnWong(sinEnvase(otra), cadena);
      const suya = (c: ProductoWong) => ({ ...c, ingrediente: exacto.ingrediente });
      // Con otra frase («salchicha» por «hot dog») se mide contra esa frase.
      // Y la corregida («leche» por «lehe»), contra lo corregido.
      const corregida = limpiar(comoSeConoce(terminoDeBusqueda(ingrediente).toLowerCase(), { unaLetra: true })) === limpiar(otra);
      const contra = Object.values(OTRA_FRASE).includes(otra) || corregida ? otra : ingrediente;
      const res = reordenarPorClase(contra, { ...suya(r), alternativas: r.alternativas?.map(suya) }, pedido);
      if (traza) traza.intentos.push(anotar("dicho de otra forma", otra, res));
      if (res.degradado) break;
      if (res.encontrado) {
        if (traza) {
          traza.elegido = res.nombre;
          traza.motivo += ` · encontrado diciéndolo de otra forma: "${otra}"`;
        }
        return {
          ...res,
          terminoUsado: ingrediente,
          alternativa: false,
          cantidad: cantidadAplicable(res, pedido),
          cantidadPedida: pedido.cantidad,
          unidadPedida: pedido.unidad,
          envasePedido: pedido.envase,
        };
      }
    }
  }

  // Y el otro buscador de la tienda, el de texto, con lo escrito tal cual:
  // Metro contestaba «uva» con arándanos, aunque vende Uva Red Globe.
  if (!exacto.encontrado) {
    const r = await buscarPorTexto(sinEnvase(terminoDeBusqueda(ingrediente)), cadena);
    const suya = (c: ProductoWong) => ({ ...c, ingrediente: exacto.ingrediente });
    const res = reordenarPorClase(ingrediente, { ...suya(r), alternativas: r.alternativas?.map(suya) }, pedido);
    if (traza) traza.intentos.push(anotar("buscador de texto", ingrediente, res));
    if (res.encontrado) {
      if (traza) {
        traza.elegido = res.nombre;
        traza.motivo += " · encontrado con el buscador de texto de la tienda";
      }
      return {
        ...res,
        terminoUsado: ingrediente,
        alternativa: false,
        cantidad: cantidadAplicable(res, pedido),
        cantidadPedida: pedido.cantidad,
        unidadPedida: pedido.unidad,
        envasePedido: pedido.envase,
      };
    }
  }

  // Sin resultado: se afloja de a poco, quitando palabras del final
  // («pan de molde integral sin sal» → «pan de molde integral» → «pan de molde»),
  // nunca de golpe a la primera palabra. Hasta dos intentos. Y lo que llega se
  // ordena contra lo que escribió la familia: con «mayonesa alacena» van
  // primero las Alacena aunque se haya buscado «mayonesa» (2026-12-05).
  const limpio = terminoDeBusqueda(ingrediente);
  const palabras = limpio.split(" ").filter(Boolean);
  const intentos: string[] = [];
  for (let n = palabras.length - 1; n >= 1 && intentos.length < 2; n--) {
    if (/^(?:de|del|la|el|los|las|en|con|y|para|sin|x)$/i.test(palabras[n - 1])) continue;
    intentos.push(palabras.slice(0, n).join(" "));
  }
  for (const generico of intentos) {
    const r = await buscarEnWong(generico, cadena);
    const suya = (c: ProductoWong) => ({ ...c, ingrediente: exacto.ingrediente });
    const alt = reordenarPorClase(ingrediente, { ...suya(r), alternativas: r.alternativas?.map(suya) }, pedido);
    if (traza) traza.intentos.push(anotar("alternativa genérica", generico, alt));
    if (alt.degradado) break;
    if (alt.encontrado && (!flojo || puntuarResultado(ingrediente, alt) > parecido)) {
      if (traza) {
        traza.elegido = alt.nombre;
        traza.motivo += ` · sin match directo, cae a alternativa genérica "${generico}"`;
      }
      return {
        ...alt,
        terminoUsado: generico,
        alternativa: true,
        cantidad: cantidadAplicable(alt, pedido),
        cantidadPedida: pedido.cantidad,
        unidadPedida: pedido.unidad,
        envasePedido: pedido.envase,
      };
    }
  }

  if (flojo) return encontradoTal();
  if (traza) traza.motivo += " · sin resultado en ninguna estrategia";
  return {
    ...exacto,
    terminoUsado: ingrediente,
    alternativa: false,
    cantidadPedida: pedido.cantidad,
    unidadPedida: pedido.unidad,
    envasePedido: pedido.envase,
  };
}

export type Carrito = ResultadoMenu & {
  titulo: string;
  items: ItemCarrito[];
  total: number; // SOLO lo confirmado: los pendientes no suman
  pendientes: number; // cuántos productos esperan que se defina su cantidad
  faltantes: string[]; // Wong contestó y no lo tiene
  sinRespuesta: string[]; // Wong no contestó: no sabemos si lo tiene
  // Solo presente con DEBUG_MATCHING=1. Herramienta de investigación, no de
  // producto: nunca se pinta en la interfaz normal.
  trazas?: TrazaMatching[];
};

// Un producto solo suma al total si conocemos su cantidad. Regla de producto,
// no detalle de implementación: preferimos un carrito incompleto y honesto a un
// total completo e inventado.
export function subtotalDe(it: ItemCarrito): number | undefined {
  if (!it.encontrado || it.disponible === false) return 0;
  if (it.cantidad == null || it.precio == null) return undefined;
  return alCentimo(it.cantidad, it.precio);
}

// Corazón compartido: de una intención ya normalizada al carrito con productos.
async function armarCarrito(
  base: Intencion,
  pedidos: Pedido[],
  cadena: Cadena
): Promise<Carrito> {
  // Las trazas solo se crean si DEBUG_MATCHING está activo: en producción esto
  // es exactamente el mismo trabajo que ya se hacía, sin coste extra.
  const trazas = DEBUG_MATCHING
    ? pedidos.map((p) => ({
        consultaOriginal: p.producto,
        consultaNormalizada: terminoDeBusqueda(p.producto),
        intentos: [] as IntentoMatching[],
        motivo: "",
      }))
    : undefined;

  // En paralelo: no hacemos esperar al usuario ingrediente por ingrediente.
  const items = await Promise.all(
    pedidos.map((p, i) => buscarConAlternativa(p, cadena, trazas?.[i]))
  );

  const total = items.reduce((s, it) => s + (subtotalDe(it) ?? 0), 0);
  const pendientes = items.filter((it) => subtotalDe(it) === undefined).length;
  // «No lo tiene» y «no contestó» son dos verdades distintas y se dicen
  // distinto: la primera es sobre el producto; la segunda, sobre la tienda hoy.
  const faltantes = items
    .filter((it) => !it.encontrado && !it.degradado)
    .map((it) => it.ingrediente);
  const sinRespuesta = items.filter((it) => it.degradado).map((it) => it.ingrediente);

  return {
    ...base,
    items,
    total: Math.round(total * 100) / 100,
    pendientes,
    faltantes,
    sinRespuesta,
    ...(trazas ? { trazas } : {}),
  };
}

// Cualquier intención (menú, receta o lista) -> carrito con productos reales.
// El texto libre nunca trae cantidades: los pesables quedarán pendientes.
export async function comprarIntencion(
  mensaje: string,
  cadena: Cadena = CADENA_POR_DEFECTO
): Promise<Carrito | null> {
  const base = await normalizarIntencion(mensaje);
  if (!base) return null;
  return armarCarrito(
    base,
    base.ingredientes.map((producto) => ({ producto })),
    cadena
  );
}

// Una lista YA normalizada -> carrito. La usa la importación de una captura: el
// extractor ya leyó la evidencia, así que no hay que volver a parsear texto
// libre (y no queremos: "Lomos de Atún en Agua y Sal" se partiría por la " y ").
// A diferencia del texto, esta entrada SÍ puede traer cantidades: son la razón
// por la que un carrito importado puede explicarse solo.
export async function comprarLista(
  titulo: string,
  pedidos: Pedido[],
  cadena: Cadena = CADENA_POR_DEFECTO
): Promise<Carrito | null> {
  const vistos = new Set<string>();
  const limpios: Pedido[] = [];
  for (const p of pedidos ?? []) {
    const producto = (p?.producto ?? "").trim();
    if (!producto || vistos.has(producto.toLowerCase())) continue;
    vistos.add(producto.toLowerCase());
    limpios.push({ ...p, producto });
  }
  if (limpios.length === 0) return null;

  return armarCarrito(
    { menu: titulo, titulo, platos: [], ingredientes: limpios.map((p) => p.producto) },
    limpios,
    cadena
  );
}

// --- La libreta: una sola compra hecha de líneas heterogéneas ----------------
// La libreta es mixta por diseño: en la misma pantalla conviven "leche",
// "menú 2", "ají de gallina" y ocho líneas leídas de una captura. Normalizar el
// texto entero fallaría — sólo reconocería el menú si TODO el texto fuera el
// menú— así que la unidad de normalización es **la línea**, igual que la unidad
// de interacción en la interfaz.
//
// Esto es literalmente "cuatro puertas, un solo motor": cada línea entra por
// `normalizarIntencion()`, la misma de siempre, y lo que sale se suma.
// Una línea que ya trae cantidad (viene de una captura) no se vuelve a parsear:
// esa cantidad es justo lo que permite explicar su monto después.

export type LineaPedida = { texto: string; cantidad?: number; unidad?: "kg" | "un" | "l"; envase?: string; entera?: boolean };

export async function comprarLibreta(
  lineas: LineaPedida[],
  cadena: Cadena = CADENA_POR_DEFECTO
): Promise<Carrito | null> {
  const vivas = (lineas ?? []).filter((l) => (l?.texto ?? "").trim());
  if (vivas.length === 0) return null;

  const resueltas = await Promise.all(
    vivas.map(async (l): Promise<Pedido[]> => {
      const texto = l.texto.trim();
      // Ya normalizada por el extractor: se respeta tal cual, con su cantidad.
      if (l.cantidad != null) return [{ producto: texto, cantidad: l.cantidad, unidad: l.unidad }];
      // Confirmada por la familia como UNA compra: no se parte.
      if (l.entera === true) return [{ producto: texto }];
      // «menú 9» cuando ese menú no existe: no es un producto, no se busca
      // (la pantalla dice «no lo entendí»). Evals D-008, 2026-11-29.
      const numero = extraerNumeroMenu(texto);
      if (numero && !(await cargarDatos()).menus[numero] && /^\s*men[uú](?![a-zñ])/i.test(texto)) return [];
      const base = await normalizarIntencion(texto);
      // Una línea que no entendemos no rompe la compra ni se inventa: se busca
      // tal como se escribió, y si no existe aparecerá entre los faltantes.
      const envase = typeof l.envase === "string" ? l.envase.slice(0, 30) : undefined;
      if (!base) return [{ producto: texto, envase }];
      // «bolsa de pan francés» → el ingrediente es «pan francés»; la bolsa
      // viaja aparte como la pregunta.
      const sinBolsa = (x: string) => (envase ? x.replace(/^(?:\S+\s+)?(?:bolsas?|bolsitas?)\s+(?:de\s+)?/i, "") || x : x);
      return base.ingredientes.map((producto) => ({ producto: sinBolsa(producto), envase }));
    })
  );

  // Repetir algo no es un error, es memoria repetida: se resuelve aquí, en
  // silencio, y nunca se le advierte a la familia mientras escribe.
  const vistos = new Set<string>();
  const pedidos: Pedido[] = [];
  for (const p of resueltas.flat()) {
    const clave = p.producto.toLowerCase();
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    pedidos.push(p);
  }
  if (pedidos.length === 0) return null;

  return armarCarrito(
    { menu: "Tu compra", titulo: "Tu compra", platos: [], ingredientes: pedidos.map((p) => p.producto) },
    pedidos,
    cadena
  );
}
