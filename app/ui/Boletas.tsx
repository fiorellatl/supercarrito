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
import Hoja from "@/app/ui/Hoja";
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
  cambiable?: boolean; // tu tienda: se toca para elegir otro producto
  // Las otras: lo que se puede llevar allá en su lugar. Si falta, lo más
  // cercano que no entra en la cuenta (se ofrece, no se suma).
  opciones?: { sku: string; nombre: string; precio?: number }[];
  elegida?: string; // sku de allá que va ahora
  noComparable?: boolean; // otro tamaño que no se puede comparar: su total no es la misma compra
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
  actualizando,
  enLinea,
  onCerrar,
  onCambiarTuyo,
  onOtraMarca,
}: {
  actualizando?: boolean; // se está volviendo a preguntar a los supermercados
  // En la computadora, la vista principal de la comparación (Fiore, 2026-12-14):
  // en la página, debajo de tu lista, no encima.
  enLinea?: boolean;
  onCambiarTuyo?: (clave: string) => void; // abre «¿Cuál?» de tu lista
  onOtraMarca?: (cadena: string, skuAca: string, eleccion: string) => void;
  recomendada?: string; // la que «Dónde te conviene» recomienda: lleva el botón lleno (uno solo)
  renglones: { clave: string; nombre: string }[];
  columnas: ColumnaBoleta[]; // la primera es la tuya; las otras, de la más barata a la más cara
  hora?: string;
  onCerrar?: () => void;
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
  const [cambiando, setCambiando] = useState<{ col: ColumnaBoleta; clave: string; celda: CeldaBoleta } | null>(null);
  const [eleccion, setEleccion] = useState<string | null>(null);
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
  const noSeCompara = (c: ColumnaBoleta) => c.faltan > 0 || Object.values(c.celdas).some((x) => x.noComparable);
  const completas = visibles.filter((c) => !noSeCompara(c) && c.total != null);
  const masBarata =
    completas.length > 1 ? completas.reduce((a, b) => (b.total! < a.total! ? b : a)) : undefined;
  const empate = masBarata && completas.filter((c) => Math.abs(c.total! - masBarata.total!) < 0.01).length > 1;

  // Lo más barato de cada renglón, entre las boletas a la vista.
  const masBaratoDe = (clave: string) => {
    const montos = visibles
      .map((c) => c.celdas[clave])
      .filter((x) => x && !x.falta && !x.noComparable && x.paga != null)
      .map((x) => x!.paga!);
    if (montos.length < 2) return undefined;
    const min = Math.min(...montos);
    return montos.filter((m) => Math.abs(m - min) < 0.005).length === 1 ? min : undefined;
  };

  // Escape cierra, como atrás.
  useEffect(() => {
    if (enLinea || !onCerrar) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onCerrar, enLinea]);

  const n = renglones.length;
  const cuerpo = (
    <div
      className={enLinea ? "sc-boletas-enlinea" : "sc-boletas"}
      {...(enLinea ? { role: "region" } : { role: "dialog", "aria-modal": true })}
      aria-label="Las boletas lado a lado"
    >
      <div className="sc-boletas-cabeza">
        {!enLinea && (
        <button type="button" className="sc-boletas-volver" onClick={onCerrar} aria-label="Volver a tu lista">
          <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        )}
        <div style={{ minWidth: 0 }}>
          <h2>Tu lista en {visibles.length} supermercados</h2>
          <p style={{ ...lapiz, margin: 0, fontSize: 14 }}>
            {!actualizando && "Toca un producto para cambiarlo · "}
            {n === 1 ? "El mismo producto" : `Los mismos ${n} productos`}
            {hora ? ` · precios de hoy, ${hora}` : ""}
          </p>
          {actualizando && (
            <p className="sc-pulso" role="status" style={{ ...lapiz, margin: "2px 0 0", fontSize: 14, color: color.tinta }}>
              Actualizando con tu cambio…
            </p>
          )}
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
                const encerrar = x && !x.falta && !x.noComparable && x.paga != null && barato != null && Math.abs(x.paga - barato) < 0.005;
                return (
                  <Renglon
                    key={r.clave}
                    falta={!x || !!x.falta}
                    etiqueta={
                      c.tuya && x?.cambiable && onCambiarTuyo
                        ? `Elegir otro en vez de ${r.nombre}`
                        : !c.tuya && x?.opciones?.length && onOtraMarca
                          ? `Ver qué hay en ${c.cadena} en vez de ${r.nombre}`
                          : undefined
                    }
                    onClick={() => {
                      if (c.tuya) onCambiarTuyo?.(r.clave);
                      else if (x) {
                        setEleccion(x.elegida ?? x.opciones?.[0]?.sku ?? null);
                        setCambiando({ col: c, clave: r.clave, celda: x });
                      }
                    }}
                  >
                    {!x || x.falta ? (
                      <>
                        <span className="sc-boleta-nombre">{bonito(x?.corto ?? r.nombre)}</span>
                        <span className="sc-boleta-cuenta">
                          <span>{x?.falta ? "no tiene" : "sin comparar"}</span>
                          <span>—</span>
                        </span>
                        {x?.opciones?.[0] && (
                          <span className="sc-boleta-sugerencia">
                            Hay {bonito(x.opciones[0].nombre)}
                            {x.opciones[0].precio != null ? ` a ${soles(x.opciones[0].precio)}` : ""} ›
                          </span>
                        )}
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
                  </Renglon>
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
                  ) : noSeCompara(c) ? (
                    <>
                      <span className="sc-boleta-total" style={{ color: color.lapiz }}>Total</span>
                      <b className="sc-boleta-total" style={{ color: color.lapiz }}>{c.total != null ? soles(c.total) : "—"}</b>
                      <span className="sc-boleta-incompleta">Lleva otro tamaño que no se puede comparar: no es la misma compra.</span>
                    </>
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
  const hoja = cambiando && (
    <Hoja
      titulo={cambiando.celda.falta ? `Lo más cercano en ${cambiando.col.cadena}` : `Otra opción en ${cambiando.col.cadena}`}
      sub={`En vez de ${bonito(renglones.find((r) => r.clave === cambiando.clave)?.nombre ?? "")}`}
      onCerrar={() => setCambiando(null)}
      pie={
        <div style={{ display: "grid", gap: 8 }}>
          <Boton
            variante="lleno"
            style={{ width: "100%" }}
            onClick={() => {
              if (eleccion) onOtraMarca?.(cambiando.col.id, cambiando.clave, eleccion);
              setCambiando(null);
            }}
          >
            Usar este
          </Boton>
          {!cambiando.celda.falta && (
            <Boton
              variante="fantasma"
              style={{ width: "100%" }}
              onClick={() => {
                onOtraMarca?.(cambiando.col.id, cambiando.clave, "no");
                setCambiando(null);
              }}
            >
              No quiero ninguno de estos
            </Boton>
          )}
        </div>
      }
    >
      <div role="radiogroup" aria-label="Qué llevar allá">
        {(cambiando.celda.opciones ?? []).map((o) => (
          <button
            key={o.sku}
            type="button"
            role="radio"
            aria-checked={eleccion === o.sku}
            onClick={() => setEleccion(o.sku)}
            className="sc-boleta-opcion"
          >
            <span aria-hidden className="sc-boleta-radio" data-on={eleccion === o.sku || undefined} />
            <span>
              {bonito(o.nombre)}
              {o.precio != null && <small>{soles(o.precio)}</small>}
            </span>
          </button>
        ))}
      </div>
      {cambiando.celda.falta && (
        <p style={{ ...lapiz, margin: "10px 0 0" }}>
          Es de otro tamaño: si lo eliges, entra en la cuenta de {cambiando.col.cadena} con su precio.
        </p>
      )}
      <p style={{ ...lapiz, margin: "10px 0 0" }}>Me acuerdo de lo que elijas para la próxima.</p>
    </Hoja>
  );
  if (enLinea)
    return (
      <>
        {cuerpo}
        {typeof document === "undefined" ? null : createPortal(hoja, document.body)}
      </>
    );
  return typeof document === "undefined"
    ? null
    : createPortal(
        <>
          {cuerpo}
          {hoja}
        </>,
        document.body
      );
}

// Un renglón de la boleta: se toca si hay algo que elegir.
function Renglon({
  falta,
  etiqueta,
  onClick,
  children,
}: {
  falta: boolean;
  etiqueta?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const clase = `sc-boleta-renglon${falta ? " sc-boleta-falta" : ""}`;
  return etiqueta ? (
    <button type="button" className={`${clase} sc-boleta-toca`} aria-label={etiqueta} onClick={onClick}>
      {children}
    </button>
  ) : (
    <div className={clase}>{children}</div>
  );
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
