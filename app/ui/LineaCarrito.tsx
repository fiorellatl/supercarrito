"use client";

import { useState } from "react";

import { color, lapiz, plata, soles } from "@/app/ui/sistema";
import type { ProductoWong } from "@/lib/catalog";
import type { ConTarjeta } from "@/lib/tarjetas";
import { etiquetaUnitaria, formatearCantidad } from "@/lib/cantidades";
import Foto from "@/app/ui/Foto";
import Sello from "@/app/ui/Sello";

// Una línea del carrito. Es la pantalla donde se gana o se pierde la confianza,
// así que el orden de lectura está decidido y no se toca:
//
//   foto · nombre · LA MULTIPLICACIÓN · cuánto puede fiarse · monto
//
// La multiplicación va justo debajo del nombre porque es la pieza que construye
// la confianza, no una nota al pie: la familia nunca debería preguntarse de
// dónde salió un precio.
//
// Lo agotado se MUESTRA —en gris y con su sello—, nunca se esconde ni se
// sustituye en silencio: si desaparece, la familia cree que no la entendimos;
// viéndolo, entiende que el problema es la tienda.

export type EstadoLinea = "confirmado" | "pendiente" | "agotado" | "sin-resultado" | "buscando";

export default function LineaCarrito({
  ingrediente,
  producto,
  estado,
  cantidad,
  subtotal,
  confianza,
  acciones,
  mostrarPara,
  atenuada,
  orden,
  onCantidad,
  nota,
  personaje,
  decision,
  faltaElegir,
  conTarjeta,
  cadena = "tu supermercado",
  vt,
  noVi,
}: {
  // Palabras que la familia escribió y el producto propuesto no dice («gloria»,
  // «integral»): se avisan, porque nunca cambiamos lo pedido en silencio.
  noVi?: string[];
  vt?: string; // nombre de transición de la foto (viaja a la hoja de elegir)
  cadena?: string; // el súper de la familia: «buscando en Metro…», no siempre Wong
  // El precio con la tarjeta de la familia, tal como lo publica la tienda.
  conTarjeta?: ConTarjeta;
  // Lo que esta línea espera de la familia, si espera algo: un cartelito
  // amarillo a la derecha, en el sitio del monto. Una sola decisión por línea.
  decision?: { texto: string; onClick: () => void };
  faltaElegir?: boolean; // escrito sin marca: falta elegir cuál, no cuánto
  nota?: string; // qué decir cuando no hay producto: «no lo encontré», «Wong no contestó»
  // Quién da la cara cuando no hay producto: la Yuca si no lo encontramos tal
  // cual, la Piña si Wong no contestó. Sin personaje, la foto apagada de siempre.
  personaje?: "yuca" | "pina";
  ingrediente: string;
  producto?: ProductoWong;
  estado: EstadoLinea;
  cantidad?: number;
  subtotal?: number;
  confianza?: { tono: "confirmado" | "sabido" | "pendiente" | "problema"; texto: string; aLaVista?: boolean };
  acciones?: { texto: string; onClick: () => void }[];
  mostrarPara?: boolean;
  atenuada?: boolean; // "dejarlo anotado": sigue a la vista, ya no compra
  // Su sitio en el carrito. Las líneas entran una detrás de otra, no todas de
  // golpe: un carrito que aparece entero es una tabla que se cargó; uno que se
  // va escribiendo es alguien apuntando lo que encontró. 26 ms de diferencia y
  // un techo bajo — con veinte productos, esperar el último sería absurdo.
  orden?: number;
  // Elegir el producto y decidir cuánto llevas son dos decisiones distintas, y
  // la tarjeta permite las dos. Vale para TODO lo que se puede comprar, no solo
  // para lo que se vende al peso: que algo venga envasado no significa que la
  // familia lleve uno. (Encontrado usándolo, 2026-08-03.)
  onCantidad?: { menos: () => void; mas: () => void; abrir: () => void };
}) {
  const agotado = estado === "agotado";
  // Lista limpia (PO, 2026-11-29): marca, sello y acciones quedan a un toque.
  const [abierta, setAbierta] = useState(false);
  const retraso = Math.min(orden ?? 0, 7) * 26;

  // Sin resultado no es un error de la familia: es algo que no supimos
  // encontrar. Se dice en primera persona y se deja su palabra intacta.
  // Recién anotada: la línea ya está en su sitio, con sus palabras, mientras
  // Wong contesta. Nada salta ni se reordena cuando llega el producto.
  // (v2: sin la papa con lupa; el «buscando…» que respira basta.)
  if (estado === "buscando") {
    return (
      <Fila retraso={retraso}>
        <Foto alt={ingrediente} apagada />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14.5, fontWeight: 500, color: color.tinta, lineHeight: 1.28 }}>
            {ingrediente}
          </div>
          <div className="sc-pulso" style={{ ...lapiz, fontSize: 13, marginTop: 2 }}>
            buscando en {cadena}…
          </div>
        </div>
        <Monto apagado>—</Monto>
      </Fila>
    );
  }

  if (estado === "sin-resultado") {
    return (
      <Fila retraso={retraso}>
        <Foto alt={ingrediente} apagada />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14.5, fontWeight: 500, color: color.tinta, lineHeight: 1.28 }}>
            {ingrediente}
          </div>
          <div style={{ ...lapiz, fontSize: 13, marginTop: 2 }}>
            {nota ?? `no lo encontré en ${cadena}`}
          </div>
          {acciones && acciones.length > 0 && <AccionesLinea acciones={acciones} />}
        </div>
        <Monto apagado>—</Monto>
      </Fila>
    );
  }

  return (
    <Fila atenuada={atenuada} retraso={retraso} pendiente={!!decision}>
      {producto?.url ? (
        <a
          href={producto.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{ display: "block", flex: "0 0 auto" }}
          aria-label={`Ver ${producto.nombre ?? ingrediente} en ${cadena}`}
        >
          <Foto src={producto.imagen} alt={producto.nombre ?? ingrediente} apagada={agotado} vt={vt} />
        </a>
      ) : (
        <Foto src={producto?.imagen} alt={producto?.nombre ?? ingrediente} apagada={agotado} porElegir={faltaElegir && !producto} vt={producto ? vt : undefined} />
      )}

      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Tocar el nombre abre lo demás: marca, otras opciones, quitar. */}
        <button
          type="button"
          onClick={() => setAbierta((a) => !a)}
          aria-expanded={abierta}
          style={{
            display: "block",
            width: "100%",
            textAlign: "left",
            border: 0,
            background: "none",
            // Área de toque de 44 px sin mover el renglón (revisión de
            // tendencias, 2026-12-05): el texto mide ~19 px de alto.
            padding: "12px 0",
            margin: "-12px 0",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: 15,
            fontWeight: 500,
            color: color.tinta,
            lineHeight: 1.25,
            textWrap: "pretty",
          }}
        >
          {producto?.nombre ?? ingrediente}
          <span aria-hidden style={{ color: color.lapiz2, fontSize: 12, marginLeft: 6, display: "inline-block", transform: abierta ? "rotate(180deg)" : "none" }}>
            ▾
          </span>
        </button>

        {/* La multiplicación. Nunca el resultado a secas. La cantidad es el
            único número tocable: es la decisión que la familia sigue teniendo
            en la mano después de que nosotros elegimos el producto. */}
        <div
          style={{
            ...lapiz,
            fontSize: 13,
            marginTop: 3,
            fontVariantNumeric: "tabular-nums",
            color: agotado ? color.ladrillo : color.lapiz,
            display: "flex",
            alignItems: "center",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          {agotado ? (
            "hoy no hay en tu tienda"
          ) : subtotal === undefined && faltaElegir ? (
            "falta elegir cuál"
          ) : subtotal === undefined ? (
            `${producto?.precio != null ? soles(producto.precio) : "—"}${etiquetaUnitaria(
              producto?.unidadVenta ?? "un"
            )} · falta la cantidad`
          ) : (
            <>
              {onCantidad ? (
                <Contador
                  texto={
                    cantidad != null
                      ? formatearCantidad(cantidad, producto?.unidadVenta ?? "un")
                      : "—"
                  }
                  {...onCantidad}
                />
              ) : (
                <span>
                  {cantidad != null
                    ? formatearCantidad(cantidad, producto?.unidadVenta ?? "un")
                    : "—"}
                </span>
              )}
              <span>
                × {producto?.precio != null ? soles(producto.precio) : "—"}
                {etiquetaUnitaria(producto?.unidadVenta ?? "un")}
              </span>
            </>
          )}
        </div>

        {conTarjeta && !agotado && (
          <div
            style={{
              ...lapiz,
              fontSize: 13,
              marginTop: 3,
              fontVariantNumeric: "tabular-nums",
              color: color.tinta,
              fontWeight: 700,
            }}
          >
            Con tu {conTarjeta.tarjeta}:{" "}
            <span style={{ whiteSpace: "nowrap" }}>
              {soles(conTarjeta.precio)}
              {etiquetaUnitaria(producto?.unidadVenta ?? "un")}
              {conTarjeta.porcentaje ? ` (−${conTarjeta.porcentaje}%)` : ""}
            </span>
          </div>
        )}

        {abierta && (producto?.marca || producto?.presentacion) && (
          <div style={{ ...lapiz, fontSize: 13, color: color.lapiz2, marginTop: 2 }}>
            {[producto.marca, producto.presentacion].filter(Boolean).join(" · ")}
          </div>
        )}

        {/* "para X" solo cuando dice algo: si lo pedido ya está en el nombre, la
            línea es ruido. Cuando NO lo está, es justo la señal que hay que ver
            en una entrevista — ahí el emparejamiento pudo fallar. */}
        {mostrarPara && (
          <div
            style={{
              ...lapiz,
              fontSize: 13,
              color: color.lapiz2,
              marginTop: 2,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            para {ingrediente}
          </div>
        )}

        {producto && noVi && noVi.length > 0 && (
          <div style={{ ...lapiz, fontSize: 13, color: color.ladrillo, marginTop: 2 }}>
            no vi {noVi.map((w) => `«${w}»`).join(" ni ")} en {cadena}
          </div>
        )}

        {confianza && !agotado && (abierta || confianza.aLaVista || confianza.tono === "pendiente" || confianza.tono === "problema") && (
          <div style={{ marginTop: 6 }}>
            <Sello tono={confianza.tono}>{confianza.texto}</Sello>
          </div>
        )}

        {abierta && acciones && acciones.length > 0 && <AccionesLinea acciones={acciones} />}
      </div>

      {/* Lo que no sabemos vale un guion, jamás un cero: un S/ 0.00 al lado de
          su propia multiplicación es un monto que ya no se puede explicar. */}
      {decision ? (
        <Cartelito {...decision} />
      ) : (
        <Monto apagado={subtotal === undefined || agotado}>
          {subtotal === undefined || agotado ? "—" : soles(subtotal)}
        </Monto>
      )}
    </Fila>
  );
}

// El contador vive DENTRO de la multiplicación, no al lado: cambiar la cantidad
// y ver cómo cambia la cuenta tienen que ser el mismo gesto. Los pasos son los
// de la tienda (400 en 400 g la trucha), así que restar y sumar nunca produce
// una cantidad que Wong no venda. El número central abre la hoja para escribir
// cualquier otra — la salida abierta de toda pregunta cerrada.
function Contador({
  texto,
  menos,
  mas,
  abrir,
}: {
  texto: string;
  menos: () => void;
  mas: () => void;
  abrir: () => void;
}) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 1,
        border: `1px solid ${color.renglon}`,
        borderRadius: 999,
        background: color.blanco,
        padding: 1,
      }}
    >
      <Paso onClick={menos} etiqueta="Llevar menos">
        −
      </Paso>
      <button
        type="button"
        onClick={abrir}
        aria-label={`Cambiar cantidad, ahora ${texto}`}
        style={{
          ...plata,
          border: "none",
          background: "none",
          cursor: "pointer",
          color: color.tinta,
          fontSize: 13,
          minWidth: 44,
          minHeight: 44,
          margin: "-9px 0",
          padding: "0 2px",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {texto}
      </button>
      <Paso onClick={mas} etiqueta="Llevar más">
        +
      </Paso>
    </span>
  );
}

