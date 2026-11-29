// Proceso hijo: ejecuta los casos de UNA capa con el proveedor de catálogo que
// esa capa necesita. Es un proceso aparte porque lib/wong.ts lee
// CATALOG_PROVIDER una sola vez, al cargarse; así cada capa ve el producto
// configurado exactamente como en producción o en desarrollo, sin tocarlo.
//
// Entrada: la ruta de un JSON con los casos (EVALS_CASOS).
// Salida: la ruta donde escribir los resultados (EVALS_SALIDA).

import { readFileSync, writeFileSync } from "node:fs";
import type { Caso, Resultado } from "./tipos.mts";
import { evaluar } from "./evaluadores.mts";
import { instalarGrabadora, prepararCaso, incidentesDelCaso } from "./grabadora.mts";

const CLAVES_DE_CARRITO = ["items", "nItems", "minItems", "ingredientes", "sinDuplicados", "noNombre", "total", "pendientes", "totalExplicable", "honesto", "faltantes", "sinRespuesta"];

const casos: Caso[] = JSON.parse(readFileSync(process.env.EVALS_CASOS!, "utf8"));
const capa = process.env.EVALS_CAPA!;
if (capa === "tienda") instalarGrabadora();

const { observar } = await import("./sujeto.mts");

const resultados: Resultado[] = [];
for (const caso of casos) {
  const t0 = performance.now();
  prepararCaso(caso.entrada.red);
  const base = {
    id: caso.id,
    categoria: caso.categoria,
    titulo: caso.titulo,
    capa: caso.capa,
    alcance: caso.alcance,
    dimensiones: caso.dimensiones,
    entrada: caso.entrada,
    esperado: caso.esperado,
    ...(caso.revisar ? { revisar: caso.revisar } : {}),
  };
  try {
    const quiereCarrito = CLAVES_DE_CARRITO.some((k) => k in caso.esperado);
    const obs = await observar(caso.capa, caso.entrada, quiereCarrito);
    const incidentes = incidentesDelCaso();
    const evaluaciones = evaluar(obs.obtenido, caso.esperado);
    const score = evaluaciones.length ? evaluaciones.reduce((s, e) => s + e.score, 0) / evaluaciones.length : 0;
    const fallidas = evaluaciones.filter((e) => !e.pass);
    resultados.push({
      ...base,
      historial: obs.historial,
      obtenido: obs.obtenido,
      herramientas: obs.herramientas,
      evaluaciones,
      score: Math.round(score * 1000) / 1000,
      // Si faltó la grabación o la red falló al grabar, el resultado no dice
      // nada del producto: es un error de infraestructura.
      estado: incidentes.length ? "ERROR_INFRA" : fallidas.length ? "FAIL" : "PASS",
      explicacion: incidentes.length
        ? incidentes.join(" · ")
        : fallidas.map((e) => `[${e.evaluador}] ${e.detalle}`).join(" | "),
      ms: Math.round(performance.now() - t0),
    });
  } catch (e) {
    // Una excepción del código del producto es un fallo del producto; una del
    // propio caso (un paso que nombra una línea que no existe) también se ve aquí.
    resultados.push({
      ...base,
      obtenido: null,
      herramientas: [],
      evaluaciones: [],
      score: 0,
      estado: "FAIL",
      explicacion: `excepción: ${e instanceof Error ? e.message : String(e)}`,
      ms: Math.round(performance.now() - t0),
    });
  }
}

writeFileSync(process.env.EVALS_SALIDA!, JSON.stringify(resultados));
