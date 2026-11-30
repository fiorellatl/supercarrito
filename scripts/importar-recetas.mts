// Genera data/recetas-acomer.json desde el texto de las recetas de acomer.pe.
//
// Decisión de la PO (2026-11-29): «que ya estén importadas», con crédito,
// mientras se gestiona el permiso. Se guarda solo lo que sirve para comprar
// (nombre, porciones, ingredientes con su cantidad) y el enlace a la receta;
// la preparación y las fotos se quedan en acomer.pe. buenazo.pe no: sus
// términos prohíben la reproducción comercial.
//
// Uso: node --experimental-strip-types --import ./evals/nucleo/alias.mjs \
//        scripts/importar-recetas.mts bloques1.txt [bloques2.txt…]
// Cada bloque: «=== URL», «TITULO:», «PORCIONES:», «MINUTOS:» y «- línea».
// El texto crudo NO se versiona; solo el JSON que sale.

import { readFileSync, writeFileSync } from "node:fs";
import { leerIngrediente } from "../lib/receta-importada.ts";
import type { Ingrediente, Momento, Receta } from "../lib/semana.ts";

const MOMENTO: Record<string, Momento> = {
  "quinua-carretillera": "desayuno",
  "pan-con-chicharron": "desayuno",
  panqueques: "desayuno",
  "tamales-de-chancho": "desayuno",
  "club-sandwich": "lonchera",
  "tortilla-de-papas": "lonchera",
};

const EMOJI: [RegExp, string][] = [
  [/pescado|chilcano/i, "🐟"],
  [/sopa|caldo|sancochado|menestr|locro|ajiaco/i, "🍲"],
  [/tallar|pasta/i, "🍝"],
  [/chaufa|arroz/i, "🍚"],
  [/pollo|gallina/i, "🍗"],
  [/huanca[ií]na|causa|papa|tortilla/i, "🥔"],
  [/lenteja|frejol/i, "🫘"],
  [/s[aá]ndwich|pan con/i, "🥪"],
  [/panqueque/i, "🥞"],
  [/quinua/i, "🥣"],
  [/tamal/i, "🫔"],
  [/h[ií]gado|lomo|carne|estofado|seco|carapulcra/i, "🥩"],
];

// Lo que casi toda casa tiene: no se compra solo (lo pregunta Lady Yapa).
const DESPENSA = /^(sal|pimienta|sal y pimienta|aceite|aceite vegetal|aceite de oliva|az[uú]car|comino|or[eé]gano|ajo|sillao|salsa de soya|vinagre|canela|clavo|laurel|mayonesa|pimienta en grano|polvo de hornear|f[eé]cula|chu[nñ]o)\b/i;

// Medidas de cocina que SÍ se pueden pasar a lo que se compra, con la
// equivalencia a la vista. Lo demás (cucharadas, «al gusto») va sin cantidad.
const TAZA: [RegExp, number, "g" | "ml"][] = [
  [/\barroz\b/i, 200, "g"],
  [/\b(arvejas?|habas?|fr[eé]jol|frejol)\b/i, 150, "g"],
  [/\b(leche|chicha|cerveza|vino)\b/i, 240, "ml"],
];

const SIN_COMPRA = /^(agua|agua o |caldo .* o agua|leche de tigre|hojas de pl[aá]tano)/i;

