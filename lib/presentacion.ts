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
