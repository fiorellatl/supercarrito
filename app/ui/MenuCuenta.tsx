"use client";

// Tu cuenta, como menú que cae del mismo avatar (PO, 2026-12-04: «no debería
// aparecer abajo o tan abajo del botón»). Lo que se abre aparece al lado de lo
// que se tocó: en escritorio, una tarjeta colgada del avatar; en el celular, la
// misma tarjeta a lo ancho, justo bajo el toldo. No tapa la pantalla: se cierra
// tocando fuera, con Escape, con «atrás» o volviendo a tocar el avatar.

import { useEffect, useRef } from "react";
import { useCapa } from "@/lib/atras";
import { color, fuente } from "@/app/ui/sistema";

export default function MenuCuenta({
  boton,
  abierto,
  onCerrar,
  etiqueta,
  children,
}: {
  boton: React.ReactNode;
  abierto: boolean;
  onCerrar: () => void;
  etiqueta: string;
  children: React.ReactNode;
}) {
  const caja = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useCapa(abierto, onCerrar);

  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    const alTocar = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) onCerrar();
    };
    document.addEventListener("keydown", alTeclear);
    document.addEventListener("pointerdown", alTocar);
    panel.current?.querySelector<HTMLElement>("button, a")?.focus();
    return () => {
      document.removeEventListener("keydown", alTeclear);
      document.removeEventListener("pointerdown", alTocar);
    };
  }, [abierto, onCerrar]);

  return (
    <span ref={caja} className="sc-cuenta">
      {boton}
      {abierto && (
        <div ref={panel} role="dialog" aria-label={etiqueta} className="sc-cuenta-menu" style={{ fontFamily: fuente, color: color.tinta }}>
          {children}
        </div>
      )}
    </span>
  );
}

// Un renglón del menú: se toca entero, 48 px de alto.
export function Renglon({
  children,
  onClick,
  href,
  peligro,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  peligro?: boolean;
}) {
  const estilo = { color: peligro ? color.ladrillo : color.tinta };
  if (href)
    return (
      <a className="sc-cuenta-renglon" href={href} target="_blank" rel="noopener" style={estilo}>
        {children}
        <span aria-hidden style={{ marginLeft: "auto", color: color.lapiz2 }}>↗</span>
      </a>
    );
  return (
    <button type="button" className="sc-cuenta-renglon" onClick={onClick} style={estilo}>
      {children}
    </button>
  );
}
