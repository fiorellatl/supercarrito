"use client";

// La cabecera del Home: el letrero del puesto. Una franja rojo tomate con la
// identidad, el título grande y la tienda de la que salen los precios, y debajo
// el toldo a rayas (estilo «puesto de mercado», decisión de la PO 2026-11-26).
//
// La tienda vive aquí y no en una caja aparte: es un dato de la familia, no un
// paso del flujo, y así la lista empieza un renglón más arriba.

import { useEffect, useState } from "react";
import { LogoInicio } from "@/app/ui/Logo";
import { color, fuente, soles } from "@/app/ui/sistema";
import { PRIME } from "@/lib/prime";

export default function Cabecera({
  monograma,
  nombre,
  titulo,
  tienda,
  horaPrecios,
  tarjeta,
  cadena = "Wong",
  onTienda,
  guardada,
  onGuardar,
  onCasa,
  onMarchaBlanca,
  cuenta,
  botonCuenta,
  onInicio,
}: {
  // Tocar el logo lleva al inicio (PO, 2026-12-11).
  onInicio?: () => void;
  // Tu cuenta (si está encendida): ocupa la esquina del monograma.
  botonCuenta?: React.ReactNode;
  cuenta?: number; // productos en la lista: el carrito del logo los cuenta
  monograma: string;
  nombre: string;
  titulo: string;
  tienda?: string;
  horaPrecios?: string; // a qué hora se preguntaron los precios (C-04)
  // «Tarjeta Cencosud»: lo que la familia dijo que usa para pagar. Solo se
  // nombra; el descuento lo aplica la tienda al pagar (no se puede comprobar).
  tarjeta?: string;
  cadena?: string;
  onTienda: () => void;
  // Guardar esta lista con nombre (PO, 2026-11-29). `guardada` = su nombre si ya lo está.
  guardada?: string;
  onGuardar?: () => void;
  onCasa: () => void;
  onMarchaBlanca?: () => void;
}) {
  // Al bajar por la lista, el toldo se va con la página y queda una franja
  // fina arriba con el título y la tienda: se ven más productos sin perder de
  // qué tienda son los precios (mapa del viaje, W2, 2026-12-04).
  const [franja, setFranja] = useState(false);
  useEffect(() => {
    const mira = () => setFranja(window.scrollY > 150);
    mira();
    window.addEventListener("scroll", mira, { passive: true });
    return () => window.removeEventListener("scroll", mira);
  }, []);
  return (
    <>
    {franja && (
      <div
        className="sc-franja"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 40,
          background: color.papaya,
          color: "#fff",
          padding: "calc(8px + env(safe-area-inset-top, 0px)) 16px 8px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          boxShadow: "0 1px 0 rgba(0,0,0,.08)",
        }}
      >
        <b style={{ fontFamily: fuente, fontSize: 17, fontWeight: 700, letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>{titulo}</b>
        <button
          onClick={onTienda}
          className="sc-boton"
          style={{
            border: 0,
            background: "rgba(255,255,255,.18)",
            color: "#fff",
            borderRadius: 999,
            padding: "4px 10px",
            minHeight: 30,
            fontFamily: fuente,
            fontSize: 12.5,
            fontWeight: 500,
            cursor: "pointer",
            minWidth: 0,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {tienda ? `${tienda} ▾` : "Elige tu tienda ▾"}
        </button>
      </div>
    )}
    <header data-letrero style={{ margin: "0 -22px", flex: "0 0 auto" }}>
      <div style={{ background: color.papaya, color: "#fff", padding: "calc(12px + env(safe-area-inset-top, 0px)) 22px 14px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {/* v2 (2026-12-03): sin contador junto al logo (ya lo lleva «Mi lista» en
                la barra de abajo) ni el botón «marcha blanca»: la cabecera solo
                dice dónde estás y de qué tienda son los precios. */}
            <LogoInicio onInicio={onInicio} />
          </span>
          {botonCuenta ?? (
          <button
            onClick={onCasa}
            aria-label={`Mis compras: ${nombre}`}
            className="sc-boton"
            style={{
              width: 44,
              height: 44,
              margin: "0 -4px",
              display: "grid",
              placeItems: "center",
              border: 0,
              background: "none",
              padding: 0,
              cursor: "pointer",
            }}
          >
            <span
              style={{
                width: 36,
                height: 36,
                display: "grid",
                placeItems: "center",
                borderRadius: 999,
                background: "#fff",
                color: color.rojo,
                fontFamily: fuente,
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {monograma}
            </span>
          </button>
          )}
        </div>

        <h1
          style={{
            margin: "6px 0 0",
            fontFamily: fuente,
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            lineHeight: 1.02,
            textWrap: "balance",
          }}
        >
          {titulo}
        </h1>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, alignItems: "center" }}>
        <button
          onClick={onTienda}
          className="sc-boton"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            // Se ve de 34 px pero se toca en 44 (revisión de tendencias,
            // 2026-12-05): borde transparente fuera del fondo y margen negativo.
            border: "5px solid transparent",
            margin: "-5px",
            background: "rgba(255,255,255,.18)",
            backgroundClip: "padding-box",
            color: "#fff",
            borderRadius: 999,
            padding: "1px 12px",
            minHeight: 44,
            fontFamily: fuente,
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
            maxWidth: "100%",
          }}
        >
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {tienda ? `Precios de ${tienda}${horaPrecios ? ` · ${horaPrecios}` : ""}` : "Elige tu tienda para ver tus precios"}
          </span>
          <span aria-hidden>▾</span>
        </button>
        {onGuardar && (
          <button
            onClick={onGuardar}
            className="sc-boton"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              border: "5px solid transparent",
              margin: "-5px",
              background: guardada ? "rgba(255,255,255,.18)" : "#fff",
              backgroundClip: "padding-box",
              color: guardada ? "#fff" : color.rojo,
              borderRadius: 999,
              padding: "1px 12px",
              minHeight: 44,
              fontFamily: fuente,
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              maxWidth: "100%",
            }}
          >
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {guardada ? `Guardada: ${guardada}` : "Guardar lista"}
            </span>
          </button>
        )}
        </div>
        {tarjeta && (
          <div style={{ marginTop: 6, fontSize: 12.5, fontWeight: 500, opacity: 0.95 }}>
            {tarjeta === "Wong Prime" ? `Wong Prime: envío gratis desde ${soles(PRIME.desde)}` : `${tarjeta}: ${cadena} te lo descuenta al pagar`}
          </div>
        )}
      </div>
      <div className="sc-toldo" aria-hidden />
    </header>
    </>
  );
}
