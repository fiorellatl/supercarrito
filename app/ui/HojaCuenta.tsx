"use client";

// Entrar a Listaza (opcional, decisión de la PO 2026-11-29). Una decisión a la
// vez: Google o correo → el código que llegó → listo. Sin contraseñas. «Ahora
// no» siempre está: la cuenta nunca es un muro entre la familia y su compra.

import { useState } from "react";
import Hoja from "@/app/ui/Hoja";
import Boton from "@/app/ui/Boton";
import { color, lapiz } from "@/app/ui/sistema";
import { correoDisponible, entrarConGoogle, googleDisponible, pedirCodigo, verificarCodigo } from "@/lib/cuenta";

const campo = {
  font: "inherit",
  fontSize: 17,
  padding: "13px 14px",
  borderRadius: 14,
  border: `2px solid ${color.tinta}`,
  background: color.blanco,
  width: "100%",
  boxSizing: "border-box" as const,
};

export default function HojaCuenta({
  titulo = "Entrar a Listaza",
  onCerrar,
  onEntrar,
}: {
  titulo?: string;
  onCerrar: () => void;
  onEntrar: () => void;
}) {
  const [paso, setPaso] = useState<"elegir" | "correo" | "codigo">("elegir");
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [esperando, setEsperando] = useState(false);

  async function intentar(f: () => Promise<string | null>, despues?: () => void) {
    setEsperando(true);
    setError(null);
    const e = await f();
    setEsperando(false);
    if (e) setError(e);
    else despues?.();
  }

  const aviso = error && (
    <p role="alert" style={{ ...lapiz, color: color.ladrillo, margin: 0 }}>
      {error}
    </p>
  );

  return (
    <Hoja
      titulo={paso === "codigo" ? "Revisa tu correo" : titulo}
      sub={
        paso === "codigo"
          ? `Te mandé un código de 6 números a ${correo.trim()}.`
          : "Para ver tus listas y recetas también en otro celular o computadora. Sin entrar, todo sigue guardado aquí."
      }
      onCerrar={onCerrar}
    >
      <div style={{ display: "grid", gap: 12, paddingBottom: 8 }}>
        {paso === "elegir" && (
          <>
            {googleDisponible && (
              <BotonGoogle disabled={esperando} onClick={() => void intentar(entrarConGoogle)} />
            )}
            {correoDisponible && (
              <Boton
                variante={googleDisponible ? "fantasma" : "lleno"}
                style={{ width: "100%" }}
                onClick={() => setPaso("correo")}
              >
                Entrar con mi correo
              </Boton>
            )}
            {aviso}
            <Boton variante="suave" style={{ width: "100%" }} onClick={onCerrar}>
              Ahora no
            </Boton>
            <a href="/privacidad" target="_blank" rel="noopener" style={{ ...lapiz, fontSize: 12.5, textAlign: "center", color: color.lapiz }}>
              Cómo cuidamos tus datos
            </a>
          </>
        )}

        {paso === "correo" && (
          <form
            style={{ display: "grid", gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              void intentar(() => pedirCodigo(correo), () => setPaso("codigo"));
            }}
          >
            <input
              autoFocus
              type="email"
              inputMode="email"
              autoComplete="email"
              aria-label="Tu correo"
              placeholder="tucorreo@gmail.com"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              className="sc-campo"
              style={campo}
            />
            {aviso}
            <Boton variante="lleno" disabled={!correo.trim() || esperando} style={{ width: "100%" }}>
              {esperando ? "Mandando…" : "Mándame el código"}
            </Boton>
            <Boton type="button" variante="suave" style={{ width: "100%" }} onClick={() => setPaso("elegir")}>
              Volver
            </Boton>
          </form>
        )}

        {paso === "codigo" && (
          <form
            style={{ display: "grid", gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              void intentar(() => verificarCodigo(correo, codigo), onEntrar);
            }}
          >
            <input
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Código de 6 números"
              placeholder="123456"
              maxLength={6}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
              className="sc-campo"
              style={{ ...campo, letterSpacing: 6, fontSize: 22, textAlign: "center" }}
            />
            {aviso}
            <Boton variante="lleno" disabled={codigo.length < 6 || esperando} style={{ width: "100%" }}>
              {esperando ? "Revisando…" : "Entrar"}
            </Boton>
            <Boton
              type="button"
              variante="suave"
              style={{ width: "100%" }}
              onClick={() => {
                setCodigo("");
                void intentar(() => pedirCodigo(correo));
              }}
            >
              No me llegó: mándalo otra vez
            </Boton>
          </form>
        )}
      </div>
    </Hoja>
  );
}

// El botón oficial de Google (pautas de marca de Google Identity): fondo
// blanco, borde gris, la «G» de cuatro colores y «Continuar con Google». Es el
// que la gente reconoce; uno negro sin la G parecía otro botón cualquiera.
function BotonGoogle({ disabled, onClick }: { disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        width: "100%",
        minHeight: 48,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        background: "#FFFFFF",
        color: "#1F1F1F",
        border: "1px solid #747775",
        borderRadius: 999,
        font: "500 15px/1 Roboto, 'Bricolage Grotesque', system-ui, sans-serif",
        cursor: disabled ? "default" : "pointer",
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      Continuar con Google
    </button>
  );
}
