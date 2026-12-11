// Sin dependencias: lo usan la pantalla (Revisar y pedir, la barra de Mi lista) y los evals.

// ¿Conviene cambiar de supermercado? (auditoría 2026-12-11, A-01). Antes bastaba
// con que la otra cadena saliera un sol menos en lo que se pudo comparar, y
// «Dónde te conviene» mandaba a Metro por S/ 2.00 comparando 2 de 5: «Pedir en
// Metro» dejaba 3 productos fuera. Ahora se recomienda solo si la otra cadena
// tiene TODA la lista (igual, parecido u otra marca) y el ahorro, con envío,
// es de verdad: al menos S/ 5 y al menos el 3% de lo que cuesta en tu tienda.
export const UMBRAL_CAMBIAR = { soles: 5, parte: 0.03 } as const;

export function convieneCambiar(c: {
  cubiertos: number; // los que entran en la cuenta de los dos lados
  todos: number; // los de la lista que se compararon o quedaron fuera
  diferencia: number; // lo de acá menos lo de allá, con envío si se conoce
  totalAca: number; // lo de acá, con envío si se conoce
}): boolean {
  if (c.todos <= 0 || c.cubiertos < c.todos) return false;
  return c.diferencia >= UMBRAL_CAMBIAR.soles && c.diferencia >= c.totalAca * UMBRAL_CAMBIAR.parte - 1e-9;
}
