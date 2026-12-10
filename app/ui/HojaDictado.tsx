"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Hoja from "@/app/ui/Hoja";
import Boton from "@/app/ui/Boton";
import { BotonMicrofono, Escucha, hayVoz, useDictado } from "@/app/ui/Microfono";
import { color, fuente, lapiz, radio, rotulo } from "@/app/ui/sistema";
import datos from "@/data/recetas.json";
import deAcomer from "@/data/recetas-acomer.json";
import { repositorioRecetas } from "@/lib/recetas-store";
import type { Libreta } from "@/lib/libreta";
import type { Receta } from "@/lib/semana";
import {
  aplicarPropuesta,
  entenderParaLista,
  medidaLegible,
  puedeSumar,
  textoDeLinea,
  resumen,
  loQueFalta,
  type Entendido,
  type Propuesta,
  type Unidad,
} from "@/lib/voz";

// Dictar a Mi lista: escuchar → lo que entendí (editable) → «Agregar».
//
// Nada entra a la lista sin el toque final. Lo que ya está se suma o se deja
// (nunca se duplica en silencio), lo que no tiene cantidad va sin cantidad y lo
// que pide quitar no quita: se dice cómo hacerlo.

const BASE = [...(datos as { recetas: Receta[] }).recetas, ...(deAcomer as { recetas: Receta[] }).recetas];

type Medida = "" | "kg" | "g" | "l" | "ml" | "un";
type Fila = Propuesta & { numero: string; medida: Medida };

const aFila = (p: Propuesta): Fila => {
  if (p.cantidad == null || !p.unidad) return { ...p, numero: "", medida: "" };
  if (p.unidad === "kg" && p.cantidad < 1) return { ...p, numero: `${Math.round(p.cantidad * 1000)}`, medida: "g" };
  if (p.unidad === "l" && p.cantidad < 1) return { ...p, numero: `${Math.round(p.cantidad * 1000)}`, medida: "ml" };
  return { ...p, numero: `${p.cantidad}`.replace(".", ","), medida: p.unidad };
};

// La fila editada vuelve a ser propuesta: g → kg, ml → l. Un número que no se
// entiende deja la línea sin cantidad (nunca se inventa una).
const aPropuesta = (f: Fila): Propuesta => {
  const n = Number(f.numero.replace(",", "."));
  const ok = f.medida && Number.isFinite(n) && n > 0;
  const unidad: Unidad | undefined = !ok ? undefined : f.medida === "g" ? "kg" : f.medida === "ml" ? "l" : (f.medida as Unidad);
  const cantidad = !ok ? undefined : f.medida === "g" || f.medida === "ml" ? n / 1000 : n;
  const p: Propuesta = { ...f, cantidad, unidad, envase: unidad === "un" ? f.envase : undefined };
  // Si al editar ya no se puede sumar, no se suma: se deja lo que estaba.
  if (p.decision === "sumar" && !puedeSumar(p)) p.decision = "dejar";
  return p;
};

