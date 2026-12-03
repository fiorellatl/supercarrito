"use client";

import { useMemo, useRef, useState } from "react";
import Boton from "@/app/ui/Boton";
import { BotonMicrofono, Escucha, useDictado } from "@/app/ui/Microfono";
import { color, fuente, lapiz, rotulo } from "@/app/ui/sistema";
import type { Receta } from "@/lib/semana";
import { buscarRecetas, busquedaVacia, entenderBusqueda, fichas, sinFicha, type Busqueda } from "@/lib/voz";

// Buscar recetas, escribiendo o hablando. Lo dicho se convierte en filtros que
// se ven y se quitan uno por uno (ingrediente, minutos, momento, «sin…»). Solo
// se muestran recetas que existen; lo que todavía no sabemos medir («fácil»,
// «económica») se dice, no se inventa.

const VACIA: Busqueda = { ingredientes: [], sin: [], noSe: [] };

function juntar(a: Busqueda, b: Busqueda): Busqueda {
  return {
    ingredientes: [...new Set([...a.ingredientes, ...b.ingredientes])],
    sin: [...new Set([...a.sin, ...b.sin])],
    maxMinutos: b.maxMinutos ?? a.maxMinutos,
    momento: b.momento ?? a.momento,
    noSe: [...new Set([...a.noSe, ...b.noSe])],
  };
}

const lista = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

export default function BuscadorRecetas({
  recetas,
  pintar,
  children,
}: {
  recetas: Receta[];
  pintar: (rs: Receta[]) => React.ReactNode;
  children: React.ReactNode; // lo de siempre, cuando no se busca
}) {
  const [base, setBase] = useState<Busqueda>(VACIA);
  const [consulta, setConsulta] = useState("");
  const voz = useDictado();
  const campo = useRef<HTMLInputElement>(null);

  const efectiva = useMemo(() => juntar(base, entenderBusqueda(consulta)), [base, consulta]);
  const escrito0 = consulta.trim().length > 0;
  const activa = !busquedaVacia(efectiva) || efectiva.noSe.length > 0 || escrito0;
  const nadaEntendido = busquedaVacia(efectiva) && efectiva.noSe.length === 0;
  const resultado = useMemo(() => buscarRecetas(recetas, efectiva), [recetas, efectiva]);
  const escuchando = voz.estado === "escuchando" || voz.estado === "procesando";
  const escrito = escrito0;

  function escuchar() {
    if (escuchando) return voz.terminar();
    voz.empezar((t) => {
      setBase(VACIA);
      setConsulta(t);
    });
  }

  function limpiar() {
    setBase(VACIA);
    setConsulta("");
    voz.cancelar();
  }

  return (
    <>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          campo.current?.blur();
        }}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "4px 4px 4px 16px",
          borderRadius: 999,
          border: `2px solid ${color.tinta}`,
          background: color.blanco,
          margin: "4px 0 0",
        }}
      >
        <input
          ref={campo}
          type="search"
          className="sc-campo"
          aria-label="Buscar recetas"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          placeholder={activa ? "agrega otro ingrediente…" : "pollo, 20 minutos, sin lácteos…"}
          enterKeyHint="search"
          style={{
            flex: 1,
            minWidth: 0,
            height: 44,
            border: 0,
            outline: "none",
            background: "transparent",
            fontFamily: fuente,
            fontSize: 17,
            fontWeight: 500,
            color: color.tinta,
          }}
        />
        {(escrito || activa) && !escuchando && (
          <button
            type="button"
            aria-label="Borrar la búsqueda"
            onClick={limpiar}
            className="sc-boton"
            style={{ width: 36, height: 36, border: 0, borderRadius: 99, background: color.papel2, color: color.tinta, fontSize: 16, cursor: "pointer" }}
          >
            ✕
          </button>
        )}
        <BotonMicrofono escuchando={voz.estado === "escuchando"} onClick={escuchar} etiqueta="Buscar recetas con la voz" />
      </form>

      <Escucha
        estado={voz.estado}
        texto={voz.texto}
        mensaje={voz.mensaje}
        ejemplo="«Algo con pollo en 30 minutos»"
        onListo={voz.terminar}
        onCancelar={voz.cancelar}
        onOtraVez={escuchar}
        onEscribir={() => {
          voz.reiniciar();
          campo.current?.focus();
        }}
      />

      {!activa ? (
        children
      ) : (
        <div style={{ marginTop: 12 }}>
          {fichas(efectiva).length > 0 && (
            <div aria-label="Filtros" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
              {fichas(efectiva).map((f) => (
                <button
                  key={f.clave}
                  type="button"
                  className="sc-boton"
                  aria-label={`Quitar ${f.texto}`}
                  onClick={() => {
                    setBase(sinFicha(efectiva, f.clave));
                    setConsulta("");
                  }}
                  style={{
                    minHeight: 36,
                    padding: "0 10px 0 14px",
                    borderRadius: 99,
                    border: 0,
                    background: color.tinta,
                    color: "#fff",
                    fontFamily: fuente,
                    fontWeight: 600,
                    fontSize: 13.5,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {f.texto} <span aria-hidden="true" style={{ opacity: 0.7 }}>✕</span>
                </button>
              ))}
            </div>
          )}
          {efectiva.noSe.length > 0 && (
            <p style={{ ...lapiz, margin: "0 0 10px" }}>
              Todavía no sé cuáles son {lista(efectiva.noSe)}.
              {busquedaVacia(efectiva) ? " Te muestro todas." : " Te muestro las que cumplen lo demás."}
            </p>
          )}

          {nadaEntendido ? (
            <p role="status" style={{ ...lapiz, margin: 0 }}>
              No entendí «{consulta.trim()}». Prueba con un ingrediente, un tiempo («30 minutos») o «sin lácteos».
            </p>
          ) : resultado.recetas.length > 0 ? (
            <>
              <div style={{ ...rotulo, margin: "0 0 8px" }} aria-live="polite">
                {resultado.recetas.length} {resultado.recetas.length === 1 ? "receta" : "recetas"}
              </div>
              {pintar(resultado.recetas)}
            </>
          ) : (
            <div role="status" style={{ padding: "18px 16px", borderRadius: 16, background: color.papel2 }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 16, color: color.tinta }}>
                {efectiva.ingredientes.length
                  ? `No tengo recetas con ${lista(efectiva.ingredientes)}${fichas(efectiva).length > efectiva.ingredientes.length ? " y lo demás que pediste" : ""}.`
                  : "No tengo recetas con todo eso."}
              </p>
              {resultado.cerca ? (
                <Boton
                  variante="fantasma"
                  chico
                  style={{ marginTop: 12 }}
                  onClick={() => {
                    setBase(resultado.cerca!.busqueda);
                    setConsulta("");
                  }}
                >
                  Ver {resultado.cerca.cuantas} sin «{resultado.cerca.sinFiltro}»
                </Boton>
              ) : (
                <p style={{ ...lapiz, margin: "4px 0 0" }}>Prueba con un solo ingrediente, o guarda tu receta en Mis recetas.</p>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
