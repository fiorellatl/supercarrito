"use client";

// El «atrás» del celular (revisión de navegación, 2026-12-03). Listaza es una
// sola página: si no le avisa al navegador que cambió de pantalla, el gesto de
// atrás de Android —o el botón del navegador— saca a la familia de la app
// desde cualquier lado, aunque esté a mitad de elegir una leche.
//
// Cada cosa que se abre encima de otra (una pantalla, una hoja) es una CAPA:
// al abrirse anota una entrada en el historial, y «atrás» cierra la capa de
// más arriba, una a la vez. Solo desde la pantalla de partida se sale.
//
// Las entradas del historial no llevan nada: lo único que importa es que haya
// tantas como capas abiertas. Si la capa se cierra desde la interfaz (la ✕,
// el fondo, «Volver»), se retira su entrada con history.back(), y ese popstate
// se ignora porque no lo pidió la familia.

import { useEffect, useRef } from "react";

type Capa = { id: number; cerrar: () => void };

const pila: Capa[] = [];
let siguiente = 0;
let ignorar = 0;
// Entradas pedidas mientras un history.back() nuestro todavía no llega. Si se
// anotaran ya, ese back() se llevaría la entrada nueva y no la vieja, y la
// siguiente capa en cerrarse sacaría a la familia de la app (pasaba al elegir
// de a una: se cierra una hoja y se abre la siguiente en el mismo instante).
let pendientes = 0;
let escuchando = false;

function alVolver() {
  if (ignorar > 0) {
    ignorar--;
    if (ignorar === 0)
      for (; pendientes > 0; pendientes--) window.history.pushState({ listaza: siguiente }, "");
    return;
  }
  pila.pop()?.cerrar();
}

/** Abre una capa; devuelve cómo retirarla cuando la cierra la interfaz. */
export function abrirCapa(cerrar: () => void): () => void {
  if (!escuchando) {
    window.addEventListener("popstate", alVolver);
    escuchando = true;
  }
  const id = ++siguiente;
  pila.push({ id, cerrar });
  if (ignorar > 0) pendientes++;
  else window.history.pushState({ listaza: id }, "");
  return () => {
    const i = pila.findIndex((c) => c.id === id);
    if (i === -1) return; // la cerró «atrás»: su entrada ya no está
    pila.splice(i, 1);
    // Su entrada aún no se anotó: basta con no anotarla.
    if (pendientes > 0) {
      pendientes--;
      return;
    }
    ignorar++;
    window.history.back();
  };
}

/** Mientras `abierta`, la capa ocupa una entrada del historial. */
export function useCapa(abierta: boolean, cerrar: () => void) {
  const ultima = useRef(cerrar);
  ultima.current = cerrar;
  useEffect(() => {
    if (!abierta) return;
    return abrirCapa(() => ultima.current());
  }, [abierta]);
}

/**
 * Las flechas de «Volver» y las ✕ hacen exactamente lo mismo que el gesto de
 * atrás: así no hay dos reglas para volver. Si no hay capa (no debería pasar),
 * se hace lo de siempre.
 */
export function volverAtras(siNoHayCapa: () => void) {
  if (pila.length > 0) window.history.back();
  else siNoHayCapa();
}
