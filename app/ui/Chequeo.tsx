"use client";

// Antes de pedir (era «¿Qué tan papaya está tu compra?», 2026-11-27; la Papaya
// salió con la identidad v2, 2026-12-03). Cuatro condiciones que SÍ podemos
// comprobar. No es un puntaje ni mide ahorro. Tocarlo abre las cuatro; lo que
// falta se nombra con el producto, para que la familia sepa qué hacer.
// Lo cumplido lleva el check suelto de la marca; lo pendiente, una casilla.

import { useState } from "react";
import { color, lapiz } from "@/app/ui/sistema";

export type Pepa = { ok: boolean; texto: string; falta?: string };

// El check del logo cuando todo está listo; si no, una casilla punteada.
function Marca({ lleno }: { lleno: boolean }) {
  return (
    <span aria-hidden style={{ width: 36, height: 36, flex: "0 0 auto", display: "grid", placeItems: "center", borderRadius: 10, background: lleno ? color.papaya : color.papel2, border: lleno ? 0 : `1.6px dashed ${color.tinta}`, boxSizing: "border-box" }}>
      {lleno && (
        <svg viewBox="0 0 40 34" width="20" style={{ display: "block", overflow: "visible" }}>
          <path d="M6 18.5 L15 27.5 L34.5 6" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

export default function Chequeo({ pepas, nadaSuma }: { pepas: Pepa[]; nadaSuma?: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const llenas = pepas.filter((p) => p.ok).length;
  const todo = llenas === pepas.length && !nadaSuma;
  // Sin «3 de 4 listos»: al lado de «4 productos» se leía como el mismo número
  // que no cuadra (crítica de diseño, 2026-12-07). Se dice qué falta.
  const titulo = nadaSuma ? "Todavía no se puede pedir" : todo ? "Listo para pedir" : "Antes de pedir";
  const pendientes = pepas.filter((p) => !p.ok);
  const mayuscula = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const primeraFalta = pendientes[0]?.falta
    ? `${mayuscula(pendientes[0].falta)}${pendientes.length > 1 ? `, y ${pendientes.length - 1} cosa${pendientes.length > 2 ? "s" : ""} más` : ""}.`
    : undefined;

  return (
    <div style={{ marginBottom: 10 }}>
      <button
        onClick={() => setAbierta((a) => !a)}
        aria-expanded={abierta}
        style={{
          all: "unset",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 10,
          width: "100%",
          boxSizing: "border-box",
        }}
      >
        <Marca lleno={todo} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 16, fontWeight: 700, letterSpacing: "-0.02em", color: color.tinta, lineHeight: 1.15 }}>
            {titulo}
          </span>
          <span style={{ ...lapiz, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {nadaSuma && !primeraFalta ? "Todavía nada suma al total." : primeraFalta ? primeraFalta : "Todo listo para pedir."}
          </span>
        </span>
        <span aria-hidden style={{ ...lapiz, fontSize: 18, display: "inline-block", transform: abierta ? "rotate(90deg)" : undefined }}>›</span>
      </button>
      {abierta && (
        <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0, display: "grid", gap: 6 }}>
          {pepas.map((p) => (
            <li key={p.texto} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13.5, color: color.tinta }}>
              <span
                aria-hidden
                style={{
                  width: 14,
                  flex: "0 0 auto",
                  marginTop: 3,
                }}
              >
                {p.ok ? (
                  <svg viewBox="0 0 40 34" width="14" aria-hidden style={{ display: "block", overflow: "visible" }}>
                    <path d="M6 18.5 L15 27.5 L34.5 6" fill="none" stroke={color.papaya} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <span style={{ display: "block", width: 12, height: 12, borderRadius: 3, border: `1.6px dashed ${color.tinta}`, boxSizing: "border-box" }} />
                )}
              </span>
              <span>
                <span style={{ fontWeight: 500 }}>{p.texto}</span>
                {!p.ok && p.falta && <span style={{ ...lapiz, display: "block" }}>{p.falta}</span>}
                <span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {p.ok ? "cumplido" : "pendiente"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
