"use client";

import { useState } from "react";
import { color, lapiz, soles, nombreVt } from "@/app/ui/sistema";
import { etiquetaUnitaria } from "@/lib/cantidades";
import { ElegirCantidad } from "@/app/ui/HojaCantidad";
import type { ProductoWong } from "@/lib/catalog";
import Foto from "@/app/ui/Foto";
import Hoja from "@/app/ui/Hoja";
import Sello from "@/app/ui/Sello";
import { Dice } from "@/app/ui/Elenco";
import EligeAqui, { NotaOpcion, Precio } from "@/app/ui/EligeAqui";

// "Prefiero otra". Es la única puerta al aprendizaje del producto: si nadie
// entra aquí, el perfil nunca aprende nada.
//
// Por eso deja de ser un enlace de texto y pasa a ser una hoja con foto grande
// y precio: elegir comida es visual, y en una lista de nombres a 12 px cuatro
// arroces distintos son cuatro filas idénticas.
//
// ⚠️ El ORDEN es el que trae el catálogo, intacto. Reordenar aquí sería un motor
// de ranking, y eso está congelado hasta las entrevistas. Lo que sí decimos es
// cuál es la que ya compró: eso no es reordenar, es recordar.

export default function HojaOpciones({
  ingrediente,
  opciones,
  elegidaSku,
  primeraVez,
  agotado,
  onElegir,
  onCerrar,
  onNinguno,
  paso,
  pideCantidad,
  onElegirConCantidad,
  notaDe,
  aviso,
  yaEnLista,
  onSumarUno,
  onOtroMas,
}: {
  ingrediente: string;
  opciones: ProductoWong[];
  elegidaSku?: string;
  // Lo escribió sin marca y no sabemos cuál compra: eligen ellos, y se dice
  // que la próxima vez ya no se pregunta. Sin «la que tienes puesta».
  primeraVez?: boolean;
  // Si se llega aquí porque lo que tenía puesto se acabó, la Piña lo dice una
  // vez, con la tienda que lo dijo, y deja paso a las opciones.
  agotado?: { nombre: string; tienda?: string };
  onElegir: (p: ProductoWong) => void;
  onCerrar: () => void;
  // «Ninguno de estos»: cierra y devuelve la palabra a la caja para la marca.
  onNinguno?: () => void;
  paso?: string;
  // Cantidad en el mismo paso (PO, 2026-12-05): si el elegido no sabe cuánto
  // (al peso, sin costumbre guardada), el peso se pide aquí abajo, sin otra hoja.
  pideCantidad?: (p: ProductoWong) => boolean;
  onElegirConCantidad?: (p: ProductoWong, cantidad: number) => void;
  // Mis preferencias: qué decir de cada opción y, si ninguna sirve para lo que
  // la familia necesita evitar, decirlo arriba una vez.
  notaDe?: (o: ProductoWong) => { texto: string; tono: "bien" | "fuera" } | undefined;
  aviso?: React.ReactNode;
  // Escrito otra vez (Alejandra, 2026-12-08): el que ya está va arriba, con
  // «Sumar 1»; las opciones de abajo entran como otro renglón.
  yaEnLista?: ProductoWong;
  onSumarUno?: () => void;
  // Desde «cambiar»: llevar este y además otro sabor o tamaño.
  onOtroMas?: () => void;
}) {
  const [pesando, setPesando] = useState<ProductoWong | null>(null);
  const tocar = (p: ProductoWong) => {
    if (pideCantidad?.(p) && onElegirConCantidad) setPesando(p);
    else onElegir(p);
  };
  const piePeso = pesando && (
    <div className="sc-entra" style={{ display: "grid", gap: 2 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: color.tinta, minWidth: 0 }}>
          ¿Cuánto {pesando.nombre ?? ingrediente}?
        </span>
        <button
          type="button"
          onClick={() => setPesando(null)}
          style={{ ...lapiz, background: "none", border: 0, padding: "6px 0", font: "inherit", textDecoration: "underline", cursor: "pointer", flex: "0 0 auto" }}
        >
          Cambiar
        </button>
      </div>
      <span style={{ ...lapiz, fontSize: 12.5 }}>
        {pesando.precio != null ? soles(pesando.precio) : "—"}
        {etiquetaUnitaria(pesando.unidadVenta ?? "un")}
        {pesando.cantidadMinima && pesando.unidadVenta === "kg"
          ? ` · de ${Math.round(pesando.cantidadMinima * 1000)} en ${Math.round(pesando.cantidadMinima * 1000)} g`
          : ""}
      </span>
      <ElegirCantidad key={pesando.sku} producto={pesando} onResponder={(c) => onElegirConCantidad!(pesando, c)} />
    </div>
  );
  return (
    <Hoja
      titulo={yaEnLista ? `¿Otro “${ingrediente}”?` : primeraVez ? `¿Cuál “${ingrediente}”?` : `Para “${ingrediente}”`}
      sub={
        yaEnLista
          ? "Elige otro sabor o tamaño, o suma uno más del que ya tienes."
          : primeraVez
          ? "Eliges tú esta vez; la próxima me acuerdo."
          : "Estas son las que encontré. Toca la que compras tú."
      }
      onCerrar={onCerrar}
      paso={paso}
      pie={
        piePeso || (
        // 🚪 La salida abierta de esta pregunta: si ninguna es, la familia no
        // tiene que elegir una mentira. Se queda como está y se va.
        primeraVez ? (
          <button
            type="button"
            onClick={onCerrar}
            style={{ ...lapiz, margin: 0, background: "none", border: 0, padding: 0, textDecoration: "underline", cursor: "pointer", font: "inherit", minHeight: 44 }}
          >
            Elegir después
          </button>
        ) : (
          // Antes era una instrucción en letra chica («Ciérrala y escribe…»):
          // la salida abierta tiene que poder tocarse (revisión de tendencias,
          // 2026-12-05). Cierra la hoja y deja la palabra en la caja.
          <span style={{ display: "flex", flexWrap: "wrap", gap: "0 18px" }}>
          {onOtroMas && (
            <button
              type="button"
              onClick={onOtroMas}
              style={{ margin: 0, background: "none", border: 0, padding: 0, textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer", font: "inherit", fontSize: 15, fontWeight: 500, color: color.tinta, minHeight: 44 }}
            >
              Llevar también otro sabor o tamaño
            </button>
          )}
          <button
            type="button"
            onClick={onNinguno ?? onCerrar}
            style={{ margin: 0, background: "none", border: 0, padding: 0, textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer", font: "inherit", fontSize: 15, fontWeight: 500, color: color.tinta, minHeight: 44 }}
          >
            Ninguna es: la escribo yo
          </button>
          </span>
        ))
      }
    >
      {aviso && (
        <p role="note" style={{ margin: "0 0 12px", fontSize: 14, lineHeight: 1.4, color: color.tinta }}>
          {aviso}
        </p>
      )}
      {yaEnLista && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 11,
            padding: "10px 12px",
            marginBottom: 14,
            borderRadius: 15,
            background: color.blanco,
            border: `1px solid ${color.renglon}`,
          }}
        >
          <Foto src={yaEnLista.imagen} alt={yaEnLista.nombre ?? ingrediente} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 14, fontWeight: 500, color: color.tinta, lineHeight: 1.28 }}>
              {yaEnLista.nombre ?? ingrediente}
            </span>
            <span style={{ display: "inline-block", marginTop: 5 }}>
              <Sello tono="confirmado">ya está en tu lista</Sello>
            </span>
          </span>
          {onSumarUno && (
            <button
              type="button"
              onClick={onSumarUno}
              className="sc-boton"
              style={{
                flex: "0 0 auto",
                minHeight: 44,
                padding: "0 14px",
                borderRadius: 999,
                border: `1.5px solid ${color.tinta}`,
                background: color.blanco,
                color: color.tinta,
                font: "inherit",
                fontSize: 14,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Sumar 1
            </button>
          )}
        </div>
      )}
      {agotado && (
        <Dice quien="pina">
          Qué piña: {agotado.nombre} se acabó en {agotado.tienda ?? "tu tienda"}. Mira estas otras.
        </Dice>
      )}
      {/* Primera vez: muchas opciones a la vista, en rejilla, de a una pregunta
          por hoja (auditoría, 2026-12-03: antes se apilaban todas en la lista). */}
      {primeraVez && (
        <EligeAqui
          enHoja
          ingrediente={ingrediente}
          opciones={opciones}
          onElegir={tocar}
          marcadaSku={pesando?.sku}
          onNinguno={onNinguno ?? onCerrar}
          notaDe={notaDe}
        />
      )}
      {!primeraVez && opciones.map((o) => {
        const esta = pesando ? o.sku === pesando.sku : o.sku === elegidaSku;
        const agotado = o.disponible === false;
        return (
          <button
            key={o.sku ?? o.nombre}
            onClick={() => tocar(o)}
            className="sc-boton"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 11,
              width: "100%",
              textAlign: "left",
              padding: "10px 12px",
              marginBottom: 9,
              borderRadius: 15,
              background: color.blanco,
              border: `1px solid ${esta ? color.pino : color.renglon}`,
              boxShadow: esta ? `0 0 0 1.5px ${color.pino}` : "none",
              cursor: "pointer",
              font: "inherit",
              minHeight: 44,
            }}
          >
            <Foto src={o.imagen} alt={o.nombre ?? ingrediente} grande apagada={agotado} vt={o.sku === elegidaSku ? nombreVt(ingrediente) : undefined} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 500,
                  color: color.tinta,
                  lineHeight: 1.28,
                }}
              >
                {o.nombre ?? o.marca}
              </span>
              <span style={{ ...lapiz, display: "block", fontSize: 11.5, marginTop: 2 }}>
                {[o.marca, o.presentacion].filter(Boolean).join(" · ") || " "}
              </span>
              {(esta || agotado) && (
                <span style={{ display: "inline-block", marginTop: 5 }}>
                  {agotado ? (
                    <Sello tono="problema">hoy no hay</Sello>
                  ) : (
                    <Sello tono="confirmado">la que tienes puesta</Sello>
                  )}
                </span>
              )}
            </span>
            <Precio o={o} />
          </button>
        );
      })}
    </Hoja>
  );
}
