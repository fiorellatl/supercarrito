// Cuánto trae un envase y cuánto sale el kilo o el litro.
//
// Para comparar dos arroces que se llaman igual, la familia necesita el tamaño
// y el precio por kilo (auditoría, 2026-12-03). Lo leemos de la presentación o
// del nombre que publica la tienda; si no se puede leer con seguridad, no se
// inventa: se muestra solo el precio, como antes.

import type { ProductoWong } from "@/lib/catalog";

export type Tamano = { cantidad: number; unidad: "g" | "kg" | "ml" | "l" | "un"; veces?: number };

const PATRON =
  /(\d+(?:[.,]\d+)?)\s*(kg|kilos?|g|gr|grs|gramos|ml|l|lt|lts|litros?)\b(?:\s*(?:x|×)\s*(\d+))?/i;
const PACK = /(?:pack|paquete|bolsa|caja)?\s*(?:x|×)\s*(\d+)\s*(?:un|unid|unidades)?\b/i;
// «Huevos Pardos 30un», «Bandeja 15 Unid» (2026-12-05): unidades sin la x.
const UNIDADES = /\b(\d+)\s*(?:un|und|unid|unidades)\b/i;

/** Lee «500 g», «1 kg», «400 ml», «1.5 L», «Pack x6» de un texto. */
export function leerTamano(texto?: string): Tamano | undefined {
  if (!texto) return undefined;
  const m = texto.match(PATRON);
  if (m) {
    const n = parseFloat(m[1].replace(",", "."));
    if (!(n > 0)) return undefined;
    const u = m[2].toLowerCase();
    const veces = m[3] ? parseInt(m[3], 10) : 1;
    const unidad: Tamano["unidad"] = /^k/.test(u) ? "kg" : /^(g|gr)/.test(u) ? "g" : /^ml/.test(u) ? "ml" : "l";
    return { cantidad: n * veces, unidad, veces: veces > 1 ? veces : undefined };
  }
  const p = texto.match(PACK);
  if (p) {
    const n = parseInt(p[1], 10);
    if (n > 1) return { cantidad: n, unidad: "un" };
  }
  const u = texto.match(UNIDADES);
  if (u) {
    const n = parseInt(u[1], 10);
    if (n > 1) return { cantidad: n, unidad: "un" };
  }
  return undefined;
}

function textoTamano(t: Tamano): string {
  const n = (x: number) => (Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100));
  if (t.unidad === "un") return `${t.cantidad} unidades`;
  if (t.veces) return `${t.veces} × ${textoTamano({ cantidad: t.cantidad / t.veces, unidad: t.unidad })}`;
  if (t.unidad === "l") return `${n(t.cantidad)} L`;
  return `${n(t.cantidad)} ${t.unidad}`;
}

/**
 * Lo que va debajo de cada opción: el tamaño grande y el precio por kilo,
 * litro o unidad chico. Al peso, el precio ya es por kilo y se dice así.
 */
export function referenciaDe(p: ProductoWong): { tamano?: string; porUnidad?: string } {
  if (p.unidadVenta === "kg") return { tamano: "al peso", porUnidad: undefined };
  const t = leerTamano(p.presentacion) ?? leerTamano(p.nombre);
  if (!t) return { tamano: p.presentacion || undefined };
  const tamano = textoTamano(t);
  if (p.precio == null) return { tamano };
  const base =
    t.unidad === "g" ? { div: t.cantidad / 1000, u: "kg" } :
    t.unidad === "kg" ? { div: t.cantidad, u: "kg" } :
    t.unidad === "ml" ? { div: t.cantidad / 1000, u: "L" } :
    t.unidad === "l" ? { div: t.cantidad, u: "L" } :
    { div: t.cantidad, u: "unidad" };
  // Un envase de un kilo o un litro ya dice su precio: repetirlo es ruido.
  if (!(base.div > 0) || (base.u !== "unidad" && Math.abs(base.div - 1) < 1e-9)) return { tamano };
  const por = Math.round((p.precio / base.div) * 100) / 100;
  return { tamano, porUnidad: base.u === "unidad" ? `S/ ${por.toFixed(2)} c/u` : `S/ ${por.toFixed(2)} el ${base.u}` };
}

