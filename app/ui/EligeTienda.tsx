"use client";

// Elegir la tienda es lo PRIMERO (decisión de la PO, 2026-11-26): sin ella no
// hay ni stock ni precio de verdad, y el carrito de Wong cobra según la tienda.
// Por eso es una pantalla propia, entre la bienvenida y la lista, y no una hoja
// que se puede cerrar.
//
// 🚪 Salida abierta: si Wong no devuelve la lista de tiendas, no se bloquea a
// la familia. Puede reintentar o seguir con precios referenciales, dicho así.

import { useMemo, useState } from "react";
import Logo from "@/app/ui/Logo";
import { color, fuente, lapiz } from "@/app/ui/sistema";
import distritos from "@/data/distritos.json";
import type { Tienda } from "@/lib/tienda";

import { CADENAS, type CadenaId } from "@/lib/cadenas";

const NOMBRE_CADENA: Record<string, string> = Object.fromEntries(
  Object.values(CADENAS).map((c) => [c.id, c.nombre] as [CadenaId, string])
);

export function ListaTiendas({
  tiendas,
  elegidaId,
  onElegir,
}: {
  tiendas: Tienda[];
  elegidaId?: string;
  onElegir: (t: Tienda) => void;
}) {
  const [filtro, setFiltro] = useState("");
  // Wong o Metro. Solo se pregunta si hay más de una cadena que atender.
  const cadenas = useMemo(
    () => [...new Set(tiendas.map((t) => t.cadena ?? "wong"))],
    [tiendas]
  );
  const [cadena, setCadena] = useState<string>(
    tiendas.find((t) => t.id === elegidaId)?.cadena ?? cadenas[0] ?? "wong"
  );
  const visibles = useMemo(() => {
    const f = filtro
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    return tiendas
      .filter((t) => cadenas.length < 2 || (t.cadena ?? "wong") === cadena)
      .filter((t) => !f || norm(`${t.nombre} ${t.distrito ?? ""}`).includes(f));
  }, [tiendas, filtro, cadena, cadenas.length]);

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {cadenas.length > 1 && (
        <div
          role="radiogroup"
          aria-label="Supermercado"
          // Con cuatro cadenas no caben en una fila de celular: dos y dos.
          style={{ display: "grid", gridTemplateColumns: `repeat(${cadenas.length > 3 ? 2 : cadenas.length}, 1fr)`, gap: 8 }}
        >
          {cadenas.map((c, i) => {
            const on = c === cadena;
            // En dos columnas, la última sola ocupa la fila entera.
            const sola = cadenas.length > 3 && cadenas.length % 2 === 1 && i === cadenas.length - 1;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCadena(c)}
                className="sc-boton"
                style={{
                  gridColumn: sola ? "1 / -1" : undefined,
                  minHeight: 48,
                  padding: "0 12px",
                  whiteSpace: "nowrap",
                  borderRadius: 999,
                  border: `2px solid ${color.tinta}`,
                  background: on ? color.tinta : color.blanco,
                  color: on ? color.blanco : color.tinta,
                  fontFamily: fuente,
                  fontSize: 16,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {NOMBRE_CADENA[c] ?? c}
              </button>
            );
          })}
        </div>
      )}
      <input
        id="sc-filtro-tienda"
        className="sc-campo"
        value={filtro}
        onChange={(e) => setFiltro(e.target.value)}
        placeholder={`Busca tu distrito o tu ${NOMBRE_CADENA[cadena] ?? "tienda"}…`}
        autoComplete="off"
        style={{
          width: "100%",
          boxSizing: "border-box",
          fontFamily: fuente,
          fontSize: 16,
          color: color.tinta,
          background: color.blanco,
          border: `2px solid ${color.tinta}`,
          borderRadius: 999,
          padding: "12px 18px",
          outline: "none",
        }}
      />
      <div style={{ display: "grid", gap: 8 }}>
        {visibles.map((t) => {
          const on = t.id === elegidaId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onElegir(t)}
              className="sc-boton"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                width: "100%",
                textAlign: "left",
                padding: "12px 16px",
                minHeight: 56,
                borderRadius: 16,
                border: on ? `2px solid ${color.pino}` : "2px solid transparent",
                background: color.papel2,
                cursor: "pointer",
                fontFamily: fuente,
              }}
            >
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 15.5, fontWeight: 700, color: color.tinta }}>{t.nombre}</span>
                {t.distrito && <span style={{ ...lapiz, display: "block", fontSize: 12.5 }}>{t.distrito}</span>}
              </span>
              <span aria-hidden style={{ fontWeight: 800, color: on ? color.pino : color.lapiz2 }}>
                {on ? "✓" : "›"}
              </span>
            </button>
          );
        })}
        {visibles.length === 0 && (
          <p style={{ ...lapiz, margin: "6px 0" }}>Ninguna tienda coincide con «{filtro}».</p>
        )}
      </div>
    </div>
  );
}

