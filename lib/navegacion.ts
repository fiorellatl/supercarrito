// Adónde lleva cada lugar de la barra (PO, 2026-11-30) y qué se pregunta antes.
//
// Regla: la tienda solo hace falta para ver precios, o sea en Mi lista (y lo
// que sale de ella: revisar y pedir). Semana, Recetas y Compras abren directo,
// sin pedir dirección. La pantalla usa estas funciones; los evals también
// (categoría J), así que no hay copia de la regla en ningún lado.

export type Lugar = "lista" | "semana" | "recetas" | "casa";

/** Lo que se ve: el inicio, la pregunta de la tienda o un lugar de la barra.
 *  «fuera» = la familia salió de Listaza (atrás desde el inicio). */
export type Vista = "inicio" | "tienda" | Lugar | "fuera";

export type EstadoNav = {
  conCasa: boolean; // ya entró alguna vez (si no, ve el inicio)
  abriendo?: boolean; // acaba de abrir el link: siempre empieza en el inicio (PO, 2026-11-30)
  conTienda: boolean; // ya eligió dónde compra
  sinTiendaPorAhora?: boolean; // dijo «compro en otra tienda»
  lugar: Lugar; // dónde está, o adónde quiso ir
};

export const necesitaTienda = (l: Lugar) => l === "lista";

/** Lo que se ve en un estado. */
export function vistaDe(e: EstadoNav): Vista {
  if (!e.conCasa || e.abriendo) return "inicio";
  if (necesitaTienda(e.lugar) && !e.conTienda && !e.sinTiendaPorAhora) return "tienda";
  return e.lugar;
}

/** Tocar un lugar de la barra: desde el inicio, tocar también es entrar. */
export const tocar = (e: EstadoNav, l: Lugar): EstadoNav => ({ ...e, conCasa: true, abriendo: false, lugar: l });

/**
 * «Atrás» (el gesto del celular, la flecha «Volver» o la ✕ de Semana; los tres
 * son lo mismo — lib/atras.ts). Revisión de navegación, 2026-12-03:
 * - Desde Semana, Recetas o Compras se vuelve a Mi lista…
 * - …salvo que Mi lista fuera a pedir la tienda: volver nunca te deja en una
 *   pregunta que no hiciste. Entonces se vuelve al inicio.
 * - Desde Mi lista (o su pregunta de tienda) se vuelve al inicio.
 * - Desde el inicio se sale de Listaza. Es el único lugar desde donde se sale.
 */
export function volver(e: EstadoNav): EstadoNav | "fuera" {
  const v = vistaDe(e);
  if (v === "inicio") return "fuera";
  if (e.lugar !== "lista") {
    const aLista = { ...e, lugar: "lista" as const };
    return vistaDe(aLista) === "tienda" ? { ...aLista, abriendo: true } : aLista;
  }
  return { ...e, abriendo: true };
}

/**
 * Tocar el logo (revisión de navegación, PO 2026-12-11): desde cualquier
 * pantalla de la barra, al inicio en un toque. Es lo mismo que «atrás» hasta
 * el fondo, sin salir de Listaza. La lista no se toca: Mi lista la sigue
 * teniendo y la tienda ya elegida no se vuelve a pedir.
 */
export const alInicio = (e: EstadoNav): EstadoNav => ({ ...e, lugar: "lista", abriendo: true });

/** Un recorrido entero: las vistas que la familia va viendo, una por toque. */
export function recorrer(inicio: EstadoNav, toques: (Lugar | "atras" | "logo")[]): Vista[] {
  let e: EstadoNav | "fuera" = inicio;
  const vistas: Vista[] = [vistaDe(inicio)];
  for (const t of toques) {
    if (e === "fuera") break;
    e = t === "atras" ? volver(e) : t === "logo" ? alInicio(e) : tocar(e, t);
    vistas.push(e === "fuera" ? "fuera" : vistaDe(e));
  }
  return vistas;
}
