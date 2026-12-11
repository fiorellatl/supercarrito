// Vigía diario de las cadenas (auditoría 2026-12-11, E-04). NO es código del
// producto. Cada mañana pregunta a cada supermercado por 10 productos de todos
// los días, con las mismas reglas de lib/cart.ts. Si una cadena encuentra
// menos de 7 (o no contesta), sale con error y el workflow abre un aviso en
// GitHub: así nos enteramos de que una tienda cambió su web antes que una familia.
//
// Uso: NODE_USE_ENV_PROXY=1 npm run vigilar             (las cinco cadenas)
//      npm run vigilar -- wong,metro

import { comprarLibreta } from "@/lib/cart";
import { CADENAS } from "@/lib/cadenas";

const PRODUCTOS = [
  "arroz costeño 5 kg", "leche gloria", "huevos", "aceite primor", "azúcar rubia",
  "atún florida", "papel higiénico", "fideos spaghetti", "detergente", "pan de molde",
];
// Flora y Fauna es tienda natural: no vende las marcas de todos los días.
const DE_FLORA = ["arroz", "leche", "huevos", "aceite de oliva", "azúcar", "palta", "plátano", "pan", "yogurt", "queso"];
const MINIMO = 7;

const [cadenasArg = "wong,metro,plazavea,makro,florayfauna"] = process.argv.slice(2);
const caidas: string[] = [];

for (const id of cadenasArg.split(",")) {
  const cadena = (CADENAS as Record<string, (typeof CADENAS)[keyof typeof CADENAS]>)[id];
  if (!cadena) {
    caidas.push(`${id}: no la conozco`);
    continue;
  }
  let encontrados = 0;
  const faltan: string[] = [];
  const productos = id === "florayfauna" ? DE_FLORA : PRODUCTOS;
  for (let i = 0; i < productos.length; i += 5) {
    const lote = productos.slice(i, i + 5);
    const res = await Promise.all(
      lote.map(async (t) => {
        try {
          const it = (await comprarLibreta([{ texto: t }], cadena)).items[0];
          if (it?.encontrado && it.precio) return null;
          return `${t} (${it?.degradado ? "no contestó" : "no lo encontré"})`;
        } catch (e) {
          return `${t} (error: ${e instanceof Error ? e.message : e})`;
        }
      })
    );
    for (const r of res) r ? faltan.push(r) : encontrados++;
  }
  console.log(`${cadena.nombre}: ${encontrados}/${productos.length}${faltan.length ? ` · faltan: ${faltan.join(", ")}` : ""}`);
  if (encontrados < MINIMO) caidas.push(`${cadena.nombre}: ${encontrados}/${productos.length} · ${faltan.join(", ")}`);
}

if (caidas.length) {
  console.error(`\nREVISAR:\n${caidas.join("\n")}`);
  process.exit(1);
}
