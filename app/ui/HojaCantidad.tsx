"use client";

import { useState } from "react";
import { color, fuente, lapiz, plata, soles } from "@/app/ui/sistema";
import type { ProductoWong } from "@/lib/catalog";
import { etiquetaUnitaria, formatearCantidad, opcionesDeCantidad } from "@/lib/cantidades";
import Boton from "@/app/ui/Boton";
import Foto from "@/app/ui/Foto";
import Hoja from "@/app/ui/Hoja";

// La ÚNICA pregunta que hace el producto, y solo aparece donde sin la respuesta
// no habría monto explicable. Se guarda para no volver a hacerla nunca:
// preguntar dos veces lo mismo rompe la promesa entera.
//
// 🚪 PRINCIPIO: toda pregunta cerrada tiene una salida abierta. Las opciones son
// múltiplos de la cantidad mínima real de Wong —la trucha se vende de 400 en
// 400 g—, así que ninguna es inventada; y "otra cantidad" existe porque una
// familia que compra 1,2 kg no puede verse obligada a enseñarnos un dato falso
// que se quedaría en su perfil para siempre.
//
// Mientras no responda, el pie dice "aún no suma". El total no miente ni
// mientras se está decidiendo.

export default function HojaCantidad({
  ingrediente,
  producto,
  onResponder,
  onCerrar,
  paso: etapa,
  nota,
  recomendada,
  tienda,
}: {
  ingrediente: string;
  producto: ProductoWong;
  onResponder: (cantidad: number) => void;
  onCerrar: () => void;
  paso?: string;
  // Por qué se pregunta, cuando lo pedido no calza con el envase
  // («pediste 3 kg; viene de 5 kg»).
  nota?: string;
  // La cantidad que conviene marcar (la más cercana a lo pedido, por arriba).
  recomendada?: number;
  tienda?: string; // «Wong lo vende de 400 en 400 g»
}) {
  const unidad = producto.unidadVenta ?? "un";
  const enGramos = unidad === "kg";

  const paso =
    producto.cantidadMinima && producto.cantidadMinima > 0 && enGramos
      ? ` · de ${Math.round(producto.cantidadMinima * 1000)} en ${Math.round(
          producto.cantidadMinima * 1000
        )} g`
      : "";

  // «pediste 500 g; se vende de 400 en 400 g»: lo pedido va al título.
  const pedida = nota && /^pediste /i.test(nota) ? nota.split(";")[0].trim() : undefined;
  const venta = paso
    ? paso.replace(/^ · /, "")
    : nota?.includes(";") ? nota.split(";").slice(1).join(";").trim().replace(/^se vende /, "").replace(/^viene /, "en envases ") : "así";
  const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  // «de 400 en 400 g» ya está dicho: la nota no lo repite.
  const notaSinRepetir = paso && nota ? nota.replace(/;\s*(?:se vende de|lo mínimo es).*$/, "") : nota;

  return (
    <Hoja
      titulo={producto.nombre ?? ingrediente}
      sub={`${
        producto.precio != null ? soles(producto.precio) : "—"
      }${etiquetaUnitaria(unidad)}${paso}${notaSinRepetir ? ` · ${notaSinRepetir}` : ""}`}
      onCerrar={onCerrar}
      paso={etapa}
      pie={
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span>
            <span style={{ ...lapiz, display: "block", fontSize: 13, fontWeight: 700 }}>
              Falta la cantidad
            </span>
            <span style={{ ...plata, fontSize: 24, color: color.lapiz, letterSpacing: "-0.02em" }}>
              S/ —
            </span>
          </span>
          <Boton variante="fantasma" chico onClick={onCerrar}>
            Ahora no
          </Boton>
        </div>
      }
    >
      <div
        style={{
          display: "flex",
          gap: 14,
          alignItems: "center",
          paddingBottom: 16,
          borderBottom: `1px solid ${color.renglon}`,
        }}
      >
        <Foto src={producto.imagen} alt={producto.nombre ?? ingrediente} grande />
        <div>
          {/* Si se pide por lo que la familia escribió, el título habla de ESTA
              compra, no de «normalmente» (auditoría 2026-12-11, B-03). */}
          <div style={{ fontSize: 15, fontWeight: 500, color: color.tinta, letterSpacing: "-0.01em" }}>
            {pedida ? `${mayuscula(pedida)}.` : "¿Cuánto compras normalmente?"}
          </div>
          <div style={{ ...lapiz, marginTop: 3 }}>
            {pedida
              ? `${tienda ?? "El supermercado"} lo vende ${venta}. ${recomendada != null ? "Te marco la más cercana." : "Elige cuánto llevas."}`
              : "Lo recordaré y no te lo vuelvo a preguntar."}
          </div>
        </div>
      </div>

      <ElegirCantidad producto={producto} onResponder={onResponder} recomendada={recomendada} />
    </Hoja>
  );
}

