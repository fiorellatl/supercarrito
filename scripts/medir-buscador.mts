// El termómetro del buscador (2026-12-07). NO es código del producto: pregunta a
// las tiendas reales qué sale primero para cada palabra de
// data/buscador-terminos.txt, con las reglas de lib/cart.ts, y lo imprime.
//
// Uso:
//   NODE_USE_ENV_PROXY=1 npm run medir:buscador -- wong,makro        # todas las palabras
//   NODE_USE_ENV_PROXY=1 npm run medir:buscador -- metro "uva,pan"    # solo esas
//   ... > despues.txt   y comparar con lo mismo corrido en main (antes.txt)
//
// Va de 5 en 5: muchas búsquedas a la vez hacen que la tienda no conteste, y
// eso se parece a «no lo encontré» sin serlo. La salida no se versiona; la
// decisión que produce va a PROJECT_STATE.md. Cada palabra nueva que falle con
// una familia real se suma a la lista, con su eval.

import { readFile } from "node:fs/promises";
import { comprarLibreta } from "@/lib/cart";
import { CADENAS } from "@/lib/cadenas";

const [cadenasArg = "wong,metro,plazavea,makro,florayfauna", terminosArg] = process.argv.slice(2);
const terminos = terminosArg
  ? terminosArg.split(",").map((t) => t.trim()).filter(Boolean)
  : (await readFile(new URL("../data/buscador-terminos.txt", import.meta.url), "utf8")).split("\n").map((t) => t.trim()).filter(Boolean);

for (const id of cadenasArg.split(",")) {
  const cadena = (CADENAS as Record<string, (typeof CADENAS)[keyof typeof CADENAS]>)[id];
  if (!cadena) {
    console.error(`No conozco «${id}». Cadenas: ${Object.keys(CADENAS).join(", ")}`);
    continue;
  }
  console.log(`\n# ${cadena.nombre}`);
  for (let i = 0; i < terminos.length; i += 5) {
    const lote = terminos.slice(i, i + 5);
    const filas = await Promise.all(
      lote.map(async (t) => {
        try {
          const c = await comprarLibreta([{ texto: t }], cadena);
          const it = c.items[0];
          if (!it) return `${t} | (nada)`;
          if (!it.encontrado) return `${t} | ${it.degradado ? "NO CONTESTÓ" : "NO LO ENCONTRÉ"}`;
          const ruta = (it.categoriaRuta ?? it.categoria ?? "").split("/").filter(Boolean).slice(-1)[0] ?? "";
          return `${t} | ${it.nombre} ‹${ruta}›${it.noVi?.length ? ` · no vi ${it.noVi.join(", ")}` : ""}`;
        } catch (e) {
          return `${t} | ERROR ${e instanceof Error ? e.message : e}`;
        }
      })
    );
    filas.forEach((f) => console.log(f));
  }
}
