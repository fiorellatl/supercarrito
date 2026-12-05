"use client";

// «Mis preferencias» (PO, 2026-12-05): Listaza te conoce un poquito.
//
// No es un formulario: son cinco preguntas en la libreta. Lo que dice Listaza
// va en LÁPIZ y lo que contestó la familia, en TINTA (la regla de siempre,
// app/ui/sistema.ts). Cada pregunta se abre sola, se contesta con toques y se
// guarda al instante; «Ahora no» la deja para después sin insistir. La que ya
// tiene respuesta lleva el check rojo de la marca: es lo único que grita.
//
// Qué hace la app con cada respuesta está en lib/mis-preferencias.ts, y cada
// sección lo dice en una línea: nada que se guarde «por si acaso».

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { color, fuente, lapiz, plata } from "@/app/ui/sistema";
import { MarcaCheck } from "@/app/ui/Logo";
import Boton from "@/app/ui/Boton";
import datosMarcas from "@/data/marcas.json";
import {
  DIETAS,
  VALORES,
  cambiar,
  comoEs,
  estadoDe,
  marcarMarca,
  mismaMarca,
  type Dieta,
  type Mascota,
  type MisPreferencias,
  type Seccion,
  type Valor,
} from "@/lib/mis-preferencias";

type Cambiar = (f: (p: MisPreferencias) => MisPreferencias) => void;

const SECCIONES: { id: Seccion; titulo: string; pregunta: string }[] = [
  { id: "marcas", titulo: "Tus marcas favoritas", pregunta: "¿Hay marcas que siempre terminan en tu carrito? Cuéntame cuáles." },
  { id: "comer", titulo: "¿Cómo te gusta comer?", pregunta: "Cada persona tiene sus gustos y sus necesidades. Quiero tenerlos en cuenta." },
  { id: "valoras", titulo: "¿Qué valoras cuando compras?", pregunta: "Lo que más te importa cuando eliges entre dos productos." },
  { id: "hogar", titulo: "Cuéntame sobre tu hogar", pregunta: "Para calcular cuánto comprar." },
  { id: "donde", titulo: "¿Dónde te gusta comprar?", pregunta: "Tu supermercado y cómo te gusta recibir la compra." },
];

const GRACIAS: Record<Seccion, string> = {
  marcas: "¡Perfecto! Ya sé qué marcas te gustan.",
  comer: "¡Anotado! Lo tengo en cuenta en tu próximo carrito.",
  valoras: "¡Anotado! Así ordeno tus opciones.",
  hogar: "¡Anotado! Con esto parto cuando planifiques la semana.",
  donde: "¡Anotado!",
};

const y = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// Lo que ya contestó, en una frase suya. Nada si no contestó.
function resumen(p: MisPreferencias, s: Seccion, tienda?: string): string | undefined {
  if (estadoDe(p, s) !== "contestada") return undefined;
  if (s === "marcas") {
    const partes: string[] = [];
    if (p.marcas.favoritas.length) partes.push(`Te gustan ${y(p.marcas.favoritas.slice(0, 4))}${p.marcas.favoritas.length > 4 ? " y más" : ""}.`);
    if (p.marcas.evitar.length) partes.push(`Evitas ${y(p.marcas.evitar.slice(0, 3))}.`);
    return partes.join(" ");
  }
  if (s === "comer") {
    const nombre = (d: string) => DIETAS.find((x) => x.id === d)!.texto.toLowerCase();
    const necesita = Object.entries(p.comer).filter(([, n]) => n === "necesito").map(([d]) => nombre(d));
    const gusta = Object.entries(p.comer).filter(([, n]) => n === "prefiero").map(([d]) => nombre(d));
    return [necesita.length ? `Necesitas: ${y(necesita)}.` : "", gusta.length ? `Te gusta: ${y(gusta)}.` : ""].filter(Boolean).join(" ");
  }
  if (s === "valoras") {
    const v = p.valoras.map((x) => VALORES.find((z) => z.id === x)!.texto.toLowerCase());
    const frase = v.length ? `${v[0].charAt(0).toUpperCase()}${y(v).slice(1)}.` : "";
    const parecido = p.parecidos === "si" ? " Te aviso si hay uno parecido y más barato." : "";
    return (frase + parecido).trim();
  }
  if (s === "hogar") {
    const h = p.hogar ?? {};
    const gente = [
      h.adultos != null ? plural(h.adultos, "adulto", "adultos") : "",
      h.ninos ? plural(h.ninos, "niño", "niños") : "",
    ].filter(Boolean);
    const animales = (h.mascotas ?? []).filter((m) => m !== "ninguna");
    const mascotas = animales.length ? `con ${y(animales.map((m) => (m === "otra" ? "otra mascota" : m)))}` : h.mascotas?.includes("ninguna") ? "sin mascotas" : "";
    return [y(gente), mascotas].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase()) + ".";
  }
  const partes = [
    p.donde?.modo === "uno" ? `Siempre en ${tienda ?? "el mismo"}` : p.donde?.modo === "comparar" ? "Comparas entre varios" : "",
    p.donde?.entrega === "delivery" ? "con delivery" : p.donde?.entrega === "recojo" ? "recoges en tienda" : "",
  ].filter(Boolean);
  return partes.length ? `${partes.join(", ")}.` : undefined;
}

