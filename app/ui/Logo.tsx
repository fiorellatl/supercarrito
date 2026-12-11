"use client";

// La identidad del producto (decisión de la PO, 2026-11-29): se llama
// **Listaza**, una lista enorme y alguien bien lista. «listaza» va en minúsculas,
// con la letra de la casa, y el punto de la i es un check rojo suelto: la
// lista ya resuelta. El ícono del teléfono es solo ese check. Sin carrito: la PO lo
// descartó por genérico.
//
// Se mueve poco y con intención:
//   · en la bienvenida (`animado`) el check cae sobre la i y se dibuja;
//   · con `cuenta`, cada vez que la lista crece el check salta; si se achica,
//     se sacude. El número va en un globito;
//   · si no, quieto.
// Con `prefers-reduced-motion` no se mueve nada (ver sistema.css).

import { useEffect, useRef, useState } from "react";
import { color, fuente, fuenteLogo } from "@/app/ui/sistema";

type MomentoMarca = "quieta" | "entra" | "crece" | "achica";

// El check suelto (identidad v2, PO 2026-12-03, camino A): sin círculo y con el
// mismo grosor que el palo de la i. Rojo sobre claro; blanco sobre el rojo del
// toldo (`claro`). Sin `px` ocupa el ancho de su caja.
export function MarcaCheck({
  px,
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
      width={px ?? "100%"}
      viewBox="0 0 40 34"
      aria-hidden
      style={{ display: "block", overflow: "visible", flex: "0 0 auto" }}
    >
      <g className="mc-check">
        <path
          className="mc-visto"
          pathLength={1}
          d="M6 18.5 L15 27.5 L34.5 6"
          fill="none"
          stroke={claro ? "#FFFFFF" : color.papaya}
          strokeWidth="9.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

// «listaza» con la ı sin punto de la propia letra y el check encima: el vértice
// cae sobre el eje de la i. `px` es el tamaño de la letra.
// Camino 1 (PO, 2026-12-04): más cuerpo, letras más juntas y el check un poco
// más grande; el vértice sigue a la misma altura sobre la i.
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
        fontFamily: fuenteLogo,
        fontSize: px,
        fontWeight: 800,
        fontVariationSettings: "'opsz' 96",
        letterSpacing: "-0.06em",
        lineHeight: 1,
        color: claro ? "#fff" : color.tinta,
        display: "inline-flex",
        alignItems: "baseline",
        paddingTop: "0.34em",
        whiteSpace: "nowrap",
      }}
    >
      <span aria-hidden>l</span>
      <span aria-hidden style={{ position: "relative", display: "inline-block" }}>
        ı
        <span style={{ position: "absolute", width: "0.56em", left: "50%", marginLeft: "-0.21em", top: "-0.31em" }}>
          <MarcaCheck claro={claro} momento={momento} />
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
            // Blanco con tinta: el amarillo es solo de Lady Yapa.
            background: "#fff",
            color: color.tinta,
            border: `1.5px solid ${color.tinta}`,
            fontFamily: fuente,
            fontSize: Math.max(11, px * 0.55),
            fontWeight: 700,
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

// El logo que lleva al inicio (revisión de navegación, PO 2026-12-11): en toda
// pantalla de la barra, tocar el logo te deja en la portada («Hola de nuevo» si
// ya compraste, «Pásame tu lista» si no). Tu lista no se toca: sigue en Mi lista.
// Sin `onInicio` es solo el dibujo (en el inicio mismo no hay adónde ir).
export function LogoInicio({ onInicio }: { onInicio?: () => void }) {
  if (!onInicio) return <Logo tamano="chico" claro />;
  return (
    <button
      type="button"
      onClick={onInicio}
      aria-label="Ir al inicio"
      title="Ir al inicio"
      className="sc-boton sc-logo-inicio"
      style={{
        border: 0,
        background: "none",
        color: "inherit",
        padding: "0 6px",
        margin: "0 -6px",
        minHeight: 44,
        display: "inline-flex",
        alignItems: "center",
        cursor: "pointer",
        borderRadius: 10,
      }}
    >
      <Logo tamano="chico" claro />
    </button>
  );
}
