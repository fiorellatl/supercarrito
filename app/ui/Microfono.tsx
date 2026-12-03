"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { color, fuente, lapiz, radio } from "@/app/ui/sistema";
import Boton from "@/app/ui/Boton";

// El micrófono de Listaza. Una sola pieza para la lista y para las recetas.
//
// Solo CAPTURA y TRANSCRIBE: lo hace el propio navegador (Web Speech API).
// Qué significa lo dicho lo decide `lib/voz.ts`; qué se hace con eso, quien lo
// usa. Decisión de la PO (2026-12-03): sin servicio pago; donde el navegador no
// escucha (Firefox, el navegador de WhatsApp o Instagram), se dicta con el
// micrófono del teclado y todo sigue igual.
//
// PRIVACIDAD: se escucha solo después de un toque, se corta al terminar la
// frase, al cerrar o al salir de la pestaña, y no se guarda audio. Lo dice la
// pantalla mientras escucha.

export type EstadoVoz = "inactivo" | "escuchando" | "procesando" | "error" | "denegado" | "nosoportado";

type Reconocedor = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function constructor(): (new () => Reconocedor) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => Reconocedor) | undefined;
}

export function hayVoz(): boolean {
  return !!constructor();
}

// Quién convierte la voz en texto, para decirlo con nombre.
function quienTranscribe(): string {
  if (typeof navigator === "undefined") return "tu navegador";
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return "Microsoft, a través de tu navegador";
  if (/Chrome|CriOS|Android/.test(ua)) return "Google, a través de tu navegador";
  if (/Safari/.test(ua)) return "Apple, a través de tu navegador";
  return "tu navegador";
}

export function useDictado() {
  const [estado, setEstado] = useState<EstadoVoz>("inactivo");
  const [texto, setTexto] = useState("");
  const [mensaje, setMensaje] = useState("");
  const rec = useRef<Reconocedor | null>(null);
  const ultimo = useRef("");
  const cortado = useRef<"cancelar" | "error" | null>(null);
  const idioma = useRef("es-PE");

  const cancelar = useCallback(() => {
    cortado.current = "cancelar";
    rec.current?.abort();
    rec.current = null;
    setEstado("inactivo");
    setTexto("");
  }, []);

  // Nunca se queda escuchando en segundo plano.
  useEffect(() => {
    const alOcultar = () => document.hidden && rec.current && cancelar();
    document.addEventListener("visibilitychange", alOcultar);
    return () => {
      document.removeEventListener("visibilitychange", alOcultar);
      rec.current?.abort();
    };
  }, [cancelar]);

  const empezar = useCallback((alTerminar: (t: string) => void) => {
    const C = constructor();
    if (!C) {
      setEstado("nosoportado");
      return;
    }
    rec.current?.abort();
    const r = new C();
    r.lang = idioma.current;
    r.interimResults = true;
    // En Android el modo continuo repite frases: allí se corta en la pausa.
    r.continuous = !/Android/i.test(navigator.userAgent);
    r.maxAlternatives = 1;
    ultimo.current = "";
    cortado.current = null;
    setTexto("");
    setMensaje("");

    r.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      ultimo.current = t.replace(/\s+/g, " ").trim();
      setTexto(ultimo.current);
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      cortado.current = "error";
      if (e.error === "language-not-supported" && idioma.current !== "es-ES") {
        idioma.current = "es-ES";
        cortado.current = null;
        setTimeout(() => empezar(alTerminar), 0);
        return;
      }
      if (e.error === "not-allowed") {
        setEstado("denegado");
        setMensaje("No me diste permiso para el micrófono.");
      } else if (e.error === "service-not-allowed") {
        setEstado("nosoportado");
        setMensaje("Aquí no puedo usar el micrófono.");
      } else if (e.error === "no-speech") {
        setEstado("error");
        setMensaje("No te escuché. ¿Probamos otra vez?");
      } else if (e.error === "network") {
        setEstado("error");
        setMensaje("Sin conexión no puedo escucharte.");
      } else if (e.error === "audio-capture") {
        setEstado("error");
        setMensaje("No encuentro un micrófono.");
      } else {
        setEstado("error");
        setMensaje("Algo falló al escucharte.");
      }
    };
    r.onend = () => {
      rec.current = null;
      if (cortado.current) return;
      const t = ultimo.current;
      if (!t) {
        setEstado("error");
        setMensaje("No te escuché. ¿Probamos otra vez?");
        return;
      }
      setEstado("procesando");
      alTerminar(t);
      setEstado("inactivo");
    };
    rec.current = r;
    try {
      r.start();
      setEstado("escuchando");
    } catch {
      setEstado("error");
      setMensaje("No pude abrir el micrófono.");
    }
  }, []);

  // «Listo»: deja de escuchar y entrega lo oído.
  const terminar = useCallback(() => {
    if (!rec.current) return;
    setEstado("procesando");
    rec.current.stop();
  }, []);

  const reiniciar = useCallback(() => {
    setEstado("inactivo");
    setMensaje("");
    setTexto("");
  }, []);

  return { estado, texto, mensaje, empezar, terminar, cancelar, reiniciar };
}

