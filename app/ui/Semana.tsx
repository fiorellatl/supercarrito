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
import { LadyYapa } from "@/app/ui/Elenco";
import Boton from "@/app/ui/Boton";
import BuscadorRecetas from "@/app/ui/BuscadorRecetas";
import IconoPlato from "@/app/ui/IconoPlato";
import FotoPlato, { Miniatura } from "@/app/ui/FotoPlato";
import { fotoDe } from "@/lib/fotos-platos";
import { MarcaCheck } from "@/app/ui/Logo";
import { color, fuente, fuenteBoleta, lapiz, plata, rotulo } from "@/app/ui/sistema";
import { repositorioRecetas, repositorioSemana } from "@/lib/recetas-store";
import {
  DIAS,
  DIAS_LARGOS,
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

// El mismo plato dos veces en el recetario («Lomo saltado» y «Lomo Saltado»;
// revisión «Listaza por dentro», 2026-12-05): se muestra solo el nuestro. La de
// acomer.pe sigue existiendo para la semana de quien ya la eligió.
const REPETIDAS = new Set([
  "acomer-lomo-saltado",
  "acomer-pan-con-chicharron",
  "acomer-sudado-de-pescado",
  "acomer-tallarines-rojos",
  "acomer-seco-de-carne-con-frejoles",
  "acomer-arroz-con-pollo",
]);

export type LineaDeSemana = { texto: string; cantidad?: number; unidad?: UnidadPedida };


let contador = 0;
const nuevoId = (pre: string) => `${pre}${Date.now().toString(36)}${(contador++).toString(36)}`;

const fraccion = (f: number) => (f === 0.5 ? "½" : f === 0.75 ? "¾" : f === 1 ? "1" : numero(f));

// Semana y Recetas son dos pestañas de la misma pantalla (PO, 2026-12-04): se
// cambia arriba, sin una X que cierre algo que en realidad es una pestaña. Se
// sale con la barra de abajo o con «atrás».
export type LugarSemana = "semana" | "recetas";
type Filtro = "todas" | Momento | "mias";

export default function Semana({
  lugar,
  onLugar,
  onPasar,
  conCuenta = false,
  onEntrar,
  hogar,
}: {
  lugar: LugarSemana;
  onLugar: (l: LugarSemana) => void;
  // Con sesión, las recetas propias y la semana también viven en la cuenta.
  conCuenta?: boolean;
  // Sin sesión (y con cuenta disponible): una línea para entrar, nunca un muro.
  onEntrar?: () => void;
  onPasar: (l: LineaDeSemana[]) => void;
  // Mis preferencias: cuántos son en casa. Es lo primero que se propone en un
  // plato nuevo; lo último que se usó en la semana va después.
  hogar?: { adultos?: number; ninos?: number };
}) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  // El día desde el que se tocó «+»: el plato que se elija entra ese día.
  const [paraDia, setParaDia] = useState<Dia | null>(null);
  const fila = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fila.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [filtro]);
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
  // Volver a la semana suelta el día pendiente.
  // Cambiar de pestaña (arriba o en la barra) vuelve a elegir platos.
  useEffect(() => {
    if (lugar === "semana") setParaDia(null);
    setVista("elegir");
  }, [lugar]);

  const recetas = useMemo(() => [...BASE, ...propias], [propias]);
  const semana = useMemo(() => planificar(platos, recetas), [platos, recetas]);
  const porReceta = useMemo(() => new Map(recetas.map((r) => [r.id, r])), [recetas]);
  const recetario = useMemo(() => recetas.filter((r) => !REPETIDAS.has(r.id)), [recetas]);

  const visibles =
    filtro === "mias" ? propias : filtro === "todas" ? recetario : recetario.filter((r) => r.momento === filtro);

  function abrir(receta: Receta, dia: Dia | null = null) {
    const ya = platos.find((p) => p.recetaId === receta.id);
    // Lo último que se usó es la mejor apuesta de cuántos son en casa.
    const ultimo = [...platos].reverse().find((p) => porReceta.get(p.recetaId)?.momento !== "lonchera");
    const lonchera = receta.momento === "lonchera";
    const conDia = (dias: Dia[]) => (dia == null || dias.includes(dia) ? dias : ([...dias, dia].sort() as Dia[]));
    setAbierto({
      receta,
      plato: ya
        ? { ...ya, dias: conDia(ya.dias) }
        : {
            id: nuevoId("p"),
            recetaId: receta.id,
            adultos: lonchera ? 0 : (hogar?.adultos ?? ultimo?.adultos ?? 2),
            ninos: lonchera ? Math.max(1, hogar?.ninos ?? ultimo?.ninos ?? 1) : (hogar?.ninos ?? ultimo?.ninos ?? 0),
            factorNino: factorNinoPorDefecto(receta.momento),
            dias: conDia([]),
          },
    });
  }

  function ponerEnSemana(plato: Plato) {
    setPlatos((xs) => (xs.some((p) => p.id === plato.id) ? xs.map((p) => (p.id === plato.id ? plato : p)) : [...xs, plato]));
    setAbierto(null);
    // Si vino desde un día, se vuelve a la semana a verlo puesto.
    if (paraDia != null) {
      setParaDia(null);
      onLugar("semana");
    }
  }

  function elegirPara(dia: Dia) {
    setParaDia(dia);
    setFiltro("todas");
    onLugar("recetas");
    window.scrollTo?.({ top: 0 });
  }

  async function guardarReceta(r: Receta) {
    const nuevas = propias.some((x) => x.id === r.id) ? propias.map((x) => (x.id === r.id ? r : x)) : [...propias, r];
    setPropias(nuevas);
    await repositorioRecetas.guardar(nuevas);
    setEditor(null);
    setFiltro("mias");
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
      aria-label={lugar === "recetas" ? "Recetas" : "Planificar la semana"}
      style={{ position: "fixed", inset: 0, zIndex: 30, background: color.fondo, overflowY: "auto", fontFamily: fuente }}
    >
      {/* El toldo también aquí (revisión «de plantilla», 2026-12-05): Mi lista y
          Compras lo tenían y Semana/Recetas no; al cambiar de pestaña parecía otra
          app. En el escritorio baja el contenido para que el menú no lo tape. */}
      <header className="sc-semana-cabeza" style={{ position: "sticky", top: 0, zIndex: 2 }}>
        <div style={{ background: color.papaya, padding: "calc(10px + env(safe-area-inset-top, 0px)) 0 4px" }}>
          <div style={{ maxWidth: 760, margin: "0 auto", padding: "0 16px" }}>
            {vista === "necesito" ? (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 0 8px" }}>
                <BotonRedondo etiqueta="Volver a los platos" onClick={() => setVista("elegir")}>←</BotonRedondo>
                <h1 style={{ flex: 1, margin: 0, fontSize: 26, letterSpacing: "-0.02em", color: "#fff" }}>Para tu semana</h1>
              </div>
            ) : (
              <Pestanas lugar={lugar} onLugar={onLugar} />
            )}
          </div>
        </div>
        <div className="sc-toldo" aria-hidden />
      </header>
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "8px 16px 120px" }}>

        {vista === "necesito" ? (
          <Necesito
            semana={semana}
            faltan={faltan}
            onFalta={(d) => setFaltan((s) => { const n = new Set(s); if (n.has(d)) n.delete(d); else n.add(d); return n; })}
            abierta={cuentaAbierta}
            onAbrir={(p) => setCuentaAbierta((x) => (x === p ? null : p))}
          />
        ) : lugar === "semana" ? (
          <>
            <p style={{ ...lapiz, margin: "0 0 14px" }}>
              {enLaSemana.length
                ? `${enLaSemana.length} ${enLaSemana.length === 1 ? "plato" : "platos"} · ${numero(semana.porciones)} porciones. Yo saco los kilos.`
                : "Pon un plato en cada día. Yo saco los kilos."}
            </p>
            <Dias platos={enLaSemana} porReceta={porReceta} onAbrir={(p) => abrir(porReceta.get(p.recetaId)!)} onMas={elegirPara} />
            {enLaSemana.length > 0 && (
              <>
                <div style={{ ...rotulo, margin: "20px 0 8px" }}>Tus platos de la semana</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {enLaSemana.map((p) => {
                    const r = porReceta.get(p.recetaId)!;
                    return (
                      <Chip key={p.id} onClick={() => abrir(r)}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <IconoPlato emoji={r.emoji} propia={r.propia} px={20} />
                          {r.nombre}
                        </span>
                      </Chip>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {paraDia != null && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px 10px 14px",
                  margin: "0 0 12px",
                  borderRadius: 14,
                  background: color.papel,
                  border: `2px solid ${color.tinta}`,
                }}
              >
                <span style={{ flex: 1, fontWeight: 500, color: color.tinta, fontSize: 15 }}>
                  Elige el plato del {DIAS_LARGOS[paraDia]}
                </span>
                <Boton variante="fantasma" chico onClick={() => { setParaDia(null); onLugar("semana"); }}>
                  Cancelar
                </Boton>
              </div>
            )}
            <BuscadorRecetas
              recetas={recetario}
              pintar={(rs) => (
                <ul className="sc-recetario">
                  {rs.map((r) => (
                    <FilaReceta
                      key={r.id}
                      receta={r}
                      dias={platos.find((p) => p.recetaId === r.id)?.dias ?? []}
                      onClick={() => abrir(r, paraDia)}
                    />
                  ))}
                </ul>
              )}
            >
              <div style={{ height: 12 }} />
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 14px" }}>
              <div ref={fila} role="tablist" aria-label="Qué recetas ver" style={{ display: "flex", gap: 6, overflowX: "auto", flex: 1, minWidth: 0, paddingBottom: 2 }}>
                {[{ clave: "todas" as const, nombre: "Todas" }, ...MOMENTOS, { clave: "mias" as const, nombre: "Mis recetas" }].map((m) => (
                  <Chip key={m.clave} activo={filtro === m.clave} onClick={() => setFiltro(m.clave)}>
                    {m.nombre}
                  </Chip>
                ))}
              </div>
              <button className="sc-boton sc-nueva-receta" onClick={() => setEditor(borradorVacio())}>
                + Nueva receta
              </button>
            </div>

            <ul className="sc-recetario">
              {visibles.map((r) => (
                <FilaReceta
                  key={r.id}
                  receta={r}
                  dias={platos.find((p) => p.recetaId === r.id)?.dias ?? []}
                  onClick={() => abrir(r, paraDia)}
                />
              ))}
            </ul>
            {filtro === "mias" && propias.length === 0 && (
              <div style={{ display: "grid", gap: 10, justifyItems: "start", marginTop: 4 }}>
                <p style={{ ...lapiz, margin: 0 }}>
                  Anota la receta de la casa con sus cantidades y para cuántos rinde.
                </p>
                <Boton variante="lleno" chico onClick={() => setEditor(borradorVacio())}>Crear mi receta</Boton>
              </div>
            )}
            </BuscadorRecetas>
            {filtro === "mias" && propias.length > 0 && !conCuenta && onEntrar && (
              <p style={{ ...lapiz, fontSize: 13, marginTop: 12 }}>
                {(
                  <>
                    ¿Las quieres en otro celular?{" "}
                    <button
                      onClick={onEntrar}
                      style={{ background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", textDecoration: "underline", cursor: "pointer", fontWeight: 700 }}
                    >
                      Entrar con Google
                    </button>
                  </>
                )}
              </p>
            )}
          </>
        )}
      </div>

      {enLaSemana.length > 0 && paraDia == null && (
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

// --- Las dos pestañas -------------------------------------------------------------

function Pestanas({ lugar, onLugar }: { lugar: LugarSemana; onLugar: (l: LugarSemana) => void }) {
  return (
    <div role="tablist" aria-label="Semana o recetas" style={{ display: "flex", gap: 22, margin: 0 }}>
      {(["semana", "recetas"] as const).map((l) => {
        const activa = lugar === l;
        return (
          <button
            key={l}
            role="tab"
            aria-selected={activa}
            onClick={() => onLugar(l)}
            className="sc-boton"
            style={{
              border: 0,
              background: "none",
              padding: "4px 0 6px",
              font: "inherit",
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              // Sobre el rojo del toldo: la activa en blanco con su raya, la otra apagada.
              color: activa ? "#fff" : "rgba(255,255,255,.62)",
              borderBottom: `3px solid ${activa ? "#fff" : "transparent"}`,
              cursor: "pointer",
            }}
          >
            {l === "semana" ? "Semana" : "Recetas"}
          </button>
        );
      })}
    </div>
  );
}

// --- La semana, día por día -------------------------------------------------------

function Dias({
  platos,
  porReceta,
  onAbrir,
  onMas,
}: {
  platos: Plato[];
  porReceta: Map<string, Receta>;
  onAbrir: (p: Plato) => void;
  onMas: (d: Dia) => void;
}) {
  const vacia = platos.length === 0;
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
      {DIAS_LARGOS.map((nombre, i) => {
        const d = i as Dia;
        const delDia = platos.filter((p) => p.dias.includes(d));
        return (
          <li key={nombre} style={{ display: "grid", gridTemplateColumns: "44px minmax(0, 1fr)", alignItems: "start", gap: 8 }}>
            <span style={{ ...rotulo, paddingTop: 14, color: delDia.length ? color.tinta : color.lapiz2, textTransform: "capitalize" }}>
              {nombre.slice(0, 3)}
            </span>
            <div
              style={{
                borderRadius: 14,
                background: color.papel,
                border: delDia.length ? `1px solid ${color.renglon}` : `1.5px dashed ${color.renglon}`,
                padding: 4,
                display: "grid",
                gap: 2,
              }}
            >
              {delDia.map((p) => {
                const r = porReceta.get(p.recetaId)!;
                return (
                  <button
                    key={p.id}
                    className="sc-boton"
                    onClick={() => onAbrir(p)}
                    aria-label={`${r.nombre}, ${nombre}`}
                    style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "4px 8px", border: 0, borderRadius: 10, background: "none", font: "inherit", textAlign: "left", cursor: "pointer" }}
                  >
                    <IconoPlato emoji={r.emoji} propia={r.propia} px={24} />
                    <span style={{ fontWeight: 500, color: color.tinta, fontSize: 15, lineHeight: 1.2 }}>{r.nombre}</span>
                  </button>
                );
              })}
              <button
                className="sc-boton"
                onClick={() => onMas(d)}
                aria-label={`Poner un plato el ${nombre}`}
                style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: "4px 8px", border: 0, borderRadius: 10, background: "none", font: "inherit", textAlign: "left", cursor: "pointer", color: color.lapiz }}
              >
                <span aria-hidden style={{ width: 24, textAlign: "center", fontSize: 22, lineHeight: 1, color: color.tinta }}>+</span>
                {vacia && i === 0 && <span style={{ fontSize: 14.5 }}>Toca para elegir el plato de este día</span>}
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// --- El recetario -----------------------------------------------------------------

function FilaReceta({ receta, dias, onClick }: { receta: Receta; dias: Dia[]; onClick: () => void }) {
  // Tarjeta con la foto grande (revisión «Listaza por dentro», 2026-12-05): las
  // fotos de los platos son lo más nuestro que tiene el recetario.
  const puesto = dias.length > 0;
  const foto = receta.propia ? null : fotoDe(receta.id);
  const datos = puesto
    ? `En tu semana: ${dias.length === 1 ? DIAS_LARGOS[dias[0]] : diasLegibles(dias)}`
    : [receta.minutos ? `${receta.minutos} min` : null, receta.propia ? "tuya" : null].filter(Boolean).join(" · ") ||
      `${numero(receta.rinde)} ${receta.rinde === 1 ? "porción" : "porciones"}`;
  return (
    <li>
      <button className="sc-boton sc-receta" onClick={onClick}>
        <span className="sc-receta-foto">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto.foto} alt="" loading="lazy" decoding="async" />
          ) : (
            <IconoPlato emoji={receta.emoji} propia={receta.propia} px={44} />
          )}
          {puesto && (
            <span role="img" aria-label="En tu semana" className="sc-receta-puesto">
              <MarcaCheck px={16} />
            </span>
          )}
        </span>
        <span className="sc-receta-texto">
          <span className="sc-receta-nombre">{receta.nombre}</span>
          <span style={{ ...lapiz, fontSize: 13 }}>{datos}</span>
        </span>
      </button>
    </li>
  );
}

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
  const foto = receta.propia ? null : fotoDe(receta.id);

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
      {foto && <FotoPlato foto={foto} nombre={receta.nombre} />}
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
            <a href={receta.fuente.url} target="_blank" rel="noopener noreferrer" style={{ color: color.tinta, fontWeight: 500 }}>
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
                <span style={{ flex: 1, fontWeight: 500, color: color.tinta, fontSize: 15.5 }}>{n.producto}</span>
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
            <LadyYapa px={30} />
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
        style={{ ...campo, width: "100%", fontSize: 17, fontWeight: 500 }}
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
        Sin cantidad va a la despensa (sal, aceite, especias) y no se compra sola.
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
      <span style={{ flex: 1, fontWeight: 500, color: color.tinta, fontSize: 16 }}>{etiqueta}</span>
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
        fontWeight: 500,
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
