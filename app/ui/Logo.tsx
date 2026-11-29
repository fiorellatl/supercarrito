"use client";

// La identidad del producto (decisión de la PO, 2026-11-29, «bolita
// encestada»): tu lista arrugada en una bolita de papel, encestada en un carrito
// rojo de tinta negra. Las viñetas de la lista son las ruedas. Sin personaje: el
// chiste es el gesto de arrugar y encestar. Vive en 24 px y en el ícono.
//
// Se mueve poco y con intención:
//   · en la bienvenida (`animado`) el carrito entra rodando y la bolita cae
//     adentro dando vueltas;
//   · con `cuenta`, cada vez que la lista crece la bolita salta dentro del
//     carrito; si se achica, el carrito se sacude. El número va en un globito.
// Con `prefers-reduced-motion` no se mueve nada (ver sistema.css).

import { useEffect, useRef, useState } from "react";
import { color, fuente } from "@/app/ui/sistema";

type MomentoMarca = "quieta" | "entra" | "crece" | "achica";

// El dibujo, en su caja de 100×100. `claro` = sobre el rojo del toldo: la
// canasta va en papel con rayas rojas; si no, canasta roja con rayas blancas.
// La bolita se dibuja antes que la canasta, así queda asomada detrás del borde.
const TINTA_MARCA = "#1B1712";
const BOLITA =
  "M60.0 19.0 L65.2 22.9 L71.7 25.2 L71.0 32.0 L72.1 39.0 L65.0 40.7 L60.0 45.0 L54.2 42.0 L47.9 39.0 L49.5 32.0 L49.2 25.8 L54.5 22.5 Z";

export function MarcaCarrito({
  px = 30,
  claro = false,
  momento = "quieta",
}: {
  px?: number;
  claro?: boolean;
  momento?: MomentoMarca;
  id?: string;
}) {
  const canasta = claro ? "#FFFDF6" : color.papaya;
  const rayas = claro ? color.papaya : "#FFFDF6";
  return (
    <svg
      className={`sc-marca-carrito sc-mc-${momento}`}
      width={px}
      height={px}
      viewBox="0 0 100 100"
      aria-hidden
      style={{ display: "block", overflow: "visible", flex: "0 0 auto" }}
    >
      <g className="mc-carro">
        <g className="mc-papa">
          <path
            d={BOLITA}
            fill="#FFFDF6"
            stroke={TINTA_MARCA}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M53 29 q3.5 -3 7 0 t7 0 M52 36 q4 -3 8 0 t6 0"
            fill="none"
            stroke={color.papaya}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <path
          d="M8 24 H18 L27 40"
          fill="none"
          stroke={TINTA_MARCA}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M24 40 L93 40 L86 67 L33 67 Z"
          fill={canasta}
          stroke={TINTA_MARCA}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M34 50 H84 M37 58 H81"
          stroke={rayas}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle className="mc-rueda" cx="42" cy="81" r="8" fill={TINTA_MARCA} />
        <circle cx="42" cy="81" r="2.4" fill="#FFFDF6" />
        <circle className="mc-rueda" cx="77" cy="81" r="8" fill={TINTA_MARCA} />
        <circle cx="77" cy="81" r="2.4" fill="#FFFDF6" />
      </g>
    </svg>
  );
}

export function Carrito({
  px = 30,
  claro = false,
  cuenta,
  animado = false,
}: {
  px?: number;
  claro?: boolean;
  cuenta?: number; // productos en la lista: se ve como un globito
  animado?: boolean; // entra rodando y la papa se asoma
}) {
  const [momento, setMomento] = useState<MomentoMarca>(
    animado ? "entra" : "quieta",
  );
  const anterior = useRef(cuenta);
  const [id] = useState(() => Math.random().toString(36).slice(2, 8));

  useEffect(() => {
    if (!animado) return;
    const t = setTimeout(() => setMomento("quieta"), 2200);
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

  const lado = px * 1.45;
  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        flex: "0 0 auto",
      }}
      aria-hidden
    >
      {/* Cambiar el momento remonta el dibujo: así la animación se repite cada vez. */}
      <MarcaCarrito
        key={`${momento}-${cuenta ?? "x"}`}
        px={lado}
        claro={claro}
        momento={momento}
        id={id}
      />
      {cuenta ? (
        <span
          style={{
            position: "absolute",
            right: -px * 0.25,
            top: -px * 0.15,
            minWidth: px * 0.62,
            height: px * 0.62,
            padding: "0 3px",
            borderRadius: 999,
            background: color.aji,
            color: color.tinta,
            border: `1.5px solid ${color.tinta}`,
            fontFamily: fuente,
            fontSize: Math.max(10, px * 0.38),
            fontWeight: 800,
            lineHeight: `${px * 0.62 - 3}px`,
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

export default function Logo({
  tamano = "grande",
  claro = false,
  cuenta,
  animado = false,
}: {
  tamano?: "grande" | "chico";
  claro?: boolean;
  cuenta?: number;
  animado?: boolean;
}) {
  const chico = tamano === "chico";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: chico ? (cuenta ? 10 : 6) : 10,
      }}
    >
      <Carrito
        px={chico ? 22 : 40}
        claro={claro}
        cuenta={cuenta}
        animado={animado}
      />
      <span
        style={{
          fontFamily: fuente,
          fontSize: chico ? 20 : 36,
          fontWeight: 800,
          letterSpacing: "-0.045em",
          color: claro ? "#fff" : color.tinta,
          lineHeight: 1,
        }}
      >
        supercarrito
      </span>
    </span>
  );
}