export default function MisPreferencias({
  prefs,
  onCambiar,
  onCerrar,
  marcasTuyas,
  tienda,
  onCambiarTienda,
  sugerencia,
  onSugerencia,
  onBorrar,
  abrirEn,
}: {
  prefs: MisPreferencias;
  onCambiar: Cambiar;
  onCerrar: () => void;
  // Marcas que ya compró (de sus compras y de lo que eligió): salen primero.
  marcasTuyas: string[];
  tienda?: string;
  onCambiarTienda: () => void;
  sugerencia?: { marca: string; veces: number };
  onSugerencia: (si: boolean) => void;
  onBorrar: () => Promise<boolean>;
  abrirEn?: Seccion;
}) {
  const [abierta, setAbierta] = useState<Seccion | null>(abrirEn ?? null);
  // El mensaje de «¡Anotado!» de la sección que se acaba de tocar.
  const [gracias, setGracias] = useState<Seccion | null>(null);
  // La sección que se acaba de completar: su check cae una vez.
  const [recien, setRecien] = useState<Seccion | null>(null);
  const [borrando, setBorrando] = useState<"no" | "confirmar" | "error">("no");
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    caja.current?.scrollTo({ top: 0 });
  }, []);
  useEffect(() => {
    if (!gracias) return;
    const t = setTimeout(() => setGracias(null), 4200);
    return () => clearTimeout(t);
  }, [gracias]);

  const contestadas = SECCIONES.filter((s) => estadoDe(prefs, s.id) === "contestada").length;

  // Cada cambio se guarda al instante y dice «anotado» en su sección.
  const cambiarEn = (s: Seccion) => (f: (p: MisPreferencias) => MisPreferencias) => {
    if (estadoDe(prefs, s) !== "contestada") setRecien(s);
    onCambiar((p) => cambiar(p, f, s));
    setGracias(s);
  };

  return (
    <div
      ref={caja}
      role="dialog"
      aria-label="Mis preferencias"
      style={{ position: "fixed", inset: 0, zIndex: 40, background: color.fondo, overflowY: "auto", fontFamily: fuente, color: color.tinta }}
    >
      <div className="sc-pref">
        <header style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button type="button" className="sc-boton sc-pref-volver" aria-label="Volver" onClick={onCerrar}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <span style={{ ...lapiz, fontSize: 14, fontWeight: 600 }}>Mis preferencias</span>
        </header>

        <h1 className="sc-pref-titulo">Conozcámonos un poquito</h1>
        <p className="sc-pref-intro">
          Listaza aprende de ti para hacerte la vida más fácil. Cuéntame cómo te gusta comprar y qué debo tener en
          cuenta, y lo uso cuando arme tus carritos. Contesta lo que quieras, cuando quieras.
        </p>

        {/* Cinco espacios, uno por pregunta. El check rojo cae en los que ya
            contestaste; los demás esperan, sin contador de deuda. */}
        <div className="sc-pref-avance" aria-label={`Me contaste ${contestadas} de 5`}>
          <span className="sc-pref-checks" aria-hidden>
            {SECCIONES.map((s) => (
              <span key={s.id} className="sc-pref-hueco">
                {estadoDe(prefs, s.id) === "contestada" && <MarcaCheck px={18} momento={recien === s.id ? "entra" : "quieta"} />}
              </span>
            ))}
          </span>
          <span style={{ ...lapiz, fontSize: 13.5 }}>
            {contestadas === 0
              ? "Empieza por donde quieras."
              : contestadas === 5
                ? "Ya te conozco un poco más. Cambia lo que quieras cuando quieras."
                : `Me contaste ${contestadas} de 5. Lo demás puede esperar.`}
          </span>
        </div>

        {sugerencia && (
          <SugerenciaMarca
            marca={sugerencia.marca}
            veces={sugerencia.veces}
            onResponder={(si) => {
              if (si) {
                setRecien(estadoDe(prefs, "marcas") === "contestada" ? null : "marcas");
                setGracias("marcas");
              }
              onSugerencia(si);
            }}
          />
        )}

        <div className="sc-pref-preguntas">
          {SECCIONES.map((s) => {
            const estado = estadoDe(prefs, s.id);
            const abiertaAqui = abierta === s.id;
            const dicho = resumen(prefs, s.id, tienda);
            return (
              <section key={s.id} className="sc-pref-pregunta" data-abierta={abiertaAqui || undefined}>
                <button
                  type="button"
                  className="sc-boton sc-pref-cabeza"
                  aria-expanded={abiertaAqui}
                  aria-controls={`pref-${s.id}`}
                  onClick={() => setAbierta(abiertaAqui ? null : s.id)}
                >
                  <span className="sc-pref-marca" aria-hidden>
                    {estado === "contestada" ? <MarcaCheck px={20} momento={recien === s.id ? "entra" : "quieta"} /> : <span className="sc-pref-punto" />}
                  </span>
                  <span style={{ minWidth: 0, display: "grid", gap: 3 }}>
                    <span className="sc-pref-h">{s.titulo}</span>
                    {dicho ? (
                      <span style={{ fontSize: 15, lineHeight: 1.35, color: color.tinta2 }}>{dicho}</span>
                    ) : (
                      <span style={{ ...lapiz, fontSize: 14 }}>
                        {estado === "saltada" ? "Lo dejaste para después." : s.pregunta}
                      </span>
                    )}
                  </span>
                  <span className="sc-pref-flecha" aria-hidden>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </span>
                  <span className="sc-solo-lector">{estado === "contestada" ? "Contestada" : estado === "saltada" ? "Para después" : "Sin contestar"}</span>
                </button>

                {abiertaAqui && (
                  <div id={`pref-${s.id}`} className="sc-pref-cuerpo sc-aparece">
                    {dicho && <p style={{ ...lapiz, fontSize: 14, margin: "0 0 14px" }}>{s.pregunta}</p>}
                    {s.id === "marcas" && <Marcas prefs={prefs} onCambiar={cambiarEn("marcas")} tuyas={marcasTuyas} />}
                    {s.id === "comer" && <Comer prefs={prefs} onCambiar={cambiarEn("comer")} />}
                    {s.id === "valoras" && <Valoras prefs={prefs} onCambiar={cambiarEn("valoras")} />}
                    {s.id === "hogar" && <Hogar prefs={prefs} onCambiar={cambiarEn("hogar")} />}
                    {s.id === "donde" && <Donde prefs={prefs} onCambiar={cambiarEn("donde")} tienda={tienda} onCambiarTienda={onCambiarTienda} />}

                    <div className="sc-pref-pie">
                      <span role="status" aria-live="polite" className="sc-pref-gracias">
                        {gracias === s.id && (
                          <span className="sc-aparece" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <MarcaCheck px={14} />
                            {GRACIAS[s.id]}
                          </span>
                        )}
                      </span>
                      <span style={{ display: "flex", gap: 8, marginLeft: "auto" }}>
                        {estado !== "contestada" && (
                          <Boton
                            variante="suave"
                            chico
                            onClick={() => {
                              onCambiar((p) => cambiar(p, (x) => ({ ...x, saltadas: [...new Set([...x.saltadas, s.id])] })));
                              setAbierta(null);
                            }}
                          >
                            Ahora no
                          </Boton>
                        )}
                        <Boton chico onClick={() => setAbierta(null)}>
                          Listo
                        </Boton>
                      </span>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <div style={{ marginTop: 34, display: "grid", gap: 10, justifyItems: "start" }}>
          {borrando === "no" ? (
            <button type="button" className="sc-boton sc-pref-borrar" onClick={() => setBorrando("confirmar")}>
              Borrar lo que me contaste
            </button>
          ) : (
            <div role="alertdialog" aria-label="Borrar lo que me contaste" className="sc-pref-confirmar">
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.4 }}>
                {borrando === "error"
                  ? "No pude borrarlo de tu cuenta. Revisa tu conexión e inténtalo otra vez."
                  : "Se borra todo lo de esta página. Tus listas y tus compras se quedan como están."}
              </p>
              <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Boton
                  chico
                  style={{ color: color.ladrillo, borderColor: color.ladrillo }}
                  onClick={async () => {
                    const ok = await onBorrar();
                    setBorrando(ok ? "no" : "error");
                    if (ok) setAbierta(null);
                  }}
                >
                  Sí, borrar
                </Boton>
                <Boton variante="suave" chico onClick={() => setBorrando("no")}>
                  No, volver
                </Boton>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Lo que notamos sin preguntar ---------------------------------------------
// Se usa aquí y en Mi lista, justo después de elegir.

export function SugerenciaMarca({
  marca,
  veces,
  onResponder,
  enLista,
}: {
  marca: string;
  veces: number;
  onResponder: (si: boolean) => void;
  enLista?: boolean;
}) {
  return (
    <div className={`sc-pref-nota sc-aparece${enLista ? " sc-pref-nota-lista" : ""}`} role="note">
      <p style={{ margin: 0, fontSize: enLista ? 15 : 16, lineHeight: 1.35 }}>
        Elegiste <b>{marca}</b> {veces} veces. ¿Es tu marca? Si me dices que sí, la pongo primero la próxima vez.
      </p>
      <span style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <Boton chico onClick={() => onResponder(true)}>
          Sí, es mi marca
        </Boton>
        <Boton variante="suave" chico onClick={() => onResponder(false)}>
          No, gracias
        </Boton>
      </span>
    </div>
  );
}

// --- Las cinco preguntas --------------------------------------------------------

function Ficha({
  activa,
  tono = "tinta",
  onClick,
  children,
  etiqueta,
}: {
  activa: boolean;
  tono?: "tinta" | "evitar";
  onClick: () => void;
  children: React.ReactNode;
  etiqueta?: string;
}) {
  return (
    <button
      type="button"
      className="sc-boton sc-pref-ficha"
      data-tono={activa ? tono : undefined}
      aria-pressed={activa}
      aria-label={etiqueta}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Explica({ children }: { children: React.ReactNode }) {
  return <p style={{ ...lapiz, fontSize: 13.5, margin: "14px 0 0" }}>{children}</p>;
}

type Categoria = { id: string; nombre: string; marcas: string[]; soloConMascotas?: boolean };

function Marcas({ prefs, onCambiar, tuyas }: { prefs: MisPreferencias; onCambiar: Cambiar; tuyas: string[] }) {
  const conMascotas = (prefs.hogar?.mascotas ?? []).some((m) => m !== "ninguna");
  const categorias: Categoria[] = useMemo(
    () => [
      ...(tuyas.length ? [{ id: "tuyas", nombre: "De tus compras", marcas: tuyas.slice(0, 16) }] : []),
      ...(datosMarcas.categorias as Categoria[]).filter((c) => !c.soloConMascotas || conMascotas),
    ],
    [tuyas, conMascotas]
  );
  const [modo, setModo] = useState<"favorita" | "evitar">("favorita");
  const [cat, setCat] = useState(categorias[0]?.id);
  const [busca, setBusca] = useState("");

  const todas = useMemo(() => {
    const vistas: string[] = [];
    for (const c of categorias) for (const m of c.marcas) if (!vistas.some((v) => mismaMarca(v, m))) vistas.push(m);
    return vistas;
  }, [categorias]);
  const q = busca.trim();
  const sinTilde = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const halladas = q ? todas.filter((m) => sinTilde(m).includes(sinTilde(q))) : [];
  const nueva = q && !todas.some((m) => mismaMarca(m, q)) && ![...prefs.marcas.favoritas, ...prefs.marcas.evitar].some((m) => mismaMarca(m, q));
  const visibles = q ? halladas : (categorias.find((c) => c.id === cat)?.marcas ?? []);

  const tocar = (m: string) => {
    const ahora = comoEs(prefs, m);
    onCambiar((p) => marcarMarca(p, m, ahora === modo ? null : modo));
  };
  const elegidas = [...prefs.marcas.favoritas.map((m) => ({ m, como: "favorita" as const })), ...prefs.marcas.evitar.map((m) => ({ m, como: "evitar" as const }))];

  return (
    <div>
      <div role="radiogroup" aria-label="Qué marcas estás marcando" className="sc-pref-modo">
        {(
          [
            ["favorita", "Me gustan"],
            ["evitar", "Prefiero evitarlas"],
          ] as const
        ).map(([id, texto]) => (
          <button key={id} type="button" role="radio" aria-checked={modo === id} className="sc-boton" data-activo={modo === id || undefined} onClick={() => setModo(id)}>
            {texto}
          </button>
        ))}
      </div>

      <label className="sc-pref-buscar">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <circle cx="11" cy="11" r="6.5" />
          <path d="M16 16l4.5 4.5" />
        </svg>
        <span className="sc-solo-lector">Buscar una marca</span>
        <input
          className="sc-campo"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Busca una marca"
          enterKeyHint="done"
          onKeyDown={(e) => {
            if (e.key === "Enter" && q) {
              tocar(halladas[0] ?? q);
              setBusca("");
            }
          }}
        />
      </label>

      {!q && (
        <div className="sc-pref-gondolas sc-scroll" role="tablist" aria-label="Góndolas">
          {categorias.map((c) => (
            <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} className="sc-boton" data-activo={cat === c.id || undefined} onClick={() => setCat(c.id)}>
              {c.nombre}
            </button>
          ))}
        </div>
      )}

      <div className="sc-pref-fichas">
        {visibles.map((m) => {
          const como = comoEs(prefs, m);
          return (
            <Ficha
              key={m}
              activa={!!como}
              tono={como === "evitar" ? "evitar" : "tinta"}
              etiqueta={`${m}${como === "favorita" ? ", te gusta" : como === "evitar" ? ", la evitas" : ""}`}
              onClick={() => tocar(m)}
            >
              {m}
            </Ficha>
          );
        })}
        {nueva && (
          <Ficha
            activa={false}
            onClick={() => {
              tocar(q);
              setBusca("");
            }}
          >
            Agregar «{q}»
          </Ficha>
        )}
        {q && !nueva && halladas.length === 0 && <span style={{ ...lapiz, fontSize: 14 }}>Esa ya está en tus marcas.</span>}
      </div>

      {elegidas.length > 0 && (
        <div style={{ marginTop: 16, display: "grid", gap: 8 }}>
          {(["favorita", "evitar"] as const).map((como) => {
            const xs = elegidas.filter((e) => e.como === como);
            if (!xs.length) return null;
            return (
              <div key={como} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                <span style={{ ...lapiz, fontSize: 13.5, marginRight: 2 }}>{como === "favorita" ? "Te gustan:" : "Evitas:"}</span>
                {xs.map(({ m }) => (
                  <button key={m} type="button" className="sc-boton sc-pref-quitar" aria-label={`Quitar ${m}`} onClick={() => onCambiar((p) => marcarMarca(p, m, null))}>
                    <span style={{ textDecoration: como === "evitar" ? "line-through" : undefined }}>{m}</span>
                    <span aria-hidden>×</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}

      <Explica>Cuando haya varias opciones, tus marcas salen primero y las que evitas, al final.</Explica>
    </div>
  );
}

function Comer({ prefs, onCambiar }: { prefs: MisPreferencias; onCambiar: Cambiar }) {
  const poner = (d: Dieta, n: "no" | "prefiero" | "necesito") =>
    onCambiar((p) => {
      const comer = { ...p.comer };
      if (n === "no") delete comer[d];
      else comer[d] = n;
      return { ...p, comer };
    });
  return (
    <div>
      <dl className="sc-pref-leyenda">
        <div>
          <dt>Me gusta</dt>
          <dd>Te lo muestro primero, pero igual ves lo demás.</dd>
        </div>
        <div>
          <dt data-necesito>Lo necesito</dt>
          <dd>Por salud o porque en casa no se come. Saco lo que no sirve: con «Sin lactosa», nada de leche ni queso normales.</dd>
        </div>
      </dl>
      <ul className="sc-pref-dietas">
        {DIETAS.map((d) => {
          const actual = prefs.comer[d.id] ?? "no";
          const opciones: ["no" | "prefiero" | "necesito", string][] = [
            ["no", "No"],
            ["prefiero", "Me gusta"],
            ...(d.necesitable ? ([["necesito", "Lo necesito"]] as ["necesito", string][]) : []),
          ];
          return (
            <li key={d.id}>
              <span style={{ fontSize: 16, fontWeight: actual === "no" ? 500 : 700 }}>{d.texto}</span>
              <span role="radiogroup" aria-label={d.texto} className="sc-pref-segmento">
                {opciones.map(([n, texto]) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={actual === n}
                    data-activo={actual === n || undefined}
                    data-necesito={n === "necesito" || undefined}
                    className="sc-boton"
                    onClick={() => poner(d.id, n)}
                  >
                    {texto}
                  </button>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      <p style={{ ...lapiz, fontSize: 13.5, margin: "14px 0 0" }}>
        Me guío por el nombre del producto, así que igual revisa la etiqueta.
      </p>
    </div>
  );
}

function Valoras({ prefs, onCambiar }: { prefs: MisPreferencias; onCambiar: Cambiar }) {
  const tocar = (v: Valor) =>
    onCambiar((p) => ({ ...p, valoras: p.valoras.includes(v) ? p.valoras.filter((x) => x !== v) : [...p.valoras, v] }));
  return (
    <div>
      <div className="sc-pref-fichas">
        {VALORES.map((v) => (
          <Ficha key={v.id} activa={prefs.valoras.includes(v.id)} onClick={() => tocar(v.id)}>
            {v.texto}
          </Ficha>
        ))}
      </div>
      <p style={{ fontSize: 16, fontWeight: 700, margin: "22px 0 10px", lineHeight: 1.3 }}>
        Si encuentro un producto parecido pero más barato, ¿te lo recomiendo?
      </p>
      <div className="sc-pref-fichas">
        <Ficha activa={prefs.parecidos === "si"} onClick={() => onCambiar((p) => ({ ...p, parecidos: p.parecidos === "si" ? undefined : "si" }))}>
          Sí, avísame
        </Ficha>
        <Ficha activa={prefs.parecidos === "no"} onClick={() => onCambiar((p) => ({ ...p, parecidos: p.parecidos === "no" ? undefined : "no" }))}>
          No hace falta
        </Ficha>
      </div>
      <Explica>
        «Ahorrar» ordena tus opciones por el precio del kilo o del litro, y «Mis marcas de siempre» pone primero las
        tuyas. Lo demás todavía no cambia tus opciones: me ayuda a saber qué mejorar.
      </Explica>
    </div>
  );
}

function Contador({ etiqueta, valor, onCambio }: { etiqueta: string; valor?: number; onCambio: (v: number) => void }) {
  const v = valor ?? 0;
  return (
    <div className="sc-pref-contador">
      <span style={{ fontSize: 16, fontWeight: 500 }}>{etiqueta}</span>
      <span className="sc-pref-mas-menos">
        <button type="button" className="sc-boton" aria-label={`Menos ${etiqueta.toLowerCase()}`} disabled={v <= 0} onClick={() => onCambio(Math.max(0, v - 1))}>
          −
        </button>
        <span aria-live="polite" style={{ ...plata, minWidth: 28, textAlign: "center", fontSize: 17, color: valor == null ? color.lapiz2 : color.tinta }}>
          {valor == null ? "–" : v}
        </span>
        <button type="button" className="sc-boton" aria-label={`Más ${etiqueta.toLowerCase()}`} disabled={v >= 20} onClick={() => onCambio(Math.min(20, v + 1))}>
          +
        </button>
      </span>
    </div>
  );
}

function Hogar({ prefs, onCambiar }: { prefs: MisPreferencias; onCambiar: Cambiar }) {
  const h = prefs.hogar ?? {};
  const total = (h.adultos ?? 0) + (h.ninos ?? 0);
  const mascotas = h.mascotas ?? [];
  const tocarMascota = (m: Mascota) =>
    onCambiar((p) => {
      const ya = p.hogar?.mascotas ?? [];
      const sigue = m === "ninguna" ? (ya.includes("ninguna") ? [] : ["ninguna" as const]) : ya.includes(m) ? ya.filter((x) => x !== m) : [...ya.filter((x) => x !== "ninguna"), m];
      return { ...p, hogar: { ...p.hogar, mascotas: sigue } };
    });
  return (
    <div>
      <Contador etiqueta="Adultos" valor={h.adultos} onCambio={(v) => onCambiar((p) => ({ ...p, hogar: { ...p.hogar, adultos: v } }))} />
      <Contador etiqueta="Niños" valor={h.ninos} onCambio={(v) => onCambiar((p) => ({ ...p, hogar: { ...p.hogar, ninos: v } }))} />
      <p style={{ fontSize: 15, margin: "12px 0 0", minHeight: 21 }}>
        {total > 0 ? `Compras para ${plural(total, "persona", "personas")}.` : ""}
      </p>
      <p style={{ fontSize: 16, fontWeight: 700, margin: "18px 0 10px" }}>¿Tienes mascotas?</p>
      <div className="sc-pref-fichas">
        {(
          [
            ["perro", "Perro"],
            ["gato", "Gato"],
            ["otra", "Otra"],
            ["ninguna", "No tengo"],
          ] as [Mascota, string][]
        ).map(([m, texto]) => (
          <Ficha key={m} activa={mascotas.includes(m)} onClick={() => tocarMascota(m)}>
            {texto}
          </Ficha>
        ))}
      </div>
      <Explica>
        En la semana, un niño cuenta como media porción. Si tienes mascota, en tus marcas aparecen también las suyas.
      </Explica>
    </div>
  );
}

function Donde({
  prefs,
  onCambiar,
  tienda,
  onCambiarTienda,
}: {
  prefs: MisPreferencias;
  onCambiar: Cambiar;
  tienda?: string;
  onCambiarTienda: () => void;
}) {
  const d = prefs.donde ?? {};
  const poner = (x: Partial<NonNullable<MisPreferencias["donde"]>>) => onCambiar((p) => ({ ...p, donde: { ...p.donde, ...x } }));
  const fila: CSSProperties = { display: "flex", alignItems: "center", gap: 12, justifyContent: "space-between" };
  return (
    <div>
      <div style={fila}>
        <span style={{ display: "grid", gap: 2 }}>
          <span style={{ ...lapiz, fontSize: 13.5 }}>Tu supermercado</span>
          <span style={{ fontSize: 17, fontWeight: 700 }}>{tienda ?? "Todavía no lo eliges"}</span>
        </span>
        <Boton chico onClick={onCambiarTienda}>
          {tienda ? "Cambiar" : "Elegir"}
        </Boton>
      </div>
      <p style={{ fontSize: 16, fontWeight: 700, margin: "20px 0 10px" }}>¿Siempre en el mismo o comparas?</p>
      <div className="sc-pref-fichas">
        <Ficha activa={d.modo === "uno"} onClick={() => poner({ modo: d.modo === "uno" ? undefined : "uno" })}>
          Siempre en el mismo
        </Ficha>
        <Ficha activa={d.modo === "comparar"} onClick={() => poner({ modo: d.modo === "comparar" ? undefined : "comparar" })}>
          Comparo entre varios
        </Ficha>
      </div>
      <p style={{ fontSize: 16, fontWeight: 700, margin: "20px 0 10px" }}>¿Cómo recibes la compra?</p>
      <div className="sc-pref-fichas">
        {(
          [
            ["delivery", "Delivery"],
            ["recojo", "Recojo en tienda"],
            ["da-igual", "Me da igual"],
          ] as const
        ).map(([id, texto]) => (
          <Ficha key={id} activa={d.entrega === id} onClick={() => poner({ entrega: d.entrega === id ? undefined : id })}>
            {texto}
          </Ficha>
        ))}
      </div>
      <Explica>
        Si siempre compras en el mismo, no te ofrezco otro supermercado en Mi lista. Si recoges en tienda, comparo sin
        el envío. El horario lo eliges en la web del supermercado.
      </Explica>
    </div>
  );
}
