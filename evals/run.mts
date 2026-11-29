// Runner de los evals de SuperCarrito.
//
//   npm run evals                          todo
//   npm run evals:smoke                    solo lo que el producto ya promete (alcance «hoy»)
//   npm run evals -- --categoria D         una categoría (A..H)
//   npm run evals -- --caso C-007,E-004    casos sueltos
//   npm run evals -- --capa tienda         una capa
//   npm run evals -- --etiqueta "prompt v2" nombre para comparar después
//   npm run evals -- --actualizar-base     la corrida pasa a ser la línea base
//   npm run evals:grabar                   vuelve a preguntar a Wong y guarda sus respuestas
//
// Sale con código 1 solo si hay REGRESIONES (algo que pasaba en la línea base y
// ahora falla) o si el dataset está mal escrito. Los fallos ya conocidos no
// bloquean: están para verse, no para frenar.

import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, rmSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { CATEGORIAS, DIMENSIONES, type Caso, type Corrida, type Resultado } from "./nucleo/tipos.mts";
import { CLAVES_CONOCIDAS } from "./nucleo/evaluadores.mts";
import { calcular, estadosDe, pct } from "./nucleo/metricas.mts";
import { fechasDeGrabacion } from "./nucleo/grabadora.mts";
import { INSTRUCCIONES_COMPLETAR, ESQUEMA } from "../lib/extractor-contrato.mjs";

const RAIZ = process.cwd();
const DIR_CASOS = join(RAIZ, "evals", "casos");
const DIR_RESULTADOS = join(RAIZ, "evals", "resultados");
const LINEA_BASE = join(RAIZ, "evals", "linea-base.json");

const args = process.argv.slice(2);
const opcion = (n: string) => {
  const i = args.indexOf(n);
  return i > -1 ? args[i + 1] : undefined;
};
const bandera = (n: string) => args.includes(n);
const lista = (n: string) => opcion(n)?.split(",").map((s) => s.trim()).filter(Boolean);

// --- Cargar y validar el dataset ---------------------------------------------
const CAPAS = new Set(["lectura", "carrito", "lista", "funciones", "tienda", "capturas"]);
const casos: Caso[] = readdirSync(DIR_CASOS)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .flatMap((f) => {
    // La categoría se declara una vez por archivo; cada caso la hereda.
    const archivo = JSON.parse(readFileSync(join(DIR_CASOS, f), "utf8"));
    return (archivo.casos as Caso[]).map((c) => ({ categoria: archivo.categoria, ...c }));
  });

const errores: string[] = [];
const vistos = new Set<string>();
for (const c of casos) {
  if (vistos.has(c.id)) errores.push(`${c.id}: id repetido`);
  vistos.add(c.id);
  if (!c.id.startsWith(`${c.categoria}-`)) errores.push(`${c.id}: el id no empieza por su categoría ${c.categoria}`);
  if (!(c.categoria in CATEGORIAS)) errores.push(`${c.id}: categoría desconocida`);
  if (!CAPAS.has(c.capa)) errores.push(`${c.id}: capa desconocida «${c.capa}»`);
  if (c.alcance !== "hoy" && c.alcance !== "futuro") errores.push(`${c.id}: alcance debe ser hoy o futuro`);
  for (const d of c.dimensiones ?? []) if (!(d in DIMENSIONES)) errores.push(`${c.id}: dimensión desconocida «${d}»`);
  if (!c.dimensiones?.length) errores.push(`${c.id}: sin dimensiones`);
  for (const k of Object.keys(c.esperado ?? {})) if (!CLAVES_CONOCIDAS.has(k) && c.capa !== "capturas") errores.push(`${c.id}: ningún evaluador entiende «${k}»`);
  if (!Object.keys(c.esperado ?? {}).length) errores.push(`${c.id}: no dice qué se espera`);
}
if (errores.length) {
  console.error("El dataset tiene errores (no se ejecuta nada):\n  " + errores.join("\n  "));
  process.exit(2);
}

