// Los platos se dibujan con línea, en tinta y con el mismo trazo redondo del
// check de la marca (PO, 2026-12-04: fuera los emoji de comida). Las recetas
// siguen guardando su emoji en `data/`; aquí solo se traduce a una de diez
// familias, para no tocar los datos ni las recetas propias ya guardadas.

import type { ReactNode } from "react";

import { color } from "@/app/ui/sistema";

type Familia = "tazon" | "olla" | "plato" | "pollo" | "pescado" | "fideos" | "papa" | "pan" | "fruta" | "cuaderno";

const DE_EMOJI: Record<string, Familia> = {
  "🥣": "tazon",
  "🍲": "tazon",
  "🥘": "olla",
  "🫘": "olla",
  "🍛": "olla",
  "🍚": "plato",
  "🍳": "plato",
  "🥩": "plato",
  "🍗": "pollo",
  "🐟": "pescado",
  "🍝": "fideos",
  "🥔": "papa",
  "🥖": "pan",
  "🥪": "pan",
  "🥑": "pan",
  "🫔": "pan",
  "🥞": "pan",
  "🍎": "fruta",
  "🍓": "fruta",
  "🌽": "fruta",
  "🧑‍🍳": "cuaderno",
};

const DIBUJO: Record<Familia, ReactNode> = {
  tazon: (
    <>
      <path d="M5 20 H35 C35 28.5 28.5 34 20 34 C11.5 34 5 28.5 5 20 Z" />
      <path d="M15 6.5 C13 9 17 11 15 14 M22.5 6.5 C20.5 9 24.5 11 22.5 14" />
    </>
  ),
  olla: (
    <>
      <path d="M8 17 H32 V29.5 A3.5 3.5 0 0 1 28.5 33 H11.5 A3.5 3.5 0 0 1 8 29.5 Z" />
      <path d="M8 21 H4 M32 21 H36 M5.5 17 H34.5 M17 12.5 H23" />
    </>
  ),
  plato: (
    <>
      <circle cx="20" cy="20" r="14.5" />
      <circle cx="20" cy="20" r="8" />
    </>
  ),
  pollo: (
    <>
      <ellipse cx="24.5" cy="15.5" rx="11" ry="8.5" transform="rotate(-45 24.5 15.5)" />
      <path d="M17 23 L11.5 28.5" />
      <circle cx="8.6" cy="28.4" r="2.7" />
      <circle cx="11.6" cy="31.4" r="2.7" />
    </>
  ),
  pescado: (
    <>
      <path d="M4.5 20 C10.5 11 23 11 29 20 C23 29 10.5 29 4.5 20 Z" />
      <path d="M29 20 L36 13.5 V26.5 Z" />
      <circle cx="12" cy="18.5" r="1.3" fill={color.tinta} stroke="none" />
    </>
  ),
  fideos: (
    <>
      <path d="M5 21 H35 C35 29 28.5 34 20 34 C11.5 34 5 29 5 21 Z" />
      <path d="M11 21 C11 15 15.5 15 15.5 21 C15.5 13 20.5 13 20.5 21 M29 4.5 V21 M25.5 4.5 V9.5 A3.5 3.5 0 0 0 32.5 9.5 V4.5" />
    </>
  ),
  papa: (
    <>
      <path d="M8.5 15 C11.5 6 26.5 5 32.5 12 C37.5 18 34.5 30.5 24 33.5 C13.5 36.5 4.5 26 8.5 15 Z" />
      <path d="M16 15 L17.2 16.2 M24.5 22.5 L25.7 23.7 M17.5 26 L18.7 27.2" />
    </>
  ),
  pan: (
    <>
      <path d="M5.5 19 C5.5 9 34.5 9 34.5 19 V31.5 H5.5 Z" />
      <path d="M13 14 L16 18.5 M19.5 13 L22.5 17.5 M26 14 L29 18.5" />
    </>
  ),
  fruta: (
    <>
      <path d="M20 13 C14 8.5 6 11.5 7 20.5 C8 30 15 35 20 32 C25 35 32 30 33 20.5 C34 11.5 26 8.5 20 13 Z" />
      <path d="M20 13 C20 9 21.5 6 25 4.5" />
    </>
  ),
  cuaderno: (
    <>
      <rect x="9" y="5" width="23" height="30" rx="3" />
      <path d="M14 5 V35 M18.5 13 H27 M18.5 19 H27 M18.5 25 H23.5" />
    </>
  ),
};

export default function IconoPlato({ emoji, propia, px = 28 }: { emoji?: string; propia?: boolean; px?: number }) {
  const familia: Familia = propia ? "cuaderno" : (emoji && DE_EMOJI[emoji]) || "plato";
  return (
    <svg
      viewBox="0 0 40 40"
      width={px}
      height={px}
      aria-hidden
      fill="none"
      stroke={color.tinta}
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: "0 0 auto", display: "block" }}
    >
      {DIBUJO[familia]}
    </svg>
  );
}
