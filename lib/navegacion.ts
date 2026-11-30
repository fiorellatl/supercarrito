// Adónde lleva cada lugar de la barra (PO, 2026-11-30) y qué se pregunta antes.
//
// Regla: la tienda solo hace falta para ver precios, o sea en Mi lista (y lo
// que sale de ella: revisar y pedir). Semana, Recetas y Compras abren directo,
// sin pedir dirección. La pantalla usa estas funciones; los evals también
// (categoría J), así que no hay copia de la regla en ningún lado.

export type Lugar = "lista" | "semana" | "recetas" | "casa";

/** Lo que se ve: el inicio, la pregunta de la tienda o un lugar de la barra. */
export type Vista = "inicio" | "tienda" | Lugar;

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

/** Un recorrido entero: las vistas que la familia va viendo, una por toque. */
export function recorrer(inicio: EstadoNav, toques: Lugar[]): Vista[] {
  let e = inicio;
  return [vistaDe(e), ...toques.map((l) => vistaDe((e = tocar(e, l))))];
}
