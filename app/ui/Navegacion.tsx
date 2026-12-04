"use client";

// La navegación de Listaza (PO, 2026-11-30): cuatro lugares que siempre se ven,
// también desde el inicio. Reemplaza a la barra de dos lugares de 2026-11-26.
//
//   · Mi lista — la compra de esta semana, con su contador.
//   · Semana   — el planificador (app/ui/Semana.tsx).
//   · Recetas  — las recetas, que viven en la pestaña «Mis recetas» de Semana.
//   · Compras  — lo que ya pediste, para repetir («Mis compras»).
//
// En el teléfono va abajo, donde llega el pulgar: una franja carbón con el
// lugar activo en papel y una rayita roja encima. En el escritorio es una
// pastilla fija arriba, dentro del toldo (sistema.css, `.sc-nav`).
//
// `fija`: sobre pantallas que no la reservan en su maqueta (el inicio y la
// Semana), se pega al borde de abajo de la ventana.

import { color, fuente } from "@/app/ui/sistema";

export type { Lugar } from "@/lib/navegacion";
import type { Lugar } from "@/lib/navegacion";

// Íconos dibujados para Listaza (2026-12-04), no los de un kit: la lista es
// una boleta con su borde dentado, Semana un calendario con sus días, Recetas
// una olla y Compras una bolsa. Un solo grosor (2.25) y puntas redondas. El
// lugar activo lleva encima el check rojo del logo.
const LUGARES: { k: Lugar; nombre: string; dibujo: React.ReactNode }[] = [
  {
    k: "lista",
    nombre: "Mi lista",
    dibujo: (
      <>
        <path d="M5 2.5h14v17l-2.33 2-2.34-2-2.33 2-2.33-2-2.34 2L5 19.5Z" />
        <path d="M8.5 8h7M8.5 12h7M8.5 16h4" />
      </>
    ),
  },
  {
    k: "semana",
    nombre: "Semana",
    dibujo: (
      <>
        <path d="M4 6.5h16V20H4Z" />
        <path d="M4 10.5h16M8.5 4v4M15.5 4v4M8 15h2M12 15h2M16 15h.01" />
      </>
    ),
  },
  {
    k: "recetas",
    nombre: "Recetas",
    dibujo: (
      <path d="M3.5 11h17M5 11v6.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V11M1.5 11h2M20.5 11h2M9.5 8V7a2.5 2.5 0 0 1 5 0v1" />
    ),
  },
  {
    k: "casa",
    nombre: "Compras",
    dibujo: (
      <path d="M5 8h14l-1.2 12.5H6.2ZM9 8V6.5a3 3 0 0 1 6 0V8" />
    ),
  },
];

export default function Navegacion({
  activo,
  cuantos,
  onIr,
  fija = false,
}: {
  activo?: Lugar;
  cuantos?: number; // productos en la lista en curso, si los hay
  onIr: (l: Lugar) => void;
  fija?: boolean;
}) {
  return (
    <nav aria-label="Listaza" className={`sc-nav${fija ? " sc-nav-fija" : ""}`}>
      {LUGARES.map((l) => {
        const on = activo === l.k;
        return (
          <button
            key={l.k}
            type="button"
            onClick={() => onIr(l.k)}
            aria-current={on ? "page" : undefined}
            className={`sc-boton sc-nav-lugar${on ? " sc-nav-on" : ""}`}
            style={{ fontFamily: fuente }}
          >
            <svg
              width={22}
              height={22}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              {l.dibujo}
            </svg>
            {on && (
              <svg className="sc-nav-check" viewBox="0 0 16 12" aria-hidden>
                <path d="M2 6.5l3.5 3.5L14 2" />
              </svg>
            )}
            <span>{l.nombre}</span>
            {l.k === "lista" && cuantos ? (
              <b aria-label={`${cuantos} en tu lista`} style={{ background: color.papaya }}>
                {cuantos}
              </b>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
