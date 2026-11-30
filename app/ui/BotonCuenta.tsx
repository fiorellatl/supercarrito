"use client";

// Tu cuenta, siempre en la misma esquina del toldo (PO, 2026-11-29: «debería
// haber un ícono de tu cuenta y entrar debería verse más»).
//
//   sin sesión → pastilla «👤 Entrar»: se lee qué hace sin tener que adivinar.
//   con sesión → tu avatar (una fruta o verdura dibujada, PO 2026-11-29) con un
//                check: ya estás dentro. Siempre la misma para la misma cuenta.

import { color, fuente } from "@/app/ui/sistema";
import type { Sesion } from "@/lib/cuenta";

export default function BotonCuenta({
  sesion,
  onTocar,
}: {
  sesion: Sesion | null;
  onTocar: () => void;
}) {
  if (!sesion)
    return (
      <button
        type="button"
        onClick={onTocar}
        className="sc-boton"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          minHeight: 36,
          padding: "0 14px 0 10px",
          borderRadius: 999,
          border: 0,
          background: "#fff",
          color: color.carbon,
          fontFamily: fuente,
          fontSize: 14,
          fontWeight: 700,
          cursor: "pointer",
          flex: "0 0 auto",
          boxShadow: "0 1px 3px rgba(0,0,0,.15)",
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </svg>
        Entrar
      </button>
    );

  const avatar = avatarDe(sesion.id);
  return (
    <button
      type="button"
      onClick={onTocar}
      aria-label={`Tu cuenta (${avatar.nombre}): ${sesion.correo ?? "entraste"}`}
      className="sc-boton"
      style={{
        position: "relative",
        width: 40,
        height: 40,
        flex: "0 0 auto",
        borderRadius: 999,
        border: "2px solid #fff",
        background: color.boleta,
        display: "grid",
        placeItems: "center",
        padding: 0,
        cursor: "pointer",
      }}
    >
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
        {avatar.dibujo}
      </svg>
      <span
        aria-hidden
        style={{
          position: "absolute",
          right: -3,
          bottom: -3,
          width: 16,
          height: 16,
          borderRadius: 999,
          background: color.pino,
          border: "2px solid #fff",
          display: "grid",
          placeItems: "center",
        }}
      >
        <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5 9-10" />
        </svg>
      </span>
    </button>
  );
}

// Frutas y verduras del mercado, dibujadas planas con trazo de tinta. Sin caras
// ni manos (decisión de marca), y sin ají amarillo: ese es de Lady Yapa.
const T = { stroke: "#1B1712", strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const AVATARES: { nombre: string; dibujo: React.ReactNode }[] = [
  {
    nombre: "palta",
    dibujo: (
      <>
        <path d="M16 4c-5 0-8 9-8 15a8 8 0 0 0 16 0c0-6-3-15-8-15Z" fill="#5E8C31" {...T} />
        <path d="M16 9c-3 0-5 6-5 10a5 5 0 0 0 10 0c0-4-2-10-5-10Z" fill="#E4EFA7" stroke="none" />
        <circle cx="16" cy="20.5" r="3.4" fill="#8A5A2B" {...T} />
      </>
    ),
  },
  {
    nombre: "tomate",
    dibujo: (
      <>
        <circle cx="16" cy="18" r="10" fill="#E8412C" {...T} />
        <path d="M11 9l5 3 5-3-2 4h-6Z" fill="#2F9E44" {...T} />
        <path d="M16 12V7" {...T} fill="none" />
      </>
    ),
  },
  {
    nombre: "limón",
    dibujo: (
      <>
        <circle cx="16" cy="17" r="10" fill="#9BC53D" {...T} />
        <circle cx="16" cy="17" r="7" fill="#DDEFA0" stroke="none" />
        <path d="M16 10v14M9 17h14M11 12l10 10M21 12 11 22" stroke="#9BC53D" strokeWidth="1.4" />
      </>
    ),
  },
  {
    nombre: "zanahoria",
    dibujo: (
      <>
        <path d="M10 12 22 10 13 28Z" fill="#F08A24" {...T} />
        <path d="M15 14l3 1M14 18l3 1M13 22l2 .6" {...T} fill="none" />
        <path d="M20 10c0-3 2-5 4-6M20 10c2-2 5-2 7-1M20 10c-1-3 0-6 1-7" {...T} fill="none" stroke="#2F9E44" />
      </>
    ),
  },
  {
    nombre: "choclo",
    dibujo: (
      <>
        <path d="M16 3c3 0 5 6 5 13s-2 12-5 12-5-5-5-12 2-13 5-13Z" fill="#F6E7A8" {...T} />
        <path d="M14 8h4M13 12h6M13 16h6M13 20h6M14 24h4M16 4v23" stroke="#C9A93A" strokeWidth="1.2" fill="none" />
        <path d="M11 28c-3-4-4-10-2-15 2 4 4 8 7 15ZM21 28c3-4 4-10 2-15-2 4-4 8-7 15Z" fill="#5E8C31" {...T} />
      </>
    ),
  },
  {
    nombre: "berenjena",
    dibujo: (
      <>
        <path d="M18 9c5 2 7 9 4 15s-11 6-13 1 2-9 3-12 2-5 6-4Z" fill="#5B2A6E" {...T} />
        <path d="M16 6c2 0 4 1 5 3-2 1-5 1-7 0Z" fill="#2F9E44" {...T} />
        <path d="M18 6c0-2 1-3 2-4" {...T} fill="none" />
      </>
    ),
  },
  {
    nombre: "mandarina",
    dibujo: (
      <>
        <circle cx="16" cy="18" r="10" fill="#F59E2B" {...T} />
        <path d="M16 8c1-2 3-3 5-3-1 2-3 3-5 3Z" fill="#2F9E44" {...T} />
        <circle cx="12" cy="15" r=".8" fill="#C96F10" />
        <circle cx="19" cy="20" r=".8" fill="#C96F10" />
        <circle cx="14" cy="22" r=".8" fill="#C96F10" />
      </>
    ),
  },
  {
    nombre: "uva",
    dibujo: (
      <>
        <path d="M16 7c0-2 1-3 3-4" {...T} fill="none" />
        <path d="M17 6c2-1 5 0 6 2-3 1-5 0-6-2Z" fill="#2F9E44" {...T} />
        {[[12, 10], [17, 10], [22, 11], [14, 15], [19, 15], [16, 20], [12, 19], [20, 20], [16, 25]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.2" fill="#7B3F8C" {...T} />
        ))}
      </>
    ),
  },
];

// Siempre la misma para la misma cuenta, en cualquier aparato.
export function avatarDe(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATARES[h % AVATARES.length];
}

export const TODOS_LOS_AVATARES = AVATARES;
