"use client";

// «Revisar y pedir», rediseñado el 2026-11-27 (PO: «está bien el flujo pero
// mejora el UX… demasiado texto, le faltan cards»). Wireframe aprobado:
//
//   ¿Dónde lo pides?
//   ┌ ◉ Wong Benavides · tu tienda ─┐   ← UN total: el de tu carrito
//   │ 6 productos         S/ 187.70 │
//   │ Envío a [Miraflores▾] S/ 9.90 │
//   │ Total               S/ 197.60 │
//   └───────────────────────────────┘
//   ┌ ○ Metro Schell Miraflores ────┐   ← tocarla = pedir allá
//   │ Ahorras S/ 8.10               │
//   │ 5 iguales: 164.90 vs 171.00 … │
//   └───────────────────────────────┘
//   [ Va: 6 · 1 ajuste ▸ ]  [ ¿Tarjeta con descuento? ▸ ]
//
// Reglas que no cambian con el diseño: el total es el que da la tienda; el
// envío se ve aparte y sumado a la vista; la comparación es solo del MISMO
// producto (lib/comparar.ts) y dice cuántos no entran; la tarjeta no resta.

import { Fragment, useState } from "react";
import { createPortal } from "react-dom";
import Boton from "@/app/ui/Boton";
import Hoja from "@/app/ui/Hoja";
import { color, fuente, lapiz, plata, radio, soles } from "@/app/ui/sistema";
import type { ProductoWong } from "@/lib/catalog";
import type { Tienda } from "@/lib/tienda";
import distritos from "@/data/distritos.json";
import { CADENA_POR_DEFECTO, cadenasDisponibles } from "@/lib/cadenas";
import { PRIME_EN_LA_COMPRA, primeEnEnvio, type ConPrime } from "@/lib/prime";
import { Dice } from "@/app/ui/Elenco";
import { Circulo, Tachado } from "@/app/ui/Lapiz";
import { convieneCambiar } from "@/lib/conviene";
import type { LineaAlla, Sugerencia } from "@/lib/comparar";

export const OTRO_DISTRITO = "Otro distrito";

export type EstadoEnvio =
  | { tipo: "sin-distrito" }
  | { tipo: "cargando" }
  | { tipo: "sin-respuesta" }
  | { tipo: "no-llega" }
  | { tipo: "listo"; precio: number; precioMaximo?: number; desde?: string; hasta?: string };

export type Lado = {
  tienda: Tienda;
  total?: number;
  iguales?: number;
  parecidos?: number;
  otraMarca?: number;
  // desde/hasta: la primera franja a ese precio (revisión de tendencias,
  // 2026-12-05: saber cuándo llega ANTES de ir a pagar, en cada supermercado).
  envio?: { hay: boolean; precio?: number; desde?: string; hasta?: string };
};

export type EstadoComparar =
  | { tipo: "nada" }
  | { tipo: "cargando" }
  | { tipo: "sin-respuesta" }
  | {
      tipo: "listo";
      comparados: number;
      parecidos?: ({ nombre: string; otro: string } & Partial<Corto>)[];
      otrasMarcas?: OtraMarca[];
      origen: Lado;
      destino: Lado;
      fuera: { nombre: string; motivo: string; sugerencia?: Sugerencia }[];
      equivalentes: Record<string, ProductoWong>;
      unidadesAlla?: Record<string, number>;
      porLinea?: Record<string, LineaAlla>; // cada producto como va allá (boletas lado a lado)
    };

// Otra marca del mismo tipo cuando la tuya no está allá (lib/comparar.ts).
type PorMedida = { precio: number; medida: "kg" | "L" | "un" };
type Corto = { tipo: string; corto: string; cortoAlla: string; aca?: PorMedida; alla?: PorMedida; pagaAca?: number; pagaAlla?: number };
export type OtraMarca = Partial<Corto> & {
  sku: string;
  nombre: string;
  otro: string;
  sku_alla: string;
  marca?: string;
  mismaMarca?: boolean; // va otro producto de tu marca (2026-12-10)
  aca?: PorMedida;
  alla?: PorMedida;
  opciones: { sku: string; nombre: string; corto?: string; precio?: number; porMedida?: PorMedida; favorita?: boolean; mismaMarca?: boolean }[];
};
// «otra marca» o «otro Bimbo»: lo que va allá, dicho como es.
const queCambia = (o: OtraMarca) => (o.mismaMarca && o.marca ? `otro ${marcaBonita(o.marca)}` : "otra marca");
const marcaBonita = (m: string) => (m === m.toUpperCase() ? m.charAt(0) + m.slice(1).toLowerCase() : m);
const porMedidaTexto = (m?: PorMedida) => (m ? `${soles(m.precio)} ${m.medida === "un" ? "c/u" : `el ${m.medida}`}` : "");

const redondo = (n: number) => Math.round(n * 100) / 100;

// VTEX devuelve las franjas con «+00:00», pero son hora de Lima (medido el
// 2026-11-27 a las 3:20 pm: la primera franja de Miraflores era «16:00»). Se
// lee la hora tal cual viene escrita.
export function franja(desde?: string, hasta?: string): string | null {
  if (!desde) return null;
  const h = (iso: string) => {
    const n = Number(iso.slice(11, 13));
    const m = iso.slice(14, 16);
    return `${n % 12 === 0 ? 12 : n % 12}${m !== "00" ? `:${m}` : ""}`;
  };
  const pm = (iso: string) => (Number(iso.slice(11, 13)) < 12 ? "am" : "pm");
  const dia = desde.slice(0, 10);
  const lima = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Lima" });
  const cuando =
    dia === lima(Date.now())
      ? "hoy"
      : dia === lima(Date.now() + 864e5)
        ? "mañana"
        : new Date(`${dia}T12:00:00`).toLocaleDateString("es-PE", { weekday: "long", day: "numeric" });
  // «17:00:59» es el final de la franja de las 4: se lee como «5 pm». Y
  // «19:59» es el final de la de las 7: «7–8 pm», no «7–7:59 pm» (2026-12-07).
  const fin = (iso: string) => {
    if (iso.slice(14, 16) !== "59") return iso;
    const hora = (Number(iso.slice(11, 13)) + 1) % 24;
    return `${iso.slice(0, 11)}${String(hora).padStart(2, "0")}:00${iso.slice(16)}`;
  };
  // Si la franja cruza el mediodía, cada hora con lo suyo: «11 am–12 m», no
  // «11–12 pm» (auditoría 2026-12-11, QA-06). Las 12 en punto son «m».
  const sufijo = (iso: string) => (iso.slice(11, 16) === "12:00" ? "m" : pm(iso));
  if (!hasta) return `${cuando} ${h(desde)} ${sufijo(desde)}`;
  const a = sufijo(desde);
  const b = sufijo(fin(hasta));
  return a === b ? `${cuando} ${h(desde)}–${h(fin(hasta))} ${b}` : `${cuando} ${h(desde)} ${a}–${h(fin(hasta))} ${b}`;
}

// --- Piezas ---------------------------------------------------------------

const tarjeta = (activa: boolean): React.CSSProperties => ({
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  textAlign: "left",
  padding: "14px 16px",
  borderRadius: radio.fila,
  // Sobre el fondo de boleta, toda tarjeta es blanca; la elegida, con borde de tinta.
  border: `${activa ? 2 : 1}px solid ${activa ? color.tinta : color.renglon}`,
  background: color.papel,
  fontFamily: fuente,
  color: color.tinta,
});