export default function HojaDictado({
  libreta,
  escribir,
  onConfirmar,
  onCerrar,
}: {
  libreta: Libreta;
  escribir?: boolean; // abrir directo para escribir (sin micrófono)
  onConfirmar: (nueva: Libreta, dicho: string) => void;
  onCerrar: () => void;
}) {
  const voz = useDictado();
  const [propias, setPropias] = useState<Receta[]>([]);
  const recetas = useMemo(() => [...BASE, ...propias], [propias]);
  // El micrófono termina después del primer pintado: lo que oye se entiende con
  // las recetas de AHORA (incluidas las tuyas), no con las del momento de abrir.
  const recetasVivas = useRef(recetas);
  recetasVivas.current = recetas;
  const [dicho, setDicho] = useState("");
  const [entendido, setEntendido] = useState<Entendido | null>(null);
  const [leido, setLeido] = useState(""); // el texto que produjo lo que se ve
  const [filas, setFilas] = useState<Fila[]>([]);
  const [modoEscribir, setModoEscribir] = useState(!!escribir || !hayVoz());
  const campo = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    void repositorioRecetas.cargar().then(setPropias);
  }, []);

  function entender(t: string, sumarA?: Fila[]) {
    const e = entenderParaLista(t, libreta, recetasVivas.current);
    setLeido(t);
    setEntendido(e);
    if (e.tipo === "productos" || e.tipo === "receta") setFilas([...(sumarA ?? []), ...e.propuestas.map(aFila)]);
    else if (!sumarA) setFilas([]);
  }

  function escuchar(agregar?: boolean) {
    setModoEscribir(false);
    const previas = agregar ? filas : undefined;
    voz.empezar((t) => {
      const total = agregar && dicho ? `${dicho}, ${t}` : t;
      setDicho(total);
      if (agregar && previas) {
        const e = entenderParaLista(t, libreta, recetasVivas.current);
        setLeido(total);
        if (e.tipo === "productos") {
          setEntendido({ tipo: "productos", propuestas: [] });
          setFilas([...previas, ...e.propuestas.map(aFila)]);
          return;
        }
      }
      entender(total);
    });
  }

  // Al abrir: a escuchar de una vez (fue un toque explícito en el micrófono).
  useEffect(() => {
    if (!modoEscribir) escuchar();
    else setTimeout(() => campo.current?.focus(), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pasarAEscribir() {
    voz.cancelar();
    setModoEscribir(true);
    setTimeout(() => campo.current?.focus(), 50);
  }

  const propuestas = filas.map(aPropuesta);
  const { nuevas, sumadas, cambios, quitadas } = resumen(propuestas);
  const cuantas = nuevas + sumadas + cambios + quitadas;
  const cambiado = dicho.trim() !== leido.trim();
  const escuchando = voz.estado === "escuchando" || voz.estado === "procesando";

  function confirmar() {
    onConfirmar(aplicarPropuesta(libreta, propuestas), leido);
  }

  const cambiar = (id: string, cambio: Partial<Fila>) => setFilas((fs) => fs.map((f) => (f.id === id ? { ...f, ...cambio } : f)));
  // «¿Son 2 cosas?» → la fila se vuelve las que la familia confirmó, en su lugar.
  const separar = (f: Fila) => {
    const e = entenderParaLista(f.separar!.join(", "), libreta, []);
    if (e.tipo !== "productos") return;
    setFilas((fs) => fs.flatMap((x) => (x.id === f.id ? e.propuestas.map(aFila) : [x])));
  };

  const titulo = entendido?.tipo === "receta" ? `Para ${entendido.receta.nombre}` : "Dicta tu lista";
  const conCantidad = filas.filter((f) => !f.despensa);
  const despensa = filas.filter((f) => f.despensa);

  return (
    <Hoja
      titulo={titulo}
      sub={
        entendido?.tipo === "receta"
          ? `La receta entera, para ${entendido.receta.rinde} porciones. Lo que ya está en tu lista no se repite.`
          : filas.length
            ? "Revisa antes de agregar. Puedes cambiar todo."
            : "Di los productos como se los dirías a alguien de casa."
      }
      onCerrar={() => {
        voz.cancelar();
        onCerrar();
      }}
      pie={
        filas.length > 0 && !escuchando ? (
          <div style={{ display: "grid", gap: 6 }}>
            <Boton variante="lleno" onClick={confirmar} disabled={cuantas === 0 || cambiado}>
              {cambiado
                ? "Primero toca «Entender de nuevo»"
                : cuantas === 0
                  ? "Nada que agregar"
                  : cambios || quitadas
                    ? `Guardar ${cuantas} ${cuantas === 1 ? "cambio" : "cambios"} en mi lista`
                    : sumadas && nuevas
                    ? `Agregar ${nuevas} y sumar ${sumadas}`
                    : sumadas
                      ? `Sumar a ${sumadas} de tu lista`
                      : `Agregar ${nuevas} a mi lista`}
            </Boton>
            <div style={{ display: "flex", justifyContent: "center", gap: 4 }}>
              {hayVoz() && (
                <Boton variante="suave" chico onClick={() => escuchar(true)}>
                  Dictar algo más
                </Boton>
              )}
              <Boton
                variante="suave"
                chico
                onClick={() => {
                  voz.cancelar();
                  onCerrar();
                }}
              >
                Cancelar
              </Boton>
            </div>
          </div>
        ) : undefined
      }
    >
      {/* Lo que oí, editable: corregir el texto es corregir todo lo de abajo. */}
      {(modoEscribir || dicho) && !escuchando && (
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="dicho" style={rotulo}>
            {modoEscribir && !dicho ? "Escríbelo o díctalo con tu teclado" : "Escuché"}
          </label>
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "flex-end",
              marginTop: 6,
              padding: "8px 8px 8px 14px",
              borderRadius: radio.fila,
              border: `1.5px solid ${color.tinta}`,
              background: color.blanco,
            }}
          >
            <textarea
              id="dicho"
              ref={campo}
              className="sc-campo"
              rows={3}
              value={dicho}
              onChange={(e) => setDicho(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (dicho.trim()) entender(dicho);
                }
              }}
              placeholder="dos kilos de papa, un litro de leche y detergente"
              style={{
                flex: 1,
                minWidth: 0,
                border: 0,
                outline: "none",
                resize: "none",
                background: "transparent",
                fontFamily: fuente,
                fontSize: 17,
                fontWeight: 500,
                lineHeight: 1.35,
                color: color.tinta,
              }}
            />
            {hayVoz() && <BotonMicrofono onClick={() => escuchar()} etiqueta="Dictar otra vez" />}
          </div>
          {(cambiado || !entendido) && dicho.trim() && (
            <Boton variante="fantasma" chico onClick={() => entender(dicho)} style={{ marginTop: 8 }}>
              {entendido ? "Entender de nuevo" : "Entender"}
            </Boton>
          )}
        </div>
      )}

      <Escucha
        estado={voz.estado}
        texto={voz.texto}
        mensaje={voz.mensaje}
        ejemplo="«Dos kilos de papa, un litro de leche y detergente»"
        onListo={voz.terminar}
        onCancelar={() => {
          voz.cancelar();
          if (!dicho) onCerrar();
        }}
        onOtraVez={() => escuchar()}
        onEscribir={pasarAEscribir}
      />

      {!escuchando && entendido && <Respuesta e={entendido} onReceta={(r) => {
            const propuestas = loQueFalta(r, libreta);
            setEntendido({ tipo: "receta", receta: r, propuestas });
            setFilas(propuestas.map(aFila));
          }} onOtraVez={() => escuchar()} />}

      {!escuchando && conCantidad.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }} aria-label="Lo que entendí">
          {conCantidad.map((f) => (
            <FilaDictada key={f.id} f={f} onCambiar={(c) => cambiar(f.id, c)} onSeparar={() => separar(f)} />
          ))}
        </ul>
      )}
      {!escuchando && despensa.length > 0 && (
        <>
          <div style={{ ...rotulo, margin: "16px 0 6px" }}>¿Te falta algo de esto?</div>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }} aria-label="De la despensa">
            {despensa.map((f) => (
              <FilaDictada key={f.id} f={f} onCambiar={(c) => cambiar(f.id, c)} />
            ))}
          </ul>
        </>
      )}
    </Hoja>
  );
}