// El precio por kilo, litro o unidad como número, para comparar opciones entre
// sí (2026-12-05). Al peso, el precio ya es el del kilo.
export function precioComparable(p: ProductoWong): { valor: number; u: "kg" | "L" | "unidad" } | undefined {
  if (p.precio == null || p.disponible === false) return undefined;
  if (p.unidadVenta === "kg") return { valor: p.precio, u: "kg" };
  const t = leerTamano(p.presentacion) ?? leerTamano(p.nombre);
  if (!t || !(t.cantidad > 0)) return undefined;
  // `cantidad` ya trae multiplicado el pack (2 × 400 g = 800 g).
  if (t.unidad === "g") return { valor: p.precio / (t.cantidad / 1000), u: "kg" };
  if (t.unidad === "kg") return { valor: p.precio / t.cantidad, u: "kg" };
  if (t.unidad === "ml") return { valor: p.precio / (t.cantidad / 1000), u: "L" };
  if (t.unidad === "l") return { valor: p.precio / t.cantidad, u: "L" };
  return { valor: p.precio / t.cantidad, u: "unidad" };
}

// «★ Más barato»: la opción que sale más barata por kilo, litro o unidad entre
// las que se pueden comparar (la misma medida, al menos tres). Es una etiqueta,
// no un orden: el orden sigue siendo el del catálogo.
export function masBarataPorMedida(opciones: ProductoWong[]): string | undefined {
  const con = opciones
    .map((o) => ({ o, c: precioComparable(o) }))
    .filter((x): x is { o: ProductoWong; c: NonNullable<ReturnType<typeof precioComparable>> } => !!x.c && !!x.o.sku);
  if (con.length < 3) return undefined;
  const cuenta = new Map<string, number>();
  for (const x of con) cuenta.set(x.c.u, (cuenta.get(x.c.u) ?? 0) + 1);
  const u = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const mismas = con.filter((x) => x.c.u === u);
  if (mismas.length < 3) return undefined;
  mismas.sort((a, b) => a.c.valor - b.c.valor);
  // Empate: no hay una más barata que decir.
  if (Math.abs(mismas[0].c.valor - mismas[1].c.valor) < 0.005) return undefined;
  return mismas[0].o.sku;
}

// Lo que distingue una opción de las demás (cuadrícula de elegir, PO 2026-12-10).
// Si la familia escribió «yogurt laive griego», las seis opciones dicen eso
// mismo: lo que cambia es «Frutos rojos» o «Batido natural · botella». Se
// quitan del nombre las palabras pedidas, la marca y el tamaño (que ya se ven
// aparte). Es solo cómo se muestra: el nombre entero sigue en la tarjeta para
// lectores de pantalla y al tocarla. Si no queda nada, va el nombre entero.
const TAMANO_EN_NOMBRE =
  /\b\d+(?:[.,]\d+)?\s*(?:kg|kilos?|g|gr|grs|gramos|ml|l|lt|lts|litros?|un|und|unid|unidades)\b(?:\s*(?:x|×)\s*\d+)?|\b(?:x|×)\s*\d+\s*(?:un|und|unid|unidades)?\b/gi;
const sinTilde = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function loQueLaDistingue(nombre: string | undefined, pedido: string, marca?: string): string | undefined {
  if (!nombre) return undefined;
  const fuera = new Set(
    `${pedido} ${marca ?? ""}`
      .split(/[\s,.;:()]+/)
      .map(sinTilde)
      .filter((p) => p.length > 1)
      .flatMap((p) => [p, p.replace(/e?s$/, "")]),
  );
  const quedan = nombre
    .replace(TAMANO_EN_NOMBRE, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((p) => {
      const w = sinTilde(p).replace(/[^a-z0-9ñ]/g, "");
      return w && !fuera.has(w) && !fuera.has(w.replace(/e?s$/, ""));
    });
  // Conectores sueltos al borde («de», «con») no dicen nada.
  const conector = /^(de|del|con|en|y|para|la|el|x)$/i;
  while (quedan.length && conector.test(quedan[0])) quedan.shift();
  while (quedan.length && conector.test(quedan[quedan.length - 1])) quedan.pop();
  // Sin paréntesis cojos ni «Kg aprox)» suelto (QA-15, 2026-12-11).
  const texto = equilibrar(quedan.join(" "))
    .replace(/\b(?:x\s*)?kg\s+aprox\.?/gi, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (texto.length < 3) return nombre;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Quita los paréntesis que quedaron sin pareja al recortar el nombre.
function equilibrar(t: string): string {
  let abiertos = 0;
  const salida: string[] = [];
  for (const ch of t) {
    if (ch === "(") abiertos++;
    if (ch === ")") {
      if (abiertos === 0) continue;
      abiertos--;
    }
    salida.push(ch);
  }
  let r = salida.join("");
  while (abiertos-- > 0) r = r.replace(/\((?![^(]*\()/, "");
  return r;
}
