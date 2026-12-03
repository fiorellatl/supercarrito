"use client";

// Planificar la semana: platos, para cuántos y qué días → lo que se compra.
//
// La cuenta vive en `lib/semana.ts` (pura y con evals, categoría I). Esta
// pantalla solo la enseña: cada cantidad que sale va con su multiplicación a
// la vista, como el resto del producto. Nada se compra desde aquí: «Pasar a mi
// lista» anota las líneas con su cantidad y el supermercado decide el envase
// en Mi lista, con la regla de siempre (`cantidadSegunVenta`).
//
// Wireframe aprobado por la PO (2026-11-29): rejilla de recetas por momento →
// hoja del plato (adultos, niños, días) → «Para tu semana» con la cuenta.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import datos from "@/data/recetas.json";
import deAcomer from "@/data/recetas-acomer.json";
import Hoja from "@/app/ui/Hoja";
import Boton from "@/app/ui/Boton";
import { color, fuente, fuenteBoleta, lapiz, plata, rotulo } from "@/app/ui/sistema";
import { repositorioRecetas, repositorioSemana } from "@/lib/recetas-store";
import {
  DIAS,
  FACTORES_NINO,
  MOMENTOS,
  cantidadCocina,
  cuentaDe,
  diasLegibles,
  factorNinoPorDefecto,
  faltaEnReceta,
  numero,
  pedidoLegible,
  planificar,
  porcionesDe,
  type Dia,
  type Ingrediente,
  type Momento,
  type Plato,
  type Receta,
  type UnidadCocina,
  type UnidadPedida,
} from "@/lib/semana";

// Las nuestras primero; las de acomer.pe (con crédito, PO 2026-11-29) después.
const BASE = [...(datos as { recetas: Receta[] }).recetas, ...(deAcomer as { recetas: Receta[] }).recetas];

export type LineaDeSemana = { texto: string; cantidad?: number; unidad?: UnidadPedida };

export type Pestana = Momento | "mias";

let contador = 0;
const nuevoId = (pre: string) => `${pre}${Date.now().toString(36)}${(contador++).toString(36)}`;

const fraccion = (f: number) => (f === 0.5 ? "½" : f === 0.75 ? "¾" : f === 1 ? "1" : numero(f));

