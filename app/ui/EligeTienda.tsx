"use client";

// Elegir la tienda es lo PRIMERO (decisión de la PO, 2026-11-26): sin ella no
// hay ni stock ni precio de verdad, y el carrito de Wong cobra según la tienda.
// Por eso es una pantalla propia, entre la bienvenida y la lista, y no una hoja
// que se puede cerrar.
//
// 🚪 Salida abierta: si Wong no devuelve la lista de tiendas, no se bloquea a
// la familia. Puede reintentar o seguir con precios referenciales, dicho así.

import { useEffect, useMemo, useRef, useState } from "react";
import { LogoInicio } from "@/app/ui/Logo";
import { color, fuente, lapiz } from "@/app/ui/sistema";
import distritos from "@/data/distritos.json";
import { tiendaDelAlmacen, type Tienda } from "@/lib/tienda";
import { PRECISION_PARA_DECIR_TU_CASA_M, quienDespacha } from "@/lib/ubicacion";

import { CADENAS, type CadenaId } from "@/lib/cadenas";

const NOMBRE_CADENA: Record<string, string> = Object.fromEntries(
  Object.values(CADENAS).map((c) => [c.id, c.nombre] as [CadenaId, string])
);

// Los cinco con carrito por enlace, con su logo oficial (public/supers/).
// Todos en caja blanca, como en el inicio: con Wong en negro y Plaza Vea en
// rojo, parecían ya elegidos antes de tocar nada (crítica de diseño, 2026-12-07).
const SUPERMERCADOS: { id: CadenaId; nombre: string; logo: string; fondo?: string; escala?: number }[] = [
  { id: "wong", nombre: "Wong", logo: "/supers/wong.svg", escala: 1.4 },
  { id: "metro", nombre: "Metro", logo: "/supers/metro.svg", escala: 1.4 },
  { id: "plazavea", nombre: "Plaza Vea", logo: "/supers/plazavea-color.svg" },
  { id: "makro", nombre: "Makro", logo: "/supers/makro.svg" },
  { id: "florayfauna", nombre: "Flora y Fauna", logo: "/supers/florayfauna.svg" },
].filter((sp) => CADENAS[sp.id as CadenaId]?.verificada) as { id: CadenaId; nombre: string; logo: string; fondo?: string; escala?: number }[];

