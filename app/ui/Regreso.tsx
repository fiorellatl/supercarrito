"use client";

// La portada de quien vuelve (mapa del viaje, W3 y W4, 2026-12-04).
//
// Quien ya tiene una lista o una compra no ve el inicio largo, que explica qué
// es Listaza: ve su semana. Arriba lo que dejó en su lista, después la última
// compra con «Repetir», y una sola pregunta opcional sobre esa compra: ¿llegó
// todo? El inicio sigue a un toque («Empezar una lista nueva»).
//
// La pregunta tiene siempre su salida («Ahora no») y se hace una vez por
// compra. Lo que la familia diga no reescribe la compra: es un hecho aparte
// (`repositorioCierres`).

import { useState } from "react";
import Boton from "@/app/ui/Boton";
import Logo from "@/app/ui/Logo";
import { color, fuente, lapiz, soles } from "@/app/ui/sistema";
import type { CierreDeCompra, CompraCerrada } from "@/lib/perfil-store";

const tarjeta: React.CSSProperties = {
  background: color.papel,
  border: `1px solid ${color.renglon}`,
  borderRadius: 18,
  padding: "14px 16px 16px",
  display: "grid",
  gap: 6,
};
const rotuloChico: React.CSSProperties = { ...lapiz, fontSize: 13, fontWeight: 600 };
const enlace: React.CSSProperties = {
  border: 0,
  background: "none",
  padding: 0,
  minHeight: 44,
  font: "inherit",
  fontSize: 14.5,
  color: color.tinta,
  textDecoration: "underline",
  textUnderlineOffset: 3,
  cursor: "pointer",
  justifySelf: "start",
};

