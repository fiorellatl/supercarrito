// Reporte visual de una corrida: un HTML que se abre sin servidor.
//
//   npm run evals:reporte                     última corrida contra la línea base
//   npm run evals:reporte -- <corrida.json>   otra corrida
//
// Primero por dimensión y por categoría, siempre con cuántos casos hubo: un
// promedio alto no basta. Después los fallos, con lo esperado y lo obtenido.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Corrida, Resultado } from "./nucleo/tipos.mts";
import { CATEGORIAS, DIMENSIONES } from "./nucleo/tipos.mts";
import { calcular, estadosDe } from "./nucleo/metricas.mts";

const RAIZ = process.cwd();
const arg = process.argv.slice(2).find((x) => !x.startsWith("--"));
const rutaCorrida = arg ? join(RAIZ, arg) : join(RAIZ, "evals/resultados/ultima.json");
if (!existsSync(rutaCorrida)) {
  console.error("No hay corrida. Corre primero «npm run evals».");
  process.exit(2);
}
const corrida: Corrida = JSON.parse(readFileSync(rutaCorrida, "utf8"));
const rutaBase = join(RAIZ, "evals/linea-base.json");
const base = existsSync(rutaBase) ? JSON.parse(readFileSync(rutaBase, "utf8")) : null;
const m = calcular(corrida.resultados, estadosDe(base));

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const pct = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100)}%`);

function barra(nombre: string, c: { pass: number; fail: number; infra: number; tasa: number | null; total: number }, extra = "") {
  const w = c.tasa == null ? 0 : Math.round(c.tasa * 100);
  const tono = c.tasa == null ? "" : c.tasa >= 0.9 ? "bien" : c.tasa >= 0.7 ? "medio" : "mal";
  return `<div class="fila"><div class="nombre">${esc(nombre)}${extra}</div>
    <div class="pista"><div class="relleno ${tono}" style="width:${w}%"></div></div>
    <div class="cifra"><b>${pct(c.tasa)}</b> <span>${c.pass} de ${c.pass + c.fail}${c.infra ? ` · ${c.infra} infra` : ""}</span></div></div>`;
}

const errores = [
  ["Errores de cantidades", m.porEvaluador.cantidad],
  ["Errores de identificación de productos", sumar(m.porEvaluador.producto, m.porEvaluador.termino)],
  ["Errores de cálculo", m.porEvaluador.calculo],
  ["Errores de lista", m.porEvaluador.lista],
  ["Intención mal leída", m.porEvaluador.intencion],
] as const;
function sumar(...xs: ({ evaluados: number; fallos: number } | undefined)[]) {
  return xs.reduce((s, x) => ({ evaluados: s.evaluados + (x?.evaluados ?? 0), fallos: s.fallos + (x?.fallos ?? 0) }), { evaluados: 0, fallos: 0 });
}

const cond = corrida.condiciones;
const fallidos = corrida.resultados.filter((r) => r.estado === "FAIL" && r.alcance === "hoy");
const futuros = corrida.resultados.filter((r) => r.alcance === "futuro" && r.estado !== "NO_EJECUTADO");
const infra = corrida.resultados.filter((r) => r.estado === "ERROR_INFRA");
const noEjec = corrida.resultados.filter((r) => r.estado === "NO_EJECUTADO");
const aRevisar = corrida.resultados.filter((r) => r.revisar);

function tarjetaCaso(r: Resultado) {
  const evals = r.evaluaciones.filter((e) => !e.pass).map((e) => e.evaluador);
  return `<details class="caso" data-cat="${r.categoria}" data-dim="${r.dimensiones.join(" ")}" data-ev="${evals.join(" ")}">
  <summary><span class="id">${esc(r.id)}</span><span class="titulo">${esc(r.titulo)}</span><span class="estado ${r.estado}">${r.estado}</span></summary>
  <div class="cuerpo">
    <p class="expl">${esc(r.explicacion || "Todo se cumplió.")}</p>
    <dl>
      <dt>Entrada</dt><dd><pre>${esc(JSON.stringify(r.entrada, null, 1))}</pre></dd>
      <dt>Esperado</dt><dd><pre>${esc(JSON.stringify(r.esperado, null, 1))}</pre></dd>
      <dt>Obtenido</dt><dd><pre>${esc(JSON.stringify(r.obtenido, null, 1)?.slice(0, 3000))}</pre></dd>
      ${r.historial ? `<dt>Pasos</dt><dd><pre>${esc(JSON.stringify(r.historial, null, 1).slice(0, 2000))}</pre></dd>` : ""}
      <dt>Evaluadores</dt><dd>${r.evaluaciones.map((e) => `<span class="chip ${e.pass ? "ok" : "no"}">${esc(e.evaluador)} ${Math.round(e.score * 100)}%</span>`).join(" ") || "—"}</dd>
      <dt>Funciones del producto</dt><dd><code>${esc(r.herramientas.join(", ") || "—")}</code></dd>
      ${r.revisar ? `<dt>Para revisar</dt><dd>${esc(r.revisar)}</dd>` : ""}
    </dl>
  </div></details>`;
}

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Evals SuperCarrito</title><meta name="claude:viewport-fit-sides" content="cover">
<style>
:root{--fondo:#fbf8f3;--papel:#ffffff;--tinta:#1f1b16;--suave:#6b6359;--linea:#e7e0d6;--pista:#efe9e0;
--bien:#2f7d4f;--medio:#b7791f;--mal:#c0392b;--acento:#c0392b;--chip-ok:#e3f1e8;--chip-no:#f9e1dd}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--fondo:#161412;--papel:#201d1a;--tinta:#f2ede6;--suave:#a89f94;--linea:#36312b;--pista:#2c2824;
--bien:#5fbf86;--medio:#e0a84a;--mal:#ef7d6e;--acento:#ef7d6e;--chip-ok:#1f3a2a;--chip-no:#4a2621;color-scheme:dark}}
:root[data-theme="dark"]{--fondo:#161412;--papel:#201d1a;--tinta:#f2ede6;--suave:#a89f94;--linea:#36312b;--pista:#2c2824;
--bien:#5fbf86;--medio:#e0a84a;--mal:#ef7d6e;--acento:#ef7d6e;--chip-ok:#1f3a2a;--chip-no:#4a2621;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;background:var(--fondo);color:var(--tinta);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:880px;margin:0 auto;padding-block:24px 64px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:32px 0 10px}
.meta{color:var(--suave);font-size:13px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:18px 0}
.kpi{background:var(--papel);border:1px solid var(--linea);border-radius:10px;padding:12px}
.kpi b{display:block;font-size:26px;font-variant-numeric:tabular-nums}.kpi span{color:var(--suave);font-size:13px}
.aviso{border-left:4px solid var(--acento);background:var(--papel);padding:10px 12px;border-radius:6px;margin:12px 0}
.bloque{background:var(--papel);border:1px solid var(--linea);border-radius:10px;padding:8px 14px}
.fila{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(60px,1fr) 128px;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid var(--linea)}
.fila:last-child{border-bottom:0}.nombre{font-size:14px}.nombre small{color:var(--suave);display:block;font-size:12px}
.pista{height:8px;background:var(--pista);border-radius:4px;overflow:hidden}.relleno{height:100%}
.relleno.bien{background:var(--bien)}.relleno.medio{background:var(--medio)}.relleno.mal{background:var(--mal)}
.cifra{text-align:right;font-variant-numeric:tabular-nums;font-size:14px}.cifra span{color:var(--suave);font-size:12px;display:block}
.na{color:var(--suave);font-size:13px}
.filtros{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 12px}
select{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid var(--linea);background:var(--papel);color:var(--tinta);max-width:100%}
.caso{background:var(--papel);border:1px solid var(--linea);border-radius:10px;margin:8px 0}
.caso summary{cursor:pointer;padding:10px 12px;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.id{font-family:ui-monospace,monospace;font-size:13px;color:var(--suave)}.titulo{flex:1;min-width:180px}
.estado{font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:var(--pista)}
.estado.FAIL{background:var(--chip-no);color:var(--mal)}.estado.PASS{background:var(--chip-ok);color:var(--bien)}
.cuerpo{padding:0 12px 12px}.expl{margin:0 0 8px}
dl{margin:0;display:grid;grid-template-columns:120px minmax(0,1fr);gap:6px 10px}dt{color:var(--suave);font-size:13px}dd{margin:0;min-width:0}
pre{margin:0;white-space:pre-wrap;word-break:break-word;font-size:12px;background:var(--fondo);padding:8px;border-radius:6px;max-height:260px;overflow:auto}
.chip{display:inline-block;font-size:12px;padding:1px 7px;border-radius:999px;margin:1px 0}.chip.ok{background:var(--chip-ok)}.chip.no{background:var(--chip-no)}
code{font-size:12px;word-break:break-word}
@media (max-width:560px){.fila{grid-template-columns:1fr 92px}.pista{grid-column:1/-1;order:3}dl{grid-template-columns:1fr}}
</style></head><body><main>
<h1>Evals de SuperCarrito</h1>
<div class="meta">${esc(cond.fecha.slice(0, 16).replace("T", " "))} UTC · commit ${esc(cond.commit)}${cond.cambiosSinCommit ? " (con cambios sin commit)" : ""}${cond.etiqueta ? ` · «${esc(cond.etiqueta)}»` : ""} · ${esc(cond.modelo)} · catálogo: ${esc(Object.entries(cond.catalogo).map(([k, v]) => `${k} ${v}`).join(", "))} · tienda grabada ${esc(cond.grabaciones)} · Node ${esc(cond.node)}</div>

${m.cambios ? `<div class="aviso"><b>Contra la línea base (${esc(base.commit)}):</b> ${m.cambios.arreglados.length} arreglados · <b>${m.cambios.regresiones.length} regresiones</b>${m.cambios.regresiones.length ? `: ${esc(m.cambios.regresiones.join(", "))}` : ""} · ${m.cambios.nuevos.length} casos nuevos</div>` : ""}

<div class="kpis">
  <div class="kpi"><b>${pct(m.hoy.tasa)}</b><span>aprobados · ${m.hoy.pass} de ${m.hoy.pass + m.hoy.fail} casos de hoy</span></div>
  <div class="kpi"><b>${pct(m.alucinacion.tasa)}</b><span>alucinación · ${m.alucinacion.fallos} de ${m.alucinacion.evaluados} casos que la miden inventan algo</span></div>
  <div class="kpi"><b>${m.futuro.total}</b><span>casos «futuro» (no cuentan) · ${m.futuro.pass} ya pasan</span></div>
  <div class="kpi"><b>${noEjec.length + infra.length}</b><span>sin resultado · ${noEjec.length} lector con IA no ejecutado, ${infra.length} error de infraestructura</span></div>
</div>

<h2>Por dimensión</h2>
<div class="bloque">${Object.values(m.porDimension).map((x) => ("noAplica" in x ? `<div class="fila"><div class="nombre">${esc(x.nombre)}</div><div class="na" style="grid-column:2/-1">No aplica: ${esc(x.noAplica)}</div></div>` : x.total ? barra(x.nombre, x) : "")).join("")}</div>

<h2>Por categoría</h2>
<div class="bloque">${Object.entries(m.porCategoria).map(([c, x]) => barra(`${c}. ${x.nombre}`, x)).join("")}</div>

<h2>Tipos de error</h2>
<div class="bloque">${errores.map(([n, x]) => (x && x.evaluados ? barra(n, { pass: x.evaluados - x.fallos, fail: x.fallos, infra: 0, total: x.evaluados, tasa: 1 - x.fallos / x.evaluados }, `<small>${x.fallos} de ${x.evaluados} casos evaluados fallan</small>`) : "")).join("")}</div>
<p class="meta">La calidad de las recomendaciones no se mide todavía: el producto no genera recomendaciones ni menús.</p>

<h2>Fallos de hoy (${fallidos.length})</h2>
<div class="filtros">
  <select id="fcat"><option value="">Todas las categorías</option>${Object.entries(CATEGORIAS).map(([c, n]) => `<option value="${c}">${c}. ${esc(n)}</option>`).join("")}</select>
  <select id="fdim"><option value="">Todas las dimensiones</option>${Object.entries(DIMENSIONES).map(([d, n]) => `<option value="${d}">${esc(n)}</option>`).join("")}</select>
  <select id="fev"><option value="">Todos los evaluadores</option>${["intencion", "termino", "cantidad", "producto", "lista", "calculo", "honestidad", "no_inventa_compra"].map((e) => `<option>${e}</option>`).join("")}</select>
</div>
<div id="fallos">${fallidos.map(tarjetaCaso).join("")}</div>

<h2>Futuro: lo que se pidió y el producto aún no hace (${futuros.length})</h2>
${futuros.map(tarjetaCaso).join("")}

${aRevisar.length ? `<h2>Para revisión humana (${aRevisar.length})</h2><div class="bloque">${aRevisar.map((r) => `<div class="fila" style="grid-template-columns:70px 1fr"><span class="id">${esc(r.id)}</span><span>${esc(r.revisar)}</span></div>`).join("")}</div>` : ""}

${infra.length ? `<h2>Errores de infraestructura (${infra.length})</h2>${infra.map(tarjetaCaso).join("")}` : ""}
${noEjec.length ? `<h2>No ejecutados (${noEjec.length})</h2><p class="meta">El lector de capturas usa un modelo de pago y la decisión de gastar aún no está tomada.</p>${noEjec.map(tarjetaCaso).join("")}` : ""}

<h2>Todos los casos (${corrida.resultados.length})</h2>
<details class="caso"><summary><span class="titulo">Ver los ${corrida.resultados.length} casos</span></summary><div class="cuerpo">${corrida.resultados.map(tarjetaCaso).join("")}</div></details>
</main>
<script>
const f = () => { const c = fcat.value, d = fdim.value, e = fev.value;
  for (const x of document.querySelectorAll('#fallos .caso'))
    x.hidden = (c && x.dataset.cat !== c) || (d && !x.dataset.dim.split(' ').includes(d)) || (e && !x.dataset.ev.split(' ').includes(e)); };
for (const s of [fcat, fdim, fev]) s.addEventListener('change', f);
</script></body></html>`;

const salida = join(RAIZ, "evals/resultados/reporte.html");
writeFileSync(salida, html);
console.log(`Reporte: ${salida.replace(RAIZ + "/", "")}`);