export function ListaTiendas({
  tiendas,
  elegidaId,
  desde,
  onElegir,
}: {
  tiendas: Tienda[];
  elegidaId?: string;
  // Con la dirección de la familia, las tiendas van de la más cercana a la más
  // lejana: la que de verdad le despacha suele estar entre las primeras.
  desde?: { lat: number; lon: number };
  onElegir: (t: Tienda) => void;
}) {
  const [filtro, setFiltro] = useState("");
  // Wong o Metro. Solo se pregunta si hay más de una cadena que atender.
  const cadenas = useMemo(
    () => [...new Set(tiendas.map((t) => t.cadena ?? "wong"))],
    [tiendas]
  );
  const [cadena, setCadena] = useState<string>(
    tiendas.find((t) => t.id === elegidaId)?.cadena ?? cadenas[0] ?? "wong"
  );
  const visibles = useMemo(() => {
    const f = filtro
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "");
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    const suyas = tiendas
      .filter((t) => cadenas.length < 2 || (t.cadena ?? "wong") === cadena)
      .filter((t) => !f || norm(`${t.nombre} ${t.distrito ?? ""}`).includes(f));
    return desde ? [...suyas].sort((a, b) => km(desde, a) - km(desde, b)) : suyas;
  }, [tiendas, filtro, cadena, cadenas.length, desde]);

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {cadenas.length > 1 && (
        <div
          role="radiogroup"
          aria-label="Supermercado"
          // Con cuatro cadenas no caben en una fila de celular: dos y dos.
          style={{ display: "grid", gridTemplateColumns: `repeat(${cadenas.length > 3 ? 2 : cadenas.length}, 1fr)`, gap: 8 }}
        >
          {cadenas.map((c, i) => {
            const on = c === cadena;
            // En dos columnas, la última sola ocupa la fila entera.
            const sola = cadenas.length > 3 && cadenas.length % 2 === 1 && i === cadenas.length - 1;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCadena(c)}
                className="sc-boton"
                style={{
                  gridColumn: sola ? "1 / -1" : undefined,
                  minHeight: 48,
                  padding: "0 12px",
                  whiteSpace: "nowrap",
                  borderRadius: 999,
                  border: `2px solid ${color.tinta}`,
                  background: on ? color.tinta : color.blanco,
                  color: on ? color.blanco : color.tinta,
                  fontFamily: fuente,
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {NOMBRE_CADENA[c] ?? c}
              </button>
            );
          })}
        </div>
      )}
      <input
        id="sc-filtro-tienda"
        className="sc-campo"
        value={filtro}
        onChange={(e) => setFiltro(e.target.value)}
        placeholder={`Busca tu distrito o tu ${NOMBRE_CADENA[cadena] ?? "tienda"}…`}
        autoComplete="off"
        style={{
          width: "100%",
          boxSizing: "border-box",
          fontFamily: fuente,
          fontSize: 16,
          color: color.tinta,
          background: color.blanco,
          border: `2px solid ${color.tinta}`,
          borderRadius: 999,
          padding: "12px 18px",
          outline: "none",
        }}
      />
      <div style={{ display: "grid", gap: 8 }}>
        {visibles.map((t) => {
          const on = t.id === elegidaId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onElegir(t)}
              className="sc-boton"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                width: "100%",
                textAlign: "left",
                padding: "12px 16px",
                minHeight: 56,
                borderRadius: 16,
                border: on ? `2px solid ${color.pino}` : "2px solid transparent",
                background: color.papel2,
                cursor: "pointer",
                fontFamily: fuente,
              }}
            >
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 15.5, fontWeight: 700, color: color.tinta }}>{t.nombre}</span>
                {t.distrito && <span style={{ ...lapiz, display: "block", fontSize: 12.5 }}>{t.distrito}</span>}
              </span>
              <span aria-hidden style={{ fontWeight: 700, color: on ? color.pino : color.lapiz2 }}>
                {on ? "✓" : "›"}
              </span>
            </button>
          );
        })}
        {visibles.length === 0 && (
          <p style={{ ...lapiz, margin: "6px 0" }}>Ninguna tienda coincide con «{filtro}».</p>
        )}
      </div>
    </div>
  );
}

// Más simple (pedido de la PO, 2026-11-29): primero el distrito, y la tienda
// más cercana de la cadena se elige sola. La lista entera queda a un toque,
// para quien compra en otra. El distrito sirve además para el envío.
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r);
  const y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

async function distritoDelPunto(p: { lat: number; lon: number }): Promise<{ distrito: string | null; cerca: string | null }> {
  try {
    const r = await fetch(`/api/ubicacion?lat=${p.lat}&lon=${p.lon}`);
    const j = (await r.json()) as { distrito?: string | null; cerca?: string | null };
    return { distrito: j.distrito ?? null, cerca: j.cerca ?? null };
  } catch {
    return { distrito: null, cerca: null };
  }
}

type Origen = { etiqueta?: string; cerca?: string; precisionM?: number };

// Lo que entendimos, a la vista, antes de elegir la tienda: el distrito decide
// el envío y el punto decide qué tienda despacha, así que la familia ve los dos
// y los cambia si no son (nunca en silencio). Desde 2026-12-05 se ve también la
// calle del punto: a la PO la ubicación la ponía en la zona de otra tienda y no
// había cómo notarlo.
function Confirmacion({
  distrito,
  origen,
  onCambiar,
}: {
  distrito: string;
  origen: Origen | null;
  onCambiar: () => void;
}) {
  const precision = origen?.etiqueta ? 0 : origen?.precisionM ?? 0;
  const aproximada = precision > PRECISION_PARA_DECIR_TU_CASA_M;
  const donde = origen?.etiqueta ?? (origen?.cerca && !aproximada ? `Cerca de ${origen.cerca}` : null);
  const km = (m: number) => (m < 1000 ? `${Math.round(m / 100) * 100} m` : `${(Math.round(m / 100) / 10).toLocaleString("es-PE")} km`);
  return (
    <div style={{ borderRadius: 16, border: `2px solid ${color.tinta}`, background: color.blanco, padding: "14px 16px", display: "grid", gap: 4 }}>
      <span style={{ ...lapiz, fontSize: 13 }}>Estás en</span>
      <span style={{ fontSize: 20, fontWeight: 700, color: color.tinta, letterSpacing: "-0.02em" }}>{distrito}</span>
      {donde && <span style={{ fontSize: 14, fontWeight: 500, color: color.tinta }}>{donde}</span>}
      {aproximada && (
        <span style={{ ...lapiz, fontSize: 13 }}>
          Tu ubicación es aproximada (±{km(precision)}). Para acertar con la tienda que te despacha, escribe tu dirección.
        </span>
      )}
      <button
        type="button"
        onClick={onCambiar}
        style={{ justifySelf: "start", border: 0, background: "none", padding: 0, color: color.tinta, fontFamily: fuente, fontSize: 14, fontWeight: 700, textDecoration: "underline", cursor: "pointer", minHeight: 36 }}
      >
        {aproximada ? "Escribir mi dirección" : "¿No es ahí? Escribe tu dirección"}
      </button>
    </div>
  );
}