// --- Lo que no es una lista de productos -------------------------------------

function Respuesta({ e, onReceta, onOtraVez }: { e: Entendido; onReceta: (r: Receta) => void; onOtraVez: () => void }) {
  const caja = (titulo: string, texto: string, extra?: React.ReactNode) => (
    <div role="status" style={{ padding: "14px 16px", borderRadius: radio.fila, background: color.papel2, marginBottom: 10 }}>
      <p style={{ margin: 0, fontWeight: 700, fontSize: 15, color: color.tinta }}>{titulo}</p>
      <p style={{ ...lapiz, margin: "4px 0 0" }}>{texto}</p>
      {extra}
    </div>
  );
  if (e.tipo === "vacio")
    return caja("No entendí qué agregar.", "Prueba con algo como «medio kilo de arroz y seis huevos».", hayVoz() ? (
      <Boton variante="fantasma" chico onClick={onOtraVez} style={{ marginTop: 10 }}>Otra vez</Boton>
    ) : null);
  if (e.tipo === "quitar")
    return caja(
      `No quito nada por voz.`,
      `Para sacar ${e.producto ? `«${e.producto}»` : "algo"}, tócalo en tu lista y elige quitar. Así nada se borra por error.`
    );
  if (e.tipo === "sinReceta")
    return caja(`No tengo la receta «${e.pedido}».`, "Puedes dictar los productos uno por uno, o guardarla en Recetas → Mis recetas.");
  if (e.tipo === "elegirReceta")
    return caja(
      `¿Cuál ${e.pedido}?`,
      "Tengo más de una receta con ese nombre.",
      <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
        {e.opciones.map((r) => (
          <Boton key={r.id} variante="fantasma" onClick={() => onReceta(r)} style={{ justifyContent: "space-between" }}>
            <span>{r.emoji} {r.nombre}</span>
            <span style={{ ...lapiz, fontSize: 12 }}>{r.fuente?.nombre ?? (r.id.startsWith("acomer-") ? "acomer.pe" : r.propia ? "tuya" : "Listaza")}</span>
          </Boton>
        ))}
      </div>
    );
  return null;
}

