"use client";

// Mis gastos, dentro de Compras (decisión de la PO, 2026-12-03).
//
//   ┌ ‹  Noviembre 2026  › ┐
//   │ ARMASTE              │
//   │ S/ 912.60            │   ← suma de las categorías, ni un céntimo aparte
//   │ 3 compras · Wong…    │
//   │ Carnes   ████ 248.00 │   ← toca y ves cada producto con su cuenta
//   │ …                    │
//   └──────────────────────┘
//   [Lady Yapa] Cambió de precio desde tu compra anterior en Wong
//
// «Armaste», no «Gastaste»: lo que vemos es el carrito que cruzó al
// supermercado, no lo que se pagó. La pantalla lo dice.

import { useMemo, useState } from "react";
import { cambiosDePrecio, mesAnterior, mesesDeGasto, SIN_CLASIFICAR, type CambioDePrecio, type MarcaDelMes } from "@/lib/gastos";
import type { CompraCerrada } from "@/lib/perfil-store";
import { etiquetaUnitaria } from "@/lib/cantidades";
import { color, fuenteBoleta, lapiz, plata, rotulo, soles } from "@/app/ui/sistema";

const MES_CORTO = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const fecha = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MES_CORTO[d.getMonth()]}`;
};
const conSigno = (n: number) => `${n > 0 ? "+" : "−"}${soles(Math.abs(n))}`;
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Gastos({ compras }: { compras: CompraCerrada[] }) {
  const meses = useMemo(() => mesesDeGasto(compras), [compras]);
  const cambios = useMemo(() => cambiosDePrecio(compras), [compras]);
  const [i, setI] = useState(0);
  const [abierta, setAbierta] = useState<string | null>(null);

  if (meses.length === 0) return null;
  const mes = meses[Math.min(i, meses.length - 1)];
  const previo = mesAnterior(meses, i);
  const mayor = Math.max(...mes.categorias.map((c) => c.monto));
  const diferencia = previo ? Math.round((mes.total - previo.total) * 100) / 100 : 0;
  const hoy = new Date();
  const esteMes = mes.clave === `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;

  const flecha = (dir: -1 | 1) => {
    const destino = i - dir; // ‹ = más antiguo (índice mayor)
    const puede = destino >= 0 && destino < meses.length;
    return (
      <button
        type="button"
        aria-label={dir === -1 ? "Mes anterior" : "Mes siguiente"}
        disabled={!puede}
        onClick={() => {
          setI(destino);
          setAbierta(null);
        }}
        style={{
          width: 36,
          height: 36,
          borderRadius: 999,
          border: `1.5px solid ${puede ? color.tinta : color.renglon}`,
          background: color.papel,
          color: puede ? color.tinta : color.apagado,
          fontSize: 18,
          lineHeight: 1,
          cursor: puede ? "pointer" : "default",
          flex: "0 0 auto",
        }}
      >
        {dir === -1 ? "‹" : "›"}
      </button>
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, margin: "6px 0 4px" }}>
      <section
        aria-label="Lo que armaste este mes"
        style={{
          background: color.boleta,
          border: `1.5px solid ${color.renglon}`,
          borderRadius: 22,
          padding: "14px 16px 16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {flecha(-1)}
          <div style={{ flex: 1, textAlign: "center", fontWeight: 700, fontSize: 16, color: color.tinta }}>
            {mayuscula(mes.mes)} {mes.anio}
          </div>
          {flecha(1)}
        </div>

        <div style={{ ...rotulo, marginTop: 14 }}>Armaste</div>
        <div
          style={{
            ...plata,
            fontSize: 40,
            fontWeight: 800,
            letterSpacing: "-0.03em",
            lineHeight: 1.05,
            marginTop: 2,
          }}
        >
          {soles(mes.total)}
        </div>
        <div style={{ ...lapiz, fontSize: 13, marginTop: 4 }}>
          {mes.compras} {mes.compras === 1 ? "compra" : "compras"} · {mes.tiendas.join(", ")}
        </div>
        {previo && (
          <div style={{ ...lapiz, fontSize: 13, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
            {esteMes || diferencia === 0 ? (
              // Un mes que no terminó no se compara con uno entero: «más que
              // noviembre» a los tres días sería una alarma falsa.
              <>
                En {previo.mes}: {soles(previo.total)} en {previo.compras}{" "}
                {previo.compras === 1 ? "compra" : "compras"}
              </>
            ) : (
              <>
                <span style={{ color: diferencia > 0 ? color.papaya : color.tinta, fontWeight: 600 }}>
                  {soles(Math.abs(diferencia))} {diferencia > 0 ? "más" : "menos"}
                </span>{" "}
                que en {previo.mes} ({soles(previo.total)})
              </>
            )}
          </div>
        )}

        <div style={{ borderTop: `1.5px dashed ${color.renglon}`, margin: "14px 0 6px" }} />

        <div style={{ display: "flex", flexDirection: "column" }}>
          {mes.categorias.map((c, k) => {
            const abiertaAqui = abierta === c.id;
            const tono = c.id === SIN_CLASIFICAR.id ? color.apagado : k === 0 ? color.papaya : color.tinta;
            return (
              <div key={c.id}>
                <button
                  type="button"
                  aria-expanded={abiertaAqui}
                  onClick={() => setAbierta(abiertaAqui ? null : c.id)}
                  style={{
                    all: "unset",
                    boxSizing: "border-box",
                    display: "block",
                    width: "100%",
                    padding: "9px 0",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                    <span style={{ flex: 1, fontSize: 15, fontWeight: 600, color: color.tinta }}>{c.nombre}</span>
                    <span style={{ ...plata, fontSize: 15 }}>{soles(c.monto)}</span>
                    <span
                      aria-hidden
                      style={{
                        color: color.lapiz2,
                        fontSize: 14,
                        display: "inline-block",
                        transform: abiertaAqui ? "rotate(90deg)" : "none",
                        transition: "transform 180ms",
                      }}
                    >
                      ›
                    </span>
                  </span>
                  <span
                    aria-hidden
                    style={{
                      display: "block",
                      height: 8,
                      borderRadius: 6,
                      background: color.renglon,
                      marginTop: 6,
                      overflow: "hidden",
                    }}
                  >
                    <span
                      style={{
                        display: "block",
                        height: "100%",
                        width: `${Math.max(3, (c.monto / mayor) * 100)}%`,
                        background: tono,
                        borderRadius: 6,
                      }}
                    />
                  </span>
                </button>
                {abiertaAqui && (
                  <div style={{ padding: "2px 0 10px" }}>
                    {c.id === SIN_CLASIFICAR.id && (
                      <div style={{ ...lapiz, fontSize: 11.5, padding: "4px 0 6px" }}>
                        Antes no guardábamos la categoría. Desde ahora cada compra la trae.
                      </div>
                    )}
                    {c.lineas.map((l, j) => (
                      <div
                        key={j}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr auto",
                          gap: "0 10px",
                          padding: "6px 0",
                          borderBottom: `1px dotted ${color.renglon}`,
                        }}
                      >
                        <span style={{ color: color.tinta, fontSize: 14, minWidth: 0 }}>{l.nombre}</span>
                        <span style={{ ...plata, fontSize: 14 }}>{soles(l.monto)}</span>
                        <span style={{ color: color.lapiz, gridColumn: "1 / -1", fontFamily: fuenteBoleta, fontSize: 11 }}>
                          {l.cuenta} · {fecha(l.ts)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ ...lapiz, fontSize: 11.5, marginTop: 10 }}>
          Es lo que mandaste al carrito del supermercado. Si cambiaste algo allá, aquí no se ve.
        </div>
      </section>

      {mes.marcas.length > 0 && <TusMarcas mes={mes.mes} marcas={mes.marcas} />}

      {i === 0 && cambios.length > 0 && <CambiaronDePrecio cambios={cambios} />}
    </div>
  );
}

// Tus marcas del mes: las tres que más se repitieron en lo que armaste. La
// primera lleva el check rojo de Listaza; las demás, en una línea debajo.
function TusMarcas({ mes, marcas }: { mes: string; marcas: MarcaDelMes[] }) {
  const podio = marcas.slice(0, 3);
  const resto = marcas.slice(3, 9);
  return (
    <section aria-label="Tus marcas del mes" style={{ border: `1.5px solid ${color.renglon}`, borderRadius: 22, padding: 14 }}>
      <div style={{ fontSize: 17, fontWeight: 800, color: color.tinta, letterSpacing: "-0.01em" }}>
        Tus marcas de {mes}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${podio.length}, minmax(0, 1fr))`,
          gap: 8,
          marginTop: 10,
        }}
      >
        {podio.map((m, k) => (
          <div
            key={m.marca}
            title={m.ejemplos.join(" · ")}
            style={{
              background: k === 0 ? color.tinta : color.boleta,
              color: k === 0 ? color.papel : color.tinta,
              border: `1.5px solid ${k === 0 ? color.tinta : color.renglon}`,
              borderRadius: 16,
              padding: "10px 10px 11px",
              display: "flex",
              flexDirection: "column",
              gap: 4,
              minWidth: 0,
            }}
          >
            <span style={{ fontFamily: fuenteBoleta, fontSize: 11, color: k === 0 ? color.papaya : color.lapiz2 }}>
              {k === 0 ? "✓ N.º 1" : `N.º ${k + 1}`}
            </span>
            <span style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.15, overflowWrap: "break-word" }}>{m.marca}</span>
            <span style={{ fontSize: 12, opacity: 0.8, fontVariantNumeric: "tabular-nums" }}>
              {m.productos} {m.productos === 1 ? "producto" : "productos"}
              <br />
              {soles(m.monto)}
            </span>
          </div>
        ))}
      </div>
      {resto.length > 0 && (
        <div style={{ ...lapiz, fontSize: 12.5, marginTop: 10 }}>
          También: {resto.map((m) => `${m.marca} (${m.productos})`).join(" · ")}
        </div>
      )}
      <div style={{ ...lapiz, fontSize: 11.5, marginTop: 8 }}>
        Contadas por los productos que pusiste en el carrito este mes.
      </div>
    </section>
  );
}

function CambiaronDePrecio({ cambios }: { cambios: CambioDePrecio[] }) {
  const [todos, setTodos] = useState(false);
  const visibles = todos ? cambios : cambios.slice(0, 4);
  const c0 = cambios[0];
  return (
    <section aria-label="Qué cambió de precio" style={{ border: `1.5px solid ${color.renglon}`, borderRadius: 22, padding: 14 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <LadyYapa />
        <div
          style={{
            flex: 1,
            background: color.aji,
            color: color.carbon,
            borderRadius: "16px 16px 16px 4px",
            padding: "9px 12px",
            fontSize: 14,
            lineHeight: 1.35,
          }}
        >
          <b>¡Ojo!</b> {cambios.length === 1 ? "Un producto cambió" : `${cambios.length} productos cambiaron`} de precio desde
          tu compra anterior{c0.tienda ? ` en ${c0.tienda}` : ""}.
        </div>
      </div>
      <div style={{ marginTop: 8 }}>
        {visibles.map((c, k) => (
          <div
            key={k}
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto",
              gap: "2px 10px",
              padding: "10px 0",
              borderBottom: k < visibles.length - 1 ? `1px solid ${color.renglon}` : "none",
            }}
          >
            <span style={{ fontSize: 15, fontWeight: 600, color: color.tinta, minWidth: 0 }}>{c.nombre}</span>
            <span
              style={{
                ...plata,
                fontSize: 15,
                fontWeight: 700,
                color: c.diferencia > 0 ? color.papaya : color.tinta,
              }}
            >
              {conSigno(c.diferencia)}
            </span>
            <span style={{ ...lapiz, gridColumn: "1 / -1", fontVariantNumeric: "tabular-nums" }}>
              {soles(c.antes)}
              {etiquetaUnitaria(c.unidad)} ({fecha(c.tsAntes)}) → {soles(c.ahora)}
              {etiquetaUnitaria(c.unidad)} ({fecha(c.tsAhora)}) · {c.diferencia > 0 ? "subió" : "bajó"}
            </span>
          </div>
        ))}
      </div>
      {cambios.length > 4 && (
        <button
          type="button"
          onClick={() => setTodos(!todos)}
          style={{
            all: "unset",
            cursor: "pointer",
            fontSize: 13,
            color: color.tinta,
            textDecoration: "underline",
            textUnderlineOffset: 3,
            marginTop: 6,
            display: "inline-block",
          }}
        >
          {todos ? "Ver menos" : `Ver los ${cambios.length}`}
        </button>
      )}
      <div style={{ ...lapiz, fontSize: 11.5, marginTop: 8 }}>Mismo producto, mismo supermercado.</div>
    </section>
  );
}

// Lady Yapa: el ají amarillo que avisa (sin manos, el rayo en el ojo).
function LadyYapa() {
  return (
    <svg width="40" height="52" viewBox="20 0 80 140" aria-hidden style={{ flex: "0 0 auto" }}>
      <g stroke={color.carbon} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M44 30 C70 22 92 36 88 66 C84 100 66 126 40 136 C54 112 56 94 46 74 C38 56 30 36 44 30 Z" fill={color.aji} />
        <path d="M62 24 C60 12 70 4 84 6" strokeWidth="8" />
        <ellipse cx="55" cy="54" rx="6" ry="7.5" fill="#fff" strokeWidth="3.4" />
        <circle cx="56.5" cy="55.5" r="3.4" fill={color.carbon} stroke="none" />
        <path d="M74 46 L69 55 L75 55 L70 64" strokeWidth="3.4" />
        <path d="M58 70 Q64 75 70 69" strokeWidth="3.6" />
      </g>
    </svg>
  );
}
