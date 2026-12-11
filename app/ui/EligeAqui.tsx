"use client";

// «¿Cuál pan de molde?», en la lista misma (pedido de la PO, 2026-11-28: «yo
// debo ver varios productos»). Cuando algo se escribe sin marca y no sabemos
// cuál compra la familia, la línea no trae un producto puesto ni esconde la
// elección detrás de un botón: muestra las opciones, con foto y precio, y se
// toca una. Hasta entonces no suma al total.
//
// ⚠️ El ORDEN es el que trae el catálogo, igual que en HojaOpciones: reordenar
// aquí sería un motor de ranking, congelado hasta las entrevistas.
//
// 🚪 La salida abierta: «Ninguno de estos» devuelve la palabra a la caja para
// que la familia escriba la marca. Nunca se la obliga a elegir una mentira.

import { useState } from "react";
import { color, lapiz, plata, soles } from "@/app/ui/sistema";
import type { ProductoWong } from "@/lib/catalog";
import Boton from "@/app/ui/Boton";
import Sello from "@/app/ui/Sello";
import { loQueLaDistingue, masBarataPorMedida, precioComparable, referenciaDe } from "@/lib/presentacion";

export default function EligeAqui({
  ingrediente,
  opciones,
  orden,
  onElegir,
  onNinguno,
  onQuitar,
  enHoja,
  marcadaSku,
  puestaSku,
  sinNinguno,
  notaDe,
}: {
  ingrediente: string;
  opciones: ProductoWong[];
  orden?: number;
  onElegir: (p: ProductoWong) => void;
  onNinguno: () => void;
  onQuitar?: () => void;
  // Dentro de la hoja de elegir (de a una): la hoja ya pone el título y el fondo.
  enHoja?: boolean;
  // La que se tocó y espera el peso abajo: se ve marcada.
  marcadaSku?: string;
  // Desde «cambiar»: la que ya está en la lista.
  puestaSku?: string;
  // Si el pie de la hoja ya trae su salida abierta, no se repite aquí.
  sinNinguno?: boolean;
  // Lo que la familia nos contó (Mis preferencias): «Tu marca», «Lleva gluten».
  notaDe?: (o: ProductoWong) => { texto: string; tono: "bien" | "fuera" } | undefined;
}) {
  const retraso = Math.min(orden ?? 0, 7) * 26;
  // Muchas opciones a la vista (PO, 2026-11-29): con foto y precio (en
  // renglones desde 2026-12-05); las primeras doce, y el resto con un botón que se ve
  // (PO, 2026-12-05: «Ver más» era un enlace chico y no se notaba).
  const PRIMERAS = 12;
  const [todas, setTodas] = useState(false);
  const visibles = todas ? opciones : opciones.slice(0, PRIMERAS);
  // Entre todas las opciones, no solo las visibles: la etiqueta no cambia al tocar «Ver más».
  const masBarata = masBarataPorMedida(opciones);
  return (
    <div
      className="sc-entra"
      style={{
        padding: enHoja ? 0 : "12px 0 10px",
        marginBottom: 8,
        borderRadius: 16,
        background: enHoja ? "transparent" : "#FFF4D6",
        animationDelay: `${retraso}ms`,
      }}
    >
      {!enHoja && <div style={{ padding: "0 12px" }}>
        <div style={{ fontSize: 15.5, fontWeight: 700, color: color.tinta, lineHeight: 1.25 }}>
          ¿Cuál “{ingrediente}”?
        </div>
        <div style={{ ...lapiz, fontSize: 12.5, marginTop: 2 }}>
          Eliges tú esta vez; la próxima me acuerdo.
        </div>
      </div>}

      {/* En cuadrícula, como el catálogo de los supermercados (PO, 2026-12-10:
          «me cansa más que ver los productos en filas y columnas»). La rejilla
          de tres del 2026-12-05 cortaba los nombres; esta es de dos en el
          celular y de cuatro en la computadora, y en vez del nombre entero
          dice lo que distingue a cada una («Frutos rojos»), porque lo pedido
          ya está en el título de la hoja. */}
      <div role="list" className="sc-elige-rejilla" style={{ padding: enHoja ? "0 0 2px" : "10px 12px 2px" }}>
        {visibles.map((o) => {
          const agotado = o.disponible === false;
          const marcada = !!marcadaSku && o.sku === marcadaSku;
          const puesta = !!puestaSku && o.sku === puestaSku;
          const barata = !agotado && !!o.sku && o.sku === masBarata;
          const comparable = barata ? precioComparable(o) : undefined;
          const ref = referenciaDe(o);
          // La marca solo si no la escribió ya la familia: si pidió «laive»,
          // las doce dicen Laive y repetirlo es ruido.
          const marca = o.marca?.trim() && !quitarTildes(ingrediente).includes(quitarTildes(o.marca.trim())) ? o.marca.trim() : undefined;
          const distingue = loQueLaDistingue(o.nombre ?? o.marca, ingrediente, marca);
          const oferta = o.precioAntes != null && o.precio != null && o.precioAntes > o.precio;
          return (
            <button
              key={o.sku ?? o.nombre}
              role="listitem"
              type="button"
              onClick={() => onElegir(o)}
              aria-pressed={marcadaSku ? marcada : undefined}
              title={o.nombre}
              className="sc-boton sc-elige-tarjeta"
              aria-label={`${o.nombre ?? o.marca ?? ingrediente}${o.precio != null ? `, ${soles(o.precio)}` : ""}${o.precioAntes ? `, en oferta, antes ${soles(o.precioAntes)}${o.ofertaHasta ? `, hasta el ${o.ofertaHasta}` : ""}` : ""}${barata ? ", la más barata por medida" : ""}${puesta ? ", la que tienes puesta" : ""}${agotado ? ", hoy no hay" : ""}`}
              style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                padding: 0,
                borderRadius: 14,
                overflow: "hidden",
                background: color.blanco,
                border: `1px solid ${marcada || puesta ? color.tinta : color.renglon}`,
                boxShadow: marcada || puesta ? `0 0 0 1.5px ${color.tinta}` : "none",
                cursor: "pointer",
                font: "inherit",
                textAlign: "left",
                minWidth: 0,
              }}
            >
              {/* La foto manda, como en el catálogo: cuadrada, en blanco, con el
                  tamaño apoyado abajo y la etiqueta de «más barato» arriba. */}
              <span style={{ position: "relative", display: "block", aspectRatio: "6 / 5", background: color.blanco, borderBottom: `1px solid ${color.renglon}` }}>
                {o.imagen ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={o.imagen}
                    alt=""
                    loading="lazy"
                    style={{ position: "absolute", inset: 10, width: "calc(100% - 20px)", height: "calc(100% - 20px)", objectFit: "contain", opacity: agotado ? 0.45 : 1, filter: agotado ? "grayscale(1)" : "none" }}
                  />
                ) : (
                  <span style={{ ...lapiz, position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 12 }}>sin foto</span>
                )}
                {barata && comparable && (
                  <span style={{ position: "absolute", top: 8, left: 8, padding: "3px 7px", borderRadius: 6, background: color.tinta, color: color.blanco, fontSize: 11.5, fontWeight: 700, lineHeight: 1.2 }}>
                    ★ Más barato {comparable.u === "unidad" ? "c/u" : `el ${comparable.u === "kg" ? "kilo" : "litro"}`}
                  </span>
                )}
                {puesta && !barata && (
                  <span style={{ position: "absolute", top: 8, left: 8, padding: "3px 7px", borderRadius: 6, background: color.tinta, color: color.blanco, fontSize: 11.5, fontWeight: 700, lineHeight: 1.2 }}>
                    La que tienes
                  </span>
                )}
                {ref.tamano && (
                  <span style={{ position: "absolute", right: 8, bottom: 8, padding: "2px 7px", borderRadius: 6, background: color.fondo, color: color.tinta, fontSize: 12.5, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                    {ref.tamano}
                  </span>
                )}
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 3, padding: "9px 10px 11px", flex: 1, minWidth: 0 }}>
                {marca && (
                  <span style={{ fontSize: 12, fontWeight: 700, color: color.lapiz, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{marca}</span>
                )}
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: color.tinta,
                    lineHeight: 1.25,
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                    wordBreak: "break-word",
                    minHeight: "2.5em",
                  }}
                >
                  {distingue}
                </span>
                <NotaOpcion nota={notaDe?.(o)} />
                <span style={{ marginTop: "auto", paddingTop: 4, display: "grid", gap: 1 }}>
                  {agotado ? (
                    <span><Sello tono="problema">hoy no hay</Sello></span>
                  ) : (
                    <>
                      <span style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
                        <span style={{ ...plata, fontSize: 18, fontWeight: 800, letterSpacing: "-0.01em", color: oferta ? color.rojo : color.tinta }}>
                          {o.precio != null ? soles(o.precio) : "—"}
                          {o.unidadVenta === "kg" && <span style={{ ...lapiz, fontSize: 12, fontWeight: 500 }}> el kg</span>}
                        </span>
                        {oferta && (
                          <span style={{ ...lapiz, fontSize: 12 }}>
                            <s>{soles(o.precioAntes!)}</s>
                            {o.ofertaHasta && ` · hasta el ${o.ofertaHasta}`}
                          </span>
                        )}
                      </span>
                      {ref.porUnidad && <span style={{ ...lapiz, fontSize: 12 }}>{ref.porUnidad}</span>}
                    </>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {!todas && opciones.length > PRIMERAS && (
        <div style={{ padding: enHoja ? "10px 0 0" : "10px 12px 0" }}>
          <Boton type="button" onClick={() => setTodas(true)} style={{ width: "100%", fontWeight: 700 }}>
            Ver {opciones.length - PRIMERAS} opciones más
          </Boton>
        </div>
      )}

      {!sinNinguno && <div style={{ display: "flex", gap: 16, padding: enHoja ? "10px 0 0" : "6px 12px 0", fontSize: 13 }}>
        <button type="button" onClick={onNinguno} style={enlace}>
          Ninguno de estos
        </button>
        {onQuitar && (
          <button type="button" onClick={onQuitar} style={enlace}>
            Quitar
          </button>
        )}
      </div>}
    </div>
  );
}

const enlace: React.CSSProperties = {
  background: "none",
  border: 0,
  padding: "6px 0",
  minHeight: 44,
  font: "inherit",
  color: color.tinta,
  textDecoration: "underline",
  textUnderlineOffset: 3,
  cursor: "pointer",
};

// Tamaño grande y precio por kilo o litro chico (auditoría, 2026-12-03): dos
// arroces con el mismo nombre solo se comparan si se ve cuánto trae cada uno.
//
// Oferta (PO, 2026-12-05): solo cuando la tienda misma publica que hoy cobra
// menos que su precio regular. «antes S/ X» deja ver de dónde sale.
export function Precio({ o, alDerecho = false }: { o: ProductoWong; alDerecho?: boolean }) {
  const ref = referenciaDe(o);
  const oferta = o.precioAntes != null && o.precio != null && o.precioAntes > o.precio;
  return (
    <span style={{ display: "grid", gap: 1, justifyItems: alDerecho ? "end" : "center", textAlign: alDerecho ? "right" : "center" }}>
      {ref.tamano && (
        <span style={{ fontSize: 12, fontWeight: 700, color: color.tinta }}>{ref.tamano}</span>
      )}
      {oferta && (
        <span style={{ fontSize: 12, fontWeight: 700, color: color.rojo, letterSpacing: "0.02em" }}>
          {o.ofertaHasta ? `Oferta hasta el ${o.ofertaHasta}` : "Oferta"}
        </span>
      )}
      <span style={{ ...plata, fontSize: 13.5, color: oferta ? color.rojo : color.tinta }}>
        {o.precio != null ? soles(o.precio) : "—"}
        {o.unidadVenta === "kg" && <span style={{ ...lapiz, fontSize: 12 }}> /kg</span>}
      </span>
      {oferta && (
        <span style={{ ...lapiz, fontSize: 12 }}>
          antes <s>{soles(o.precioAntes!)}</s>
        </span>
      )}
      {ref.porUnidad && <span style={{ ...lapiz, fontSize: 12 }}>{ref.porUnidad}</span>}
    </span>
  );
}

// «Tu marca» en tinta; «Lleva gluten» en el rojo de error. Texto, no pastilla.
export function NotaOpcion({ nota }: { nota?: { texto: string; tono: "bien" | "fuera" } }) {
  if (!nota) return null;
  return (
    <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.2, color: nota.tono === "fuera" ? color.ladrillo : color.tinta }}>
      {nota.tono === "bien" && <span aria-hidden style={{ color: color.papaya }}>✓ </span>}
      {nota.texto}
    </span>
  );
}

const quitarTildes = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
