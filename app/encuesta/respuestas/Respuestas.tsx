"use client";

// Las respuestas de la encuesta, para la PO (pedido del 2026-12-06): un resumen
// por pregunta y las respuestas abiertas como tarjetas. Solo se ven con su
// cuenta: la función ver_encuestas de Supabase decide, no esta pantalla.
// No está en ningún menú.

import { useEffect, useState, type CSSProperties } from "react";
import Boton from "@/app/ui/Boton";
import { color, fuente, lapiz, radio, rotulo } from "@/app/ui/sistema";
import { entrarConGoogle, leerEncuestas, type LecturaEncuestas } from "@/lib/cuenta";
import { resumir, type ResumenEncuesta, type ResumenPregunta } from "@/lib/encuesta";

const s = {
  main: { maxWidth: 720, margin: "0 auto", padding: "28px 18px calc(48px + var(--abajo, 0px))", fontFamily: fuente } as CSSProperties,
  h1: { fontSize: 34, lineHeight: 1.02, fontWeight: 800, letterSpacing: "-0.035em", margin: 0, color: color.tinta } as CSSProperties,
  bloque: { background: color.papel, border: `1px solid ${color.renglon}`, borderRadius: radio.fila, padding: "16px 16px 18px", marginTop: 12 } as CSSProperties,
  pregunta: { fontSize: 17, fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.01em", color: color.tinta, margin: 0 } as CSSProperties,
  cuantas: { ...lapiz, fontSize: 13, margin: "4px 0 0" } as CSSProperties,
  num: { fontVariantNumeric: "tabular-nums", fontWeight: 700, color: color.tinta, fontSize: 15 } as CSSProperties,
};

// La hora de Lima, aunque la PO abra la página de viaje.
const fecha = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

const coma = (n: number) => n.toFixed(1).replace(".", ",");

export default function Respuestas() {
  const [lectura, setLectura] = useState<LecturaEncuestas | null>(null);
  useEffect(() => {
    void leerEncuestas().then(setLectura);
  }, []);

  if (!lectura) return <Aviso titulo="Respuestas." texto="Buscando las respuestas…" />;
  if (lectura.estado === "sin-cuenta") return <Aviso titulo="Esta página no es pública." texto="Aquí no hay nada que ver." />;
  if (lectura.estado === "no-autorizada")
    return <Aviso titulo="Esta página no es pública." texto="Con esta cuenta no se pueden ver las respuestas." />;
  if (lectura.estado === "error")
    return <Aviso titulo="No cargaron las respuestas." texto="Supabase no contestó. Recarga la página en un rato." />;
  if (lectura.estado === "fuera")
    return (
      <Aviso titulo="Respuestas." texto="Entra con tu cuenta de Google para verlas.">
        <div style={{ marginTop: 18 }}>
          <Boton variante="lleno" onClick={() => void entrarConGoogle("/encuesta/respuestas")}>
            Entrar con Google
          </Boton>
        </div>
      </Aviso>
    );

  return lectura.estado === "listo" ? <Tablero r={resumir(lectura.filas)} /> : null;
}

function Aviso({ titulo, texto, children }: { titulo: string; texto: string; children?: React.ReactNode }) {
  return (
    <main style={s.main}>
      <h1 style={s.h1}>{titulo}</h1>
      <p style={{ ...lapiz, fontSize: 16, margin: "10px 0 0" }}>{texto}</p>
      {children}
    </main>
  );
}

function Tablero({ r }: { r: ResumenEncuesta }) {
  const cerradas = r.preguntas.filter((p) => p.tipo !== "larga");
  const abiertas = r.preguntas.filter((p): p is Extract<ResumenPregunta, { tipo: "larga" }> => p.tipo === "larga");

  return (
    <main style={s.main}>
      <h1 style={s.h1}>Respuestas.</h1>
      <p style={{ ...lapiz, fontSize: 16, margin: "10px 0 0" }}>
        {r.total === 0
          ? "Todavía no llega ninguna. Cuando alguien mande la encuesta, aparece aquí."
          : `${r.total} ${r.total === 1 ? "respuesta" : "respuestas"} · la última, ${fecha(r.ultima!)}`}
      </p>

      {r.total > 0 && (
        <>
          {cerradas.map((p) => (
            <section key={p.id} style={s.bloque} aria-labelledby={`t-${p.id}`}>
              <p id={`t-${p.id}`} style={s.pregunta}>{p.texto}</p>
              <p style={s.cuantas}>
                {p.contestaron} de {r.total} contestaron
                {p.tipo === "escala" && p.promedio != null && <> · promedio <strong style={{ color: color.tinta }}>{coma(p.promedio)}</strong> de 7</>}
              </p>
              {p.tipo === "escala" ? <Escala conteo={p.conteo} /> : <Barras conteo={p.conteo} />}
            </section>
          ))}
          <Abiertas preguntas={abiertas} />
        </>
      )}
    </main>
  );
}

// Una barra por respuesta, con su número al lado: nada se lee solo por el largo.
function Barras({ conteo }: { conteo: [string, number][] }) {
  const max = Math.max(1, ...conteo.map(([, n]) => n));
  if (conteo.length === 0) return <p style={{ ...lapiz, fontSize: 14, margin: "10px 0 0" }}>Nadie la contestó.</p>;
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 10 }}>
      {conteo.map(([texto, n]) => (
        <li key={texto}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
            <span style={{ fontSize: 15, fontWeight: 500, color: color.tinta, lineHeight: 1.3 }}>{texto}</span>
            <span style={s.num}>{n}</span>
          </div>
          <div style={{ height: 8, borderRadius: 99, background: color.papel2, marginTop: 5, overflow: "hidden" }} aria-hidden>
            <div style={{ width: `${(n / max) * 100}%`, height: "100%", borderRadius: 99, background: n === max && n > 0 ? color.papaya : color.tinta }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Del 1 al 7: siete columnas con su cantidad encima.
function Escala({ conteo }: { conteo: number[] }) {
  const max = Math.max(1, ...conteo);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginTop: 14, alignItems: "end" }}>
      {conteo.map((n, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }} aria-label={`${i + 1}: ${n}`}>
          <span style={{ ...s.num, fontSize: 13, color: n ? color.tinta : color.lapiz2 }}>{n}</span>
          <div style={{ width: "100%", height: 72, display: "flex", alignItems: "flex-end" }} aria-hidden>
            <div
              style={{
                width: "100%",
                height: n ? `${Math.max(8, (n / max) * 100)}%` : 3,
                borderRadius: 8,
                background: n === 0 ? color.renglon : n === max ? color.papaya : color.tinta,
              }}
            />
          </div>
          <span style={{ ...rotulo, fontSize: 13 }}>{i + 1}</span>
        </div>
      ))}
    </div>
  );
}