function Fila({
  izquierda,
  derecha,
  fuerte,
  suave,
}: {
  izquierda: React.ReactNode;
  derecha: React.ReactNode;
  fuerte?: boolean;
  suave?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 10,
        minHeight: 32,
        fontSize: fuerte ? 16 : 14,
        fontWeight: fuerte ? 700 : 400,
        color: suave ? color.lapiz : color.tinta,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <span style={{ minWidth: 0 }}>{izquierda}</span>
      <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{derecha}</span>
    </div>
  );
}

function Punto({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      style={{
        flex: "0 0 auto",
        width: 20,
        height: 20,
        borderRadius: 999,
        border: `2px solid ${on ? color.tinta : color.lapiz2}`,
        display: "grid",
        placeItems: "center",
      }}
    >
      {on && <span style={{ width: 10, height: 10, borderRadius: 999, background: color.tinta }} />}
    </span>
  );
}

function Sello({ children, tono = "pino" }: { children: React.ReactNode; tono?: "pino" | "aji" }) {
  return (
    <span
      style={{
        display: "inline-block",
        padding: "4px 10px",
        borderRadius: 999,
        fontSize: 12.5,
        fontWeight: 700,
        background: tono === "pino" ? color.pino : color.aji,
        color: tono === "pino" ? "#fff" : color.tinta,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

// --- Tu tienda: el carrito que se va a abrir ---------------------------------

export function TuTienda({
  tienda,
  cadena,
  actualizado,
  productos,
  monto,
  precioDeTienda,
  distrito,
  onDistrito,
  envio,
  conTarjeta,
  prime,
  onCambiarTienda,
  children,
}: {
  // El botón para pedir va dentro de la tarjeta (2026-12-04): fijo abajo tapaba
  // la comparación.
  children?: React.ReactNode;
  // Wong Prime de la familia (lib/prime.ts): gratis desde S/ 79.90, y se dice.
  prime?: ConPrime;
  tienda?: { nombre: string };
  // Cuánto descontaría la tienda con la tarjeta de la familia. Va aparte: la
  // tienda lo resta al pagar, no en el carrito.
  conTarjeta?: { tarjeta: string; ahorro: number; productos: number };
  cadena: string;
  actualizado?: string; // «4:05 p. m.»: cuándo dio la tienda estos precios
  productos: number;
  monto: number;
  precioDeTienda: boolean; // false = referencial: aún no lo confirmó la tienda
  distrito?: string;
  onDistrito: (d: string) => void;
  envio: EstadoEnvio;
  onCambiarTienda: () => void;
}) {
  const [detalle, setDetalle] = useState(false);
  const conEnvio = envio.tipo === "listo" && distrito !== OTRO_DISTRITO;
  const conPrime = conEnvio && envio.tipo === "listo" && envio.precio > 0 && !!prime?.aplica;
  const cobroEnvio = conEnvio && envio.tipo === "listo" && !conPrime ? envio.precio : 0;
  const textoEnvio =
    distrito === OTRO_DISTRITO
      ? "al pagar"
      : envio.tipo === "listo"
        ? envio.precio > 0
          ? `${envio.precioMaximo ? "desde " : ""}${soles(envio.precio)}`
          : "gratis"
        : envio.tipo === "cargando"
          ? "…"
          : envio.tipo === "no-llega"
            ? "no llega"
            : envio.tipo === "sin-respuesta"
              ? "al pagar"
              : "elige";

  return (
    <div style={tarjeta(true)}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 16, fontWeight: 700 }}>
            {tienda?.nombre ?? cadena}
          </span>
          <span style={{ ...lapiz, display: "block" }}>
            {tienda ? `Tu tienda${actualizado ? ` · precios de hoy, ${actualizado}` : ""}` : "Precios aproximados"} ·{" "}
            <button onClick={onCambiarTienda} style={enlace}>
              {tienda ? "cambiar" : "elegir tienda"}
            </button>
          </span>
        </span>
      </div>

      <Fila
        izquierda={`${productos} ${productos === 1 ? "producto" : "productos"}`}
        derecha={monto > 0 ? soles(monto) : "S/ —"}
      />
      <Fila
        izquierda={
          // La dirección se pregunta una sola vez, al empezar (PO, 2026-12-03):
          // aquí solo se dice. El selector queda para quien llegó sin distrito.
          distrito && distrito !== OTRO_DISTRITO ? (
            <span style={{ whiteSpace: "nowrap" }}>Envío a {distrito}</span>
          ) : (
          <label style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
            Envío a
            <select
              value={distrito ?? ""}
              onChange={(e) => onDistrito(e.target.value)}
              aria-label="Distrito de entrega"
              style={{
                font: "inherit",
                fontSize: 14,
                fontWeight: 500,
                minHeight: 36,
                maxWidth: 140,
                padding: "4px 6px",
                borderRadius: 10,
                border: `1.5px solid ${distrito ? color.renglon : color.aji}`,
                background: distrito ? color.papel2 : "#FFF7D6",
                color: color.tinta,
              }}
            >
              <option value="" disabled>
                tu distrito
              </option>
              {distritos.map((d) => (
                <option key={d.nombre} value={d.nombre}>
                  {d.nombre}
                </option>
              ))}
              <option value={OTRO_DISTRITO}>{OTRO_DISTRITO}</option>
            </select>
          </label>
          )
        }
        derecha={
          conPrime ? (
            <span>
              <s style={{ color: color.lapiz, fontWeight: 400 }}>{textoEnvio}</s> gratis
            </span>
          ) : (
            <span style={{ color: conEnvio ? color.tinta : color.lapiz }}>{textoEnvio}</span>
          )
        }
      />
      {envio.tipo === "no-llega" && distrito !== OTRO_DISTRITO && (
        <p style={{ ...lapiz, margin: "0 0 2px" }}>{cadena} no llega a tu dirección. Puedes recogerlo gratis en la tienda.</p>
      )}

      <div style={{ borderTop: `1px dashed ${color.renglon}`, margin: "8px 0 2px" }} />
      <Fila
        fuerte
        izquierda="Total"
        derecha={
          <span key={monto} className="sc-monto" style={{ ...plata, fontSize: 22, letterSpacing: "-0.02em" }}>
            {monto > 0 ? soles(redondo(monto + cobroEnvio)) : "S/ —"}
          </span>
        }
      />
      <p style={{ ...lapiz, margin: 0, textAlign: "right" }}>
        {/* Nunca «Sin cargo de envío» al lado de «no llega» (2026-12-04). */}
        {cobroEnvio > 0
          ? `${soles(monto)} + ${soles(cobroEnvio)} de envío`
          : conPrime
            ? "Envío gratis con tu Prime"
            : !distrito
              ? "Sin envío: elige tu distrito"
              : envio.tipo === "no-llega" && distrito !== OTRO_DISTRITO
                ? "Sin envío"
                : conEnvio && envio.tipo === "listo" && envio.precio === 0
                  ? "Envío gratis"
                  : envio.tipo === "cargando"
                    ? "Calculando el envío…"
                    : "El envío lo ves al pagar"}
        {!precioDeTienda && " · lo confirma la tienda"}
      </p>
      {/* Prime en una línea, la que cambia algo hoy (crítica 2026-12-07). */}
      {prime && !prime.aplica && conEnvio && envio.tipo === "listo" && envio.precio > 0 && (prime.faltan ?? 0) > 0 && (
        <p style={{ margin: "6px 0 0", fontSize: 13.5, color: color.tinta }}>
          Te faltan {soles(prime.faltan ?? 0)} para el envío gratis de Prime.
        </p>
      )}
      {children && <div style={{ marginTop: 14 }}>{children}</div>}
      {/* Lo demás, a un toque: la tarjeta solo lleva lo que decide la compra. */}
      <button
        type="button"
        onClick={() => setDetalle((x) => !x)}
        aria-expanded={detalle}
        style={{ ...enlace, ...lapiz, minHeight: 44, marginTop: 4 }}
      >
        {detalle ? "Ocultar el detalle ▴" : "Ver el detalle ▾"}
      </button>
      {detalle && (
        <div style={{ display: "grid", gap: 8, paddingBottom: 4 }}>
          <p style={{ ...lapiz, margin: 0 }}>
            El horario y el pago los eliges en {cadena}.
            {tienda ? ` Para que te cobren estos precios, elige ${tienda.nombre}.` : ""}
          </p>
          {conEnvio && envio.tipo === "listo" && franja(envio.desde, envio.hasta) && (
            <p style={{ ...lapiz, margin: 0 }}>Primer horario: {franja(envio.desde, envio.hasta)}.</p>
          )}
          {conTarjeta && (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: 12,
                background: color.papel2,
                border: `1.5px dashed ${color.renglon}`,
              }}
            >
              <Fila
                izquierda={<span style={{ fontWeight: 700 }}>Con tu {conTarjeta.tarjeta}</span>}
                derecha={<span style={{ ...plata, fontWeight: 700 }}>−{soles(conTarjeta.ahorro)}</span>}
              />
              <p style={{ ...lapiz, margin: 0 }}>
                En {conTarjeta.productos} {conTarjeta.productos === 1 ? "producto" : "productos"} con precio especial.{" "}
                {cadena} te lo descuenta al pagar con ella.
              </p>
            </div>
          )}
          {/* «Te faltan…» ya está arriba: aquí no se repite. */}
          {prime && <TuPrime prime={prime} conEnvio={conEnvio && envio.tipo === "listo" && envio.precio > 0 && prime.aplica} />}
        </div>
      )}
    </div>
  );
}