type Direccion = { etiqueta: string; distrito: string; lat: number; lon: number };

// Escribir la dirección (pedido de la PO, 2026-11-30), para quien no quiere o
// no puede dar su ubicación, o a quien la ubicación lo pone en otro lado.
function BuscarDireccion({ onElegir }: { onElegir: (d: Direccion) => void }) {
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<"quieto" | "buscando" | "listo" | "fallo">("quieto");
  const [direcciones, setDirecciones] = useState<Direccion[]>([]);

  useEffect(() => {
    const q = texto.trim();
    if (q.length < 3) {
      setEstado("quieto");
      setDirecciones([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setEstado("buscando");
      try {
        const r = await fetch(`/api/ubicacion?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const j = (await r.json()) as { ok: boolean; direcciones: Direccion[] };
        setDirecciones(j.direcciones ?? []);
        setEstado(j.ok ? "listo" : "fallo");
      } catch {
        if (!ctrl.signal.aborted) setEstado("fallo");
      }
    }, 400);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [texto]);

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        className="sc-campo"
        type="search"
        enterKeyHint="search"
        autoComplete="street-address"
        aria-label="Escribe tu dirección"
        placeholder="Escribe tu dirección"
        style={{
          fontFamily: fuente,
          fontSize: 16,
          fontWeight: 500,
          color: color.tinta,
          border: `2px solid ${color.renglon}`,
          borderRadius: 14,
          padding: "12px 14px",
          background: color.blanco,
        }}
      />
      {estado === "buscando" && <p className="sc-pulso" style={{ ...lapiz, margin: 0, fontSize: 13 }}>Buscando…</p>}
      {estado === "fallo" && (
        <p style={{ ...lapiz, margin: 0, fontSize: 13 }}>No pude buscar direcciones ahora. Elige tu distrito abajo.</p>
      )}
      {estado === "listo" && direcciones.length === 0 && (
        <p style={{ ...lapiz, margin: 0, fontSize: 13 }}>No encontré esa dirección en Lima. Prueba con la calle y el distrito, o elige tu distrito abajo.</p>
      )}
      {direcciones.length > 0 && estado !== "fallo" && (
        <div role="listbox" style={{ display: "grid", border: `2px solid ${color.renglon}`, borderRadius: 14, overflow: "hidden", background: color.blanco }}>
          {direcciones.map((d, i) => (
            <button
              key={`${d.etiqueta}-${i}`}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => onElegir(d)}
              className="sc-boton"
              style={{
                textAlign: "left",
                border: 0,
                borderTop: i ? `1px solid ${color.renglon}` : 0,
                background: "none",
                padding: "11px 14px",
                fontFamily: fuente,
                cursor: "pointer",
              }}
            >
              <span style={{ display: "block", fontSize: 15, fontWeight: 700, color: color.tinta }}>{d.etiqueta}</span>
              <span style={{ ...lapiz, fontSize: 13 }}>{d.distrito}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function EligeTienda({
  recibida,
  tiendas,
  onElegir,
  onDistrito,
  onReintentar,
  onSeguirSin,
  onInicio,
}: {
  onInicio?: () => void; // el logo lleva al inicio (PO, 2026-12-11)
  recibida?: { nombre: string; cosas: string[] }; // la lista que te pasaron por enlace
  tiendas: Tienda[] | null;
  onElegir: (t: Tienda) => void;
  onDistrito?: (distrito: string, extra: { nombre: string; punto?: { lat: number; lon: number } }) => void;
  onReintentar: () => void;
  onSeguirSin: () => void;
}) {
  const [distrito, setDistrito] = useState("");
  // Una sola pregunta (PO, 2026-12-03): el nombre ya no se pide; es «Mi casa».
  const nombre = "Mi casa";
  const [punto, setPunto] = useState<{ lat: number; lon: number } | null>(null);
  // Cómo se llegó al punto, para decirlo en la confirmación.
  const [origen, setOrigen] = useState<Origen | null>(null);
  const [ubicando, setUbicando] = useState<"no" | "buscando" | "sin-permiso" | "fuera">("no");

  // «Usar mi ubicación» (decisión de la PO, 2026-11-29): el punto exacto elige
  // la tienda más cercana de verdad. El distrito ya no es «el punto de
  // referencia más cercano» (una familia de Surco salía en Barranco,
  // 2026-11-30): es el distrito dentro de cuyos límites cae el punto, y se
  // muestra para que la familia lo confirme o lo cambie.
  function usarUbicacion() {
    if (!navigator.geolocation) return setUbicando("sin-permiso");
    setUbicando("buscando");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        const { distrito: d, cerca } = await distritoDelPunto(p);
        if (!d) return setUbicando("fuera");
        fijar(p, d, { precisionM: pos.coords.accuracy, ...(cerca ? { cerca } : {}) });
        setUbicando("no");
      },
      () => setUbicando("sin-permiso"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }
  function fijar(p: { lat: number; lon: number }, d: string, como: Origen) {
    setPunto(p);
    setDistrito(d);
    setOrigen(como);
  }
  // «¿No es tu distrito?»: se suelta el punto y queda el distrito a la vista
  // para cambiarlo, o para escribir la dirección.
  function cambiar() {
    setPunto(null);
    setOrigen(null);
  }
  // «Compro en otra tienda» o «¿Te llega de otra? Cámbiala» (2026-12-05): la
  // lista entera, con la que propusimos marcada. Lo que la familia elige ahí
  // queda como su tienda y no se vuelve a corregir.
  const [verTodas, setVerTodas] = useState(false);
  function quedarse(t: Tienda) {
    if (distrito) onDistrito?.(distrito, { nombre, ...(punto ? { punto } : {}) });
    onElegir(t);
  }
  const lugar = punto ?? distritos.find((d) => d.nombre === distrito);
  // Sin fila de supermercados (PO, 2026-12-03): los precios de Mi lista son los
  // de la tienda más cercana de cualquiera de las cadenas; se cambia con «▾» y
  // Revisar y pedir compara con las demás.
  // Qué tienda de cada cadena despacha a esta dirección, según la cadena misma
  // (PO, 2026-12-03). Mientras contesta, o si no contesta, la más cercana.
  const [almacenes, setAlmacenes] = useState<Record<string, string | null> | null>(null);
  const [preguntando, setPreguntando] = useState(false);
  const clave = lugar ? `${lugar.lat.toFixed(4)},${lugar.lon.toFixed(4)}` : "";
  useEffect(() => {
    if (!lugar) return setAlmacenes(null);
    const ctrl = new AbortController();
    const cp = distritos.find((d) => d.nombre === distrito)?.codigoPostal;
    setPreguntando(true);
    fetch(`/api/despacha?lat=${lugar.lat}&lon=${lugar.lon}${cp ? `&cp=${cp}` : ""}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((j: { almacenes?: Record<string, string | null> }) => setAlmacenes(j.almacenes ?? {}))
      .catch(() => !ctrl.signal.aborted && setAlmacenes({}))
      .finally(() => !ctrl.signal.aborted && setPreguntando(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, distrito]);
  const despachan = useMemo(() => {
    if (!almacenes || !tiendas) return [];
    return Object.entries(almacenes)
      .map(([c, cod]) => (cod ? tiendaDelAlmacen(tiendas, c, cod) : undefined))
      .filter((t): t is Tienda => !!t);
  }, [almacenes, tiendas]);
  // Primero el supermercado, que lo elige la familia (PO, 2026-12-05: «le
  // tenemos que dejar decidir dónde quiere comprar»; antes la app proponía un
  // Wong a 2 km a quien tiene un Plaza Vea a dos cuadras). Desde el 2026-12-11
  // viene marcado uno que SÍ despacha a la dirección, y se cambia de un toque.
  // Después, de ese supermercado, la tienda que él dice que despacha o, si no
  // lo dice, la más cerca; se cambia con un toque.
  const [cadenaElegida, setCadenaElegida] = useState<string | null>(null);
  // Viene marcado el primero que dice que te despacha (auditoría 2026-12-11,
  // B-05): un toque en «Ver mi lista» o se cambia aquí mismo. Si la familia ya
  // tocó uno, no se le cambia.
  const tocoCadena = useRef(false);
  useEffect(() => {
    if (tocoCadena.current || cadenaElegida || despachan.length === 0) return;
    const primero = SUPERMERCADOS.find((sp) => despachan.some((t) => (t.cadena ?? "wong") === sp.id));
    if (primero) setCadenaElegida(primero.id);
  }, [despachan, cadenaElegida]);
  const marcada = useMemo(() => {
    if (!cadenaElegida || !lugar || !tiendas) return null;
    const suya = despachan.find((t) => (t.cadena ?? "wong") === cadenaElegida);
    if (suya) return { t: suya, despacha: true };
    if (preguntando) return null;
    let mejor: { t: Tienda; d: number } | null = null;
    for (const t of tiendas.filter((t) => (t.cadena ?? "wong") === cadenaElegida)) {
      const d = km(lugar, t);
      if (!mejor || d < mejor.d) mejor = { t, d };
    }
    return mejor ? { t: mejor.t, despacha: false } : null;
  }, [cadenaElegida, lugar, tiendas, despachan, preguntando]);
  const como = { punto: !!punto, escrita: !!origen?.etiqueta, precisionM: origen?.precisionM, distrito };
  // Elegido el supermercado, «Ver mi lista» tiene que verse: en el celular
  // quedaba debajo del pliegue (crítica de diseño, 2026-12-07).
  const verMiLista = useRef<HTMLButtonElement>(null);
  const marcadaId = marcada?.t.id;
  useEffect(() => {
    if (!marcadaId) return;
    const b = verMiLista.current;
    if (!b) return;
    const abajo = b.getBoundingClientRect().bottom;
    // La barra de abajo tapa ~72 px.
    if (abajo > window.innerHeight - 80) b.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [marcadaId]);


  return (
    <div className="sc-bienvenida" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <div className="sc-bv-letrero" style={{ margin: "0 -22px" }}>
        <div style={{ background: color.papaya, color: "#fff", padding: "calc(22px + env(safe-area-inset-top, 0px)) 22px 20px" }}>
          <LogoInicio onInicio={onInicio} />
          <h1
            style={{
              fontFamily: fuente,
              fontSize: "clamp(32px, 5vw, 48px)",
              fontWeight: 700,
              letterSpacing: "-0.02em",
              lineHeight: 1,
              margin: "22px 0 0",
            }}
          >
            ¿A dónde te llevan la compra?
          </h1>
          <p style={{ margin: "10px 0 0", fontFamily: fuente, fontSize: 19, fontWeight: 700, lineHeight: 1.3, maxWidth: "32ch" }}>
            Para darte precios, envío y stock reales de tu zona. Te lo pregunto una sola vez.
          </p>
        </div>
        <div className="sc-toldo" aria-hidden />
      </div>

      {/* Llega pasando de hoja, como el resto de la app; el letrero rojo se queda. */}
      <div className="sc-adelante" style={{ padding: "20px 0 calc(28px + var(--abajo))", maxWidth: 520, width: "100%", margin: "0 auto", display: "grid", gap: 18 }}>
        {/* Lo que motivó abrir el enlace va primero; la dirección, después. */}
        {recibida && (
          <section
            aria-label={`Te pasaron «${recibida.nombre}»`}
            style={{ border: `2px solid ${color.tinta}`, borderRadius: 16, padding: "14px 16px", background: color.blanco }}
          >
            <p style={{ margin: 0, fontFamily: fuente, fontWeight: 700, fontSize: 17, color: color.tinta }}>
              Te pasaron «{recibida.nombre}»
            </p>
            <p style={{ ...lapiz, margin: "4px 0 0", fontSize: 14 }}>
              {recibida.cosas.slice(0, 6).join(" · ")}
              {recibida.cosas.length > 6 ? ` y ${recibida.cosas.length - 6} más` : ""}
            </p>
            <p style={{ ...lapiz, margin: "8px 0 0", fontSize: 13 }}>Dime dónde compras y te la armo con sus precios.</p>
          </section>
        )}
        {tiendas === null ? (
          <p className="sc-pulso" style={{ ...lapiz, fontSize: 15 }}>
            Buscando las tiendas…
          </p>
        ) : tiendas.length === 0 ? (
          <div style={{ display: "grid", gap: 12 }}>
            <p style={{ fontSize: 16, fontWeight: 500, color: color.tinta, margin: 0 }}>No me llegó la lista de tiendas.</p>
            <button
              type="button"
              onClick={onReintentar}
              className="sc-boton"
              style={{ border: 0, borderRadius: 999, background: color.tinta, color: "#fff", fontFamily: fuente, fontWeight: 700, fontSize: 15.5, padding: "14px 22px", cursor: "pointer", boxShadow: `0 4px 0 ${color.papaya}` }}
            >
              Intentar de nuevo
            </button>
            <button
              type="button"
              onClick={onSeguirSin}
              className="sc-boton"
              style={{ border: 0, background: "none", color: color.tinta, fontFamily: fuente, fontSize: 14, textDecoration: "underline", cursor: "pointer", minHeight: 40 }}
            >
              Seguir sin tienda (precios aproximados)
            </button>
          </div>
        ) : verTodas ? (
          <>
            {/* Arriba, no al final de 50 tiendas: volver tiene que verse. */}
            <button
              type="button"
              onClick={() => setVerTodas(false)}
              style={{ justifySelf: "start", border: 0, background: "none", padding: 0, color: color.tinta, fontFamily: fuente, fontSize: 14, fontWeight: 700, cursor: "pointer", minHeight: 40 }}
            >
              ‹ Volver a elegir por distrito
            </button>
            <ListaTiendas tiendas={tiendas} elegidaId={marcada?.t.id} desde={lugar ? { lat: lugar.lat, lon: lugar.lon } : undefined} onElegir={quedarse} />
          </>
        ) : (
          <>
            {punto ? (
              <Confirmacion distrito={distrito} origen={origen} onCambiar={cambiar} />
            ) : (
              <>
                <button
                  type="button"
                  onClick={usarUbicacion}
                  className="sc-boton"
                  style={{
                    border: `2px solid ${color.tinta}`,
                    borderRadius: 999,
                    background: color.blanco,
                    color: color.tinta,
                    fontFamily: fuente,
                    fontWeight: 700,
                    fontSize: 16,
                    padding: "14px 18px",
                    cursor: "pointer",
                  }}
                >
                  {ubicando === "buscando" ? "Buscando dónde estás…" : "Usar mi ubicación"}
                </button>
                {ubicando === "sin-permiso" && (
                  <p style={{ ...lapiz, margin: "-8px 0 0", fontSize: 13 }}>No pude ver tu ubicación. Escribe tu dirección o elige tu distrito.</p>
                )}
                {ubicando === "fuera" && (
                  <p style={{ ...lapiz, margin: "-8px 0 0", fontSize: 13 }}>Tu ubicación no cae en Lima ni Callao. Escribe tu dirección o elige tu distrito.</p>
                )}

                <BuscarDireccion onElegir={(d) => fijar({ lat: d.lat, lon: d.lon }, d.distrito, { etiqueta: d.etiqueta })} />

                <label style={{ display: "grid", gap: 6 }}>
                  <span style={{ ...lapiz, fontSize: 13 }}>o elige tu distrito</span>
                  <select
                    value={distrito}
                    onChange={(e) => setDistrito(e.target.value)}
                    className="sc-campo"
                    style={{
                      fontFamily: fuente,
                      fontSize: 16,
                      fontWeight: 500,
                      color: distrito ? color.tinta : color.lapiz,
                      border: `2px solid ${color.renglon}`,
                      borderRadius: 14,
                      padding: "12px 14px",
                      background: color.blanco,
                    }}
                  >
                    <option value="" disabled>
                      Elige tu distrito
                    </option>
                    {distritos.map((d) => (
                      <option key={d.nombre} value={d.nombre}>
                        {d.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {lugar && (
              <div style={{ display: "grid", gap: 10 }}>
                <p style={{ margin: 0, fontFamily: fuente, fontSize: 17, fontWeight: 700, color: color.tinta }}>¿En qué supermercado compras?</p>
                <div role="radiogroup" aria-label="Tu supermercado" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {SUPERMERCADOS.map((sp, i) => {
                    const on = sp.id === cadenaElegida;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={sp.nombre}
                        onClick={() => {
                          tocoCadena.current = true;
                          setCadenaElegida(sp.id);
                        }}
                        className="sc-boton"
                        style={{
                          gridColumn: i === SUPERMERCADOS.length - 1 && SUPERMERCADOS.length % 2 === 1 ? "1 / -1" : undefined,
                          position: "relative",
                          height: 64,
                          display: "grid",
                          placeItems: "center",
                          borderRadius: 14,
                          background: color.blanco,
                          // Sin elegir: borde fino gris. Elegida: borde de tinta y check.
                          border: on ? `2.5px solid ${color.tinta}` : `1.5px solid ${color.renglon}`,
                          boxShadow: "none",
                          cursor: "pointer",
                          padding: 8,
                        }}
                      >
                        <img src={sp.logo} alt="" style={{ maxHeight: 34 * (sp.escala ?? 1), maxWidth: "80%" }} />
                        {on && (
                          <span
                            aria-hidden
                            style={{ position: "absolute", top: -8, right: -8, width: 24, height: 24, borderRadius: 999, background: color.tinta, color: "#fff", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 700 }}
                          >
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {cadenaElegida && !marcada && preguntando && (
              <p className="sc-pulso" style={{ ...lapiz, margin: 0, fontSize: 14 }}>Viendo qué tienda de {NOMBRE_CADENA[cadenaElegida]} te despacha…</p>
            )}
            {marcada && (() => {
              const d = quienDespacha(marcada.despacha, como, NOMBRE_CADENA[marcada.t.cadena ?? "wong"] ?? "la cadena");
              return (
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12, borderRadius: 16, background: color.papel2, padding: "14px 16px" }}>
                  {d.segura && (
                    <span aria-hidden style={{ flex: "none", width: 28, height: 28, borderRadius: 999, background: color.tinta, color: "#fff", display: "grid", placeItems: "center", fontWeight: 700 }}>
                      ✓
                    </span>
                  )}
                  <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
                    <span style={{ fontSize: 16, fontWeight: 700, color: color.tinta }}>{marcada.t.nombre}</span>
                    {marcada.t.direccion && <span style={{ ...lapiz, fontSize: 13 }}>{marcada.t.direccion}</span>}
                    <span style={{ fontSize: 13.5, fontWeight: 500, color: color.tinta }}>{d.texto}</span>
                    <button
                      type="button"
                      onClick={() => setVerTodas(true)}
                      style={{ justifySelf: "start", border: 0, background: "none", padding: 0, marginTop: 2, color: color.tinta, fontFamily: fuente, fontSize: 14, fontWeight: 700, textDecoration: "underline", cursor: "pointer", minHeight: 36 }}
                    >
                      ¿Te llega de otra tienda? Cámbiala
                    </button>
                  </span>
                </div>
              );
            })()}

            <button
              ref={verMiLista}
              type="button"
              disabled={!marcada}
              onClick={() => {
                if (!marcada) return;
                quedarse(marcada.t);
              }}
              className="sc-boton"
              style={{
                border: 0,
                borderRadius: 999,
                background: marcada ? color.tinta : color.apagado,
                boxShadow: marcada ? `0 4px 0 ${color.papaya}` : "none",
                color: "#fff",
                fontFamily: fuente,
                fontWeight: 700,
                fontSize: 16,
                padding: "15px 22px",
                cursor: marcada ? "pointer" : "default",
              }}
            >
              Ver mi lista
            </button>
            {!lugar && (
              <button
                type="button"
                onClick={() => setVerTodas(true)}
                style={{ border: 0, background: "none", color: color.tinta, fontFamily: fuente, fontSize: 14, textDecoration: "underline", cursor: "pointer", minHeight: 40 }}
              >
                Elegir tu tienda de la lista
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
