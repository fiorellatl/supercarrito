// La foto real de cada plato (PO, 2026-12-04): de Wikimedia Commons, solo con
// licencia libre, con autor y licencia a la vista bajo la foto. Las trae
// `scripts/fotos-platos.mjs` a `public/platos/`; aquí solo se buscan por receta.
// Una receta sin foto (las propias, o un plato sin foto libre) sigue con su dibujo.

import datos from "@/data/fotos-platos.json";

export type FotoPlato = {
  foto: string;
  propia?: boolean; // de Listaza: sin crédito que dar
  autor: string | null;
  licencia: string | null;
  licenciaUrl: string | null;
  pagina: string | null;
};

const porReceta = new Map<string, FotoPlato>();
for (const p of Object.values(datos.platos as Record<string, FotoPlato & { recetas: string[] }>)) {
  for (const id of p.recetas) porReceta.set(id, p);
}

export function fotoDe(recetaId: string): FotoPlato | null {
  return porReceta.get(recetaId) ?? null;
}
