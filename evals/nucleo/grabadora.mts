// Grabadora de la tienda: hace reproducibles los evals que hablan con Wong.
//
// El código del producto (lib/wongvtex.ts) llama a `fetch` como siempre. Aquí
// se sustituye `globalThis.fetch` SOLO dentro del proceso de los evals:
//
//   EVALS_RED=reproducir  (defecto) responde con lo grabado en evals/grabaciones/.
//                          Sin red, gratis y siempre igual.
//   EVALS_RED=grabar       pregunta a la tienda de verdad y guarda la respuesta.
//
// Además, un caso puede pedir que la tienda «se caiga» (`entrada.red`), para
// comprobar que el producto dice «no contestó» en vez de inventar.
//
// Lo que falta en la grabación, o un fallo real de red al grabar, NO es un
// fallo del producto: se anota y el caso sale ERROR_INFRA.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const DIR = join(process.cwd(), "evals", "grabaciones");
const fetchReal = globalThis.fetch;

export type ModoRed = "reproducir" | "grabar";
export const modoRed = (): ModoRed => (process.env.EVALS_RED === "grabar" ? "grabar" : "reproducir");

let caida: "toda" | string[] | null = null;
let incidentes: string[] = [];

// Un caso puede tumbar la tienda entera («caida») o solo ciertas búsquedas.
export function prepararCaso(red: unknown) {
  incidentes = [];
  caida = red === "caida" ? "toda" : Array.isArray(red) ? (red as string[]) : null;
}

export const incidentesDelCaso = () => [...incidentes];

const clave = (url: string) => createHash("sha256").update(url).digest("hex").slice(0, 12);

function archivoDe(url: string) {
  const u = new URL(url);
  const q = u.searchParams.get("query") ?? u.searchParams.get("ft") ?? u.pathname.split("/").filter(Boolean).pop() ?? "x";
  const legible = q.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  return join(DIR, u.hostname.replace(/^www\./, ""), `${legible}-${clave(url)}.json`);
}

// Solo lo que lee lib/wongvtex.ts. Las respuestas completas pesan ~100 KB y
// casi todo es ruido (especificaciones, imágenes en varias resoluciones).
const elegir = (o: Record<string, unknown> | undefined, campos: string[]) =>
  o ? Object.fromEntries(campos.filter((c) => o[c] !== undefined).map((c) => [c, o[c]])) : undefined;

function recortarProducto(p: any) {
  return {
    ...elegir(p, ["productId", "productName", "brand", "linkText", "link", "productReference"]),
    categories: p.categories?.slice(0, 1),
    items: p.items?.slice(0, 1).map((i: any) => ({
      ...elegir(i, ["itemId", "name", "measurementUnit", "ean", "unitMultiplier"]),
      images: i.images?.slice(0, 1).map((x: any) => ({ imageUrl: x.imageUrl })),
      sellers: i.sellers?.slice(0, 1).map((s: any) => ({
        commertialOffer: elegir(s.commertialOffer, ["Price", "ListPrice", "Tax", "IsAvailable", "AvailableQuantity", "teasers", "PromotionTeasers"]),
      })),
    })),
  };
}

function recortar(cuerpo: any) {
  if (Array.isArray(cuerpo)) return cuerpo.map(recortarProducto);
  if (cuerpo && typeof cuerpo === "object")
    return { ...(cuerpo.redirect ? { redirect: cuerpo.redirect } : {}), products: (cuerpo.products ?? []).map(recortarProducto) };
  return cuerpo;
}

async function fetchDeEvals(entrada: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;

  if (caida === "toda" || (Array.isArray(caida) && caida.some((t) => decodeURIComponent(url).toLowerCase().includes(`query=${t.toLowerCase()}`)))) {
    // Caída pedida por el caso: es el escenario que se evalúa, no un incidente.
    throw new Error("caída simulada por el caso");
  }

  const archivo = archivoDe(url);
  if (modoRed() === "reproducir") {
    if (!existsSync(archivo)) {
      incidentes.push(`sin grabación para ${url}`);
      throw new Error("sin grabación");
    }
    const g = JSON.parse(readFileSync(archivo, "utf8"));
    return new Response(JSON.stringify(g.cuerpo), { status: g.status, headers: { "Content-Type": "application/json" } });
  }

  try {
    const res = await fetchReal(url, init);
    const texto = await res.text();
    let cuerpo: unknown = null;
    try {
      cuerpo = recortar(JSON.parse(texto));
    } catch {
      cuerpo = null;
    }
    mkdirSync(join(archivo, ".."), { recursive: true });
    writeFileSync(archivo, JSON.stringify({ url, status: res.status, grabado: new Date().toISOString(), cuerpo }, null, 1) + "\n");
    return new Response(JSON.stringify(cuerpo), { status: res.status, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    incidentes.push(`la red falló al grabar ${url}: ${e instanceof Error ? e.message : e}`);
    throw e;
  }
}

export function instalarGrabadora() {
  globalThis.fetch = fetchDeEvals as typeof fetch;
}

// De cuándo son las grabaciones: la más vieja y la más nueva.
export function fechasDeGrabacion(): string {
  if (!existsSync(DIR)) return "sin grabaciones";
  const fechas: string[] = [];
  for (const host of readdirSync(DIR)) {
    const d = join(DIR, host);
    if (!statSync(d).isDirectory()) continue;
    for (const f of readdirSync(d)) {
      try {
        fechas.push(JSON.parse(readFileSync(join(d, f), "utf8")).grabado.slice(0, 10));
      } catch {}
    }
  }
  if (!fechas.length) return "sin grabaciones";
  fechas.sort();
  return fechas[0] === fechas.at(-1) ? fechas[0] : `${fechas[0]} a ${fechas.at(-1)}`;
}
