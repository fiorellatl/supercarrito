"use client";

// La Lista de la casa (2026-12-03): una sola lista viva, la misma en todos los
// celulares de la casa. Aquí van sus tres superficies: la hoja para invitar, la
// hoja de quien recibe el enlace, y la lista misma. La lógica (qué es anotar,
// marcar, quitar) vive en `lib/lista-casa.ts`; aquí solo se muestra y se toca.

import { useState } from "react";
import Hoja from "@/app/ui/Hoja";
import Boton from "@/app/ui/Boton";
import { Tachado } from "@/app/ui/Lapiz";
import { color, lapiz, radio } from "@/app/ui/sistema";
import { formatearCantidad } from "@/lib/cantidades";
import {
  enlaceDeCasa,
  nombreDe,
  opAnotar,
  porComprar,
  yaComprado,
  type ListaDeCasa,
  type MiListaDeCasa,
  type OpDeCasa,
} from "@/lib/lista-casa";

const campo = {
  font: "inherit",
  fontSize: 16,
  padding: "12px 14px",
  borderRadius: 14,
  border: `1.5px solid ${color.renglon}`,
  background: color.blanco,
  color: color.tinta,
  width: "100%",
  boxSizing: "border-box" as const,
};

const enlace = {
  background: "none",
  border: "none",
  padding: "10px 0",
  font: "inherit",
  fontSize: 13.5,
  color: color.tinta,
  textDecoration: "underline",
  cursor: "pointer",
} as const;

