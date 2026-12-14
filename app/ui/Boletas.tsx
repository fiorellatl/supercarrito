"use client";

// Las boletas lado a lado (Fiore, 2026-12-14: «sería mejor ver las boletas una
// al lado de la otra para que visualmente sea mejor hacer la comparación»).
//
// Cada supermercado es una boleta, y cada producto de tu lista queda a la misma
// altura en todas: se lee de izquierda a derecha. Lo más barato de cada renglón
// va encerrado a lápiz. Una boleta a la que le falta algo no pone su total al
// lado de los otros como si fuera la misma compra: dice cuántos tiene.
// En la computadora caben tu tienda y dos más; en el celular, tu tienda y una.

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Boton from "@/app/ui/Boton";
import { Circulo } from "@/app/ui/Lapiz";
import { color, fuente, lapiz, soles } from "@/app/ui/sistema";

// Plaza Vea escribe la marca en mayúsculas («Arroz Extra COSTEÑO»): en la
// boleta se lee como las demás. Las medidas («5Kg», «8un») no se tocan.
const bonito = (t: string) =>
  t.replace(/\p{Lu}{2,}/gu, (w) => (w.length <= 2 ? w : w.charAt(0) + w.slice(1).toLowerCase()));

export type CeldaBoleta = {
  corto: string;
  cuenta?: string; // «2 × S/ 4.50»
  paga?: number;
  nota?: string; // «otra marca», «otro tamaño»
  falta?: string; // por qué no va
};

export type ColumnaBoleta = {
  id: string;
  cadena: string;
  tienda: string;
  tuya?: boolean;
  celdas: Record<string, CeldaBoleta>; // por renglón
  productos?: number; // lo que suman los productos
  envio?: string; // «S/ 9.90», «gratis», «gratis con Prime»
  llega?: string | null;
  total?: number; // con envío, si se sabe
  conEnvio: boolean;
  faltan: number; // cuántos de tu lista no tiene
  cambios: number; // cuántos van con otra marca, producto o tamaño
  accion?: (lleno: boolean) => React.ReactNode; // tu tienda: abrir el carrito
  onPedir?: () => void; // las otras: pedir allá
};