function Paso({
  children,
  onClick,
  etiqueta,
}: {
  children: React.ReactNode;
  onClick: () => void;
  etiqueta: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      style={{
        border: "none",
        background: "none",
        cursor: "pointer",
        color: color.lapiz,
        fontSize: 15,
        lineHeight: 1,
        width: 44,
        height: 44,
        margin: "-9px -6px",
        borderRadius: 999,
        display: "grid",
        placeItems: "center",
      }}
    >
      {children}
    </button>
  );
}

// El cartelito del puesto: lo que falta decidir, en amarillo ají sobre verde
// noche. Es lo único que grita en la lista, y grita poco.
function Cartelito({ texto, onClick }: { texto: string; onClick: () => void }) {
  // Un solo botón fuerte por pantalla (revisión, 2026-12-05): el negro es el de
  // abajo, «Elegir los N que faltan». En cada renglón, «Elegir ›» en texto.
  return (
    <button
      type="button"
      onClick={onClick}
      className="sc-boton sc-cartelito"
      style={{
        flex: "0 0 auto",
        alignSelf: "center",
        border: 0,
        background: "none",
        color: color.tinta,
        padding: "8px 0 8px 8px",
        minHeight: 44,
        font: "inherit",
        fontSize: 14,
        fontWeight: 700,
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {texto} <span aria-hidden style={{ color: color.papaya }}>›</span>
    </button>
  );
}

function Fila({
  children,
  atenuada,
  retraso,
  pendiente,
}: {
  children: React.ReactNode;
  atenuada?: boolean;
  retraso?: number;
  pendiente?: boolean;
}) {
  return (
    <div
      className="sc-entra sc-fila"
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 11,
        padding: "10px 12px",
        marginBottom: 8,
        borderRadius: 16,
        // Sobre el fondo de boleta, cada línea es una tarjeta blanca. Lo que falta
        // elegir ya se nota por el «?» y el botón: sin amarillo (es de Lady Yapa).
        background: color.papel,
        // Lo que se deja anotado no se borra ni se esconde: se apaga. Sigue a
        // la vista para poder volver a ponerlo sin buscarlo.
        opacity: atenuada ? 0.45 : 1,
        transition: "opacity 200ms var(--curva)",
        animationDelay: retraso ? `${retraso}ms` : undefined,
      }}
    >
      {children}
    </div>
  );
}