function compartirPorWhatsApp(texto: string, titulo: string) {
  if (navigator.share) void navigator.share({ title: titulo, text: texto }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
}

function textoDeInvitacion(clave: string, quien: string) {
  const url = enlaceDeCasa(clave, window.location.origin);
  return `${quien ? `${quien} te invita` : "Te invito"} a la Lista de la casa en Listaza. Anota ahí lo que falta, desde tu celular: ${url}`;
}

// --- Invitar ---------------------------------------------------------------

export function HojaInvitar({
  mia,
  onCrear,
  onCerrar,
  avisar,
}: {
  mia: MiListaDeCasa | null;
  // Crea la lista (si aún no hay) y devuelve la clave; null si no se pudo.
  onCrear: (nombre: string) => Promise<MiListaDeCasa | null>;
  onCerrar: () => void;
  avisar: (texto: string) => void;
}) {
  const [nombre, setNombre] = useState(mia?.yo.nombre ?? "");
  const [esperando, setEsperando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function lista(): Promise<MiListaDeCasa | null> {
    if (mia) return mia;
    setEsperando(true);
    setError(null);
    const m = await onCrear(nombre.trim());
    setEsperando(false);
    if (!m) setError("No pude crear la lista ahora. Revisa tu conexión y vuelve a intentarlo.");
    return m;
  }

  return (
    <Hoja
      titulo={mia ? "Invita a tu casa" : "Lista de la casa"}
      sub="Quien abra el enlace puede ver y anotar en esta lista."
      onCerrar={onCerrar}
      pie={
        <div style={{ display: "grid", gap: 8 }}>
          <Boton
            variante="lleno"
            disabled={esperando}
            onClick={async () => {
              const m = await lista();
              if (m) compartirPorWhatsApp(textoDeInvitacion(m.clave, m.yo.nombre), "Lista de la casa");
            }}
          >
            {esperando ? "Creando la lista…" : "Invitar por WhatsApp"}
          </Boton>
          <Boton
            disabled={esperando}
            onClick={async () => {
              const m = await lista();
              if (!m) return;
              try {
                await navigator.clipboard.writeText(enlaceDeCasa(m.clave, window.location.origin));
                avisar("Copié el enlace. Pégalo donde quieras: quien lo abra entra a la lista.");
              } catch {
                avisar("No pude copiar el enlace. Usa «Invitar por WhatsApp».");
              }
            }}
          >
            Copiar el enlace
          </Boton>
          <Boton variante="suave" onClick={onCerrar}>
            Ahora no
          </Boton>
        </div>
      }
    >
      {!mia && (
        <label style={{ display: "grid", gap: 6, margin: "4px 0 8px" }}>
          <span style={{ ...lapiz, fontSize: 13.5 }}>¿Cómo te ven en la lista? (opcional)</span>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={30}
            placeholder="Tu nombre"
            autoComplete="given-name"
            style={campo}
          />
        </label>
      )}
      {error && (
        <p role="alert" style={{ ...lapiz, color: color.ladrillo, margin: "6px 0 0" }}>
          {error}
        </p>
      )}
    </Hoja>
  );
}

// --- Quien recibe el enlace -------------------------------------------------

export function HojaUnirse({
  lista,
  dejaOtra,
  onEntrar,
  onCerrar,
}: {
  lista: ListaDeCasa;
  dejaOtra: boolean; // ya tenía otra Lista de la casa en este celular
  onEntrar: (nombre: string) => void;
  onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState("");
  const anfitrion = lista.personas[0]?.nombre;
  const cosas = porComprar(lista);
  return (
    <Hoja
      titulo={anfitrion ? `${anfitrion} te invitó a la Lista de la casa` : "Te invitaron a la Lista de la casa"}
      sub={
        cosas.length === 0
          ? "Todavía está vacía. Lo que anotes ahí lo ve toda la casa."
          : `${cosas
              .slice(0, 3)
              .map((x) => x.nombre)
              .join(" · ")}${cosas.length > 3 ? ` · y ${cosas.length - 3} más` : ""}`
      }
      onCerrar={onCerrar}
      pie={
        <div style={{ display: "grid", gap: 8 }}>
          <Boton variante="lleno" onClick={() => onEntrar(nombre.trim())}>
            Entrar a la lista
          </Boton>
          <Boton variante="suave" onClick={onCerrar}>
            Ahora no
          </Boton>
        </div>
      }
    >
      <label style={{ display: "grid", gap: 6, margin: "4px 0 8px" }}>
        <span style={{ ...lapiz, fontSize: 13.5 }}>¿Cómo te ven en la lista? (opcional)</span>
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={30}
          placeholder="Tu nombre"
          autoComplete="given-name"
          style={campo}
        />
      </label>
      {dejaOtra && (
        <p style={{ ...lapiz, fontSize: 13, margin: "6px 0 0" }}>
          Ya tenías otra Lista de la casa en este celular. Al entrar, esta la reemplaza (la otra sigue existiendo para los demás).
        </p>
      )}
    </Hoja>
  );
}

// --- La lista --------------------------------------------------------------

function Iniciales({ lista, yo }: { lista: ListaDeCasa; yo: string }) {
  const personas = lista.personas.slice(0, 4);
  return (
    <span aria-label={`${lista.personas.length} en la lista`} style={{ display: "inline-flex" }}>
      {personas.map((p, i) => (
        <span
          key={p.id}
          title={p.nombre || "Alguien"}
          style={{
            width: 28,
            height: 28,
            borderRadius: 999,
            marginLeft: i === 0 ? 0 : -8,
            background: p.id === yo ? color.tinta : color.blanco,
            color: p.id === yo ? "#fff" : color.tinta,
            border: `2px solid ${color.papaya}`,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            fontWeight: 800,
          }}
        >
          {(p.nombre.trim()[0] ?? "·").toUpperCase()}
        </span>
      ))}
    </span>
  );
}

export function CabeceraListaDeLaCasa({ mia, onInvitar }: { mia: MiListaDeCasa; onInvitar: () => void }) {
  return (
    <button
      onClick={onInvitar}
      aria-label="Invitar a tu casa"
      style={{ background: "none", border: 0, padding: 4, display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", color: "#fff", font: "inherit", fontWeight: 800 }}
    >
      <Iniciales lista={mia.copia} yo={mia.yo.id} />
      <span
        aria-hidden
        style={{ width: 28, height: 28, borderRadius: 999, background: "#fff", color: color.tinta, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}
      >
        +
      </span>
    </button>
  );
}

const cuando = (ts: number) => {
  const d = new Date(ts);
  const hoy = new Date();
  const ayer = new Date(Date.now() - 864e5);
  if (d.toDateString() === hoy.toDateString()) return "hoy";
  if (d.toDateString() === ayer.toDateString()) return "ayer";
  return d.toLocaleDateString("es-PE", { day: "numeric", month: "short" });
};

export function CuerpoListaDeLaCasa({
  mia,
  sinRed,
  onCambiar,
  onCambiarEnlace,
  onSalir,
}: {
  mia: MiListaDeCasa;
  sinRed: boolean;
  onCambiar: (ops: OpDeCasa[]) => void;
  onCambiarEnlace: () => void;
  onSalir: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const l = mia.copia;
  const faltan = porComprar(l);
  const compradas = yaComprado(l);
  const yo = mia.yo.id;
  // Quién anotó qué solo importa cuando hay más de una persona en la lista.
  const variosEnCasa = l.personas.length > 1;

  function anotar(e: React.FormEvent) {
    e.preventDefault();
    const op = opAnotar(l, texto, yo);
    if (!op) {
      if (texto.trim()) setAviso(`«${texto.trim()}» ya está en la lista.`);
      setTexto("");
      return;
    }
    setAviso(null);
    onCambiar([op]);
    setTexto("");
  }

  return (
    <>
      <form onSubmit={anotar} style={{ display: "flex", gap: 8, margin: "6px 0 4px" }}>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Anota algo que falta…"
          aria-label="Anota algo que falta"
          maxLength={120}
          enterKeyHint="done"
          style={{ ...campo, flex: 1, minWidth: 0, border: `2px solid ${color.tinta}` }}
        />
        <Boton variante="lleno" chico disabled={!texto.trim()} aria-label="Anotar">
          Anotar
        </Boton>
      </form>
      <p aria-live="polite" style={{ ...lapiz, fontSize: 12.5, minHeight: 18, margin: "2px 0 8px" }}>
        {aviso ??
          (sinRed
            ? "Sin conexión: lo que anotes se guarda aquí y se sube al volver."
            : mia.pendientes.length > 0
              ? "Guardando…"
              : "Lo ve toda la casa.")}
      </p>

      {faltan.length === 0 && compradas.length === 0 && (
        <p style={{ ...lapiz, margin: "18px 0" }}>Vacía por ahora. Lo que anoten aquí lo ve toda la casa.</p>
      )}
      {faltan.length === 0 && compradas.length > 0 && <p style={{ ...lapiz, margin: "14px 0" }}>No falta nada. 🎉</p>}

      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {faltan.map((x) => (
          <Renglon
            key={x.id}
            nombre={x.nombre}
            cantidad={x.cantidad != null ? formatearCantidad(x.cantidad, x.unidad ?? "un") : null}
            quien={!variosEnCasa ? null : x.quien === yo ? "tú" : nombreDe(l, x.quien)}
            marcado={false}
            onMarcar={() => onCambiar([{ tipo: "marcar", id: x.id, comprada: Date.now(), por: yo }])}
            onQuitar={() => onCambiar([{ tipo: "quitar", id: x.id }])}
          />
        ))}
      </ul>

      {compradas.length > 0 && (
        <>
          <p style={{ ...lapiz, fontSize: 12.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", margin: "22px 0 4px" }}>
            Ya comprado
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {compradas.slice(0, 30).map((x) => (
              <Renglon
                key={x.id}
                nombre={x.nombre}
                cantidad={x.cantidad != null ? formatearCantidad(x.cantidad, x.unidad ?? "un") : null}
                quien={`${cuando(x.comprada!)}${variosEnCasa && x.compradaPor ? `, ${x.compradaPor === yo ? "tú" : (nombreDe(l, x.compradaPor) ?? "alguien")}` : ""}`}
                marcado
                onMarcar={() => onCambiar([{ tipo: "marcar", id: x.id, comprada: null }])}
                onQuitar={() => onCambiar([{ tipo: "quitar", id: x.id }])}
              />
            ))}
          </ul>
          <button style={enlace} onClick={() => onCambiar(compradas.map((x) => ({ tipo: "quitar" as const, id: x.id })))}>
            Quitar lo ya comprado
          </button>
        </>
      )}

      <div style={{ borderTop: `1px solid ${color.renglon}`, marginTop: 22, paddingTop: 6, display: "flex", gap: 18, flexWrap: "wrap" }}>
        <button style={enlace} onClick={onCambiarEnlace}>
          Cambiar el enlace
        </button>
        <button style={{ ...enlace, color: color.ladrillo }} onClick={onSalir}>
          Salir de esta lista
        </button>
      </div>
    </>
  );
}

function Renglon({
  nombre,
  cantidad,
  quien,
  marcado,
  onMarcar,
  onQuitar,
}: {
  nombre: string;
  cantidad: string | null;
  quien: string | null;
  marcado: boolean;
  onMarcar: () => void;
  onQuitar: () => void;
}) {
  return (
    <li style={{ display: "flex", alignItems: "center", gap: 10, borderBottom: `1px solid ${color.renglon}`, minHeight: 52 }}>
      <button
        onClick={onMarcar}
        aria-pressed={marcado}
        aria-label={marcado ? `${nombre}: volver a poner por comprar` : `${nombre}: marcar como comprado`}
        style={{ width: 44, height: 44, flex: "0 0 auto", background: "none", border: 0, padding: 0, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
      >
        <span
          aria-hidden
          style={{
            width: 22,
            height: 22,
            borderRadius: 999,
            border: `2px solid ${marcado ? color.lapiz2 : color.tinta}`,
            background: marcado ? color.lapiz2 : "transparent",
            color: "#fff",
            fontSize: 13,
            fontWeight: 900,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {marcado ? "✓" : ""}
        </span>
      </button>
      <span style={{ flex: 1, minWidth: 0, opacity: marcado ? 0.55 : 1 }}>
        <span style={{ display: "block", fontSize: 15.5, color: color.tinta, overflowWrap: "anywhere" }}>
          {/* Lo comprado se tacha a lápiz, no con raya de imprenta (2026-12-05). */}
          <Tachado activo={!!marcado}>{nombre}</Tachado>
          {cantidad && <span style={{ ...lapiz, fontSize: 13.5, fontVariantNumeric: "tabular-nums" }}> × {cantidad}</span>}
        </span>
        {quien && <span style={{ ...lapiz, fontSize: 12, display: "block" }}>{marcado ? `Comprado ${quien}` : quien}</span>}
      </span>
      <button
        onClick={onQuitar}
        aria-label={`Quitar ${nombre} de la lista`}
        style={{ width: 44, height: 44, flex: "0 0 auto", background: "none", border: 0, color: color.lapiz2, fontSize: 20, cursor: "pointer", borderRadius: radio.boton }}
      >
        ×
      </button>
    </li>
  );
}