// --- Filtrar ------------------------------------------------------------------
const smoke = bandera("--smoke");
const filtros = {
  categoria: lista("--categoria"),
  caso: lista("--caso"),
  capa: lista("--capa"),
  alcance: smoke ? ["hoy"] : lista("--alcance"),
  smoke,
};
const elegidos = casos.filter(
  (c) =>
    (!filtros.categoria || filtros.categoria.includes(c.categoria)) &&
    (!filtros.caso || filtros.caso.includes(c.id)) &&
    (!filtros.capa || filtros.capa.includes(c.capa)) &&
    (!filtros.alcance || filtros.alcance.includes(c.alcance)) &&
    !(smoke && c.capa === "capturas")
);
if (!elegidos.length) {
  console.error("Ningún caso coincide con esos filtros.");
  process.exit(2);
}

// --- Ejecutar, una capa por proceso ------------------------------------------
const PROVEEDOR: Record<string, string> = { lectura: "fake", carrito: "fake", lista: "fake", funciones: "fake", tienda: "wong" };
const grabar = bandera("--grabar");
const tmp = mkdtempSync(join(tmpdir(), "evals-"));
const resultados: Resultado[] = [];

for (const capa of [...new Set(elegidos.map((c) => c.capa))]) {
  const deCapa = elegidos.filter((c) => c.capa === capa);
  if (capa === "capturas") {
    // Decisión de la PO (2026-11-29): no gastar en IA por ahora. Se listan
    // para que se vea qué falta medir, sin inventar un resultado.
    for (const c of deCapa)
      resultados.push({
        id: c.id, categoria: c.categoria, titulo: c.titulo, capa: c.capa, alcance: c.alcance, dimensiones: c.dimensiones,
        entrada: c.entrada, esperado: c.esperado, obtenido: null, herramientas: [], evaluaciones: [], score: 0,
        estado: "NO_EJECUTADO", explicacion: "El lector de capturas usa un modelo de pago; no se ejecuta sin la decisión de gastar.", ms: 0,
      });
    continue;
  }
  const entrada = join(tmp, `${capa}.casos.json`);
  const salida = join(tmp, `${capa}.resultados.json`);
  writeFileSync(entrada, JSON.stringify(deCapa));
  const r = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "--no-warnings", "--import", "./evals/nucleo/alias.mjs", "evals/nucleo/ejecutar.mts"],
    {
      cwd: RAIZ,
      env: {
        ...process.env,
        CATALOG_PROVIDER: PROVEEDOR[capa],
        EVALS_CAPA: capa,
        EVALS_CASOS: entrada,
        EVALS_SALIDA: salida,
        EVALS_RED: grabar ? "grabar" : "reproducir",
        DEBUG_MATCHING: "",
      },
      encoding: "utf8",
    }
  );
  if (r.status !== 0 || !existsSync(salida)) {
    // El ejecutor mismo se cayó: infraestructura, no producto.
    const motivo = (r.stderr || r.error?.message || "sin detalle").trim().split("\n").slice(-3).join(" ");
    for (const c of deCapa)
      resultados.push({
        id: c.id, categoria: c.categoria, titulo: c.titulo, capa: c.capa, alcance: c.alcance, dimensiones: c.dimensiones,
        entrada: c.entrada, esperado: c.esperado, obtenido: null, herramientas: [], evaluaciones: [], score: 0,
        estado: "ERROR_INFRA", explicacion: `el ejecutor de la capa ${capa} falló: ${motivo}`, ms: 0,
      });
    continue;
  }
  resultados.push(...JSON.parse(readFileSync(salida, "utf8")));
}
rmSync(tmp, { recursive: true, force: true });
resultados.sort((a, b) => a.id.localeCompare(b.id, "es", { numeric: true }));

// --- Condiciones de ejecución -------------------------------------------------
const git = (...a: string[]) => {
  try {
    return execFileSync("git", a, { cwd: RAIZ, encoding: "utf8" }).trim();
  } catch {
    return "desconocido";
  }
};
const corrida: Corrida = {
  version: 1,
  condiciones: {
    fecha: new Date().toISOString(),
    commit: git("rev-parse", "--short", "HEAD"),
    rama: git("rev-parse", "--abbrev-ref", "HEAD"),
    cambiosSinCommit: git("status", "--porcelain", "--", "lib", "app", "data").length > 0,
    etiqueta: opcion("--etiqueta"),
    node: process.version,
    plataforma: `${process.platform}-${process.arch}`,
    modelo: "ninguno: reglas deterministas (el lector de capturas, claude-sonnet-5, no se ejecutó)",
    versionPrompt: createHash("sha256").update(INSTRUCCIONES_COMPLETAR + JSON.stringify(ESQUEMA)).digest("hex").slice(0, 12),
    catalogo: Object.fromEntries([...new Set(elegidos.map((c) => c.capa))].map((c) => [c, c === "tienda" ? (grabar ? "wong en vivo (grabando)" : "wong grabado") : c === "capturas" ? "—" : PROVEEDOR[c]])),
    grabaciones: fechasDeGrabacion(),
    filtros,
  },
  resultados,
};

