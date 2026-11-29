// Hook de carga para que Node ejecute el código REAL de lib/ sin compilarlo.
//
// lib/ importa con el alias de Next («@/lib/cart») y lee JSON con `import`.
// Node no entiende ninguna de las dos cosas por sí solo; este hook las traduce
// y nada más. No hay bundler, no hay copia de la lógica: los evals llaman a las
// mismas funciones que la app.
//
//   node --experimental-strip-types --import ./evals/nucleo/alias.mjs evals/run.mts
import { register } from "node:module";

const raiz = new URL("../../", import.meta.url).href;

register(
  "data:text/javascript," +
    encodeURIComponent(`
const RAIZ = ${JSON.stringify(raiz)};
export async function resolve(especificador, contexto, siguiente) {
  if (especificador.startsWith("@/")) {
    let url = new URL(especificador.slice(2), RAIZ);
    if (!/\\.(m?js|m?ts|json)$/.test(url.pathname)) url = new URL(url.href + ".ts");
    especificador = url.href;
  }
  return siguiente(especificador, contexto);
}
export async function load(url, contexto, siguiente) {
  if (url.endsWith(".json")) contexto = { ...contexto, importAttributes: { type: "json" } };
  return siguiente(url, contexto);
}`),
  import.meta.url
);
