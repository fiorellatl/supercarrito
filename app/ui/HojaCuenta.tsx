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
  titulo = "Tus listas y recetas en cualquier celular",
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
          : "No necesitas cuenta: tus listas y recetas ya se guardan solas aquí. Entrar solo sirve para verlas también en otro celular o computadora."
      }
      onCerrar={onCerrar}
    >
      <div style={{ display: "grid", gap: 12, paddingBottom: 8 }}>
        {paso === "elegir" && (
          <>
            {googleDisponible && (
              <Boton
                variante="lleno"
                disabled={esperando}
                style={{ width: "100%" }}
                onClick={() => void intentar(entrarConGoogle)}
              >
                Seguir con Google
              </Boton>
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