mkdirSync(DIR_RESULTADOS, { recursive: true });
const sello = corrida.condiciones.fecha.replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const archivo = join(DIR_RESULTADOS, `${sello}_${corrida.condiciones.commit}.json`);
writeFileSync(archivo, JSON.stringify(corrida, null, 1));
writeFileSync(join(DIR_RESULTADOS, "ultima.json"), JSON.stringify(corrida, null, 1));

// --- Resumen ------------------------------------------------------------------
const base = existsSync(LINEA_BASE) ? JSON.parse(readFileSync(LINEA_BASE, "utf8")) : null;
const m = calcular(resultados, estadosDe(base));
const fila = (n: string, c: { total: number; pass: number; fail: number; infra: number; tasa: number | null }) =>
  `  ${n.padEnd(38)} ${String(c.pass).padStart(3)}/${String(c.pass + c.fail).padEnd(3)} ${pct(c.tasa).padStart(4)}${c.infra ? `  (${c.infra} error de infra)` : ""}`;

console.log(`\nEvals SuperCarrito · ${corrida.condiciones.commit} · ${elegidos.length} casos${smoke ? " · smoke" : ""}`);
console.log(fila("APROBADOS (alcance hoy)", m.hoy));
if (m.futuro.total) console.log(`  Futuro (no cuenta): ${m.futuro.pass} de ${m.futuro.total} ya pasan`);
if (m.noEjecutados) console.log(`  No ejecutados (lector con IA): ${m.noEjecutados}`);
console.log("\nPor categoría");
for (const [c, x] of Object.entries(m.porCategoria)) console.log(fila(`${c}. ${x.nombre}`, x));
console.log("\nPor dimensión");
for (const x of Object.values(m.porDimension)) console.log("noAplica" in x ? `  ${x.nombre.padEnd(38)} no aplica: ${x.noAplica}` : x.total ? fila(x.nombre, x) : `  ${x.nombre.padEnd(38)} sin casos`);
console.log(`\nAlucinación: ${m.alucinacion.fallos} de ${m.alucinacion.evaluados} casos que la miden (${pct(m.alucinacion.tasa)})`);
const fallidos = resultados.filter((r) => r.estado === "FAIL" && r.alcance === "hoy");
if (fallidos.length) {
  console.log("\nFallos (hoy)");
  for (const r of fallidos) console.log(`  ✗ ${r.id} ${r.titulo}\n      ${r.explicacion.slice(0, 220)}`);
}
const infra = resultados.filter((r) => r.estado === "ERROR_INFRA");
if (infra.length) console.log(`\nErrores de infraestructura (no son fallos del producto): ${infra.map((r) => r.id).join(", ")}`);
if (m.cambios) {
  console.log(`\nContra la línea base (${base.commit}): ${m.cambios.arreglados.length} arreglados · ${m.cambios.regresiones.length} regresiones · ${m.cambios.nuevos.length} casos nuevos`);
  for (const id of m.cambios.regresiones) console.log(`  ⚠ REGRESIÓN ${id}`);
}
console.log(`\nGuardado en ${archivo.replace(RAIZ + "/", "")}`);

if (bandera("--actualizar-base")) {
  const casosBase = Object.fromEntries(resultados.filter((r) => r.estado === "PASS" || r.estado === "FAIL").map((r) => [r.id, r.estado]));
  writeFileSync(LINEA_BASE, JSON.stringify({ commit: corrida.condiciones.commit, fecha: corrida.condiciones.fecha.slice(0, 10), casos: casosBase }, null, 1) + "\n");
  console.log("Línea base actualizada: evals/linea-base.json");
}

if (m.cambios?.regresiones.length) process.exit(1);