function normalizar(linea: string): string {
  // «Tomate bien maduro - 6 unidades» → «Tomate bien maduro - 6 (unidades)»;
  // «1/4 de taza» → «1/4 (taza)»; «(al gusto» sin cerrar → «al gusto».
  return linea
    .replace(/\(al gusto$/i, "al gusto")
    .replace(/^(.+?) - ([\d/.,½¼¾]+)\s+(?:de\s+)?([^()]+)$/, "$1 - $2 ($3)")
    .replace(/\(\s*de\s+/i, "(");
}

// Cómo se corta o se cocina no es parte de lo que se compra: «Cebolla Roja en
// Gajos» se busca como «Cebolla Roja». Así también se suman entre recetas.
const PREPARACION =
  /\s+(picad[oa]s?(\s+finamente)?|finamente|en (gajos|tiras|cubos|cuartos|pluma|bastones|rodajas|trozos|polvo)|cocid[oa]s?|bien (lavad[oa]|madur[oa])|lavad[oa]|licuad[oa]|machacad[oa]|molid[oa]|desgranad[oa]|remojad[oa]s?|batid[oa]s?|derretid[oa]|sin piel y sin semillas|mediana?|grande|del d[ií]a anterior|para decorar|maduras?)\b/gi;
// «Lomo fino, huachalomo o cadera» → se busca la primera opción (la línea
// original sigue a la vista en la receta).
const primeraOpcion = (s: string) => (/^(fécula|fecula)/i.test(s) ? s : s.split(/,\s*|\s+o\s+/i)[0]);
const sinPreparacion = (s: string) =>
  primeraOpcion(s.replace(PREPARACION, "")).replace(/[\s\-–]+$/, "").replace(/\s+/g, " ").trim();

function ingrediente(linea: string): Ingrediente | null {
  const t = linea.trim();
  if (!t || /:$/.test(t) || (/^para (el|la|los|las)\b/i.test(t) && !t.includes(" - "))) return null;
  if (SIN_COMPRA.test(t)) return null;
  const leido = leerIngrediente(normalizar(t));
  const { original, ...ing } = leido;
  const nombre = sinPreparacion(ing.producto.replace(/\s*\(opcional\)\s*/i, "")) || ing.producto;
  const base: Ingrediente = { ...ing, producto: nombre, original: t };

  const taza = t.match(/-\s*([\d/½¼¾]+)\s*\(?\s*(?:de\s+)?tazas?\)?\s*$/i);
  if (taza && !base.cantidad) {
    const eq = TAZA.find(([re]) => re.test(nombre));
    const n = taza[1].includes("/") ? Number(taza[1].split("/")[0]) / Number(taza[1].split("/")[1]) : ({ "½": 0.5, "¼": 0.25, "¾": 0.75 } as Record<string, number>)[taza[1]] ?? Number(taza[1]);
    if (eq && n > 0) {
      const total = Math.round(n * eq[1]);
      return { ...base, cantidad: total, unidad: eq[2], medida: `${taza[1]} ${n === 1 ? "taza" : "tazas"} ≈ ${total} ${eq[2]}` };
    }
  }
  // El zumo de limón se compra en limones: ~15 ml por limón, y se dice.
  if (/^zumo de lim[oó]n/i.test(nombre) && base.unidad === "ml" && base.cantidad) {
    const limones = Math.ceil(base.cantidad / 15);
    return { producto: "Limón", cantidad: limones, unidad: "un", pesoUnidad: 30, original: t, medida: `${base.cantidad} ml de zumo ≈ ${limones} limones` };
  }
  if (DESPENSA.test(nombre)) return { producto: nombre, despensa: true, original: t };
  return base;
}

const recetas: Receta[] = [];
for (const archivo of process.argv.slice(2)) {
  for (const bloque of readFileSync(archivo, "utf8").split(/^=== /m).slice(1)) {
    const [url, ...resto] = bloque.trim().split("\n");
    const campo = (k: string) => resto.find((l) => l.startsWith(`${k}:`))?.slice(k.length + 1).trim() ?? "";
    const slug = new URL(url.trim()).pathname.replace(/\//g, "");
    const nombre = campo("TITULO").replace(/\s*\(.*\)\s*$/, "");
    const ingredientes = resto.filter((l) => l.startsWith("- ")).map((l) => ingrediente(l.slice(2))).filter((x): x is Ingrediente => !!x);
    recetas.push({
      id: `acomer-${slug}`,
      nombre,
      momento: MOMENTO[slug] ?? "almuerzo",
      emoji: EMOJI.find(([re]) => re.test(nombre))?.[1] ?? "🍽️",
      ...(Number(campo("MINUTOS")) > 0 ? { minutos: Number(campo("MINUTOS")) } : {}),
      // Sin porciones en la página, acomer.pe suele escribir «Para 2 personas».
      rinde: Number(campo("PORCIONES").match(/\d+/)?.[0]) || 2,
      ingredientes,
      fuente: { nombre: "acomer.pe", url: url.trim() },
    });
  }
}

writeFileSync(
  new URL("../data/recetas-acomer.json", import.meta.url),
  JSON.stringify({ _nota: "Generado con scripts/importar-recetas.mts. Recetas de acomer.pe con crédito y enlace; solo ingredientes y porciones (PO, 2026-11-29, mientras se gestiona el permiso).", recetas }, null, 1) + "\n"
);
console.log(`${recetas.length} recetas → data/recetas-acomer.json`);