export default function Regreso({
  botonCuenta,
  lista,
  tienda,
  ultima,
  cuandoUltima,
  confirmada,
  preguntar,
  onSeguir,
  onRepetir,
  onCierre,
  onNueva,
}: {
  botonCuenta?: React.ReactNode;
  lista: string[]; // lo que quedó en Mi lista, como lo escribió
  tienda?: string;
  ultima?: CompraCerrada;
  confirmada?: boolean; // la familia dijo que le llegó: recién ahí es «compra»
  cuandoUltima?: string; // «Ayer», «La semana pasada»
  preguntar: boolean; // ¿se pregunta si llegó todo de la última compra?
  onSeguir: () => void;
  onRepetir: (c: CompraCerrada, directo?: boolean) => void; // directo: «tal cual», a Revisar y pedir
  onCierre: (c: CompraCerrada, cierre: CierreDeCompra) => void;
  onNueva: () => void;
}) {
  const [faltoAlgo, setFaltoAlgo] = useState(false);
  const [marcados, setMarcados] = useState<string[]>([]);
  // «¿Cuánto pagaste?» (D-03): opcional, después de «Sí, todo». Alimenta Mis
  // gastos con lo pagado de verdad y deja ver si la boleta cuadró.
  const [cuanto, setCuanto] = useState<string | null>(null);
  const muestra = lista.slice(0, 3).join(" · ") + (lista.length > 3 ? ` y ${lista.length - 3} más` : "");

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", paddingBottom: 96 }}>
      <header style={{ margin: "0 -22px", background: color.papaya, color: "#fff", padding: "calc(14px + env(safe-area-inset-top, 0px)) 22px 22px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Logo tamano="chico" claro />
          {botonCuenta}
        </div>
        <h1 style={{ fontFamily: fuente, fontSize: 32, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.02, margin: "16px 0 0" }}>
          Hola de nuevo
        </h1>
      </header>
      <div className="sc-toldo" aria-hidden style={{ margin: "0 -22px" }} />

      <div style={{ display: "grid", gap: 12, marginTop: 18 }}>
        {lista.length > 0 && (
          <section aria-label="Tu lista" style={tarjeta}>
            <span style={rotuloChico}>Tu lista</span>
            <b style={{ fontSize: 18, color: color.tinta }}>
              {lista.length === 1 ? "1 cosa" : `${lista.length} cosas`}
              {tienda ? ` · ${tienda}` : ""}
            </b>
            <span style={{ ...lapiz, fontSize: 14 }}>{muestra}</span>
            <Boton variante="lleno" style={{ marginTop: 6 }} onClick={onSeguir}>
              Seguir con mi lista
            </Boton>
          </section>
        )}

        {ultima && (
          <section aria-label={confirmada ? "Tu última compra" : "Tu último carrito"} style={tarjeta}>
            <span style={rotuloChico}>{confirmada ? "Tu última compra" : "Tu último carrito"}{cuandoUltima ? ` · ${cuandoUltima}` : ""}</span>
            <b style={{ fontSize: 18, color: color.tinta }}>
              {ultima.lineas.length === 1 ? "1 producto" : `${ultima.lineas.length} productos`} · {soles(ultima.total)}
            </b>
            {ultima.tienda && <span style={{ ...lapiz, fontSize: 14 }}>{ultima.tienda}</span>}
            {/* Qué se va a repetir, con nombre (revisión de tendencias, 2026-12-05):
                «5 productos» solo no deja saber si es la compra que quieres. */}
            <span style={{ fontSize: 15, color: color.tinta, lineHeight: 1.45 }}>
              {ultima.lineas.slice(0, 4).map((l) => l.nombre).join(" · ")}
              {ultima.lineas.length > 4 && (
                <span style={{ color: color.lapiz }}> y {ultima.lineas.length - 4} más</span>
              )}
            </span>
            {/* «Lo de siempre» (auditoría 2026-12-11, D-01): tal cual va directo
                a Revisar y pedir; «y cambiar algo», a la lista. */}
            <Boton variante={lista.length > 0 ? "fantasma" : "lleno"} style={{ marginTop: 6 }} onClick={() => onRepetir(ultima, true)}>
              {confirmada ? "Repetir esta compra" : "Repetir este carrito"}
            </Boton>
            <button type="button" style={{ ...enlace, alignSelf: "center" }} onClick={() => onRepetir(ultima)}>
              Repetir y cambiar algo
            </button>
          </section>
        )}

        {ultima && preguntar && (
          <section aria-label="¿Llegó todo?" style={{ ...tarjeta, borderColor: color.tinta }}>
            {cuanto !== null ? (
              <>
                <b style={{ fontSize: 17, color: color.tinta }}>¿Cuánto pagaste?</b>
                <span style={{ ...lapiz, fontSize: 13.5 }}>
                  Si quieres. Armaste {soles(ultima.total)}; con esto «Mis gastos» cuenta lo que de verdad pagaste.
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginTop: 4 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 15, color: color.tinta }}>
                    S/
                    <input
                      inputMode="decimal"
                      className="sc-campo"
                      aria-label="Cuánto pagaste, en soles"
                      value={cuanto}
                      onChange={(e) => setCuanto(e.target.value)}
                      placeholder={ultima.total.toFixed(2)}
                      style={{ width: 110, minHeight: 44, padding: "8px 12px", borderRadius: 12, border: `1px solid ${color.renglon}`, font: "inherit" }}
                    />
                  </label>
                  <Boton
                    variante="lleno"
                    onClick={() => {
                      const n = Number(cuanto.replace(",", "."));
                      onCierre(ultima, { llego: "todo", cuando: Date.now(), ...(Number.isFinite(n) && n > 0 ? { pagado: Math.round(n * 100) / 100 } : {}) });
                    }}
                  >
                    Listo
                  </Boton>
                  <button type="button" style={enlace} onClick={() => onCierre(ultima, { llego: "todo", cuando: Date.now() })}>
                    Prefiero no decir
                  </button>
                </div>
              </>
            ) : !faltoAlgo ? (
              <>
                <b style={{ fontSize: 17, color: color.tinta }}>
                  ¿Llegó todo de tu compra{ultima.tienda ? ` en ${ultima.tienda}` : ""}?
                </b>
                <span style={{ ...lapiz, fontSize: 13.5 }}>Me ayuda a que «Mis gastos» cuente lo que de verdad compraste.</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                  <Boton variante="fantasma" onClick={() => setCuanto("")}>
                    Sí, todo
                  </Boton>
                  <Boton variante="fantasma" onClick={() => setFaltoAlgo(true)}>
                    Faltó algo
                  </Boton>
                  <Boton variante="fantasma" onClick={() => onCierre(ultima, { llego: "no-compre", cuando: Date.now() })}>
                    No la compré
                  </Boton>
                </div>
                <button type="button" style={enlace} onClick={() => onCierre(ultima, { llego: "ahora-no", cuando: Date.now() })}>
                  Ahora no
                </button>
              </>
            ) : (
              <>
                <b style={{ fontSize: 17, color: color.tinta }}>¿Qué faltó?</b>
                <span style={{ ...lapiz, fontSize: 13.5 }}>Lo que marques vuelve a tu lista.</span>
                <div style={{ display: "grid", gap: 2, marginTop: 4 }}>
                  {ultima.lineas.map((l) => {
                    const on = marcados.includes(l.nombre);
                    return (
                      <label key={l.nombre} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, fontSize: 15, color: color.tinta }}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => setMarcados((m) => (on ? m.filter((x) => x !== l.nombre) : [...m, l.nombre]))}
                          style={{ width: 20, height: 20, accentColor: color.tinta }}
                        />
                        {l.nombre}
                      </label>
                    );
                  })}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <Boton
                    variante="lleno"
                    disabled={marcados.length === 0}
                    onClick={() => onCierre(ultima, { llego: "falto", faltaron: marcados, cuando: Date.now() })}
                  >
                    {marcados.length === 0
                      ? "Marca lo que faltó"
                      : `Pasar ${marcados.length === 1 ? "1 producto" : `${marcados.length} productos`} a mi lista`}
                  </Boton>
                  <button type="button" style={enlace} onClick={() => setFaltoAlgo(false)}>
                    Volver
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {/* Con una lista a medias ya está «Seguir con mi lista»: dos botones que
            llevan al mismo lugar confunden (PO, 2026-12-11). */}
        {lista.length === 0 && (
          <button type="button" style={{ ...enlace, marginTop: 4 }} onClick={onNueva}>
            Empezar una lista nueva
          </button>
        )}
      </div>
    </div>
  );
}
