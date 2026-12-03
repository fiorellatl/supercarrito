// En qué distrito cae un punto (2026-11-30).
//
// Antes se elegía el distrito cuyo punto de referencia quedaba más cerca, y eso
// falla en los distritos grandes: desde la Plaza de Armas de Surco, el punto de
// Barranco está más cerca que el de Surco, así que una familia de Surco salía
// «en Barranco» y su envío (y el código postal que pide Plaza Vea) eran los de
// otro distrito. Ahora se mira dentro de qué límite cae el punto.
//
// Los límites son los del IGN (data/distritos-limites.json, 50 distritos de Lima
// y Callao), simplificados a ~20 m para que pesen poco. Por esa simplificación
// puede quedar una rendija entre dos distritos vecinos: un punto que no cae en
// ninguno, pero está a menos de 300 m de uno, es de ese. Más lejos (el mar,
// otra provincia) no es de ningún distrito que atendamos: se dice, no se adivina.

import limites from "@/data/distritos-limites.json";

type Punto = { lat: number; lon: number };
type Anillo = number[][]; // [lon, lat]
type Limite = { nombre: string; poligonos: Anillo[][] };

const LIMITES = limites as Limite[];
const TOLERANCIA_KM = 0.3;

function dentro(p: Punto, anillo: Anillo): boolean {
  let adentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > p.lat !== yj > p.lat && p.lon < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) adentro = !adentro;
  }
  return adentro;
}

// Distancia en km de un punto al borde de un anillo (aproximación plana: a la
// escala de Lima sobra).
function alBorde(p: Punto, anillo: Anillo): number {
  const kx = 111.32 * Math.cos((p.lat * Math.PI) / 180);
  const ky = 110.57;
  let min = Infinity;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const ax = (anillo[j][0] - p.lon) * kx, ay = (anillo[j][1] - p.lat) * ky;
    const bx = (anillo[i][0] - p.lon) * kx, by = (anillo[i][1] - p.lat) * ky;
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
    min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return min;
}

export function distritoDe(p: Punto): string | null {
  if (!Number.isFinite(p?.lat) || !Number.isFinite(p?.lon)) return null;
  for (const d of LIMITES) {
    for (const [exterior, ...huecos] of d.poligonos) {
      if (dentro(p, exterior) && !huecos.some((h) => dentro(p, h))) return d.nombre;
    }
  }
  let mejor: { nombre: string; km: number } | null = null;
  for (const d of LIMITES) {
    for (const [exterior] of d.poligonos) {
      const km = alBorde(p, exterior);
      if (km <= TOLERANCIA_KM && (!mejor || km < mejor.km)) mejor = { nombre: d.nombre, km };
    }
  }
  return mejor?.nombre ?? null;
}
