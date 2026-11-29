// Compara dos corridas: ¿un cambio de prompt, modelo o lógica mejoró o empeoró?
//
//   npm run evals:compare                          línea base → última corrida
//   npm run evals:compare -- A.json B.json         dos corridas guardadas
//
// Flujo típico para comparar dos versiones:
//   git checkout main        && npm run evals -- --etiqueta antes
//   git checkout mi-rama     && npm run evals -- --etiqueta despues
//   npm run evals:compare -- evals/resultados/<antes>.json evals/resultados/ultima.json

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Corrida, Resultado } from "./nucleo/tipos.mts";
import { calcular, pct } from "./nucleo/metricas.mts";

const RAIZ = process.cwd();
const [a, b] = process.argv.slice(2).filter((x) => !x.startsWith("--"));
const ruta = (x: string | undefined, defecto: string) => (x ? (x.startsWith("/") ? x : join(RAIZ, x)) : join(RAIZ, defecto));
const rutaA = ruta(a, "evals/linea-base.json");
const rutaB = ruta(b, "evals/resultados/ultima.json");
for (const r of [rutaA, rutaB])
  if (!existsSync(r)) {
    console.error(`No existe ${r}. Corre primero «npm run evals».`);
    process.exit(2);
  }

const leer = (r: string) => JSON.parse(readFileSync(r, "utf8"));
const A = leer(rutaA);
const B: Corrida = leer(rutaB);
const estadosA: Record<string, string> = A.casos ?? Object.fromEntries((A.resultados as Resultado[]).map((r) => [r.id, r.estado]));
const nombre = (x: any) => x.condiciones ? `${x.condiciones.commit}${x.condiciones.etiqueta ? ` «${x.condiciones.etiqueta}»` : ""}` : `línea base ${x.commit}`;

console.log(`\nA: ${nombre(A)}\nB: ${nombre(B)}`);
if (A.condiciones) {
  for (const k of ["modelo", "versionPrompt", "grabaciones", "node"] as const)
    if (A.condiciones[k] !== B.condiciones[k]) console.log(`  ${k}: ${A.condiciones[k]} → ${B.condiciones[k]}`);
}

// Solo se comparan los casos que existen en las dos.
const comunes = B.resultados.filter((r) => r.id in estadosA && r.estado !== "NO_EJECUTADO");
const conA = comunes.map((r) => ({ ...r, estado: estadosA[r.id] as Resultado["estado"] }));
const mA = calcular(conA, null);
const mB = calcular(comunes, null);
const delta = (x: number | null, y: number | null) => (x == null || y == null ? "" : `${y - x >= 0 ? "+" : ""}${Math.round((y - x) * 100)} pts`);

console.log(`\nCasos comparables: ${comunes.length}`);
console.log(`  Aprobados (hoy): ${pct(mA.hoy.tasa)} → ${pct(mB.hoy.tasa)}  ${delta(mA.hoy.tasa, mB.hoy.tasa)}`);
console.log("\nPor categoría");
for (const [c, x] of Object.entries(mB.porCategoria)) {
  const y = mA.porCategoria[c];
  console.log(`  ${c}. ${x.nombre.padEnd(34)} ${pct(y?.tasa).padStart(4)} → ${pct(x.tasa).padStart(4)}  ${delta(y?.tasa ?? null, x.tasa)}`);
}
console.log("\nPor dimensión");
for (const [d, x] of Object.entries(mB.porDimension)) {
  if ("noAplica" in x || !x.total) continue;
  const y = mA.porDimension[d];
  const ta = y && !("noAplica" in y) ? y.tasa : null;
  console.log(`  ${x.nombre.padEnd(38)} ${pct(ta).padStart(4)} → ${pct(x.tasa).padStart(4)}  ${delta(ta, x.tasa)}`);
}

const regresiones = comunes.filter((r) => estadosA[r.id] === "PASS" && r.estado === "FAIL");
const arreglados = comunes.filter((r) => estadosA[r.id] === "FAIL" && r.estado === "PASS");
const nuevos = B.resultados.filter((r) => !(r.id in estadosA));
console.log(`\n${arreglados.length} arreglados · ${regresiones.length} regresiones · ${nuevos.length} casos nuevos en B`);
for (const r of arreglados) console.log(`  ✓ ${r.id} ${r.titulo}`);
for (const r of regresiones) console.log(`  ✗ ${r.id} ${r.titulo}\n      ${r.explicacion.slice(0, 200)}`);

if (regresiones.length) process.exit(1);
