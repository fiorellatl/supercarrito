// Wong Prime: envío gratis en supermercado por compras desde S/ 79.90, solo en
// Wong (wong.pe/prime, leído el 2026-11-28; Metro no lo menciona). Aprobado por
// la PO el 2026-11-28: si la familia dijo que lo tiene, se aplica y se DICE
// («gratis con tu Prime»), nunca en silencio. No lo podemos comprobar: lo
// confirma Wong al pagar.

export const PRIME = { tarjeta: "Wong Prime", cadena: "wong", desde: 79.9 } as const;

// Lo demás que da Prime en una compra de supermercado (wong.pe/prime, preguntas
// frecuentes, leído el 2026-12-05). Aprobado por la PO el 2026-12-05 («Tu Wong
// Prime» en Revisar). Las ofertas Prime NO se pueden leer: Wong las aplica solo
// a la cuenta Prime con sesión (ni los teasers públicos ni la simulación las
// traen), así que se nombran y no se suman. Sorteos y aliados (Primax, Uber,
// teatro) no son de esta compra: no se listan.
export const PRIME_EN_LA_COMPRA = {
  bonus: "Doble de puntos Bonus en esta compra",
  ofertas: "Ofertas Prime: Wong te las descuenta al pagar. Aquí no las vemos, así que no están en el total.",
} as const;

export type ConPrime = { aplica: boolean; faltan?: number; desde: number };

export function primeEnEnvio(
  cadena: string | undefined,
  tarjetas: string[] | undefined,
  productos: number | undefined
): ConPrime | undefined {
  if (cadena !== PRIME.cadena || !tarjetas?.includes(PRIME.tarjeta) || productos == null) return undefined;
  return productos >= PRIME.desde
    ? { aplica: true, desde: PRIME.desde }
    : { aplica: false, faltan: Math.round((PRIME.desde - productos) * 100) / 100, desde: PRIME.desde };
}
