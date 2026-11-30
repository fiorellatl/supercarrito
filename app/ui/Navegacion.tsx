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

const LUGARES: { k: Lugar; nombre: string; dibujo: React.ReactNode }[] = [
  {
    k: "lista",
    nombre: "Mi lista",
    dibujo: (
      <>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M9 8h6M9 12h6M9 16h3" />
      </>
    ),
  },
  {
    k: "semana",
    nombre: "Semana",
    dibujo: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>
    ),
  },
  {
    k: "recetas",
    nombre: "Recetas",
    dibujo: <path d="M4 12h16a8 8 0 0 1-16 0Z M9 4c0 2 2 2 2 4M13 4c0 2 2 2 2 4" />,
  },
  {
    k: "casa",
    nombre: "Compras",
    dibujo: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z M9 8h6M9 12h6" />,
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
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              {l.dibujo}
            </svg>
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