export default function Semana({
  onCerrar,
  onPasar,
  pestanaInicial = "almuerzo",
  conCuenta = false,
  onEntrar,
}: {
  // Con sesión, las recetas propias y la semana también viven en la cuenta.
  conCuenta?: boolean;
  // Sin sesión (y con cuenta disponible): una línea para entrar, nunca un muro.
  onEntrar?: () => void;
  onCerrar: () => void;
  onPasar: (l: LineaDeSemana[]) => void;
  // Para entrar directo a «Mis recetas» desde la navegación.
  pestanaInicial?: Pestana;
}) {
  const [pestana, setPestana] = useState<Pestana>(pestanaInicial);
  // Entrando por «Recetas» la pestaña activa es la última: en un celular
  // angosto quedaba cortada a la derecha. Se lleva a la vista.
  const fila = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fila.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [pestana]);
  const [platos, setPlatos] = useState<Plato[]>([]);
  const [propias, setPropias] = useState<Receta[]>([]);
  const [cargado, setCargado] = useState(false);
  const [abierto, setAbierto] = useState<{ receta: Receta; plato: Plato } | null>(null);
  const [editor, setEditor] = useState<Borrador | null>(null);
  const [vista, setVista] = useState<"elegir" | "necesito">("elegir");
  const [faltan, setFaltan] = useState<Set<string>>(new Set());
  const [cuentaAbierta, setCuentaAbierta] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([repositorioSemana.cargar(), repositorioRecetas.cargar()]).then(([p, r]) => {
      setPlatos(p);
      setPropias(r);
      setCargado(true);
    });
  }, []);
  useEffect(() => {
    if (cargado) void repositorioSemana.guardar(platos);
  }, [platos, cargado]);

  const recetas = useMemo(() => [...BASE, ...propias], [propias]);
  const semana = useMemo(() => planificar(platos, recetas), [platos, recetas]);
  const porReceta = useMemo(() => new Map(recetas.map((r) => [r.id, r])), [recetas]);

  const visibles = pestana === "mias" ? propias : recetas.filter((r) => r.momento === pestana);

  function abrir(receta: Receta) {
    const ya = platos.find((p) => p.recetaId === receta.id);
    // Lo último que se usó es la mejor apuesta de cuántos son en casa.
    const ultimo = [...platos].reverse().find((p) => porReceta.get(p.recetaId)?.momento !== "lonchera");
    const lonchera = receta.momento === "lonchera";
    setAbierto({
      receta,
      plato: ya ?? {
        id: nuevoId("p"),
        recetaId: receta.id,
        adultos: lonchera ? 0 : (ultimo?.adultos ?? 2),
        ninos: lonchera ? Math.max(1, ultimo?.ninos ?? 1) : (ultimo?.ninos ?? 0),
        factorNino: factorNinoPorDefecto(receta.momento),
        dias: [],
      },
    });
  }

  function ponerEnSemana(plato: Plato) {
    setPlatos((xs) => (xs.some((p) => p.id === plato.id) ? xs.map((p) => (p.id === plato.id ? plato : p)) : [...xs, plato]));
    setAbierto(null);
  }

  async function guardarReceta(r: Receta) {
    const nuevas = propias.some((x) => x.id === r.id) ? propias.map((x) => (x.id === r.id ? r : x)) : [...propias, r];
    setPropias(nuevas);
    await repositorioRecetas.guardar(nuevas);
    setEditor(null);
    setPestana("mias");
  }

  async function borrarReceta(id: string) {
    const nuevas = propias.filter((x) => x.id !== id);
    setPropias(nuevas);
    setPlatos((xs) => xs.filter((p) => p.recetaId !== id));
    await repositorioRecetas.guardar(nuevas);
    setEditor(null);
  }

  function pasar() {
    const lineas: LineaDeSemana[] = semana.necesidades.map((n) => ({
      texto: n.producto,
      cantidad: n.pedido.cantidad,
      unidad: n.pedido.unidad,
    }));
    // La despensa entra solo si la familia dijo que le falta, y sin cantidad:
    // no sabemos cuánto aceite le queda, así que no lo inventamos.
    for (const d of semana.despensa) if (faltan.has(d)) lineas.push({ texto: d });
    onPasar(lineas);
  }

  const enLaSemana = platos.filter((p) => p.dias.length > 0 && porReceta.has(p.recetaId));

  return (
    <div
      role="dialog"
      aria-label="Planificar la semana"
      style={{ position: "fixed", inset: 0, zIndex: 30, background: color.papel, overflowY: "auto", fontFamily: fuente }}
    >
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "16px 16px 120px" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          {vista === "necesito" ? (
            <BotonRedondo etiqueta="Volver a los platos" onClick={() => setVista("elegir")}>←</BotonRedondo>
          ) : null}
          <h1 style={{ flex: 1, margin: 0, fontSize: 26, letterSpacing: "-0.03em", color: color.tinta }}>
            {vista === "elegir" ? "Tu semana" : "Para tu semana"}
          </h1>
          <BotonRedondo etiqueta="Cerrar" onClick={onCerrar}>✕</BotonRedondo>
        </header>

        {vista === "elegir" ? (
          <>
            <p style={{ ...lapiz, margin: "0 0 14px" }}>Elige platos, para cuántos y qué días. Yo saco los kilos.</p>
            <Calendario platos={enLaSemana} porReceta={porReceta} onAbrir={(p) => abrir(porReceta.get(p.recetaId)!)} />

            <div ref={fila} role="tablist" style={{ display: "flex", gap: 6, overflowX: "auto", margin: "18px 0 12px", paddingBottom: 2 }}>
              {[...MOMENTOS, { clave: "mias" as const, nombre: "Mis recetas" }].map((m) => (
                <Chip key={m.clave} activo={pestana === m.clave} onClick={() => setPestana(m.clave)}>
                  {m.nombre}
                </Chip>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
              {visibles.map((r) => (
                <CardReceta key={r.id} receta={r} dias={platos.find((p) => p.recetaId === r.id)?.dias ?? []} onClick={() => abrir(r)} />
              ))}
              {pestana === "mias" && (
                <button
                  className="sc-boton"
                  onClick={() => setEditor(borradorVacio())}
                  style={{ ...tarjeta, borderStyle: "dashed", minHeight: 170, display: "grid", placeItems: "center", color: color.tinta }}
                >
                  <span style={{ textAlign: "center" }}>
                    <span style={{ fontSize: 30, display: "block" }}>＋</span>
                    <span style={{ fontWeight: 600 }}>Crear mi receta</span>
                  </span>
                </button>
              )}
            </div>
            {pestana === "mias" && propias.length === 0 && (
              <p style={{ ...lapiz, marginTop: 10 }}>
                Anota la receta de la casa con sus cantidades y para cuántos rinde.{" "}
                {conCuenta ? "Se guarda en tu cuenta." : "Se guarda en este celular."}
              </p>
            )}
            {pestana === "mias" && propias.length > 0 && (conCuenta || onEntrar) && (
              <p style={{ ...lapiz, fontSize: 13, marginTop: 12 }}>
                {conCuenta ? (
                  "✓ Guardadas en tu cuenta: las ves en cualquier celular."
                ) : (
                  <>
                    Tus recetas viven en este celular.{" "}
                    <button
                      onClick={onEntrar}
                      style={{ background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", textDecoration: "underline", cursor: "pointer", fontWeight: 700 }}
                    >
                      Entrar con Google
                    </button>{" "}
                    para tenerlas en otro.
                  </>
                )}
              </p>
            )}
          </>
        ) : (
          <Necesito
            semana={semana}
            faltan={faltan}
            onFalta={(d) => setFaltan((s) => { const n = new Set(s); if (n.has(d)) n.delete(d); else n.add(d); return n; })}
            abierta={cuentaAbierta}
            onAbrir={(p) => setCuentaAbierta((x) => (x === p ? null : p))}
          />
        )}
      </div>

      {enLaSemana.length > 0 && (
        <div
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            bottom: "var(--sc-nav, 0px)",
            padding: "12px 16px var(--abajo, 16px)",
            background: color.papel,
            borderTop: `1px solid ${color.renglon}`,
            zIndex: 31,
          }}
        >
          <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ ...plata, fontSize: 15, whiteSpace: "nowrap" }}>
                {enLaSemana.length} {enLaSemana.length === 1 ? "plato" : "platos"} · {semana.necesidades.length} productos
              </div>
              <div style={{ ...lapiz, fontSize: 11.5 }}>{numero(semana.porciones)} porciones en la semana</div>
            </div>
            {vista === "elegir" ? (
              <Boton variante="lleno" onClick={() => setVista("necesito")}>Ver lo que necesito</Boton>
            ) : (
              <Boton variante="lleno" onClick={pasar}>Pasar a mi lista</Boton>
            )}
          </div>
        </div>
      )}

      {abierto && (
        <HojaPlato
          receta={abierto.receta}
          inicial={abierto.plato}
          yaEsta={platos.some((p) => p.id === abierto.plato.id)}
          onCerrar={() => setAbierto(null)}
          onPoner={ponerEnSemana}
          onQuitar={(id) => {
            setPlatos((xs) => xs.filter((p) => p.id !== id));
            setAbierto(null);
          }}
          onEditar={
            abierto.receta.propia
              ? () => {
                  setEditor(aBorrador(abierto.receta));
                  setAbierto(null);
                }
              : undefined
          }
        />
      )}

      {editor && (
        <EditorReceta
          inicial={editor}
          onCerrar={() => setEditor(null)}
          onGuardar={guardarReceta}
          onBorrar={editor.id && propias.some((p) => p.id === editor.id) ? () => void borrarReceta(editor.id!) : undefined}
        />
      )}
    </div>
  );
}

