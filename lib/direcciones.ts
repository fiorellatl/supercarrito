// Escribir la dirección en vez de dar la ubicación (pedido de la PO, 2026-11-30).
//
// Contrato: el sistema no conoce a su proveedor de mapas. Recibe lo que la
// familia escribió y devuelve pocas direcciones con su punto. El distrito NO lo
// decide el proveedor: sale de nuestros límites (lib/ubicacion.ts), el mismo
// cálculo que con «Usar mi ubicación», para que las dos vías digan lo mismo.
//
//   Photon (photon.komoot.io): datos de OpenStreetMap, gratis, sin clave, y
//   pensado para buscar mientras se escribe (Nominatim lo prohíbe). Va desde el
//   servidor: el navegador de la familia no habla con terceros.
//   Muestra: unas direcciones fijas, para desarrollar sin red
//   (CATALOG_PROVIDER=fake o DIRECCIONES_PROVIDER=muestra).
//
// Si el proveedor no contesta, se dice («no pude buscar») y queda elegir el
// distrito a mano. Nunca se inventa una dirección.

import { distritoDe } from "@/lib/ubicacion";

export type Direccion = { etiqueta: string; distrito: string; lat: number; lon: number };

export interface BuscadorDeDirecciones {
  buscar(texto: string): Promise<Direccion[]>;
  // La calle donde cae un punto («Cerca de Av. Huaylas 1200»), para que la
  // familia vea qué punto usamos y lo corrija si no es su casa (2026-12-05).
  // null si no se sabe: entonces no se dice nada.
  cerca(p: { lat: number; lon: number }): Promise<string | null>;
}

// Lima Metropolitana y Callao, para que «Primavera» no traiga otra ciudad.
const LIMA = { oeste: -77.25, sur: -12.55, este: -76.6, norte: -11.55 };
const MAXIMO = 5;

function quitarRepetidas(ds: Direccion[]): Direccion[] {
  const vistas = new Set<string>();
  return ds.filter((d) => {
    const k = `${d.etiqueta.toLowerCase()}|${d.distrito}`;
    if (vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
}

type RasgoPhoton = {
  geometry?: { coordinates?: number[] };
  properties?: { name?: string; street?: string; housenumber?: string; countrycode?: string };
};

// La etiqueta es lo que la familia reconoce: calle y número si los hay; si no,
// el nombre del lugar. El distrito va aparte, ya calculado por nosotros.
export function etiquetaPhoton(p: NonNullable<RasgoPhoton["properties"]>): string {
  const calle = p.street?.trim();
  const numero = p.housenumber?.trim();
  const nombre = p.name?.trim();
  if (calle && numero) return nombre && nombre !== calle ? `${nombre} · ${calle} ${numero}` : `${calle} ${numero}`;
  if (nombre && calle && nombre !== calle) return `${nombre} · ${calle}`;
  return nombre || calle || "";
}

export function leerPhoton(json: { features?: RasgoPhoton[] }): Direccion[] {
  const salida: Direccion[] = [];
  for (const f of json.features ?? []) {
    const [lon, lat] = f.geometry?.coordinates ?? [];
    const props = f.properties ?? {};
    if (props.countrycode && props.countrycode.toUpperCase() !== "PE") continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const distrito = distritoDe({ lat, lon });
    const etiqueta = etiquetaPhoton(props);
    if (!distrito || !etiqueta) continue; // fuera de Lima o sin nada que mostrar
    salida.push({ etiqueta, distrito, lat, lon });
  }
  return quitarRepetidas(salida).slice(0, MAXIMO);
}

const photon: BuscadorDeDirecciones = {
  async buscar(texto) {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", texto);
    url.searchParams.set("limit", "10");
    url.searchParams.set("bbox", `${LIMA.oeste},${LIMA.sur},${LIMA.este},${LIMA.norte}`);
    const r = await fetch(url, { headers: { "User-Agent": "Listaza/1.0 (listas de supermercado)" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`photon ${r.status}`);
    return leerPhoton(await r.json());
  },
  async cerca({ lat, lon }) {
    const url = new URL("https://photon.komoot.io/reverse");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lon));
    url.searchParams.set("limit", "1");
    const r = await fetch(url, { headers: { "User-Agent": "Listaza/1.0 (listas de supermercado)" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`photon ${r.status}`);
    const props = ((await r.json()) as { features?: RasgoPhoton[] }).features?.[0]?.properties;
    return (props && etiquetaPhoton(props)) || null;
  },
};

// Lugares públicos y conocidos, con su punto aproximado. Solo para desarrollar.
const MUESTRA: Omit<Direccion, "distrito">[] = [
  { etiqueta: "Plaza de Armas de Surco", lat: -12.1446, lon: -77.0081 },
  { etiqueta: "Av. Caminos del Inca 1325", lat: -12.129, lon: -76.987 },
  { etiqueta: "Av. Primavera 1050", lat: -12.1105, lon: -76.988 },
  { etiqueta: "Av. Benavides 4500", lat: -12.1292, lon: -76.9925 },
  { etiqueta: "Parque Municipal de Barranco", lat: -12.1494, lon: -77.0215 },
  { etiqueta: "Parque Kennedy", lat: -12.1211, lon: -77.0297 },
  { etiqueta: "Av. Javier Prado Este 4200", lat: -12.0857, lon: -76.9772 },
];

const muestra: BuscadorDeDirecciones = {
  async buscar(texto) {
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    const palabras = norm(texto).split(/\s+/).filter(Boolean);
    return MUESTRA.filter((d) => palabras.every((w) => norm(d.etiqueta).includes(w)))
      .map((d) => ({ ...d, distrito: distritoDe(d) ?? "" }))
      .filter((d) => d.distrito)
      .slice(0, MAXIMO);
  },
  // El lugar de la muestra más próximo, si está a menos de 1 km.
  async cerca({ lat, lon }) {
    const lejos = (d: { lat: number; lon: number }) => Math.hypot((d.lat - lat) * 111, (d.lon - lon) * 109);
    const mejor = [...MUESTRA].sort((a, b) => lejos(a) - lejos(b))[0];
    return mejor && lejos(mejor) < 1 ? mejor.etiqueta : null;
  },
};

export function buscadorDeDirecciones(): BuscadorDeDirecciones {
  const pedido = (process.env.DIRECCIONES_PROVIDER ?? "").toLowerCase();
  if (pedido === "muestra") return muestra;
  if (pedido === "photon") return photon;
  return (process.env.CATALOG_PROVIDER ?? "wong").toLowerCase() === "fake" ? muestra : photon;
}