// «Tu Wong Prime» (PO, 2026-12-05): lo que Prime hace en ESTA compra. Lo que
// cuenta lleva ✓; las ofertas Prime, que no podemos ver, llevan ○ y se dice que
// no están en el total. Nunca un precio Prime inventado.
// El envío solo se nombra si Wong cobra envío a esa dirección: con «no llega» o
// sin respuesta, decir «envío gratis ✓» sería prometer algo que no hay.
function TuPrime({ prime, conEnvio }: { prime: ConPrime; conEnvio: boolean }) {
  const filas: { hecho: boolean; texto: string }[] = [
    ...(!conEnvio
      ? []
      : prime.aplica
        ? [{ hecho: true, texto: `Envío gratis (compras desde ${soles(prime.desde)}). Wong lo confirma al pagar.` }]
        : [{ hecho: false, texto: `Envío gratis desde ${soles(prime.desde)}: te faltan ${soles(prime.faltan ?? 0)}.` }]),
    { hecho: true, texto: PRIME_EN_LA_COMPRA.bonus },
    { hecho: false, texto: PRIME_EN_LA_COMPRA.ofertas },
  ];
  return (
    <section
      aria-label="Tu Wong Prime"
      style={{
        padding: "10px 12px",
        borderRadius: 12,
        background: color.papel2,
        border: `1.5px dashed ${color.renglon}`,
      }}
    >
      <p style={{ margin: "0 0 4px", fontWeight: 700, fontSize: 14 }}>Tu Wong Prime</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 4 }}>
        {filas.map((f) => (
          <li key={f.texto} style={{ ...lapiz, display: "flex", gap: 8, margin: 0 }}>
            <span aria-hidden style={{ width: 14, flex: "none", color: f.hecho ? color.tinta : color.lapiz2, fontWeight: 700 }}>
              {f.hecho ? "✓" : "○"}
            </span>
            <span style={{ color: f.hecho ? color.tinta : color.lapiz }}>{f.texto}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ¿Esta comparación dice algo? Si la otra cadena no contestó o no vende nada de
// la lista, no hay tarjeta: se nombra en una sola línea al final.
export function comparable(e: EstadoComparar): boolean {
  return (
    e.tipo === "listo" &&
    e.comparados + (e.parecidos?.length ?? 0) + (e.otrasMarcas?.length ?? 0) > 0 &&
    e.origen.total != null &&
    e.destino.total != null
  );
}

// La cuenta de «cuánto menos» contra otra cadena, con el envío solo si se
// conoce en los DOS lados (ahorro realista). Una sola regla para la fila de
// Revisar y para el aviso de la barra de Mi lista (mapa del viaje, 2026-12-04).
export function cuentaConOtra(origen: Lado, destino: Lado, conDistrito: boolean, tarjetas?: string[]) {
  const conEnvio =
    conDistrito && !!origen.envio?.hay && !!destino.envio?.hay &&
    origen.envio.precio != null && destino.envio.precio != null;
  // Wong Prime (lib/prime.ts): el envío de Wong es gratis desde S/ 79.90.
  const prime = (l: Lado) => primeEnEnvio(l.tienda.cadena, tarjetas, l.total);
  const cobro = (l: Lado) => (conEnvio && !prime(l)?.aplica ? l.envio!.precio! : 0);
  const total = (l: Lado) => redondo((l.total ?? 0) + cobro(l));
  return { conEnvio, prime, total, diferencia: redondo(total(origen) - total(destino)) };
}

// ¿Se recomienda pedir allá? Solo con la lista completa y un ahorro de verdad
// (lib/conviene.ts, auditoría 2026-12-11). La misma regla para la tarjeta de
// «Dónde te conviene», la fila y la barra de Mi lista.
export function convieneOtra(e: EstadoComparar, conDistrito: boolean, tarjetas?: string[]): boolean {
  if (e.tipo !== "listo" || !comparable(e)) return false;
  // Con un producto de otro tamaño que no se compara, no es la misma compra (2026-12-14).
  if (Object.values(e.porLinea ?? {}).some((x) => x.noComparable)) return false;
  const cubiertos = e.comparados + (e.parecidos?.length ?? 0) + (e.otrasMarcas?.length ?? 0);
  const { total, diferencia } = cuentaConOtra(e.origen, e.destino, conDistrito, tarjetas);
  return convieneCambiar({ cubiertos, todos: cubiertos + e.fuera.length, diferencia, totalAca: total(e.origen) });
}

// --- La otra cadena: tocarla es pedir allá ------------------------------------

export function OtraTienda({
  estado,
  conDistrito,
  nombreCadena,
  tarjetas,
  onPedirAlla,
  onOtraMarca,
  onLadoALado,
  modo = "fila",
}: {
  onLadoALado?: () => void; // abre las boletas lado a lado (2026-12-14)
  // «destacada»: la que te conviene, arriba y con su botón. «fila»: una línea
  // con el total y la diferencia; se abre para ver la cuenta (2026-12-04).
  modo?: "destacada" | "fila";
  estado: EstadoComparar;
  conDistrito: boolean;
  tarjetas?: string[]; // las de la familia: Wong Prime cambia el envío de Wong
  nombreCadena: (t: Tienda) => string;
  // sinEstos: los de otra marca que la familia prefiere elegir allá ella misma.
  onPedirAlla: (sinEstos?: string[]) => void;
  // «Cambiar» la otra marca (sku de allá) o «no quiero otra marca» ("no").
  onOtraMarca?: (skuAca: string, eleccion: string) => void;
}) {
  const [verFuera, setVerFuera] = useState(false);
  const [abierta, setAbierta] = useState(false);
  const [cambiando, setCambiando] = useState<OtraMarca | null>(null);
  const conTuMarca = !!cambiando?.opciones.some((o) => o.mismaMarca);
  const opcionesEnOrden = cambiando
    ? [...cambiando.opciones.filter((o) => o.mismaMarca), ...cambiando.opciones.filter((o) => !o.mismaMarca)]
    : [];
  const [elegida, setElegida] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  if (estado.tipo === "nada") return null;

  if (estado.tipo !== "listo")
    return (
      <div style={{ ...tarjeta(false), display: "flex", gap: 10, alignItems: "center" }}>
        <Punto on={false} />
        <span className={estado.tipo === "cargando" ? "sc-pulso" : undefined} style={lapiz}>
          {estado.tipo === "cargando"
            ? "Comparando con el otro supermercado…"
            : "Ahora no pude comparar: una de las tiendas no contestó."}
        </span>
      </div>
    );

  const { origen, destino, comparados, fuera } = estado;
  const parecidos = estado.parecidos ?? [];
  const otrasMarcas = estado.otrasMarcas ?? [];
  const otra = nombreCadena(destino.tienda);
  if (comparados + parecidos.length + otrasMarcas.length === 0 || origen.total == null || destino.total == null)
    return (
      // La Piña: lo que no depende de nosotros (app/ui/Elenco.tsx).
      <div style={{ ...tarjeta(false), paddingBottom: 2 }}>
        <Dice quien="pina">{otra} no vende nada de tu lista, así que no hay nada que comparar.</Dice>
      </div>
    );

  const { conEnvio, prime, total, diferencia } = cuentaConOtra(origen, destino, conDistrito, tarjetas);
  const masBarata = diferencia > 0;
  const envioDe = (l: Lado) =>
    prime(l)?.aplica && l.envio!.precio! > 0 ? "gratis con Prime" : l.envio!.precio! > 0 ? soles(l.envio!.precio!) : "gratis";
  const todos = comparados + parecidos.length + otrasMarcas.length + fuera.length;

  // Un total de menos productos no se pone al lado del tuyo con un «+» o un
  // «menos» (auditoría 2026-12-11, A-01 y B-02): se dice cuántos no tiene.
  const conviene = convieneOtra(estado, conDistrito, tarjetas);
  const faltanAlla = fuera.length;
  const etiqueta =
    faltanAlla > 0
      ? `no tiene ${faltanAlla}`
      : masBarata
        ? // Con parecidos no es la misma compra: se dice «menos», no «ahorras».
          parecidos.length || otrasMarcas.length || !conviene ? `${soles(diferencia)} menos` : `Ahorras ${soles(diferencia)}`
        : diferencia === 0
          ? "Igual"
          : `${soles(-diferencia)} más`;

  const sinComparar = fuera.length > 0 && (
    <div style={{ paddingTop: 6 }}>
      <button onClick={() => setVerFuera((x) => !x)} aria-expanded={verFuera} style={{ ...enlace, ...lapiz, minHeight: 36 }}>
        Sin comparar ({fuera.length}) {verFuera ? "▴" : "▾"}
      </button>
      {verFuera &&
        fuera.map((f) => (
          <p key={f.nombre} style={{ ...lapiz, margin: "2px 0" }}>
            {f.nombre} · {f.motivo}
            {f.sugerencia && (
              <span style={{ display: "block", color: color.tinta }}>
                Allá hay {f.sugerencia.nombre}
                {f.sugerencia.precio != null ? ` a ${soles(f.sugerencia.precio)}` : ""}
              </span>
            )}
          </p>
        ))}
      {masBarata && verFuera && (
        <p style={{ ...lapiz, margin: "4px 0 0" }}>Si pides en {otra}, esos los vuelvo a buscar allá.</p>
      )}
    </div>
  );

  // Lo que cambia allá, corto (Fiore, 2026-12-06: «está muy cargado»): una
  // fila por producto, lo que va allá arriba y lo que reemplaza abajo, con la
  // diferencia por kilo. La de otra marca se toca para cambiarla.
  // La diferencia como la piensa la familia (crítica de diseño, 2026-12-07):
  // primero por lo que se lleva («S/ 2.00 más»), y debajo por kilo o litro.
  const diferenciaPorMedida = (aca?: PorMedida, alla?: PorMedida) => {
    if (!aca || !alla || aca.medida !== alla.medida || alla.medida === "un") return undefined;
    const d = Math.round((alla.precio - aca.precio) * 100) / 100;
    return Math.abs(d) < 0.01 ? undefined : `${soles(Math.abs(d))} ${d < 0 ? "menos" : "más"} el ${alla.medida}`;
  };
  const delta = (pagaAca?: number, pagaAlla?: number, aca?: PorMedida, alla?: PorMedida) => {
    if (pagaAca == null || pagaAlla == null) {
      // Sin lo que cuesta la línea, al menos por medida.
      return { principal: diferenciaPorMedida(aca, alla), detalle: undefined, masBarato: !!aca && !!alla && alla.precio < aca.precio };
    }
    const d = Math.round((pagaAlla - pagaAca) * 100) / 100;
    return {
      principal: Math.abs(d) < 0.01 ? "mismo precio" : `${soles(Math.abs(d))} ${d < 0 ? "menos" : "más"}`,
      detalle: diferenciaPorMedida(aca, alla),
      masBarato: d < 0,
    };
  };
  const cambios = [
    ...otrasMarcas.map((o) => ({
      clave: `o${o.sku}`,
      marca: true,
      cortoAlla: o.cortoAlla ?? o.otro,
      corto: o.corto ?? o.nombre,
      tipo: o.tipo,
      ...(({ principal, detalle, masBarato }) => ({ delta: principal, detalle, masBarato }))(delta(o.pagaAca, o.pagaAlla, o.aca, o.alla)),
      queCambia: queCambia(o),
      otra: o as OtraMarca | undefined,
    })),
    ...parecidos.map((p) => ({
      clave: `p${p.nombre}`,
      marca: false,
      cortoAlla: p.cortoAlla ?? p.otro,
      corto: p.corto ?? p.nombre,
      tipo: p.tipo,
      ...(({ principal, detalle, masBarato }) => ({ delta: principal, detalle, masBarato }))(delta(p.pagaAca, p.pagaAlla, p.aca, p.alla)),
      queCambia: "otro tamaño",
      otra: undefined as OtraMarca | undefined,
    })),
  ];
  // Cuántos cambios trae el «menos»: se dice al lado del titular.
  const conCambios =
    parecidos.length && otrasMarcas.length
      ? `con ${cambios.length} cambios de marca o tamaño`
      : otrasMarcas.length
        ? otrasMarcas.some((o) => o.mismaMarca)
          ? `con ${otrasMarcas.length === 1 ? "1 cambio" : `${otrasMarcas.length} cambios`} de producto`
          : `con ${otrasMarcas.length} de otra marca`
        : parecidos.length
          ? `con ${parecidos.length} de otro tamaño`
          : "";

  const cuenta = (
    <>
      {/* La cuenta, en dos columnas: los mismos productos en las dos. */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) auto auto",
          columnGap: 12,
          rowGap: 2,
          marginTop: 10,
          fontSize: 13,
          color: color.lapiz,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span style={{ whiteSpace: "nowrap" }}>
          Comparé {comparados + parecidos.length + otrasMarcas.length} de {todos}
        </span>
        <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{nombreCadena(origen.tienda)}</span>
        <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{otra}</span>
        {comparados > 0 && (
          <>
            <span>Igual en los dos ({comparados})</span>
            <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{soles(origen.iguales ?? origen.total)}</span>
            <span style={{ textAlign: "right", whiteSpace: "nowrap", color: color.tinta }}>{soles(destino.iguales ?? destino.total)}</span>
          </>
        )}
        {cambios.length > 0 && (
          <>
            <span>Con cambios ({cambios.length})</span>
            <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{soles(redondo((origen.parecidos ?? 0) + (origen.otraMarca ?? 0)))}</span>
            <span style={{ textAlign: "right", whiteSpace: "nowrap", color: color.tinta }}>{soles(redondo((destino.parecidos ?? 0) + (destino.otraMarca ?? 0)))}</span>
          </>
        )}
        {conEnvio && (
          <>
            <span>Envío</span>
            <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{envioDe(origen)}</span>
            <span style={{ textAlign: "right", whiteSpace: "nowrap", color: color.tinta }}>{envioDe(destino)}</span>
            {(origen.envio?.desde || destino.envio?.desde) && (
              <>
                <span>Llega</span>
                <span style={{ textAlign: "right", whiteSpace: "nowrap" }}><Llega texto={franja(origen.envio?.desde, origen.envio?.hasta)} /></span>
                <span style={{ textAlign: "right", whiteSpace: "nowrap", color: color.tinta }}><Llega texto={franja(destino.envio?.desde, destino.envio?.hasta)} /></span>
              </>
            )}
          </>
        )}
        <span style={{ fontWeight: 700, color: color.tinta }}>Total</span>
        <span style={{ textAlign: "right", whiteSpace: "nowrap", fontWeight: 700, color: color.tinta }}>{soles(total(origen))}</span>
        <span style={{ textAlign: "right", whiteSpace: "nowrap", fontWeight: 700, color: color.tinta }}>{soles(total(destino))}</span>
      </div>
      {cambios.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <p style={{ ...lapiz, margin: "0 0 2px", fontSize: 13 }}>
            {cambios.length === 1 ? "Lo que cambia allá" : `Lo que cambia allá (${cambios.length})`}
          </p>
          {cambios.map((c) => {
            const dentro = (
              <>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ ...lapiz, display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5 }}>
                    <span>
                      {c.tipo ? `${c.tipo} · ` : ""}
                      {c.queCambia}
                    </span>
                    {c.delta && <span style={{ whiteSpace: "nowrap", fontWeight: 600, color: c.masBarato ? color.tinta : color.lapiz }}>{c.delta}</span>}
                  </span>
                  <span style={{ display: "block", fontSize: 15, fontWeight: 600, color: color.tinta, margin: "1px 0" }}>{c.cortoAlla}</span>
                  <span style={{ ...lapiz, display: "block", fontSize: 13 }}>en vez de {c.corto}</span>
                  {c.detalle && <span style={{ ...lapiz, display: "block", fontSize: 12.5 }}>({c.detalle})</span>}
                </span>
                {c.otra && onOtraMarca && <span aria-hidden style={{ ...lapiz, fontSize: 20, lineHeight: 1 }}>›</span>}
              </>
            );
            const fila: React.CSSProperties = {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "10px 0",
              minHeight: 44,
              borderTop: `1px solid ${color.renglon}`,
            };
            return c.otra && onOtraMarca ? (
              <button
                key={c.clave}
                type="button"
                aria-label={`Cambiar ${c.cortoAlla}`}
                onClick={() => {
                  setElegida(c.otra!.sku_alla);
                  setCambiando(c.otra!);
                }}
                className="sc-boton"
                style={{ all: "unset", boxSizing: "border-box", width: "100%", cursor: "pointer", fontFamily: fuente, ...fila }}
              >
                {dentro}
              </button>
            ) : (
              <div key={c.clave} style={fila}>
                {dentro}
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  // Nada cambia de marca sin que la familia lo vea (PO, 2026-12-06): si va
  // otra marca, primero se dice cuál.
  const pedir = () => (otrasMarcas.length ? setConfirmar(true) : onPedirAlla());
  // En portal: la tarjeta vive dentro de una columna con transición, y una hoja
  // fija ahí dentro quedaba encerrada en la columna.
  const enPortal = (n: React.ReactNode) => (typeof document === "undefined" ? null : createPortal(n, document.body));
  const hojas = enPortal(
    <>
      {cambiando && (
        <Hoja
          titulo={conTuMarca ? `Otra opción en ${otra}` : `Otra marca en ${otra}`}
          sub={`En vez de ${cambiando.corto ?? cambiando.nombre}${cambiando.aca ? ` · ${porMedidaTexto(cambiando.aca)}` : ""}`}
          onCerrar={() => setCambiando(null)}
          pie={
            <div style={{ display: "grid", gap: 8 }}>
              <Boton
                variante="lleno"
                style={{ width: "100%" }}
                onClick={() => {
                  if (elegida) onOtraMarca?.(cambiando.sku, elegida);
                  setCambiando(null);
                }}
              >
                Usar esta
              </Boton>
              <Boton
                variante="fantasma"
                style={{ width: "100%" }}
                onClick={() => {
                  onOtraMarca?.(cambiando.sku, "no");
                  setCambiando(null);
                }}
              >
                {conTuMarca ? "No quiero ninguno de estos" : "No quiero otra marca para este"}
              </Boton>
            </div>
          }
        >
          <div role="radiogroup" aria-label={conTuMarca ? "Otra opción" : "Otra marca"}>
            {/* De tu marca primero, y luego las otras (2026-12-10); los títulos solo si hay de las dos. */}
            {opcionesEnOrden.map((op, i) => (
              <Fragment key={op.sku}>
              {conTuMarca && opcionesEnOrden.some((x) => !x.mismaMarca) && (i === 0 || !op.mismaMarca !== !opcionesEnOrden[i - 1].mismaMarca) && (
                <p style={{ ...lapiz, margin: i === 0 ? "0" : "14px 0 0", fontSize: 13 }}>
                  {op.mismaMarca ? `De ${marcaBonita(cambiando.marca ?? "tu marca")}` : "Otra marca"}
                </p>
              )}
              <button
                type="button"
                role="radio"
                aria-checked={elegida === op.sku}
                onClick={() => setElegida(op.sku)}
                style={{
                  all: "unset",
                  boxSizing: "border-box",
                  width: "100%",
                  display: "flex",
                  gap: 10,
                  alignItems: "flex-start",
                  padding: "12px 0",
                  borderBottom: `1px solid ${color.renglon}`,
                  cursor: "pointer",
                  fontFamily: fuente,
                }}
              >
                <span
                  aria-hidden
                  style={{
                    flex: "none",
                    width: 16,
                    height: 16,
                    marginTop: 2,
                    borderRadius: "50%",
                    border: `2px solid ${color.tinta}`,
                    background: elegida === op.sku ? color.tinta : "transparent",
                  }}
                />
                <span style={{ fontSize: 15, color: color.tinta }}>
                  {op.corto ?? op.nombre}
                  <span style={{ ...lapiz, display: "block", fontSize: 13 }}>
                    {op.precio != null ? soles(op.precio) : ""}
                    {op.porMedida ? ` · ${porMedidaTexto(op.porMedida)}` : ""}
                    {op.favorita ? " · tu marca favorita" : ""}
                  </span>
                </span>
              </button>
              </Fragment>
            ))}
          </div>
          <p style={{ ...lapiz, margin: "10px 0 0" }}>Me acuerdo de lo que elijas para la próxima.</p>
        </Hoja>
      )}
      {confirmar && (
        <Hoja
          titulo={
            otrasMarcas.some((o) => o.mismaMarca)
              ? otrasMarcas.length === 1
                ? "1 va con otro producto"
                : `${otrasMarcas.length} van con otro producto`
              : otrasMarcas.length === 1
                ? "1 va con otra marca"
                : `${otrasMarcas.length} van con otra marca`
          }
          sub={
            otrasMarcas.some((o) => o.mismaMarca)
              ? `Lo que pediste no está en ${otra}. Esto es lo que llevaría tu carrito:`
              : `Tu marca no está en ${otra}. Esto es lo que llevaría tu carrito:`
          }
          onCerrar={() => setConfirmar(false)}
          pie={
            <div style={{ display: "grid", gap: 8 }}>
              <Boton
                variante="lleno"
                style={{ width: "100%" }}
                onClick={() => {
                  setConfirmar(false);
                  onPedirAlla();
                }}
              >
                Pedir en {otra} con estas
              </Boton>
              <Boton
                variante="fantasma"
                style={{ width: "100%" }}
                onClick={() => {
                  setConfirmar(false);
                  onPedirAlla(otrasMarcas.map((o) => o.sku));
                }}
              >
                {otrasMarcas.length === 1 ? "Elegirlo yo" : "Elegirlos yo"} en {otra}
              </Boton>
              <Boton variante="fantasma" style={{ width: "100%" }} onClick={() => setConfirmar(false)}>
                Mejor sigo en {nombreCadena(origen.tienda)}
              </Boton>
            </div>
          }
        >
          {otrasMarcas.map((o) => (
            <div key={o.sku} style={{ padding: "10px 0", borderBottom: `1px solid ${color.renglon}` }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: color.tinta, display: "block" }}>{o.cortoAlla ?? o.otro}</span>
              <span style={{ ...lapiz, display: "block", fontSize: 13 }}>en vez de {o.corto ?? o.nombre}</span>
            </div>
          ))}
        </Hoja>
      )}
    </>
  );

  if (modo === "destacada")
    return (
      <div style={tarjeta(true)}>
        {hojas}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 16, fontWeight: 700 }}>{destino.tienda.nombre}</span>
            {/* El «menos» dice de dónde sale: si trae cambios, cuántos (crítica 2026-12-07). */}
            {conviene && conCambios && <span style={{ ...lapiz, display: "block", fontSize: 13 }}>{conCambios}</span>}
          </span>
          {/* Lo que conviene, encerrado a lápiz como en una boleta (2026-12-05). */}
          {conviene ? (
            <Circulo>
              <span style={{ fontSize: 14, fontWeight: 700, color: color.tinta, whiteSpace: "nowrap" }}>{etiqueta}</span>
            </Circulo>
          ) : (
            <Sello>{etiqueta}</Sello>
          )}
        </div>
        {cuenta}
        {sinComparar}
        <div style={{ marginTop: 14 }}>
          <Boton variante="lleno" style={{ width: "100%" }} onClick={pedir}>
            Pedir en {otra}
          </Boton>
        </div>
        {onLadoALado && (
          <div style={{ marginTop: 8, textAlign: "center" }}>
            <Boton variante="suave" chico onClick={onLadoALado}>
              Ver las boletas lado a lado
            </Boton>
          </div>
        )}
      </div>
    );

  // Una fila: el nombre, el total con envío y la diferencia. Se abre al tocarla.
  return (
    <div style={{ borderTop: `1px solid ${color.renglon}` }}>
      {hojas}
      <button
        type="button"
        onClick={() => setAbierta((x) => !x)}
        aria-expanded={abierta}
        className="sc-boton"
        style={{
          all: "unset",
          boxSizing: "border-box",
          width: "100%",
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) auto auto auto",
          alignItems: "center",
          columnGap: 10,
          minHeight: 48,
          cursor: "pointer",
          fontFamily: fuente,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 700, color: color.tinta, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {destino.tienda.nombre}
        </span>
        <span style={{ fontSize: 15, color: faltanAlla > 0 ? color.lapiz : color.tinta }}>{faltanAlla > 0 ? "" : soles(total(destino))}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: conviene ? color.tinta : color.lapiz, minWidth: 52, textAlign: "right" }}>
          {etiqueta}
        </span>
        <span aria-hidden style={{ ...lapiz, display: "inline-block", transform: abierta ? "rotate(90deg)" : undefined }}>›</span>
      </button>
      {abierta && (
        <div style={{ paddingBottom: 12 }}>
          {cuenta}
          {sinComparar}
          <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
            {onLadoALado && (
              <Boton variante="fantasma" chico onClick={onLadoALado}>
                Ver lado a lado
              </Boton>
            )}
            {(masBarata || faltanAlla > 0) && (
              <Boton variante="fantasma" chico onClick={pedir}>
                {faltanAlla > 0 ? `Pedir en ${otra} sin ${faltanAlla === 1 ? "1 producto" : `${faltanAlla} productos`}` : `Pedir en ${otra}`}
              </Boton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function Desplegable({
  titulo,
  resumen,
  children,
}: {
  titulo: string;
  resumen?: string;
  children: React.ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div style={{ ...tarjeta(false), padding: 0 }}>
      <button
        onClick={() => setAbierto((x) => !x)}
        aria-expanded={abierto}
        style={{
          display: "flex",
          width: "100%",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
          minHeight: 52,
          padding: "0 16px",
          background: "none",
          border: "none",
          font: "inherit",
          fontSize: 14.5,
          fontWeight: 700,
          color: color.tinta,
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <span>{titulo}</span>
        <span style={{ ...lapiz, fontWeight: 500, whiteSpace: "nowrap" }}>
          {resumen} {abierto ? "▴" : "▾"}
        </span>
      </button>
      {abierto && <div style={{ padding: "0 16px 14px" }}>{children}</div>}
    </div>
  );
}

const NINGUNA = "Ninguna";

// La fila de la tarjeta, y la hoja donde se responde. Se guarda en el perfil y
// NO toca ningún monto: el descuento lo aplica la tienda al pagar.
export function FilaPago({
  pago,
  onAbrir,
}: {
  pago?: { tarjetas: string[]; otra?: string };
  onAbrir: () => void;
}) {
  const dichas = [...(pago?.tarjetas ?? []).filter((t) => t !== NINGUNA), ...(pago?.otra ? [pago.otra] : [])];
  return (
    <button
      onClick={onAbrir}
      className="sc-boton"
      style={{
        ...tarjeta(false),
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        minHeight: 52,
        padding: "0 16px",
        cursor: "pointer",
        fontSize: 14.5,
        fontWeight: 700,
      }}
    >
      <span>{pago ? "Tu forma de pago" : "¿Tienes tarjeta con descuento?"}</span>
      <span style={{ ...lapiz, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {pago ? (dichas.length ? dichas.join(" · ") : "Ninguna") : ""} ›
      </span>
    </button>
  );
}

// La hoja donde se responde. Vive en la raíz de la página (como la de la
// tienda): dentro de una pantalla animada quedaría debajo del botón de pedir.
// La elección de tarjetas, compartida por la hoja de «Revisar y pedir» y por el
// paso «¿Pagas con alguna?» del inicio. Cada cadena ofrece las suyas
// (lib/cadenas.ts): Tarjeta Cencosud y Wong Prime en Wong, Tarjeta Sip en
// Plaza Vea. Lo marcado en otra cadena se conserva aunque aquí no se vea.
export function usarTarjetas(pago: { tarjetas: string[]; otra?: string } | undefined, cadena: string) {
  const [marcadas, setMarcadas] = useState<string[]>(pago?.tarjetas ?? []);
  const [otra, setOtra] = useState(pago?.otra ?? "");
  const [conOtra, setConOtra] = useState(!!pago?.otra);
  const listo = marcadas.length > 0 || (conOtra && otra.trim().length > 0);
  const propias = cadenasDisponibles().find((c) => c.nombre === cadena)?.tarjetas ?? CADENA_POR_DEFECTO.tarjetas;
  const opciones = [...propias, NINGUNA];

  const alternar = (t: string) => {
    if (t === NINGUNA) {
      setMarcadas([NINGUNA]);
      setConOtra(false);
      return;
    }
    setMarcadas((xs) => {
      const sin = xs.filter((x) => x !== NINGUNA);
      return sin.includes(t) ? sin.filter((x) => x !== t) : [...sin, t];
    });
  };

  const chips = (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {opciones.map((t) => (
          <Boton
            key={t}
            variante={marcadas.includes(t) ? "lleno" : "fantasma"}
            aria-pressed={marcadas.includes(t)}
            onClick={() => alternar(t)}
            style={{ minHeight: 44 }}
          >
            {marcadas.includes(t) ? "✓ " : ""}
            {t}
          </Boton>
        ))}
        <Boton
          variante={conOtra ? "lleno" : "fantasma"}
          aria-pressed={conOtra}
          onClick={() => {
            setConOtra((x) => !x);
            setMarcadas((xs) => xs.filter((x) => x !== NINGUNA));
          }}
          style={{ minHeight: 44 }}
        >
          {conOtra ? "✓ " : ""}Otra
        </Boton>
      </div>
      {conOtra && (
        <input
          value={otra}
          onChange={(e) => setOtra(e.target.value)}
          placeholder="¿Cuál? Ej. BBVA, Ripley"
          maxLength={40}
          aria-label="Otra tarjeta"
          autoFocus
          className="sc-campo"
          style={{
            font: "inherit",
            fontSize: 16,
            width: "100%",
            boxSizing: "border-box",
            marginTop: 12,
            padding: "12px 14px",
            borderRadius: 14,
            border: `1.5px solid ${color.renglon}`,
            background: color.papel,
            color: color.tinta,
          }}
        />
      )}
      {marcadas.includes("Wong Prime") && (
        <p style={{ ...lapiz, margin: "12px 0 0" }}>Con Prime, el envío de Wong sale gratis desde S/ 79.90: te lo mostramos así en el total.</p>
      )}
    </>
  );

  return { chips, listo, guardar: () => [marcadas, conOtra ? otra : undefined] as const };
}

export function HojaPago({
  pago,
  cadena,
  onPago,
  onCerrar,
}: {
  pago?: { tarjetas: string[]; otra?: string };
  cadena: string;
  onPago: (tarjetas: string[], otra?: string) => void;
  onCerrar: () => void;
}) {
  const { chips, listo, guardar } = usarTarjetas(pago, cadena);
  return (
    <Hoja
      titulo="¿Pagas con alguna de estas?"
      sub={`${cadena} aplica tu descuento al pagar. Aquí no lo restamos todavía: solo lo anotamos.`}
      onCerrar={onCerrar}
      pie={
        <Boton
          variante="lleno"
          disabled={!listo}
          style={{ width: "100%" }}
          onClick={() => {
            onPago(...guardar());
            onCerrar();
          }}
        >
          {listo ? "Guardar" : "Elige al menos una"}
        </Boton>
      }
    >
      {chips}
    </Hoja>
  );
}

const enlace: React.CSSProperties = {
  background: "none",
  border: "none",
  padding: 0,
  font: "inherit",
  color: color.tinta,
  textDecoration: "underline",
  cursor: "pointer",
};

// --- Tottus: solo para comparar ---------------------------------------------
//
// Decisión de la PO (2026-11-27): Tottus no deja llenar su carrito desde fuera
// (lib/tottus.ts), así que se compara y no se pide. Si conviene, «paso a paso»:
// la lista con el enlace de cada producto, su cantidad y una casilla para
// marcar lo ya agregado, que se recuerda en este celular. Se avisa ANTES de que
// el carrito no se llena solo.

export type EstadoTottus =
  | { tipo: "nada" }
  | { tipo: "cargando" }
  | { tipo: "sin-respuesta" }
  | {
      tipo: "listo";
      comparados: number;
      origen: { tienda: Tienda; total?: number };
      total: number;
      totalCmr?: number;
      lineas: { sku: string; nombre: string; url: string; unidades: number; precio: number; cmr?: number }[];
      fuera: { nombre: string; motivo: string }[];
    };

export function TottusCard({
  estado,
  nombreOrigen,
  conCmr,
  onPasoAPaso,
}: {
  estado: EstadoTottus;
  nombreOrigen: string;
  conCmr: boolean; // la familia dijo tener CMR
  onPasoAPaso: () => void;
}) {
  const [verFuera, setVerFuera] = useState(false);
  const [abierta, setAbierta] = useState(false);
  if (estado.tipo === "nada") return null;
  if (estado.tipo !== "listo")
    return (
      <div style={{ ...tarjeta(false), display: "flex", gap: 10, alignItems: "center" }}>
        <Punto on={false} />
        <span className={estado.tipo === "cargando" ? "sc-pulso" : undefined} style={lapiz}>
          {estado.tipo === "cargando" ? "Comparando con Tottus…" : "Ahora no pude comparar con Tottus: no contestó."}
        </span>
      </div>
    );

  const { origen, comparados, total, totalCmr, fuera } = estado;
  if (comparados === 0 || origen.total == null)
    return (
      <div style={{ ...tarjeta(false), display: "flex", gap: 10, alignItems: "center" }}>
        <Punto on={false} />
        <span style={lapiz}>No encontré los mismos productos en Tottus, así que no puedo comparar.</span>
      </div>
    );

  const suyo = conCmr && totalCmr != null ? totalCmr : total;
  const diferencia = redondo(origen.total - suyo);

  // Sin toda la lista, un total de menos productos no se pone al lado del tuyo
  // (auditoría 2026-12-11, B-02 y C-01): una línea, sin caja grande.
  if (fuera.length > 0)
    return (
      <div style={{ ...tarjeta(false), display: "flex", gap: 10, alignItems: "center" }}>
        <Punto on={false} />
        <span style={{ flex: "1 0 auto", fontSize: 15, fontWeight: 700, color: color.tinta }}>Tottus</span>
        <span style={{ ...lapiz, fontSize: 13, textAlign: "right" }}>no tiene {fuera.length} · solo para comparar</span>
      </div>
    );

  return (
    <>
      <div style={tarjeta(false)}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Punto on={false} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 16, fontWeight: 700 }}>Tottus</span>
            <span style={{ ...lapiz, display: "block" }}>Solo para comparar · precios online de Lima</span>
          </span>
          {/* Sin envío no hay «Ahorras»: el ahorro realista lo cuenta. */}
          <Sello tono={diferencia > 0 ? "pino" : "aji"}>
            {diferencia === 0 ? "Igual" : `${soles(Math.abs(diferencia))} ${diferencia > 0 ? "menos" : "más"}`}
          </Sello>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto auto",
            columnGap: 12,
            rowGap: 2,
            marginTop: 10,
            fontSize: 13,
            color: color.lapiz,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <span>Comparé {comparados} de {comparados + fuera.length}</span>
          <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{nombreOrigen}</span>
          <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>Tottus</span>
          <span style={{ fontWeight: 700, color: color.tinta }}>Productos</span>
          <span style={{ textAlign: "right", whiteSpace: "nowrap", fontWeight: 700, color: color.tinta }}>{soles(origen.total)}</span>
          <span style={{ textAlign: "right", whiteSpace: "nowrap", fontWeight: 700, color: color.tinta }}>{soles(total)}</span>
          {totalCmr != null && totalCmr < total && (
            <>
              <span>con CMR</span>
              <span />
              <span style={{ textAlign: "right", whiteSpace: "nowrap", color: color.tinta }}>{soles(totalCmr)}</span>
            </>
          )}
        </div>
        <AvisoTottus />
        {conCmr && totalCmr != null && (
          <p style={{ ...lapiz, margin: "6px 0 0" }}>La diferencia ya cuenta tu CMR.</p>
        )}
        <button
          type="button"
          onClick={onPasoAPaso}
          style={{
            display: "flex",
            width: "100%",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 8,
            minHeight: 40,
            padding: 0,
            background: "none",
            border: "none",
            font: "inherit",
            fontSize: 14,
            fontWeight: 700,
            color: color.tinta,
            cursor: "pointer",
          }}
        >
          Agregar en Tottus paso a paso
          <span aria-hidden>›</span>
        </button>
      </div>
      {fuera.length > 0 && (
        <div style={{ padding: "2px 4px 0" }}>
          <button onClick={() => setVerFuera((x) => !x)} aria-expanded={verFuera} style={{ ...enlace, ...lapiz, minHeight: 36 }}>
            Sin comparar ({fuera.length}){" "}
            {verFuera ? "▴" : "▾"}
          </button>
          {verFuera &&
            fuera.map((f) => (
              <p key={f.nombre} style={{ ...lapiz, margin: "2px 0" }}>
                {f.nombre} · {f.motivo}
              </p>
            ))}
        </div>
      )}
    </>
  );
}

// El aviso de Tottus, igual en la tarjeta y en la hoja (pedido de la PO: que
// se vea claro, antes de que nadie lo descubra allá).
function AvisoTottus() {
  return (
    <div
      role="note"
      style={{
        marginTop: 10,
        padding: "10px 12px",
        borderRadius: 12,
        background: "#FFF7D6",
        border: `2px solid ${color.aji}`,
        color: color.tinta,
        fontSize: 13.5,
        lineHeight: 1.4,
      }}
    >
      {/* La Yuca: lo difícil, pero con salida. El aviso sigue igual de visible. */}
      <Dice quien="yuca">Con Tottus te toca un poco más de trabajo, pero se puede.</Dice>
      <strong style={{ display: "block", fontSize: 14.5, marginBottom: 4 }}>Ojo con Tottus</strong>
      <span style={{ display: "block" }}>
        <strong>Su carrito no se llena solo:</strong> agregas cada producto a mano en su web.
      </span>
      <span style={{ display: "block" }}>
        <strong>El envío no está incluido:</strong> Tottus no lo publica; lo ves al pagar allá.
      </span>
    </div>
  );
}

export function HojaTottus({
  lineas,
  marcados,
  onMarcar,
  onCerrar,
}: {
  lineas: { sku: string; nombre: string; url: string; unidades: number; precio: number; cmr?: number }[];
  marcados: string[];
  onMarcar: (sku: string) => void;
  onCerrar: () => void;
}) {
  const hechos = lineas.filter((l) => marcados.includes(l.sku)).length;
  return (
    <Hoja
      titulo="Agregar en Tottus, paso a paso"
      sub="Abre cada producto, agrégalo allá y márcalo aquí."
      onCerrar={onCerrar}
      pie={
        <Boton variante="lleno" style={{ width: "100%" }} onClick={onCerrar}>
          {hechos === lineas.length ? "Listo, ya está todo" : `Llevo ${hechos} de ${lineas.length}`}
        </Boton>
      }
    >
      <div style={{ marginTop: -10, marginBottom: 12 }}>
        <AvisoTottus />
      </div>
      <div style={{ display: "grid", gap: 8 }}>
        {lineas.map((l) => {
          const hecho = marcados.includes(l.sku);
          return (
            <div
              key={l.sku}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: radio.fila,
                background: color.papel2,
                opacity: hecho ? 0.6 : 1,
              }}
            >
              <input
                type="checkbox"
                checked={hecho}
                onChange={() => onMarcar(l.sku)}
                aria-label={`Ya agregué ${l.nombre}`}
                style={{ width: 22, height: 22, flex: "0 0 auto", accentColor: color.tinta }}
              />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>
                  <Tachado activo={hecho}>{l.nombre}</Tachado>
                </span>
                <span style={{ ...lapiz, display: "block", fontVariantNumeric: "tabular-nums" }}>
                  {l.unidades} × {soles(l.precio)}
                  {l.cmr ? ` · CMR ${soles(l.cmr)}` : ""}
                </span>
              </span>
              <a
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{ ...enlace, fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", minHeight: 44, display: "inline-flex", alignItems: "center" }}
              >
                Abrir ›
              </a>
            </div>
          );
        })}
      </div>
    </Hoja>
  );
}

/** «mañana 9–11 am»: si no cabe, parte entre el día y la hora, nunca dentro de la hora. */
export function Llega({ texto }: { texto: string | null | undefined }) {
  if (!texto) return <>—</>;
  const m = texto.match(/^(.*?)\s*(\S+ (?:am|pm))$/);
  if (!m) return <>{texto}</>;
  return (
    <>
      {m[1]} <span style={{ whiteSpace: "nowrap" }}>{m[2]}</span>
    </>
  );
}