// --- La semana de un vistazo -----------------------------------------------------

function Calendario({ platos, porReceta, onAbrir }: { platos: Plato[]; porReceta: Map<string, Receta>; onAbrir: (p: Plato) => void }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
      {DIAS.map((d, i) => {
        const delDia = platos.filter((p) => p.dias.includes(i as Dia));
        return (
          <div
            key={d}
            style={{
              minHeight: 74,
              borderRadius: 14,
              background: delDia.length ? color.boleta : color.papel2,
              border: `1px solid ${delDia.length ? color.tinta : color.renglon}`,
              padding: "6px 2px",
              textAlign: "center",
            }}
          >
            <div style={{ ...rotulo, fontSize: 10.5, color: delDia.length ? color.tinta : color.lapiz2, fontWeight: 700 }}>{d}</div>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 1, marginTop: 4 }}>
              {delDia.map((p) => {
                const r = porReceta.get(p.recetaId)!;
                return (
                  <button
                    key={p.id}
                    onClick={() => onAbrir(p)}
                    title={r.nombre}
                    aria-label={`${r.nombre}, ${DIAS[i]}`}
                    style={{ border: 0, background: "none", padding: 0, fontSize: 19, lineHeight: 1.2, cursor: "pointer" }}
                  >
                    {r.emoji ?? "🍽️"}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- Las cards --------------------------------------------------------------------

const tarjeta: CSSProperties = {
  position: "relative",
  textAlign: "left",
  padding: 10,
  borderRadius: 20,
  border: `1.5px solid ${color.renglon}`,
  background: color.papel,
  cursor: "pointer",
  font: "inherit",
};

function CardReceta({ receta, dias, onClick }: { receta: Receta; dias: Dia[]; onClick: () => void }) {
  const puesto = dias.length > 0;
  return (
    <button className="sc-boton" onClick={onClick} style={{ ...tarjeta, borderColor: puesto ? color.tinta : color.renglon }}>
      <div
        style={{
          height: 96,
          borderRadius: 14,
          display: "grid",
          placeItems: "center",
          fontSize: 50,
          background: puesto ? color.boleta : color.papel2,
        }}
      >
        <span aria-hidden>{receta.emoji ?? "🍽️"}</span>
      </div>
      {puesto && (
        <span
          aria-hidden
          style={{
            position: "absolute",
            top: 16,
            right: 16,
            width: 26,
            height: 26,
            borderRadius: 99,
            background: color.papaya,
            color: "#fff",
            display: "grid",
            placeItems: "center",
            fontWeight: 800,
            fontSize: 15,
          }}
        >
          ✓
        </span>
      )}
      <div style={{ fontWeight: 600, color: color.tinta, fontSize: 15, lineHeight: 1.2, marginTop: 8 }}>{receta.nombre}</div>
      <div style={{ ...lapiz, fontSize: 11.5, marginTop: 2 }}>
        {puesto
          ? diasLegibles(dias)
          : [receta.minutos ? `${receta.minutos} min` : null, receta.propia ? "tuya" : null, receta.fuente?.nombre ?? null].filter(Boolean).join(" · ") || " "}
      </div>
    </button>
  );
}

// --- La hoja del plato ----------------------------------------------------------

function HojaPlato({
  receta,
  inicial,
  yaEsta,
  onCerrar,
  onPoner,
  onQuitar,
  onEditar,
}: {
  receta: Receta;
  inicial: Plato;
  yaEsta: boolean;
  onCerrar: () => void;
  onPoner: (p: Plato) => void;
  onQuitar: (id: string) => void;
  onEditar?: () => void;
}) {
  const [p, setP] = useState<Plato>(inicial);
  const porciones = porcionesDe(p);
  const personas = p.adultos + p.ninos;
  const nombreMomento = MOMENTOS.find((m) => m.clave === receta.momento)?.nombre ?? "";

  const alternarDia = (d: Dia) =>
    setP((x) => ({ ...x, dias: x.dias.includes(d) ? x.dias.filter((y) => y !== d) : [...x.dias, d].sort() as Dia[] }));

  const cuenta =
    p.ninos > 0
      ? `(${p.adultos} ${p.adultos === 1 ? "adulto" : "adultos"} + ${p.ninos} ${p.ninos === 1 ? "niño" : "niños"} × ${fraccion(p.factorNino)}) × ${p.dias.length} ${p.dias.length === 1 ? "día" : "días"}`
      : `${p.adultos} ${p.adultos === 1 ? "adulto" : "adultos"} × ${p.dias.length} ${p.dias.length === 1 ? "día" : "días"}`;

  return (
    <Hoja
      titulo={receta.nombre}
      sub={`${nombreMomento} · la receta rinde ${numero(receta.rinde)} ${receta.rinde === 1 ? "porción" : "porciones"}`}
      onCerrar={onCerrar}
      pie={
        <div style={{ display: "grid", gap: 8 }}>
          <Boton variante="lleno" disabled={porciones <= 0} onClick={() => onPoner(p)}>
            {p.dias.length === 0
              ? "Elige los días"
              : personas === 0
                ? "¿Para cuántos?"
                : `${yaEsta ? "Guardar" : "Poner en la semana"} · ${p.dias.length} ${p.dias.length === 1 ? "día" : "días"}`}
          </Boton>
          {(yaEsta || onEditar) && (
            <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
              {yaEsta && (
                <Boton variante="fantasma" chico onClick={() => onQuitar(p.id)}>
                  Quitar de la semana
                </Boton>
              )}
              {onEditar && (
                <Boton variante="fantasma" chico onClick={onEditar}>
                  Editar receta
                </Boton>
              )}
            </div>
          )}
        </div>
      }
    >
      <Contador etiqueta="Adultos" valor={p.adultos} onCambio={(v) => setP((x) => ({ ...x, adultos: v }))} />
      <Contador etiqueta="Niños" valor={p.ninos} onCambio={(v) => setP((x) => ({ ...x, ninos: v }))} />
      {p.ninos > 0 && (
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, padding: "8px 0 12px", borderBottom: `1px solid ${color.renglon}` }}>
          <span style={{ ...lapiz, width: "100%" }}>Cada niño come</span>
          {FACTORES_NINO.map((f) => (
            <Chip key={f} chico activo={p.factorNino === f} onClick={() => setP((x) => ({ ...x, factorNino: f }))}>
              {f === 1 ? "como adulto" : `${fraccion(f)} porción`}
            </Chip>
          ))}
        </div>
      )}

      <div style={{ ...rotulo, margin: "14px 0 8px" }}>Días</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {DIAS.map((d, i) => {
          const activo = p.dias.includes(i as Dia);
          return (
            <button
              key={d}
              onClick={() => alternarDia(i as Dia)}
              aria-pressed={activo}
              className="sc-boton"
              style={{
                width: 40,
                height: 40,
                borderRadius: 99,
                border: `1.5px solid ${activo ? color.tinta : color.renglon}`,
                background: activo ? color.tinta : color.papel,
                color: activo ? "#fff" : color.tinta,
                font: "inherit",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {d}
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        <Chip chico onClick={() => setP((x) => ({ ...x, dias: [0, 1, 2, 3, 4] }))}>Lunes a viernes</Chip>
        <Chip chico onClick={() => setP((x) => ({ ...x, dias: [0, 1, 2, 3, 4, 5, 6] }))}>Toda la semana</Chip>
      </div>

      <div
        style={{
          marginTop: 16,
          padding: "12px 14px",
          borderRadius: 16,
          background: color.boleta,
          border: `1px dashed ${color.kraft}`,
          fontFamily: fuenteBoleta,
        }}
      >
        <div style={{ fontSize: 12, color: color.lapiz }}>{cuenta}</div>
        <div style={{ fontSize: 20, fontWeight: 700, color: color.tinta, marginTop: 2 }}>
          = {numero(porciones)} {porciones === 1 ? "porción" : "porciones"}
        </div>
      </div>

      <Ingredientes receta={receta} />
    </Hoja>
  );
}

// Lo que lleva la receta. Las traídas de otro sitio dicen de dónde vienen,
// enseñan la línea original y cualquier conversión («2 tazas ≈ 400 g»).
function Ingredientes({ receta }: { receta: Receta }) {
  const [abierto, setAbierto] = useState(false);
  const conCantidad = receta.ingredientes.filter((i) => !i.despensa && i.cantidad && i.unidad);
  const sinCantidad = receta.ingredientes.filter((i) => !(!i.despensa && i.cantidad && i.unidad));
  return (
    <div style={{ marginTop: 14 }}>
      {receta.fuente && (
        <div style={{ ...lapiz, marginBottom: 8 }}>
          Receta de{" "}
          {receta.fuente.url ? (
            <a href={receta.fuente.url} target="_blank" rel="noopener noreferrer" style={{ color: color.tinta, fontWeight: 600 }}>
              {receta.fuente.nombre} ↗
            </a>
          ) : (
            receta.fuente.nombre
          )}
          . La preparación está allá.
        </div>
      )}
      <button
        onClick={() => setAbierto((x) => !x)}
        aria-expanded={abierto}
        style={{ border: 0, background: "none", padding: 0, font: "inherit", ...rotulo, cursor: "pointer" }}
      >
        Ingredientes ({receta.ingredientes.length}) {abierto ? "▴" : "▾"}
      </button>
      {abierto && (
        <div style={{ marginTop: 8, fontSize: 13.5, color: color.tinta, lineHeight: 1.55 }}>
          {conCantidad.map((i, k) => (
            <div key={k}>
              {i.producto} · <b>{cantidadCocina(i.cantidad!, i.unidad!)}</b>
              {i.medida && <span style={{ color: color.lapiz }}> ({i.medida})</span>}
              {i.pesoUnidad && <span style={{ color: color.lapiz }}> (≈ {i.pesoUnidad} g c/u)</span>}
            </div>
          ))}
          {sinCantidad.length > 0 && (
            <div style={{ ...lapiz, marginTop: 6 }}>
              Sin cantidad para comprar (te pregunto si te falta):{" "}
              {sinCantidad.map((i) => i.original ?? i.producto).join(" · ")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// --- Para tu semana: lo que se compra, con su cuenta -------------------------------

function Necesito({
  semana,
  faltan,
  onFalta,
  abierta,
  onAbrir,
}: {
  semana: ReturnType<typeof planificar>;
  faltan: Set<string>;
  onFalta: (d: string) => void;
  abierta: string | null;
  onAbrir: (producto: string) => void;
}) {
  return (
    <>
      <p style={{ ...lapiz, margin: "0 0 14px" }}>
        Toca un producto para ver la cuenta. En Mi lista cada supermercado te dice en qué envase viene.
      </p>
      <div style={{ display: "grid", gap: 8 }}>
        {semana.necesidades.map((n) => {
          const abiertaEsta = abierta === n.producto;
          return (
            <button
              key={n.producto + n.pedido.unidad}
              className="sc-boton"
              onClick={() => onAbrir(n.producto)}
              aria-expanded={abiertaEsta}
              style={{ ...tarjeta, padding: "12px 14px", cursor: "pointer" }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <span style={{ flex: 1, fontWeight: 600, color: color.tinta, fontSize: 15.5 }}>{n.producto}</span>
                <span style={{ ...plata, fontSize: 17 }}>{pedidoLegible(n.pedido)}</span>
              </div>
              {abiertaEsta ? (
                <div style={{ marginTop: 8, fontFamily: fuenteBoleta, fontSize: 11.5, color: color.lapiz, lineHeight: 1.6 }}>
                  {n.partes.map((parte, i) => (
                    <div key={i}>
                      {parte.receta}: {cuentaDe(parte)}
                    </div>
                  ))}
                  {n.partes.length > 1 && (
                    <div style={{ color: color.tinta }}>Total: {cantidadCocina(n.exacta.cantidad, n.exacta.unidad)}</div>
                  )}
                  {n.redondeo && <div>No se compran medias piezas: {n.redondeo} piezas</div>}
                  {n.conversion && <div>Se vende al peso: {n.conversion}</div>}
                </div>
              ) : (
                (n.redondeo || n.conversion) && (
                  <div style={{ ...lapiz, fontSize: 11.5, marginTop: 2 }}>
                    {[n.redondeo && `${n.redondeo} piezas`, n.conversion].filter(Boolean).join(" · ")}
                  </div>
                )
              )}
            </button>
          );
        })}
      </div>

      {semana.despensa.length > 0 && (
        <div style={{ marginTop: 16, padding: 14, borderRadius: 20, background: color.aji, color: color.carbon }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <span aria-hidden style={{ fontSize: 28, lineHeight: 1 }}>🌶️</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>Lady Yapa: lo de la despensa no lo sumé</div>
              <div style={{ fontSize: 13, marginTop: 2 }}>Casi siempre hay en casa. Marca lo que te falta y lo anoto.</div>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
            {semana.despensa.map((d) => (
              <Chip key={d} chico activo={faltan.has(d)} onClick={() => onFalta(d)} sobreAji>
                {faltan.has(d) ? `✓ ${d}` : d}
              </Chip>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

// --- Mi receta --------------------------------------------------------------------

type FilaBorrador = { producto: string; cantidad: string; unidad: UnidadCocina };
type Borrador = { id?: string; nombre: string; momento: Momento; rinde: number; filas: FilaBorrador[] };

const borradorVacio = (): Borrador => ({
  nombre: "",
  momento: "almuerzo",
  rinde: 4,
  filas: [
    { producto: "", cantidad: "", unidad: "g" },
    { producto: "", cantidad: "", unidad: "g" },
    { producto: "", cantidad: "", unidad: "g" },
  ],
});

const aBorrador = (r: Receta): Borrador => ({
  id: r.id,
  nombre: r.nombre,
  momento: r.momento,
  rinde: r.rinde,
  filas: r.ingredientes.map((i) => ({
    producto: i.producto,
    cantidad: i.despensa || i.cantidad == null ? "" : String(i.cantidad).replace(".", ","),
    unidad: i.unidad ?? "g",
  })),
});

function deBorrador(b: Borrador): Receta {
  const ingredientes: Ingrediente[] = b.filas
    .filter((f) => f.producto.trim())
    .map((f) => {
      const n = Number(f.cantidad.replace(",", "."));
      // Sin cantidad es de la despensa: no se compra sola.
      return n > 0 ? { producto: f.producto.trim(), cantidad: n, unidad: f.unidad } : { producto: f.producto.trim(), despensa: true };
    });
  return { id: b.id ?? nuevoId("r"), nombre: b.nombre.trim(), momento: b.momento, rinde: b.rinde, ingredientes, emoji: "🧑‍🍳", propia: true };
}

function EditorReceta({
  inicial,
  onCerrar,
  onGuardar,
  onBorrar,
}: {
  inicial: Borrador;
  onCerrar: () => void;
  onGuardar: (r: Receta) => void;
  onBorrar?: () => void;
}) {
  const [b, setB] = useState<Borrador>(inicial);
  const [faltas, setFaltas] = useState<string[]>([]);
  const fila = (i: number, cambio: Partial<FilaBorrador>) =>
    setB((x) => ({ ...x, filas: x.filas.map((f, j) => (j === i ? { ...f, ...cambio } : f)) }));

  function guardar() {
    const r = deBorrador(b);
    const f = faltaEnReceta(r);
    setFaltas(f);
    if (f.length === 0) onGuardar(r);
  }

  return (
    <Hoja
      titulo={inicial.id ? "Tu receta" : "Crear mi receta"}
      sub="Con las cantidades de la receta entera. Yo la divido por porción."
      onCerrar={onCerrar}
      pie={
        <div style={{ display: "grid", gap: 8 }}>
          {faltas.length > 0 && (
            <div role="alert" style={{ ...lapiz, color: color.ladrillo }}>
              Falta {faltas.join(", ")}.
            </div>
          )}
          <Boton variante="lleno" onClick={guardar}>Guardar receta</Boton>
          {onBorrar && (
            <Boton variante="fantasma" chico onClick={onBorrar}>
              Borrar receta
            </Boton>
          )}
        </div>
      }
    >
      <input
        aria-label="Nombre de la receta"
        placeholder="Nombre (p. ej. Pollo al horno de la abuela)"
        value={b.nombre}
        onChange={(e) => setB({ ...b, nombre: e.target.value })}
        style={{ ...campo, width: "100%", fontSize: 17, fontWeight: 600 }}
      />
      <div style={{ display: "flex", gap: 6, margin: "10px 0" }}>
        {MOMENTOS.map((m) => (
          <Chip key={m.clave} chico activo={b.momento === m.clave} onClick={() => setB({ ...b, momento: m.clave })}>
            {m.nombre}
          </Chip>
        ))}
      </div>
      <Contador etiqueta="Rinde (porciones de adulto)" valor={b.rinde} minimo={1} onCambio={(v) => setB({ ...b, rinde: v })} />

      <div style={{ ...rotulo, margin: "14px 0 8px" }}>Ingredientes</div>
      <div style={{ display: "grid", gap: 6 }}>
        {b.filas.map((f, i) => (
          <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              aria-label={`Ingrediente ${i + 1}`}
              placeholder="papa amarilla"
              value={f.producto}
              onChange={(e) => fila(i, { producto: e.target.value })}
              style={{ ...campo, flex: 1, minWidth: 0 }}
            />
            <input
              aria-label={`Cantidad del ingrediente ${i + 1}`}
              placeholder="—"
              inputMode="decimal"
              value={f.cantidad}
              onChange={(e) => fila(i, { cantidad: e.target.value.replace(/[^\d.,]/g, "") })}
              style={{ ...campo, width: 64, textAlign: "right" }}
            />
            <select
              aria-label={`Unidad del ingrediente ${i + 1}`}
              value={f.unidad}
              onChange={(e) => fila(i, { unidad: e.target.value as UnidadCocina })}
              style={{ ...campo, width: 62, padding: "0 4px" }}
            >
              <option value="g">g</option>
              <option value="ml">ml</option>
              <option value="un">un</option>
            </select>
            <button
              aria-label={`Quitar ingrediente ${i + 1}`}
              onClick={() => setB((x) => ({ ...x, filas: x.filas.filter((_, j) => j !== i) }))}
              style={{ border: 0, background: "none", color: color.lapiz2, fontSize: 18, cursor: "pointer", width: 28 }}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <Boton
        variante="fantasma"
        chico
        style={{ marginTop: 8 }}
        onClick={() => setB((x) => ({ ...x, filas: [...x.filas, { producto: "", cantidad: "", unidad: "g" }] }))}
      >
        ＋ Otro ingrediente
      </Boton>
      <p style={{ ...lapiz, fontSize: 11.5, marginTop: 10 }}>
        Sin cantidad va a la despensa (sal, aceite, especias) y no se compra sola. Se guarda en este celular.
      </p>
    </Hoja>
  );
}

// --- Piezas -------------------------------------------------------------------------

const campo: CSSProperties = {
  height: 42,
  padding: "0 12px",
  borderRadius: 12,
  border: `1.5px solid ${color.renglon}`,
  background: color.papel,
  color: color.tinta,
  font: "inherit",
  fontSize: 15,
  boxSizing: "border-box",
};

function Contador({
  etiqueta,
  valor,
  onCambio,
  minimo = 0,
}: {
  etiqueta: string;
  valor: number;
  onCambio: (v: number) => void;
  minimo?: number;
}) {
  const boton: CSSProperties = {
    width: 36,
    height: 36,
    borderRadius: 99,
    border: 0,
    background: "none",
    fontSize: 20,
    color: color.tinta,
    cursor: "pointer",
  };
  return (
    <div style={{ display: "flex", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${color.renglon}` }}>
      <span style={{ flex: 1, fontWeight: 600, color: color.tinta, fontSize: 16 }}>{etiqueta}</span>
      <div style={{ display: "flex", alignItems: "center", border: `1.5px solid ${color.renglon}`, borderRadius: 99 }}>
        <button aria-label={`Menos ${etiqueta.toLowerCase()}`} style={boton} onClick={() => onCambio(Math.max(minimo, valor - 1))}>
          −
        </button>
        <span style={{ ...plata, minWidth: 26, textAlign: "center", fontSize: 16 }} aria-live="polite">
          {valor}
        </span>
        <button aria-label={`Más ${etiqueta.toLowerCase()}`} style={boton} onClick={() => onCambio(Math.min(20, valor + 1))}>
          +
        </button>
      </div>
    </div>
  );
}

function Chip({
  activo,
  chico,
  sobreAji,
  onClick,
  children,
}: {
  activo?: boolean;
  chico?: boolean;
  sobreAji?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      className="sc-boton"
      onClick={onClick}
      aria-pressed={activo}
      style={{
        flex: "0 0 auto",
        height: chico ? 32 : 38,
        padding: chico ? "0 12px" : "0 16px",
        borderRadius: 99,
        border: `1.5px solid ${activo ? color.tinta : sobreAji ? "rgba(0,0,0,.25)" : color.renglon}`,
        background: activo ? color.tinta : sobreAji ? "rgba(255,255,255,.55)" : color.papel,
        color: activo ? "#fff" : color.tinta,
        font: "inherit",
        fontWeight: 600,
        fontSize: chico ? 13 : 14.5,
        cursor: "pointer",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </button>
  );
}

function BotonRedondo({ etiqueta, onClick, children }: { etiqueta: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      aria-label={etiqueta}
      onClick={onClick}
      style={{
        width: 40,
        height: 40,
        borderRadius: 99,
        border: `1px solid ${color.renglon}`,
        background: color.papel,
        color: color.tinta,
        fontSize: 18,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}