// Las respuestas abiertas, una pestaña por pregunta y cada respuesta en su
// tarjeta, la más nueva primero. Se leen enteras, sin recortar.
function Abiertas({ preguntas }: { preguntas: Extract<ResumenPregunta, { tipo: "larga" }>[] }) {
  const [activa, setActiva] = useState(preguntas[0]?.id);
  const p = preguntas.find((x) => x.id === activa) ?? preguntas[0];
  if (!p) return null;
  const corto: Record<string, string> = { util: "Lo más útil", confuso: "Lo que confundió", recomendar: "Cómo la recomendarían" };

  return (
    <section style={{ marginTop: 32 }} aria-labelledby="t-abiertas">
      <h2 id="t-abiertas" style={{ ...s.h1, fontSize: 26 }}>Lo que escribieron.</h2>
      <div role="tablist" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        {preguntas.map((x) => {
          const sel = x.id === p.id;
          return (
            <button
              key={x.id}
              role="tab"
              aria-selected={sel}
              onClick={() => setActiva(x.id)}
              style={{
                minHeight: 40,
                padding: "8px 14px",
                borderRadius: radio.boton,
                border: `1.5px solid ${sel ? color.tinta : color.renglon}`,
                background: sel ? color.tinta : color.papel,
                color: sel ? "#fff" : color.tinta,
                fontFamily: fuente,
                fontSize: 14,
                fontWeight: sel ? 700 : 500,
                cursor: "pointer",
              }}
            >
              {corto[x.id] ?? x.texto} <span style={{ fontVariantNumeric: "tabular-nums", opacity: 0.7 }}>{x.contestaron}</span>
            </button>
          );
        })}
      </div>
      <p style={{ ...lapiz, fontSize: 14, margin: "12px 0 0" }}>{p.texto}</p>
      {p.textos.length === 0 ? (
        <p style={{ ...lapiz, fontSize: 15, margin: "12px 0 0" }}>Nadie escribió aquí todavía.</p>
      ) : (
        <div role="tabpanel" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 10, marginTop: 10 }}>
          {p.textos.map((t, i) => (
            <article key={i} style={{ ...s.bloque, marginTop: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ fontSize: 17, fontWeight: 500, lineHeight: 1.35, color: color.tinta, margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>«{t.texto}»</p>
              <p style={{ ...lapiz, fontSize: 13, margin: "auto 0 0" }}>{fecha(t.creada)}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