// --- Una fila: qué, cuánto y qué hacer si ya está -----------------------------

const MEDIDAS: { v: Medida; t: string }[] = [
  { v: "", t: "—" },
  { v: "kg", t: "kg" },
  { v: "g", t: "g" },
  { v: "l", t: "l" },
  { v: "ml", t: "ml" },
  { v: "un", t: "unid." },
];

function FilaDictada({ f, onCambiar, onSeparar }: { f: Fila; onCambiar: (c: Partial<Fila>) => void; onSeparar?: () => void }) {
  const p = aPropuesta(f);
  if (f.decision === "quitar") return <FilaQuitar f={f} onCambiar={onCambiar} />;
  const total = puedeSumar(p) ? medidaLegible({ cantidad: p.yaEsta!.cantidad! + p.cantidad!, unidad: p.unidad, envase: p.envase }) : "";
  const apagada = !f.incluir || f.decision === "dejar" || !f.producto.trim();
  return (
    <li
      className="sc-aparece"
      style={{
        padding: "10px 12px",
        minWidth: 0,
        borderRadius: radio.fila,
        border: `1px solid ${color.renglon}`,
        background: apagada ? color.papel : color.blanco,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button
          type="button"
          role="checkbox"
          aria-checked={f.incluir}
          aria-label={`${f.incluir ? "Quitar" : "Incluir"} ${f.producto || "esta línea"}`}
          onClick={() => onCambiar({ incluir: !f.incluir })}
          className="sc-boton"
          style={{ width: 44, height: 44, margin: "-6px 0 -6px -10px", border: 0, background: "transparent", display: "grid", placeItems: "center", cursor: "pointer" }}
        >
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: 7,
              border: `2px solid ${f.incluir ? color.tinta : color.lapiz2}`,
              background: f.incluir ? color.tinta : "transparent",
              color: "#fff",
              display: "grid",
              placeItems: "center",
              fontSize: 15,
              fontWeight: 800,
            }}
          >
            {f.incluir ? "✓" : ""}
          </span>
        </button>
        <input
          aria-label="Producto"
          className="sc-campo"
          value={f.producto}
          placeholder="¿de qué?"
          onChange={(e) => onCambiar({ producto: e.target.value, incluir: e.target.value.trim() ? f.incluir || !f.producto : false })}
          style={{
            flex: 1,
            minWidth: 0,
            border: 0,
            outline: "none",
            background: "transparent",
            fontFamily: fuente,
            fontSize: 17,
            fontWeight: 600,
            color: apagada ? color.lapiz : color.tinta,
            textDecoration: f.incluir ? "none" : "line-through",
          }}
        />
        <input
          aria-label={`Cantidad de ${f.producto || "esta línea"}`}
          inputMode="decimal"
          value={f.numero}
          placeholder="—"
          onChange={(e) => onCambiar({ numero: e.target.value.replace(/[^\d.,]/g, ""), medida: f.medida || (e.target.value ? "un" : "") })}
          style={{ ...caja, width: 50, flex: "0 0 auto", textAlign: "right" }}
        />
        <select
          aria-label={`Medida de ${f.producto || "esta línea"}`}
          value={f.medida}
          onChange={(e) => onCambiar({ medida: e.target.value as Medida, numero: e.target.value ? f.numero : "" })}
          style={{ ...caja, width: 70, flex: "0 0 auto", padding: "0 4px" }}
        >
          {MEDIDAS.map((m) => (
            <option key={m.v} value={m.v}>
              {m.v === "un" && f.envase ? `${f.envase}` : m.t}
            </option>
          ))}
        </select>
      </div>
      {!f.medida && f.producto.trim() && !f.despensa && (
        <p style={{ ...lapiz, fontSize: 12, margin: "4px 0 0 34px" }}>Sin cantidad: la eliges después.</p>
      )}
      {f.aviso && <p style={{ ...lapiz, margin: "6px 0 0 34px", color: color.ladrillo }}>{f.aviso}</p>}
      {f.separar && onSeparar && f.incluir && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: "8px 0 0 34px" }}>
          <span style={{ ...lapiz, margin: 0 }}>¿Son {f.separar.length} cosas?</span>
          <Boton variante="fantasma" chico onClick={onSeparar}>
            Separar: {f.separar.join(" · ")}
          </Boton>
        </div>
      )}
      {f.yaEsta && f.incluir && f.producto.trim() && (
        <div style={{ margin: "8px 0 0 34px" }}>
          <p style={{ ...lapiz, margin: "0 0 6px" }}>
            Ya está en tu lista: <b style={{ color: color.tinta }}>{f.yaEsta.texto}</b>
          </p>
          <div role="radiogroup" aria-label="Qué hago" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {f.corrige && (
              <Opcion activa={f.decision === "cambiar"} onClick={() => onCambiar({ decision: "cambiar" })}>
                Cambiar a {textoDeLinea(p)}
              </Opcion>
            )}
            {puedeSumar(p) && (
              <Opcion activa={f.decision === "sumar"} onClick={() => onCambiar({ decision: "sumar" })}>
                Sumar · queda {total}
              </Opcion>
            )}
            <Opcion activa={f.decision === "dejar"} onClick={() => onCambiar({ decision: "dejar" })}>
              Dejar como está
            </Opcion>
            {/* Otro sabor o tamaño del mismo producto va en su propio renglón (PR 68). */}
            <Opcion activa={f.decision === "agregar"} onClick={() => onCambiar({ decision: "agregar" })}>
              Agregar aparte
            </Opcion>
          </div>
        </div>
      )}
    </li>
  );
}