function Monto({ children, apagado }: { children: React.ReactNode; apagado?: boolean }) {
  // Cuando llega el precio, el «—» no se cambia de golpe: la cifra asoma en su
  // sitio (sc-monto). La clave cambia con el texto y repite la entrada.
  return (
    <div
      key={typeof children === "string" ? children : undefined}
      className={typeof children === "string" && children !== "—" ? "sc-monto" : undefined}
      style={{
        ...plata,
        fontSize: 15,
        fontWeight: 700,
        color: apagado ? color.lapiz2 : color.tinta,
        paddingTop: 1,
        flex: "0 0 auto",
      }}
    >
      {children}
    </div>
  );
}

// Las decisiones de una línea, en una sola fila de enlaces. En la lista hay
// veinte productos: si cada uno trae dos botones grandes, la compra deja de
// verse. Son tocables (32 px de alto) sin gritar.
function AccionesLinea({ acciones }: { acciones: { texto: string; onClick: () => void }[] }) {
  return (
    <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", columnGap: 16 }}>
      {acciones.map((a) => (
        <button
          key={a.texto}
          type="button"
          onClick={a.onClick}
          className="sc-boton"
          style={{
            border: "none",
            background: "none",
            padding: 0,
            minHeight: 44,
            minWidth: 44,
            cursor: "pointer",
            font: "inherit",
            fontSize: 13,
            fontWeight: 500,
            color: color.tinta,
            textDecoration: "underline",
            textDecorationColor: color.renglon,
            textUnderlineOffset: 3,
          }}
        >
          {a.texto}
        </button>
      ))}
    </div>
  );
}
