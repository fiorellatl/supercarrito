"use client";

// Tu cuenta, siempre en la misma esquina del toldo (PO, 2026-11-29: «debería
// haber un ícono de tu cuenta y entrar debería verse más»).
//
//   sin sesión → pastilla «👤 Entrar»: se lee qué hace sin tener que adivinar.
//   con sesión → círculo con tu inicial y un check: ya estás dentro.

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

  const inicial = (sesion.correo ?? "?").trim().charAt(0).toUpperCase();
  return (
    <button
      type="button"
      onClick={onTocar}
      aria-label={`Tu cuenta: ${sesion.correo ?? "entraste"}`}
      className="sc-boton"
      style={{
        position: "relative",
        width: 40,
        height: 40,
        flex: "0 0 auto",
        borderRadius: 999,
        border: "2px solid #fff",
        background: color.carbon,
        color: "#fff",
        fontFamily: fuente,
        fontSize: 16,
        fontWeight: 800,
        display: "grid",
        placeItems: "center",
        padding: 0,
        cursor: "pointer",
      }}
    >
      {inicial}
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