// --- El botón -----------------------------------------------------------------

export function IconoMicrofono({ tam = 20 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function BotonMicrofono({
  escuchando,
  onClick,
  etiqueta = "Dictar con la voz",
}: {
  escuchando?: boolean;
  onClick: () => void;
  etiqueta?: string;
}) {
  return (
    <button
      type="button"
      aria-label={escuchando ? "Dejar de escuchar" : etiqueta}
      aria-pressed={!!escuchando}
      onClick={onClick}
      className={`sc-boton${escuchando ? " sc-escucha" : ""}`}
      style={{
        flex: "0 0 auto",
        width: 44,
        height: 44,
        borderRadius: 999,
        border: 0,
        display: "grid",
        placeItems: "center",
        background: escuchando ? color.papaya : color.tinta,
        color: "#fff",
        cursor: "pointer",
      }}
    >
      <IconoMicrofono />
    </button>
  );
}

// --- Escuchando ----------------------------------------------------------------
// Lo que se ve mientras el micrófono está abierto, y si algo falla. Va pegado al
// campo que lo abrió: la familia no cambia de pantalla para hablar.

export function Escucha({
  estado,
  texto,
  mensaje,
  ejemplo,
  onListo,
  onCancelar,
  onOtraVez,
  onEscribir,
}: {
  estado: EstadoVoz;
  texto: string;
  mensaje: string;
  ejemplo: string;
  onListo: () => void;
  onCancelar: () => void;
  onOtraVez: () => void;
  onEscribir: () => void;
}) {
  if (estado === "inactivo") return null;
  const escuchando = estado === "escuchando" || estado === "procesando";
  return (
    <div
      role="status"
      aria-live="polite"
      className="sc-aparece"
      style={{
        marginTop: 10,
        padding: "14px 16px",
        borderRadius: radio.fila,
        border: `1.5px solid ${escuchando ? color.tinta : color.renglon}`,
        background: color.papel,
        fontFamily: fuente,
      }}
    >
      {escuchando ? (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              className="sc-escucha"
              aria-hidden="true"
              style={{ width: 10, height: 10, borderRadius: 99, background: color.papaya, flex: "0 0 auto" }}
            />
            <span style={{ fontWeight: 700, fontSize: 14, color: color.tinta }}>
              {estado === "procesando" ? "Entendiendo…" : "Te escucho…"}
            </span>
          </div>
          <p
            style={{
              margin: "8px 0 12px",
              minHeight: 46,
              fontSize: 19,
              fontWeight: 600,
              lineHeight: 1.25,
              letterSpacing: "-0.02em",
              color: texto ? color.tinta : color.lapiz2,
            }}
          >
            {texto ? `«${texto}»` : ejemplo}
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <Boton variante="lleno" chico onClick={onListo} disabled={estado === "procesando"} style={{ flex: 1 }}>
              Listo
            </Boton>
            <Boton variante="fantasma" chico onClick={onCancelar}>
              Cancelar
            </Boton>
          </div>
          <p style={{ ...lapiz, fontSize: 11.5, margin: "10px 0 0", color: color.lapiz2 }}>
            Tu voz la pasa a texto {quienTranscribe()}. Listaza no guarda audio.
          </p>
        </>
      ) : (
        <>
          <p style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 700, color: color.tinta }}>
            {estado === "nosoportado" && !mensaje ? "Aquí no puedo escucharte." : mensaje}
          </p>
          <p style={{ ...lapiz, margin: "0 0 12px" }}>
            {estado === "denegado"
              ? "Para dictar, permite el micrófono en el candado junto a la dirección de la página. O escríbelo."
              : estado === "nosoportado"
                ? "Toca el micrófono de tu teclado y dicta ahí. Lo entiendo igual."
                : "Puedes intentarlo de nuevo o escribirlo."}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {estado === "error" && (
              <Boton variante="lleno" chico onClick={onOtraVez}>
                Otra vez
              </Boton>
            )}
            <Boton variante={estado === "error" ? "fantasma" : "lleno"} chico onClick={onEscribir}>
              Escribirlo
            </Boton>
            <Boton variante="suave" chico onClick={onCancelar}>
              Cerrar
            </Boton>
          </div>
        </>
      )}
    </div>
  );
}