// «saca la cebolla»: un renglón más, que se destilda si fue un error. Lo que no
// está en la lista se ve apagado, con su aviso, y no hace nada.
function FilaQuitar({ f, onCambiar }: { f: Fila; onCambiar: (c: Partial<Fila>) => void }) {
  const activa = f.incluir && !!f.yaEsta;
  return (
    <li
      className="sc-aparece"
      style={{ padding: "10px 12px", minWidth: 0, borderRadius: radio.fila, border: `1px solid ${color.renglon}`, background: activa ? color.blanco : color.papel }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button
          type="button"
          role="checkbox"
          aria-checked={activa}
          aria-label={activa ? `No quitar ${f.producto}` : `Quitar ${f.producto}`}
          disabled={!f.yaEsta}
          onClick={() => onCambiar({ incluir: !f.incluir })}
          className="sc-boton"
          style={{ width: 44, height: 44, margin: "-6px 0 -6px -10px", border: 0, background: "transparent", display: "grid", placeItems: "center", cursor: f.yaEsta ? "pointer" : "default" }}
        >
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: 7,
              border: `2px solid ${activa ? color.ladrillo : color.lapiz2}`,
              background: activa ? color.ladrillo : "transparent",
              color: "#fff",
              display: "grid",
              placeItems: "center",
              fontSize: 15,
              fontWeight: 800,
            }}
          >
            {activa ? "−" : ""}
          </span>
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ ...rotulo, display: "block" }}>Quitar de tu lista</span>
          <span style={{ fontFamily: fuente, fontSize: 17, fontWeight: 600, color: activa ? color.tinta : color.lapiz, textDecoration: activa ? "line-through" : "none" }}>
            {f.yaEsta?.texto ?? f.producto}
          </span>
        </div>
      </div>
      {f.aviso && <p style={{ ...lapiz, margin: "6px 0 0 34px", color: color.ladrillo }}>{f.aviso}</p>}
    </li>
  );
}

const caja: React.CSSProperties = {
  boxSizing: "border-box",
  height: 36,
  padding: "0 8px",
  borderRadius: 10,
  border: `1px solid ${color.renglon}`,
  background: color.blanco,
  fontFamily: fuente,
  fontSize: 15,
  color: color.tinta,
};

function Opcion({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activa}
      onClick={onClick}
      className="sc-boton"
      style={{
        minHeight: 36,
        padding: "0 12px",
        borderRadius: 99,
        border: `1.5px solid ${activa ? color.tinta : color.renglon}`,
        background: activa ? color.tinta : color.blanco,
        color: activa ? "#fff" : color.tinta,
        fontFamily: fuente,
        fontWeight: 600,
        fontSize: 13,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}
