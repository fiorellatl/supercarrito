"use client";

// La encuesta corta (lib/encuesta.ts). Una columna, una pregunta debajo de la
// otra, nada que adivinar. Las respuestas van a Supabase por la función
// guardar_encuesta, que solo inserta: desde el navegador nadie las puede leer.

import { useState, type CSSProperties } from "react";
import Boton from "@/app/ui/Boton";
import { color, fuente, lapiz, radio } from "@/app/ui/sistema";
import { faltan, limpiar, PREGUNTAS, type Respuestas } from "@/lib/encuesta";

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE = process.env.NEXT_PUBLIC_SUPABASE_KEY;

type Estado = "llenando" | "mandando" | "listo" | "error";

const s = {
  main: { maxWidth: 560, margin: "0 auto", padding: "28px 18px calc(48px + var(--abajo))", fontFamily: fuente } as CSSProperties,
  h1: { fontSize: 30, lineHeight: 1.08, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 8px", color: color.tinta } as CSSProperties,
  bloque: { background: color.papel, border: `1px solid ${color.renglon}`, borderRadius: radio.fila, padding: "16px 16px 18px", marginTop: 12 } as CSSProperties,
  pregunta: { fontSize: 17, fontWeight: 600, lineHeight: 1.3, color: color.tinta, margin: 0 } as CSSProperties,
  opcion: (elegida: boolean): CSSProperties => ({
    display: "flex",
    alignItems: "center",
    gap: 10,
    width: "100%",
    minHeight: 48,
    padding: "10px 14px",
    marginTop: 8,
    borderRadius: 14,
    border: `1.5px solid ${elegida ? color.tinta : color.renglon}`,
    background: elegida ? color.papel2 : color.papel,
    fontFamily: fuente,
    fontSize: 16,
    fontWeight: elegida ? 600 : 500,
    color: color.tinta,
    textAlign: "left",
    cursor: "pointer",
  }),
  punto: (elegida: boolean): CSSProperties => ({
    width: 18,
    height: 18,
    flex: "none",
    borderRadius: 99,
    border: `2px solid ${color.tinta}`,
    boxShadow: elegida ? `inset 0 0 0 4px ${color.papel}` : "none",
    background: elegida ? color.tinta : "transparent",
  }),
  numero: (elegido: boolean): CSSProperties => ({
    flex: "1 1 0",
    minWidth: 0,
    height: 48,
    borderRadius: 12,
    border: `1.5px solid ${elegido ? color.tinta : color.renglon}`,
    background: elegido ? color.tinta : color.papel,
    color: elegido ? color.papel : color.tinta,
    fontFamily: fuente,
    fontSize: 18,
    fontWeight: 700,
    cursor: "pointer",
  }),
  campo: {
    width: "100%",
    marginTop: 10,
    padding: "12px 14px",
    borderRadius: 14,
    border: `1.5px solid ${color.renglon}`,
    background: color.papel,
    fontFamily: fuente,
    fontSize: 16,
    color: color.tinta,
    resize: "vertical",
    boxSizing: "border-box",
  } as CSSProperties,
  falta: { ...lapiz, fontSize: 14, color: color.rojo, fontWeight: 600, margin: "8px 0 0" } as CSSProperties,
};

export default function Formulario() {
  const [r, setR] = useState<Respuestas>({});
  const [estado, setEstado] = useState<Estado>("llenando");
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const poner = (id: string, v: string) => {
    setR((x) => ({ ...x, [id]: v }));
    setMarcadas((m) => m.filter((x) => x !== id));
  };

  async function mandar() {
    const pendientes = faltan(r);
    if (pendientes.length > 0) {
      setMarcadas(pendientes);
      document.getElementById(`p-${pendientes[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!URL_BASE || !CLAVE) return setEstado("error");
    setEstado("mandando");
    try {
      const res = await fetch(`${URL_BASE}/rest/v1/rpc/guardar_encuesta`, {
        method: "POST",
        headers: { apikey: CLAVE, "Content-Type": "application/json" },
        body: JSON.stringify({ p_respuestas: limpiar(r) }),
      });
      setEstado(res.ok ? "listo" : "error");
    } catch {
      setEstado("error");
    }
  }

  if (estado === "listo")
    return (
      <main style={s.main}>
        <h1 style={s.h1}>Gracias. Ya me llegó.</h1>
        <p style={{ ...lapiz, fontSize: 16 }}>Lo que me contaste me ayuda a arreglar lo que no se entiende. Puedes cerrar esta página.</p>
      </main>
    );

  return (
    <main style={s.main}>
      {/* Lo hace sola, sin nadie al lado: un solo link que dice qué hacer
          primero y deja volver. El botón no nombra la web (prueba del nombre). */}
      <h1 style={s.h1}>Prueba una web para hacer tu compra</h1>
      <section style={{ ...s.bloque, marginTop: 16 }} aria-label="Primero">
        <p style={s.pregunta}>Primero, arma tu compra de esta semana</p>
        <ol style={{ ...lapiz, fontSize: 16, margin: "8px 0 0", paddingLeft: 22, lineHeight: 1.5 }}>
          <li>Abre la web y pon tu lista como la tengas: escrita, pegada de WhatsApp o en foto.</li>
          <li>Síguela hasta abrir tu carrito en el supermercado. Pagar es opcional.</li>
          <li>Vuelve a esta pestaña y contesta abajo. Si te trabas en algún paso, igual contesta: eso es lo que más nos sirve.</li>
        </ol>
        <a href="/" target="_blank" rel="noopener" style={{ textDecoration: "none", display: "block", marginTop: 14 }}>
          <Boton variante="lleno" style={{ width: "100%" }}>Abrir la web</Boton>
        </a>
      </section>

      <h2 style={{ ...s.h1, fontSize: 24, marginTop: 32 }}>Después, cuéntame cómo te fue</h2>
      <p style={{ ...lapiz, fontSize: 16, margin: 0 }}>
        {PREGUNTAS.length} preguntas, 2 minutos. No hay respuestas buenas ni malas: si algo no se entendió, es culpa de la web.
      </p>

      {PREGUNTAS.map((p, i) => {
        const v = r[p.id] ?? "";
        const etiqueta = `${i + 1}. ${p.texto}`;
        return (
          <section key={p.id} id={`p-${p.id}`} style={s.bloque} aria-labelledby={`t-${p.id}`}>
            <p id={`t-${p.id}`} style={s.pregunta}>
              {etiqueta}
              {!p.obligatoria && <span style={{ ...lapiz, fontSize: 14 }}> (opcional)</span>}
            </p>
            {p.ayuda && <p style={{ ...lapiz, fontSize: 14, margin: "4px 0 0" }}>{p.ayuda}</p>}

            {p.tipo === "opciones" && (
              <div role="radiogroup" aria-labelledby={`t-${p.id}`}>
                {p.opciones!.map((o) => (
                  <button key={o} type="button" role="radio" aria-checked={v === o} onClick={() => poner(p.id, o)} style={s.opcion(v === o)}>
                    <span style={s.punto(v === o)} aria-hidden />
                    {o}
                  </button>
                ))}
              </div>
            )}

            {p.tipo === "escala" && (
              <div role="radiogroup" aria-labelledby={`t-${p.id}`} style={{ display: "flex", gap: 6, marginTop: 10 }}>
                {["1", "2", "3", "4", "5", "6", "7"].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={v === n} aria-label={n} onClick={() => poner(p.id, n)} style={s.numero(v === n)}>
                    {n}
                  </button>
                ))}
              </div>
            )}

            {p.tipo === "corta" && (
              <input id={`c-${p.id}`} aria-labelledby={`t-${p.id}`} value={v} onChange={(e) => poner(p.id, e.target.value)} style={s.campo} autoComplete="off" />
            )}

            {p.tipo === "larga" && (
              <textarea id={`c-${p.id}`} aria-labelledby={`t-${p.id}`} value={v} onChange={(e) => poner(p.id, e.target.value)} rows={3} style={s.campo} />
            )}

            {marcadas.includes(p.id) && <p style={s.falta}>Falta esta respuesta.</p>}
          </section>
        );
      })}

      {estado === "error" && (
        <p style={{ ...s.falta, fontSize: 15, marginTop: 16 }}>
          No se pudo mandar. Revisa tu conexión y vuelve a tocar «Mandar». Tus respuestas siguen aquí.
        </p>
      )}
      <div style={{ marginTop: 20 }}>
        <Boton variante="lleno" onClick={mandar} disabled={estado === "mandando"} style={{ width: "100%" }}>
          {estado === "mandando" ? "Mandando…" : "Mandar"}
        </Boton>
      </div>
    </main>
  );
}