export default function Boletas({
  renglones,
  columnas,
  hora,
  recomendada,
  onCerrar,
}: {
  recomendada?: string; // la que «Dónde te conviene» recomienda: lleva el botón lleno (uno solo)
  renglones: { clave: string; nombre: string }[];
  columnas: ColumnaBoleta[]; // la primera es la tuya; las otras, de la más barata a la más cara
  hora?: string;
  onCerrar: () => void;
}) {
  const [angosto, setAngosto] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 720px)");
    const f = () => setAngosto(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  const cabe = angosto ? 1 : 2;
  const otras = columnas.filter((c) => !c.tuya);
  const tuya = columnas.find((c) => c.tuya);
  const [elegidas, setElegidas] = useState<string[]>(() => otras.slice(0, 2).map((c) => c.id));
  const [confirmar, setConfirmar] = useState<string | null>(null);
  // En el celular cabe una: la elegida más reciente.
  const aLaVista = elegidas.slice(0, cabe);
  const visibles = [...(tuya ? [tuya] : []), ...otras.filter((c) => aLaVista.includes(c.id))];
  const elegir = (id: string) => {
    setConfirmar(null);
    setElegidas((xs) => {
      if (xs.slice(0, cabe).includes(id)) return cabe > 1 && xs.length > 1 ? xs.filter((x) => x !== id) : xs;
      // La nueva entra primero; la que sobra es la que más tiempo lleva.
      return [id, ...xs].slice(0, cabe);
    });
  };

  // La más barata de las completas: se dice arriba de su boleta.
  const completas = visibles.filter((c) => c.faltan === 0 && c.total != null);
  const masBarata =
    completas.length > 1 ? completas.reduce((a, b) => (b.total! < a.total! ? b : a)) : undefined;
  const empate = masBarata && completas.filter((c) => Math.abs(c.total! - masBarata.total!) < 0.01).length > 1;

  // Lo más barato de cada renglón, entre las boletas a la vista.
  const masBaratoDe = (clave: string) => {
    const montos = visibles
      .map((c) => c.celdas[clave])
      .filter((x) => x && !x.falta && x.paga != null)
      .map((x) => x!.paga!);
    if (montos.length < 2) return undefined;
    const min = Math.min(...montos);
    return montos.filter((m) => Math.abs(m - min) < 0.005).length === 1 ? min : undefined;
  };

  // Escape cierra, como atrás.
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onCerrar]);

  const n = renglones.length;
  const cuerpo = (
    <div className="sc-boletas" role="dialog" aria-modal="true" aria-label="Las boletas lado a lado">
      <div className="sc-boletas-cabeza">
        <button type="button" className="sc-boletas-volver" onClick={onCerrar} aria-label="Volver a tu lista">
          <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div style={{ minWidth: 0 }}>
          <h2>Tu lista en {visibles.length} supermercados</h2>
          <p style={{ ...lapiz, margin: 0, fontSize: 14 }}>
            {n === 1 ? "El mismo producto" : `Los mismos ${n} productos`}
            {hora ? ` · precios de hoy, ${hora}` : ""}
          </p>
        </div>
      </div>
      {otras.length > cabe && (
        <div className="sc-boletas-elegir" role="group" aria-label="Con qué supermercados comparar">
          <span style={{ ...lapiz, fontSize: 13 }}>{angosto ? "Comparar con" : "Comparar con dos"}</span>
          {otras.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={aLaVista.includes(c.id)}
              className="sc-boletas-chip"
              onClick={() => elegir(c.id)}
            >
              {aLaVista.includes(c.id) ? "✓ " : ""}
              {c.cadena}
            </button>
          ))}
        </div>
      )}

      <div
        className="sc-boletas-grilla"
        style={{
          gridTemplateColumns: `repeat(${visibles.length}, minmax(0, ${angosto ? "1fr" : "340px"}))`,
          gridTemplateRows: `auto repeat(${n}, auto) auto`,
        }}
      >
        {visibles.map((c) => {
          const tag =
            masBarata && !empate && c.id === masBarata.id ? "★ Más barato" : c.tuya ? "Tu tienda" : undefined;
          return (
            <section
              key={c.id}
              className="sc-boleta-col"
              aria-label={`Boleta de ${c.tienda}`}
              style={{ gridRow: `1 / span ${n + 2}` }}
            >
              <header className="sc-boleta-col-cab">
                {tag && <span className={`sc-boleta-tag${c.tuya && tag === "Tu tienda" ? " sc-boleta-tag-suave" : ""}`}>{tag}</span>}
                <b>{c.tienda}</b>
                {c.cambios > 0 && (
                  <small>
                    {c.cambios === 1 ? "1 cambio" : `${c.cambios} cambios`} de marca o tamaño
                  </small>
                )}
              </header>
              {renglones.map((r) => {
                const x = c.celdas[r.clave];
                const barato = masBaratoDe(r.clave);
                const encerrar = x && !x.falta && x.paga != null && barato != null && Math.abs(x.paga - barato) < 0.005;
                return (
                  <div key={r.clave} className={`sc-boleta-renglon${x?.falta || !x ? " sc-boleta-falta" : ""}`}>
                    {!x || x.falta ? (
                      <>
                        <span className="sc-boleta-nombre">{bonito(x?.corto ?? r.nombre)}</span>
                        <span className="sc-boleta-cuenta">
                          <span>{x?.falta ? "no tiene" : "sin comparar"}</span>
                          <span>—</span>
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="sc-boleta-nombre">
                          {bonito(x.corto)}
                          {x.nota && <em> · {x.nota}</em>}
                        </span>
                        <span className="sc-boleta-cuenta">
                          <span>{x.cuenta ?? ""}</span>
                          {x.paga == null ? (
                            <span>—</span>
                          ) : encerrar ? (
                            <Circulo>
                              <b>{x.paga.toFixed(2)}</b>
                            </Circulo>
                          ) : (
                            <b>{x.paga.toFixed(2)}</b>
                          )}
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
              <footer className="sc-boleta-pie">
                <div className="sc-boleta-suma">
                  {c.productos != null && (
                    <>
                      <span>{c.faltan > 0 ? `${n - c.faltan} de ${n} productos` : "Productos"}</span>
                      <b>{c.productos.toFixed(2)}</b>
                    </>
                  )}
                  <span>Envío</span>
                  <b>{c.conEnvio && c.envio ? c.envio : "—"}</b>
                  {c.llega && (
                    <>
                      <span>Llega</span>
                      <b style={{ fontWeight: 400 }}>{c.llega}</b>
                    </>
                  )}
                  <span className="sc-boleta-raya" aria-hidden />
                  {c.faltan > 0 ? (
                    <span className="sc-boleta-incompleta">
                      No tiene {c.faltan === 1 ? "1 producto" : `${c.faltan} productos`}: su total no se compara.
                    </span>
                  ) : (
                    <>
                      <span className="sc-boleta-total">{c.conEnvio ? "Total" : "Total sin envío"}</span>
                      <b className="sc-boleta-total">{c.total != null ? soles(c.total) : "—"}</b>
                    </>
                  )}
                </div>
                <div style={{ marginTop: 12 }}>
                  {c.tuya ? (
                    c.accion?.(recomendada === c.id || !visibles.some((v) => v.id === recomendada))
                  ) : confirmar === c.id ? (
                    <div style={{ display: "grid", gap: 8 }}>
                      <p style={{ ...lapiz, margin: 0, fontSize: 13 }}>
                        {c.cambios === 1 ? "1 va" : `${c.cambios} van`} con otra marca o tamaño: los ves arriba.
                      </p>
                      <Boton variante="lleno" style={{ width: "100%" }} onClick={c.onPedir}>
                        Pedir así en {c.cadena}
                      </Boton>
                      <Boton variante="suave" style={{ width: "100%" }} onClick={() => setConfirmar(null)}>
                        Mejor no
                      </Boton>
                    </div>
                  ) : (
                    <Boton
                      variante={recomendada === c.id ? "lleno" : "fantasma"}
                      style={{ width: "100%" }}
                      onClick={() => (c.cambios > 0 ? setConfirmar(c.id) : c.onPedir?.())}
                    >
                      {c.faltan > 0
                        ? `Pedir en ${c.cadena} sin ${c.faltan === 1 ? "1" : c.faltan}`
                        : `Pedir en ${c.cadena}`}
                    </Boton>
                  )}
                </div>
              </footer>
            </section>
          );
        })}
      </div>
      <p style={{ ...lapiz, fontSize: 13, textAlign: "center", margin: "18px 0 0" }}>
        Encerrado a lápiz: lo más barato de cada renglón.
      </p>
    </div>
  );
  return typeof document === "undefined" ? null : createPortal(cuerpo, document.body);
}

export const estiloEnlace: React.CSSProperties = {
  background: "none",
  border: 0,
  padding: "10px 0",
  minHeight: 44,
  font: "inherit",
  fontFamily: fuente,
  fontSize: 14,
  fontWeight: 600,
  color: color.tinta,
  textDecoration: "underline",
  textUnderlineOffset: 3,
  cursor: "pointer",
};
