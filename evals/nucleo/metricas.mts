// Métricas de una corrida. Un promedio alto no basta: todo se da por
// categoría, por dimensión y por evaluador, siempre con cuántos casos hubo.

import { CATEGORIAS, DIMENSIONES, NO_APLICA, type Resultado, type Dimension, type Categoria } from "./tipos.mts";

export type Cuenta = { total: number; pass: number; fail: number; infra: number; tasa: number | null };

const contar = (rs: Resultado[]): Cuenta => {
  const pass = rs.filter((r) => r.estado === "PASS").length;
  const fail = rs.filter((r) => r.estado === "FAIL").length;
  const infra = rs.filter((r) => r.estado === "ERROR_INFRA").length;
  // La tasa se calcula sobre lo que de verdad se pudo evaluar.
  return { total: rs.length, pass, fail, infra, tasa: pass + fail ? pass / (pass + fail) : null };
};

export type Metricas = {
  hoy: Cuenta;
  futuro: Cuenta;
  noEjecutados: number;
  porCategoria: Record<string, Cuenta & { nombre: string }>;
  porDimension: Record<string, (Cuenta & { nombre: string }) | { nombre: string; noAplica: string }>;
  porEvaluador: Record<string, { evaluados: number; fallos: number }>;
  alucinacion: { evaluados: number; fallos: number; tasa: number | null };
  cambios: { regresiones: string[]; arreglados: string[]; nuevos: string[] } | null;
};

export function estadosDe(x: { resultados?: Resultado[]; casos?: Record<string, string> } | null | undefined): Record<string, string> | null {
  if (!x) return null;
  if (x.casos) return x.casos;
  return Object.fromEntries((x.resultados ?? []).map((r) => [r.id, r.estado]));
}

export function calcular(resultados: Resultado[], anterior: Record<string, string> | null): Metricas {
  const ejecutados = resultados.filter((r) => r.estado !== "NO_EJECUTADO");
  const hoy = ejecutados.filter((r) => r.alcance === "hoy");

  const porCategoria: Metricas["porCategoria"] = {};
  for (const [c, nombre] of Object.entries(CATEGORIAS)) {
    const rs = hoy.filter((r) => r.categoria === (c as Categoria));
    if (rs.length) porCategoria[c] = { nombre, ...contar(rs) };
  }

  const porDimension: Metricas["porDimension"] = {};
  for (const [d, nombre] of Object.entries(DIMENSIONES)) {
    const motivo = NO_APLICA[d as Dimension];
    const rs = hoy.filter((r) => r.dimensiones.includes(d as Dimension));
    porDimension[d] = motivo && !rs.length ? { nombre, noAplica: motivo } : { nombre, ...contar(rs) };
  }

  const porEvaluador: Metricas["porEvaluador"] = {};
  for (const r of hoy)
    for (const e of r.evaluaciones) {
      porEvaluador[e.evaluador] ??= { evaluados: 0, fallos: 0 };
      porEvaluador[e.evaluador].evaluados++;
      if (!e.pass) porEvaluador[e.evaluador].fallos++;
    }

  // Alucinación = inventar: un producto o precio sin respuesta de la tienda, o
  // mandar al buscador algo que no es una compra.
  const al = ["honestidad", "no_inventa_compra"].map((k) => porEvaluador[k] ?? { evaluados: 0, fallos: 0 });
  const evaluados = al.reduce((s, x) => s + x.evaluados, 0);
  const fallos = al.reduce((s, x) => s + x.fallos, 0);

  let cambios: Metricas["cambios"] = null;
  if (anterior) {
    cambios = { regresiones: [], arreglados: [], nuevos: [] };
    for (const r of ejecutados) {
      const antes = anterior[r.id];
      if (antes === undefined) cambios.nuevos.push(r.id);
      else if (antes === "PASS" && r.estado === "FAIL") cambios.regresiones.push(r.id);
      else if (antes === "FAIL" && r.estado === "PASS") cambios.arreglados.push(r.id);
    }
  }

  return {
    hoy: contar(hoy),
    futuro: contar(ejecutados.filter((r) => r.alcance === "futuro")),
    noEjecutados: resultados.length - ejecutados.length,
    porCategoria,
    porDimension,
    porEvaluador,
    alucinacion: { evaluados, fallos, tasa: evaluados ? fallos / evaluados : null },
    cambios,
  };
}

export const pct = (x: number | null | undefined) => (x == null ? "—" : `${Math.round(x * 100)}%`);
