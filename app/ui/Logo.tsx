"use client";

// La identidad del producto (decisión de la PO, 2026-11-29): se llama
// **Listaza**, una lista enorme y alguien bien lista. «listaza» va en minúsculas,
// con la letra de la casa, y el punto de la i es un check rojo: la lista ya
// resuelta. El ícono del teléfono es solo ese check. Sin carrito: la PO lo
// descartó por genérico.
//
// Se mueve poco y con intención:
//   · en la bienvenida (`animado`) el check cae sobre la i y se dibuja;
//   · con `cuenta`, cada vez que la lista crece el check salta; si se achica,
//     se sacude. El número va en un globito;
//   · si no, quieto.
// Con `prefers-reduced-motion` no se mueve nada (ver sistema.css).

import { useEffect, useRef, useState } from "react";
import { color, fuente } from "@/app/ui/sistema";

type MomentoMarca = "quieta" | "entra" | "crece" | "achica";

// El check en su caja de 34×34. `claro` = círculo blanco con check rojo (sobre
// el rojo del toldo); si no, círculo rojo con check blanco.
export function MarcaCheck({
  px = 30,
  claro = false,
  momento = "quieta",
}: {
  px?: number;
  claro?: boolean;
  momento?: MomentoMarca;
}) {
  return (
    <svg
      className={`sc-marca-check sc-mc-${momento}`}
      width={px}
      height={px}
      viewBox="0 0 34 34"
      aria-hidden
      style={{ display: "block", overflow: "visible", flex: "0 0 auto" }}
    >
      <g className="mc-check">
        <circle cx="17" cy="17" r="16" fill={claro ? "#FFFFFF" : color.papaya} />
        <path
          className="mc-visto"
          pathLength={1}
          d="M9.5 17.5 L15 23 L25 11.5"
          fill="none"
          stroke={claro ? color.papaya : "#FFFFFF"}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

// «listaza» con el check de punto de la i. `px` es el tamaño de la letra.
export function Listaza({
  px = 36,
  claro = false,
  momento = "quieta",
}: {
  px?: number;
  claro?: boolean;
  momento?: MomentoMarca;
}) {
  return (
    <span
      aria-label="Listaza"
      role="img"
      style={{
        fontFamily: fuente,
        fontSize: px,
        fontWeight: 800,
        letterSpacing: "-0.055em",
        lineHeight: 1,
        // La tinta de la marca es negra, no el verde de la libreta.
        color: claro ? "#fff" : "#141414",
        display: "inline-flex",
        alignItems: "baseline",
        paddingTop: "0.14em",
        whiteSpace: "nowrap",
      }}
    >
      <span aria-hidden>l</span>
      <span
        aria-hidden
        style={{
          position: "relative",
          display: "inline-block",
          width: "0.165em",
          height: "0.53em",
          background: "currentColor",
          borderRadius: "0.02em",
          margin: "0 0.055em 0 0.045em",
        }}
      >
        <span style={{ position: "absolute", left: "50%", top: "-0.44em", width: "0.34em", height: "0.34em", marginLeft: "-0.17em" }}>
          <MarcaCheck px={px * 0.34} claro={claro} momento={momento} />
        </span>
      </span>
      <span aria-hidden>staza</span>
    </span>
  );
}

export default function Logo({
  tamano = "grande",
  claro = false,
  cuenta,
  animado = false,
}: {
  tamano?: "grande" | "chico";
  claro?: boolean;
  cuenta?: number; // productos en la lista: se ve como un globito
  animado?: boolean; // el check cae sobre la i
}) {
  const chico = tamano === "chico";
  const [momento, setMomento] = useState<MomentoMarca>(animado ? "entra" : "quieta");
  const anterior = useRef(cuenta);

  useEffect(() => {
    if (!animado) return;
    const t = setTimeout(() => setMomento("quieta"), 1600);
    return () => clearTimeout(t);
  }, [animado]);

  useEffect(() => {
    const antes = anterior.current ?? 0;
    anterior.current = cuenta;
    if (animado || cuenta === undefined || (cuenta ?? 0) === antes) return;
    setMomento((cuenta ?? 0) > antes ? "crece" : "achica");
    const t = setTimeout(() => setMomento("quieta"), 900);
    return () => clearTimeout(t);
  }, [cuenta, animado]);

  const px = chico ? 22 : 40;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      {/* Cambiar el momento remonta el dibujo: así la animación se repite cada vez. */}
      <Listaza key={`${momento}-${cuenta ?? "x"}`} px={px} claro={claro} momento={momento} />
      {cuenta ? (
        <span
          aria-label={`${cuenta} en tu lista`}
          style={{
            minWidth: px * 0.9,
            height: px * 0.9,
            padding: "0 4px",
            borderRadius: 999,
            background: color.aji,
            color: color.tinta,
            border: `1.5px solid ${color.tinta}`,
            fontFamily: fuente,
            fontSize: Math.max(11, px * 0.55),
            fontWeight: 800,
            lineHeight: `${px * 0.9 - 3}px`,
            textAlign: "center",
            boxSizing: "border-box",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {cuenta}
        </span>
      ) : null}
    </span>
  );
}
