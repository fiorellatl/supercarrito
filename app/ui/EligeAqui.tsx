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
import Foto from "@/app/ui/Foto";
import Boton from "@/app/ui/Boton";
import Sello from "@/app/ui/Sello";
import { referenciaDe } from "@/lib/presentacion";

export default function EligeAqui({
  ingrediente,
  opciones,
  orden,
  onElegir,
  onNinguno,
  onQuitar,
  enHoja,
  marcadaSku,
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
  // Lo que la familia nos contó (Mis preferencias): «Tu marca», «Lleva gluten».
  notaDe?: (o: ProductoWong) => { texto: string; tono: "bien" | "fuera" } | undefined;
}) {
  const retraso = Math.min(orden ?? 0, 7) * 26;
  // Muchas opciones a la vista (PO, 2026-11-29): en cuadrícula de tres, con
  // foto y precio; las primeras doce, y el resto con un botón que se ve
  // (PO, 2026-12-05: «Ver más» era un enlace chico y no se notaba).
  const PRIMERAS = 12;
  const [todas, setTodas] = useState(false);
  const visibles = todas ? opciones : opciones.slice(0, PRIMERAS);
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

      <div role="list" className="sc-elige-rejilla" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 7, padding: enHoja ? "0 0 2px" : "10px 12px 2px" }}>
        {visibles.map((o) => {
          const agotado = o.disponible === false;
          return (
            <button
              key={o.sku ?? o.nombre}
              role="listitem"
              type="button"
              onClick={() => onElegir(o)}
              aria-pressed={marcadaSku ? o.sku === marcadaSku : undefined}
              className="sc-boton"
              aria-label={`${o.nombre ?? o.marca ?? ingrediente}${o.precio != null ? `, ${soles(o.precio)}` : ""}${o.precioAntes ? `, en oferta, antes ${soles(o.precioAntes)}` : ""}${agotado ? ", hoy no hay" : ""}`}
              style={{
                display: "grid",
                gridTemplateRows: "auto 1fr auto",
                gap: 4,
                justifyItems: "center",
                width: "100%",
                padding: "8px 6px 8px",
                borderRadius: 14,
                background: color.blanco,
                border: `1px solid ${marcadaSku && o.sku === marcadaSku ? color.tinta : color.renglon}`,
                boxShadow: marcadaSku && o.sku === marcadaSku ? `0 0 0 1.5px ${color.tinta}` : "none",
                cursor: "pointer",
                font: "inherit",
                textAlign: "center",
                minWidth: 0,
                opacity: agotado ? 0.55 : 1,
              }}
            >
              <Foto src={o.imagen} alt={o.nombre ?? ingrediente} apagada={agotado} />
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: color.tinta,
                  lineHeight: 1.25,
                  display: "-webkit-box",
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  wordBreak: "break-word",
                }}
              >
                {o.nombre ?? o.marca}
              </span>
              <NotaOpcion nota={notaDe?.(o)} />
              <span>
                {agotado ? (
                  <Sello tono="problema">hoy no hay</Sello>
                ) : (
                  <Precio o={o} />
                )}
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

      <div style={{ display: "flex", gap: 16, padding: enHoja ? "10px 0 0" : "6px 12px 0", fontSize: 13 }}>
        <button type="button" onClick={onNinguno} style={enlace}>
          Ninguno de estos
        </button>
        {onQuitar && (
          <button type="button" onClick={onQuitar} style={enlace}>
            Quitar
          </button>
        )}
      </div>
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
export function Precio({ o }: { o: ProductoWong }) {
  const ref = referenciaDe(o);
  const oferta = o.precioAntes != null && o.precio != null && o.precioAntes > o.precio;
  return (
    <span style={{ display: "grid", gap: 1, justifyItems: "center" }}>
      {ref.tamano && (
        <span style={{ fontSize: 12, fontWeight: 700, color: color.tinta }}>{ref.tamano}</span>
      )}
      {oferta && (
        <span style={{ fontSize: 12, fontWeight: 700, color: color.rojo, letterSpacing: "0.02em" }}>
          Oferta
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
