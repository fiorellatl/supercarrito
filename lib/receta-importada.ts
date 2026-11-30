// Leer las líneas de ingredientes de una receta publicada en otro sitio.
//
// Decisión de la PO (2026-11-29, «para ver cómo funciona» mientras se gestiona
// el permiso con acomer.pe): las recetas vienen ya cargadas en la app
// (data/recetas-acomer.json, generado con scripts/importar-recetas.mts), con
// crédito y enlace a la fuente. Solo guardamos nombre, porciones e
// ingredientes con su cantidad (lo que sirve para comprar); la preparación, las
// fotos y el texto se quedan en el sitio, y la pantalla enlaza allá.
// buenazo.pe NO: sus términos prohíben la reproducción comercial.
//
// Puro. La lectura de una línea de
// ingrediente no adivina: lo que no se puede pasar a g, ml o piezas sin
// suponer («1 taza de harina», «sal al gusto») queda SIN cantidad y con su
// texto original a la vista, para que la familia lo complete. Nunca
// convertimos tazas a gramos en silencio.

import type { Ingrediente, UnidadCocina } from "@/lib/semana";

export type IngredienteLeido = Ingrediente & { original: string };

// --- Una línea de ingrediente ---------------------------------------------------

const FRACCIONES: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
const PALABRAS: Record<string, number> = { un: 1, una: 1, uno: 1, medio: 0.5, media: 0.5, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };

const UNIDADES: { re: RegExp; unidad?: UnidadCocina; factor?: number }[] = [
  { re: /^(kg|kgs|kilo|kilos|kilogramos?)$/, unidad: "g", factor: 1000 },
  { re: /^(g|gr|grs|gramos?)$/, unidad: "g", factor: 1 },
  { re: /^(ml|mililitros?)$/, unidad: "ml", factor: 1 },
  { re: /^(l|lt|lts|litros?)$/, unidad: "ml", factor: 1000 },
  { re: /^(un|und|unds|unid|unidad|unidades)$/, unidad: "un", factor: 1 },
  // Medidas de cocina: no se convierten sin suponer densidades. Sin cantidad.
  { re: /^(piezas?|rebanadas?|tajadas?|porci[oó]n|porciones|tazas?|cucharadas?|cdas?|cucharaditas?|cdtas?|pizcas?|chorros?|ramas?|ramitas?|hojas?|dientes?|atados?|latas?|tarros?|sobres?|paquetes?|bolsas?)$/ },
];

function numeroDe(s: string): number | undefined {
  const t = s.trim().toLowerCase();
  if (t in PALABRAS) return PALABRAS[t];
  if (t in FRACCIONES) return FRACCIONES[t];
  const mixto = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixto) return Number(mixto[1]) + Number(mixto[2]) / Number(mixto[3]);
  const fr = t.match(/^(\d+)\/(\d+)$/);
  if (fr) return Number(fr[1]) / Number(fr[2]);
  const conFr = t.match(/^(\d+)\s*([½¼¾⅓⅔])$/);
  if (conFr) return Number(conFr[1]) + FRACCIONES[conFr[2]];
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

const NUM = String.raw`(\d+\s+\d+\/\d+|\d+\/\d+|\d+\s*[½¼¾⅓⅔]|[½¼¾⅓⅔]|\d+(?:[.,]\d+)?|un|una|uno|medio|media|dos|tres|cuatro|cinco|seis)`;

function unidadDe(palabra?: string) {
  if (!palabra) return undefined;
  const p = palabra.toLowerCase().replace(/\.$/, "");
  return UNIDADES.find((u) => u.re.test(p));
}

const limpiar = (s: string) =>
  s
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[-–•*·\s]+/, "")
    .replace(/[.;:,\s\-–]+$/, "")
    .trim();

// Peso aproximado de una pieza que se vende al peso. Solo para lo que en el
// supermercado se vende por kilo; la conversión se ve en «Para tu semana»
// («5 × 150 g ≈ 750 g»), nunca en silencio.
const PESO_PIEZA: [RegExp, number][] = [
  [/\bpapas?\b/, 150],
  [/\bcamotes?\b/, 250],
  [/\bcebollas?\b(?!\s+china)/, 200],
  [/\btomates?\b/, 150],
  [/\bzanahorias?\b/, 100],
  [/\blim[oó]n(es)?\b/, 30],
  [/\baj[ií]e?s?\s+amarillos?\b/, 40],
  [/\bpaltas?\b/, 250],
  [/\bbetarragas?\b/, 150],
  [/\bmanzanas?\b/, 150],
  [/\bpl[aá]tanos?\b/, 150],
  [/\bpimientos?\b/, 150],
  [/\byucas?\b/, 400],
  [/\bpechugas?\b/, 500],
];

function conCantidad(producto: string, n: number, u: ReturnType<typeof unidadDe> | null, original: string): IngredienteLeido {
  const nombre = limpiar(producto.replace(/^de\s+/i, ""));
  if (u === null || u?.unidad === "un") {
    const peso = PESO_PIEZA.find(([re]) => re.test(nombre.toLowerCase()))?.[1];
    return { producto: nombre, cantidad: n, unidad: "un", ...(peso ? { pesoUnidad: peso } : {}), original };
  }
  if (!u?.unidad) return { producto: nombre, original }; // taza, cucharada…: lo completa la familia
  return { producto: nombre, cantidad: Math.round(n * (u.factor ?? 1) * 1000) / 1000, unidad: u.unidad, original };
}

// «Mantequilla con sal 75 (gramos)» · «200 g de pollo» · «2 cebollas rojas» ·
// «1/2 taza de leche» · «Sal al gusto».
export function leerIngrediente(linea: string): IngredienteLeido {
  const original = limpiar(linea);
  const t = original;

  // Al gusto / c/n: de la despensa, sin cantidad.
  if (/\b(al gusto|c\/n|cantidad necesaria|a gusto)\b/i.test(t)) {
    return { producto: limpiar(t.replace(/\b(al gusto|c\/n|cantidad necesaria|a gusto)\b/i, "")), despensa: true, original };
  }

  // Formato de acomer.pe: «Nombre 75 (gramos)» o «Nombre 2 (unidades)».
  const alFinal = t.match(new RegExp(String.raw`^(.+?)\s+(?:[-–:]\s*)?${NUM}\s*\(\s*([^)]+?)\s*\)$`, "i"));
  if (alFinal) {
    const n = numeroDe(alFinal[2]);
    if (n) return conCantidad(alFinal[1], n, unidadDe(alFinal[3].split(/\s+/)[0]) ?? undefined, original);
  }

  // «200 g de pollo», «1 kg papa», «1/2 taza de leche», «2 cebollas».
  const alInicio = t.match(new RegExp(String.raw`^${NUM}\s*([a-záéíóúñ.]+)?\s+(.+)$`, "i"));
  if (alInicio) {
    const n = numeroDe(alInicio[1]);
    const u = unidadDe(alInicio[2]);
    if (n) {
      if (u) return conCantidad(alInicio[3], n, u, original);
      // Sin unidad reconocida, la palabra es parte del producto: «2 cebollas rojas».
      return conCantidad(`${alInicio[2] ?? ""} ${alInicio[3]}`, n, null, original);
    }
  }

  return { producto: t, original };
}