// Los pesos que se pueden pedir y «Otra cantidad». Vive solo para que la hoja de
// elegir pregunte el peso en el mismo paso (PO, 2026-12-05: «la cantidad la
// deberíamos pedir en un solo paso, cuando escogen el producto»).
export function ElegirCantidad({
  producto,
  onResponder,
  recomendada,
}: {
  producto: ProductoWong;
  onResponder: (cantidad: number) => void;
  recomendada?: number;
}) {
  const [abierta, setAbierta] = useState(false);
  const [texto, setTexto] = useState("");

  const unidad = producto.unidadVenta ?? "un";
  const opciones = opcionesDeCantidad(producto.cantidadMinima, unidad);

  // En kg se escribe en gramos, que es como habla la gente en el supermercado.
  const enGramos = unidad === "kg";
  const valor = Number(texto.replace(",", "."));
  const valido = Number.isFinite(valor) && valor > 0;
  const cantidadFinal = enGramos ? valor / 1000 : valor;

  return (
    <>
    {abierta ? (
      <div style={{ paddingTop: 14, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <input
          autoFocus
          inputMode="decimal"
          className="sc-campo"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && valido && onResponder(cantidadFinal)}
          placeholder={enGramos ? "por ejemplo 1200" : "por ejemplo 3"}
          aria-label={enGramos ? "Cantidad en gramos" : "Cantidad de unidades"}
          style={{
            width: 130,
            minHeight: 44,
            padding: "10px 14px",
            borderRadius: 13,
            border: `1px solid ${color.papaya}`,
            background: color.blanco,
            fontFamily: fuente,
            fontSize: 15,
            fontWeight: 500,
            color: color.tinta,
            outline: "none",
          }}
        />
        <span style={{ ...lapiz, fontSize: 13 }}>{enGramos ? "gramos" : "unidades"}</span>
        <Boton variante="lleno" chico disabled={!valido} onClick={() => valido && onResponder(cantidadFinal)}>
          Listo
        </Boton>
        <Boton variante="suave" chico onClick={() => setAbierta(false)}>
          Volver
        </Boton>
      </div>
    ) : (
      <div
        style={{
          paddingTop: 14,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 9,
        }}
      >
        {(recomendada != null && !opciones.some((c) => Math.abs(c - recomendada) < 1e-6)
          ? [...opciones, recomendada].sort((a, b) => a - b)
          : opciones
        ).map((c) => {
          const marcada = recomendada != null && Math.abs(c - recomendada) < 1e-6;
          return (
            <Boton key={c} variante={marcada ? "lleno" : "fantasma"} onClick={() => onResponder(c)}>
              {formatearCantidad(c, unidad)}
              {marcada ? " · la más cercana" : ""}
            </Boton>
          );
        })}
        <Boton
          variante="fantasma"
          onClick={() => setAbierta(true)}
          style={{ gridColumn: "1 / -1", borderColor: color.papaya, justifyContent: "space-between" }}
        >
          <span>Otra cantidad</span>
          <span style={{ ...lapiz, fontSize: 13 }}>{enGramos ? "en gramos" : "en unidades"}</span>
        </Boton>
      </div>
    )}
    </>
  );
}