// Más simple (pedido de la PO, 2026-11-29): primero el distrito, y la tienda
// más cercana de la cadena se elige sola. La lista entera queda a un toque,
// para quien compra en otra. El distrito sirve además para el envío.
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

export default function EligeTienda({
  recibida,
  tiendas,
  onElegir,
  onDistrito,
  onReintentar,
  onSeguirSin,
}: {
  recibida?: { nombre: string; cosas: string[] }; // la lista que te pasaron por enlace
  tiendas: Tienda[] | null;
  onElegir: (t: Tienda) => void;
  onDistrito?: (distrito: string, extra: { nombre: string; punto?: { lat: number; lon: number } }) => void;
  onReintentar: () => void;
  onSeguirSin: () => void;
}) {
  const [distrito, setDistrito] = useState("");
  const [nombre, setNombre] = useState("Mi casa");
  const [punto, setPunto] = useState<{ lat: number; lon: number } | null>(null);
  const [ubicando, setUbicando] = useState<"no" | "buscando" | "sin-permiso">("no");

  // «Usar mi ubicación» (decisión de la PO, 2026-11-29): el punto exacto elige
  // la tienda más cercana de verdad, y el distrito más cercano queda para el
  // envío. Si no hay permiso, el distrito a mano sigue ahí.
  function usarUbicacion() {
    if (!navigator.geolocation) return setUbicando("sin-permiso");
    setUbicando("buscando");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setPunto(p);
        let mejor = distritos[0];
        for (const d of distritos) if (km(p, d) < km(p, mejor)) mejor = d;
        setDistrito(mejor.nombre);
        setUbicando("no");
      },
      () => setUbicando("sin-permiso"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  }
  const [cadena, setCadena] = useState<string>("wong");
  const [verTodas, setVerTodas] = useState(false);
  const cadenas = useMemo(() => [...new Set((tiendas ?? []).map((t) => t.cadena ?? "wong"))], [tiendas]);
  const lugar = punto ?? distritos.find((d) => d.nombre === distrito);
  const cercana = useMemo(() => {
    if (!lugar || !tiendas) return null;
    const suyas = tiendas.filter((t) => (t.cadena ?? "wong") === cadena);
    let mejor: { t: Tienda; d: number } | null = null;
    for (const t of suyas) {
      const d = km(lugar, t);
      if (!mejor || d < mejor.d) mejor = { t, d };
    }
    return mejor;
  }, [lugar, tiendas, cadena]);

  const chip = (on: boolean) =>
    ({
      flex: "0 0 auto",
      whiteSpace: "nowrap",
      minHeight: 38,
      padding: "0 14px",
      borderRadius: 999,
      border: `2px solid ${on ? color.tinta : color.renglon}`,
      background: on ? color.tinta : color.blanco,
      color: on ? "#fff" : color.tinta,
      fontFamily: fuente,
      fontSize: 14,
      fontWeight: 700,
      cursor: "pointer",
    }) as const;

  return (
    <div className="sc-bienvenida" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <div className="sc-bv-letrero" style={{ margin: "0 -22px" }}>
        <div style={{ background: color.papaya, color: "#fff", padding: "calc(22px + env(safe-area-inset-top, 0px)) 22px 20px" }}>
          <Logo tamano="chico" claro />
          <h1
            style={{
              fontFamily: fuente,
              fontSize: "clamp(32px, 5vw, 48px)",
              fontWeight: 800,
              letterSpacing: "-0.045em",
              lineHeight: 1,
              margin: "22px 0 0",
            }}
          >
            ¿A dónde te llevan la compra?
          </h1>
        </div>
        <div className="sc-toldo" aria-hidden />
      </div>

      <div style={{ padding: "20px 0 calc(28px + var(--abajo))", maxWidth: 520, width: "100%", margin: "0 auto", display: "grid", gap: 18 }}>
        {/* Lo que motivó abrir el enlace va primero; la dirección, después. */}
        {recibida && (
          <section
            aria-label={`Te pasaron «${recibida.nombre}»`}
            style={{ border: `2px solid ${color.tinta}`, borderRadius: 16, padding: "14px 16px", background: color.blanco }}
          >
            <p style={{ margin: 0, fontFamily: fuente, fontWeight: 800, fontSize: 17, color: color.tinta }}>
              Te pasaron «{recibida.nombre}»
            </p>
            <p style={{ ...lapiz, margin: "4px 0 0", fontSize: 14 }}>
              {recibida.cosas.slice(0, 6).join(" · ")}
              {recibida.cosas.length > 6 ? ` y ${recibida.cosas.length - 6} más` : ""}
            </p>
            <p style={{ ...lapiz, margin: "8px 0 0", fontSize: 13 }}>Dime dónde compras y te la armo con sus precios.</p>
          </section>
        )}
        {tiendas === null ? (
          <p className="sc-pulso" style={{ ...lapiz, fontSize: 15 }}>
            Buscando las tiendas…
          </p>
        ) : tiendas.length === 0 ? (
          <div style={{ display: "grid", gap: 12 }}>
            <p style={{ fontSize: 16, fontWeight: 600, color: color.tinta, margin: 0 }}>No me llegó la lista de tiendas.</p>
            <button
              type="button"
              onClick={onReintentar}
              className="sc-boton"
              style={{ border: 0, borderRadius: 999, background: color.tinta, color: "#fff", fontFamily: fuente, fontWeight: 800, fontSize: 15.5, padding: "14px 22px", cursor: "pointer", boxShadow: `0 4px 0 ${color.papaya}` }}
            >
              Intentar de nuevo
            </button>
            <button
              type="button"
              onClick={onSeguirSin}
              className="sc-boton"
              style={{ border: 0, background: "none", color: color.tinta, fontFamily: fuente, fontSize: 14, textDecoration: "underline", cursor: "pointer", minHeight: 40 }}
            >
              Seguir sin tienda (precios aproximados)
            </button>
          </div>
        ) : verTodas ? (
          <>
            {/* Arriba, no al final de 50 tiendas: volver tiene que verse. */}
            <button
              type="button"
              onClick={() => setVerTodas(false)}
              style={{ justifySelf: "start", border: 0, background: "none", padding: 0, color: color.tinta, fontFamily: fuente, fontSize: 14, fontWeight: 700, cursor: "pointer", minHeight: 40 }}
            >
              ‹ Volver a elegir por distrito
            </button>
            <ListaTiendas tiendas={tiendas} onElegir={onElegir} />
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={usarUbicacion}
              className="sc-boton"
              style={{
                border: `2px solid ${color.tinta}`,
                borderRadius: 999,
                background: punto ? color.papel2 : color.blanco,
                color: color.tinta,
                fontFamily: fuente,
                fontWeight: 800,
                fontSize: 16,
                padding: "14px 18px",
                cursor: "pointer",
              }}
            >
              {ubicando === "buscando" ? "Buscando dónde estás…" : punto ? `📍 Ubicado · ${distrito}` : "📍 Usar mi ubicación"}
            </button>
            {ubicando === "sin-permiso" && (
              <p style={{ ...lapiz, margin: "-8px 0 0", fontSize: 13 }}>No pude ver tu ubicación. Elige tu distrito abajo.</p>
            )}

            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ ...lapiz, fontSize: 13 }}>o elige tu distrito</span>
              <select
                value={distrito}
                onChange={(e) => {
                  setPunto(null);
                  setDistrito(e.target.value);
                }}
                className="sc-campo"
                style={{
                  fontFamily: fuente,
                  fontSize: 16,
                  fontWeight: 600,
                  color: distrito ? color.tinta : color.lapiz,
                  border: `2px solid ${color.renglon}`,
                  borderRadius: 14,
                  padding: "12px 14px",
                  background: color.blanco,
                }}
              >
                <option value="" disabled>
                  Elige tu distrito
                </option>
                {distritos.map((d) => (
                  <option key={d.nombre} value={d.nombre}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ ...lapiz, fontSize: 13 }}>Guárdala como</span>
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="sc-campo"
                placeholder="Mi casa"
                style={{
                  fontFamily: fuente,
                  fontSize: 16,
                  fontWeight: 600,
                  color: color.tinta,
                  border: `2px solid ${color.renglon}`,
                  borderRadius: 14,
                  padding: "12px 14px",
                  background: color.blanco,
                }}
              />
            </label>

            {cadenas.length > 1 && (
              <div className="sc-scroll" style={{ display: "flex", gap: 7, overflowX: "auto", margin: "0 -22px", padding: "0 22px" }}>
                {cadenas.map((c) => (
                  <button key={c} type="button" className="sc-boton" style={chip(c === cadena)} onClick={() => setCadena(c)}>
                    {NOMBRE_CADENA[c] ?? c}
                  </button>
                ))}
              </div>
            )}

            {cercana && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, borderRadius: 16, background: color.papel2, padding: "14px 16px" }}>
                <span aria-hidden style={{ width: 28, height: 28, borderRadius: 999, background: color.pino, color: "#fff", display: "grid", placeItems: "center", fontWeight: 800 }}>
                  ✓
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 16, fontWeight: 800, color: color.tinta }}>{cercana.t.nombre}</span>
                  <span style={{ ...lapiz, fontSize: 13 }}>la más cerca de {nombre.trim() || "tu casa"}, a {cercana.d < 1 ? `${Math.max(100, Math.round(cercana.d * 10) * 100)} m` : `${Math.round(cercana.d)} km`}</span>
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={!cercana}
              onClick={() => {
                if (!cercana) return;
                onDistrito?.(distrito, { nombre: nombre.trim() || "Mi casa", ...(punto ? { punto } : {}) });
                onElegir(cercana.t);
              }}
              className="sc-boton"
              style={{
                border: 0,
                borderRadius: 999,
                background: cercana ? color.tinta : color.apagado,
                boxShadow: cercana ? `0 4px 0 ${color.papaya}` : "none",
                color: "#fff",
                fontFamily: fuente,
                fontWeight: 800,
                fontSize: 16,
                padding: "15px 22px",
                cursor: cercana ? "pointer" : "default",
              }}
            >
              Ver mi lista
            </button>
            <button
              type="button"
              onClick={() => setVerTodas(true)}
              style={{ border: 0, background: "none", color: color.tinta, fontFamily: fuente, fontSize: 14, textDecoration: "underline", cursor: "pointer", minHeight: 40 }}
            >
              Compro en otra tienda
            </button>
          </>
        )}
      </div>
    </div>
  );
}
