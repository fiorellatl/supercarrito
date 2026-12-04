"use client";

// La entrada al producto. La primera pantalla que ve alguien que nunca ha oído
// hablar de Listaza.
//
// Tiene que contestar tres cosas en cinco segundos, y ni una más:
//   1. ¿Qué es esto?        → el logo grande y una frase, sin jerga.
//   2. ¿Cómo empiezo?       → la boleta en blanco y un botón.
//   3. ¿Qué pasa después?   → tres escenas que se cuentan al bajar.
//
// 2026-11-29 — «Kiosko y boleta» (PO, tras probarlo con una familia: «no es
// memorable» y no se entendía qué hacía). El mostrador es papel kraft; arriba,
// fijo, el toldo del kiosko con un letrero colgado que cuenta lo que va a tu
// carrito. Lo que Listaza imprime es una boleta. Al bajar, la historia se
// cuenta sola: la ticketera imprime tu lista, dos boletas se comparan y la que
// gana se lleva el sello, y al final ves la web del supermercado con tu carrito
// llenándose. Ese último paso es la propuesta de valor y la PO pidió que se vea
// tal cual pasa allá.
//
// Lo que NO tiene, a propósito: contraseña, correo, permisos, términos,
// carrusel ni tour. Pedir una cuenta antes de demostrar valor es cobrar antes
// de servir. Lo de abajo es una demostración (PO, 2026-11-29: sin «Es un ejemplo»).

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Listaza } from "@/app/ui/Logo";
import { color, fuente, soles } from "@/app/ui/sistema";

// Con quién trabajamos (PO, 2026-11-28: logos oficiales). SVG de la web de cada
// tienda, servidos desde public/supers/. Si una imagen no carga, queda el nombre
// en nuestra letra: nunca un hueco. `fondo`: los logos blancos van sobre un
// fondo que los deja ver (Wong sobre carbón, Plaza Vea sobre su rojo).
type Super = {
  nombre: string;
  logo: string;
  soloComparar?: boolean;
  fondo?: string;
};
const SUPERS: Super[] = [
  { nombre: "Wong", logo: "/supers/wong.svg", fondo: color.carbon },
  { nombre: "Metro", logo: "/supers/metro.svg" },
  { nombre: "Plaza Vea", logo: "/supers/plazavea.svg", fondo: "#E3001B" },
  { nombre: "Makro", logo: "/supers/makro.svg" },
  { nombre: "Flora y Fauna", logo: "/supers/florayfauna.svg" },
  { nombre: "Tottus", logo: "/supers/tottus.svg", soloComparar: true },
];

function Letrero({ s }: { s: Super }) {
  const [sinLogo, setSinLogo] = useState(false);
  return (
    <li
      className={`sc-k-tienda${s.soloComparar ? " sc-k-solo" : ""}`}
      style={{
        background: s.soloComparar ? "transparent" : (s.fondo ?? color.boleta),
      }}
    >
      {sinLogo ? (
        <span
          style={{
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: "-0.02em",
            color: s.fondo ? "#fff" : color.carbon,
            textAlign: "center",
            lineHeight: 1.1,
          }}
        >
          {s.nombre}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={s.logo}
          alt={s.nombre}
          loading="lazy"
          onError={() => setSinLogo(true)}
          style={{
            maxWidth: "100%",
            maxHeight: s.soloComparar ? 24 : 38,
            objectFit: "contain",
            display: "block",
          }}
        />
      )}
      {s.soloComparar && <small>solo para comparar</small>}
    </li>
  );
}

// El ejemplo de las tres escenas. Precios de Metro consultados para la
// demostración; el total de Wong es la diferencia típica medida (~10 %). Es un
// ejemplo; la PO pidió no rotularlo en pantalla (2026-11-29).
const RENGLONES: {
  n: string;
  c: string;
  m: number;
  cw: string; // lo mismo en Wong, para la escena de comparar
  w: number;
  dibujo: keyof typeof DIBUJOS;
}[] = [
  {
    n: "Pan francés",
    c: "6 × S/ 0.30",
    m: 1.8,
    cw: "6 × 0.35",
    w: 2.1,
    dibujo: "pan",
  },
  {
    n: "Leche Gloria 400 g",
    c: "2 × S/ 4.20",
    m: 8.4,
    cw: "2 × 4.50",
    w: 9,
    dibujo: "leche",
  },
  {
    n: "Papa amarilla",
    c: "2 kg × S/ 4.90",
    m: 9.8,
    cw: "2 kg × 5.20",
    w: 10.4,
    dibujo: "papa",
  },
  {
    n: "Huevos",
    c: "15 × S/ 0.55",
    m: 8.25,
    cw: "15 × 0.60",
    w: 9,
    dibujo: "huevo",
  },
  {
    n: "Palta fuerte",
    c: "3 × S/ 2.10",
    m: 6.3,
    cw: "3 × 2.30",
    w: 6.9,
    dibujo: "palta",
  },
  {
    n: "Tomate italiano",
    c: "1 kg × S/ 3.80",
    m: 3.8,
    cw: "1 kg × 4.20",
    w: 4.2,
    dibujo: "tomate",
  },
];
const PRODUCTOS = 14;

// El paso a paso del final (PO, 2026-11-29: reemplaza «Más papaya»).
// «Hasta la lista, baby.» (PO, 2026-11-29): lo que Listaza hace por tu compra.
// Solo funciones que la app cumple hoy; Lady Yapa va marcada «Pronto».
// Identidad v2 (PO, 2026-12-03): los dibujos son de la casa, no un set de
// íconos. Objetos de la compra en tinta, trazo grueso y redondo como la letra,
// y en cada uno el check suelto del logo, en rojo y más grueso: es la firma.
const K_TINTA = "#141414";
const K_ROJO = "#E8412C";

// El check del logo (M6 18.5 L15 27.5 L34.5 6, caja 40×34) puesto en (x, y)
// con escala `e`. Mismo dibujo que la marca, nunca uno parecido.
// `g` es el grosor ya en la caja del dibujo: siempre más que la tinta (2.8).
function Check({ x, y, e, g = 4.4 }: { x: number; y: number; e: number; g?: number }) {
  return (
    <path
      d="M6 18.5 L15 27.5 L34.5 6"
      transform={`translate(${x} ${y}) scale(${e})`}
      stroke={K_ROJO}
      strokeWidth={g / e}
    />
  );
}

const VENTAJAS: { t: string; d: string; pronto?: boolean; dibujo: ReactNode }[] = [
  {
    t: "Tu carrito, ya armado",
    d: "Te dejo el carrito lleno en la web de tu supermercado. Tú solo revisas y pagas.",
    dibujo: (
      <>
        {/* La bolsa de la compra, y el check que sale de ella. */}
        <path d="M7 17 H29 L27 37 H9 Z" />
        <path d="M12.5 17 V14 a5.5 5.5 0 0 1 11 0 V17" />
        <Check x={14} y={6} e={0.62} />
      </>
    ),
  },
  {
    t: "El más barato, a la vista",
    d: "Comparo los mismos productos en otros supermercados, con el envío aparte.",
    dibujo: (
      <>
        {/* Dos boletas: la más corta se lleva el check. */}
        <path d="M4 8 H17 V36 L14.8 34.4 L12.6 36 L10.4 34.4 L8.2 36 L6 34.4 L4 36 Z" />
        <path d="M8 15 H13 M8 21 H13 M8 27 H11" />
        <path d="M22 20 H35 V36 L32.8 34.4 L30.6 36 L28.4 34.4 L26.2 36 L24 34.4 L22 36 Z" />
        <path d="M26 27 H31" />
        <Check x={19.5} y={5} e={0.5} />
      </>
    ),
  },
  {
    t: "El precio con tu tarjeta",
    d: "Si tienes Tarjeta Cencosud o Sip, te muestro cuánto te toca pagar con ella.",
    dibujo: (
      <>
        <rect x="3.5" y="14" width="29" height="20" rx="3.5" />
        <path d="M3.5 20.5 H32.5 M8.5 28 H15" />
        <Check x={18} y={3} e={0.55} />
      </>
    ),
  },
  {
    t: "Pega, escribe o toma foto",
    d: "Del WhatsApp, de una foto o de tu boleta: la lista sale sola.",
    dibujo: (
      <>
        {/* El mensaje de WhatsApp que se vuelve lista. */}
        <path d="M4 9 H31 a3 3 0 0 1 3 3 V26 a3 3 0 0 1 -3 3 H15 L8 35 V29 H7 a3 3 0 0 1 -3 -3 V12 a3 3 0 0 1 3 -3" />
        <path d="M19 16 H28 M10 23 H28" />
        <Check x={8.5} y={12.8} e={0.26} g={3.6} />
      </>
    ),
  },
  {
    t: "Se acuerda de tus marcas",
    d: "Eliges una vez la leche que te gusta y la próxima vez ya está.",
    dibujo: (
      <>
        {/* La lata de leche de siempre. */}
        <path d="M8 12 V33 a10 3.5 0 0 0 20 0 V12" />
        <ellipse cx="18" cy="12" rx="10" ry="3.5" />
        <path d="M8 19 a10 3.5 0 0 0 20 0" />
        <Check x={20} y={20} e={0.46} />
      </>
    ),
  },
  {
    t: "Lady Yapa te avisa",
    d: "Cuando llevar dos o cambiar de marca te ahorra de verdad, te lo dice.",
    pronto: true,
    dibujo: (
      <g transform="translate(1 0) scale(.3)" strokeWidth="5">
        <path d="M44 30 C70 22 92 36 88 66 C84 100 66 126 40 136 C54 112 56 94 46 74 C38 56 30 36 44 30 Z" fill="#FFB000" />
        <path d="M42 30 Q62 18 80 30 Q62 38 42 30 Z" fill={K_TINTA} strokeWidth="4.5" />
        {/* El tallo va en tinta (v2): el verde salió de la marca. */}
        <path d="M62 24 C60 12 70 4 84 6 C92 7 96 14 92 18" strokeWidth="9" />
        <ellipse cx="57" cy="54" rx="6" ry="7.5" fill="#fff" strokeWidth="3.4" />
        <circle cx="58.5" cy="55.5" r="3.4" fill={K_TINTA} stroke="none" />
        <path d="M70 55 Q76 49 82 55 M61 67 Q66 72 71 66" strokeWidth="3.6" />
      </g>
    ),
  },
];

const RESUMEN = [
  { t: "Pasa tu lista", d: "Escrita, de WhatsApp o en foto." },
  {
    t: "Elige tu supermercado",
    d: "Busco cada cosa con los precios de tu tienda.",
  },
  {
    t: "Compara",
    d: "Mismos productos en otro supermercado, con el envío aparte.",
  },
  { t: "Paga en su web", d: "Te dejo el carrito armado. Tú solo pagas." },
];
const TOTAL_METRO = 42.1;
const TOTAL_WONG = 46.3;

const DIBUJOS = {
  tomate: (
    <>
      <circle cx="20" cy="22" r="14" fill="#E23B2A" />
      <path
        d="M20 9l3 4 5-1-3 4M20 9l-3 4-5-1 3 4"
        stroke="#1F8A4C"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  palta: (
    <>
      <path
        d="M20 4c8 0 12 12 12 21a12 12 0 0 1-24 0C8 16 12 4 20 4z"
        fill="#1F8A4C"
      />
      <path
        d="M20 10c5 0 8 8 8 15a8 8 0 0 1-16 0c0-7 3-15 8-15z"
        fill="#CFE58A"
      />
      <circle cx="20" cy="26" r="5" fill="#8A5A2B" />
    </>
  ),
  leche: (
    <>
      <path d="M13 12h14v24H13z" fill="#fff" stroke="#ccc" />
      <path d="M13 12l4-6h6l4 6z" fill="#ddd" />
      <rect x="13" y="19" width="14" height="8" fill="#E23B2A" />
    </>
  ),
  pan: (
    <>
      <ellipse cx="20" cy="24" rx="15" ry="10" fill="#D48A3A" />
      <path
        d="M12 22l4-4M19 22l4-4M26 23l3-3"
        stroke="#A5611F"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  huevo: <ellipse cx="20" cy="22" rx="10" ry="13" fill="#F1DCBC" />,
  papa: (
    <>
      <path
        d="M6 24c-2-9 6-15 15-15 8 0 14 5 13 13-1 8-8 11-15 11S8 31 6 24z"
        fill="#D9A35B"
      />
      <circle cx="14" cy="20" r="1.5" fill="#9B6229" />
      <circle cx="24" cy="26" r="1.5" fill="#9B6229" />
    </>
  ),
};

// Cuánto de una escena ya pasó al bajar: 0 cuando se queda fija, 1 cuando se
// suelta. Se mide con lo que de verdad está fijo (no con innerHeight), así la
// barra del navegador del celular, que aparece y se esconde, no la hace saltar.
function avance(el: HTMLElement | null): number {
  const fija = el?.firstElementChild as HTMLElement | null;
  if (!el || !fija) return 0;
  const r = el.getBoundingClientRect();
  const tope = parseFloat(getComputedStyle(fija).top) || 0;
  const recorrido = r.height - fija.offsetHeight;
  return Math.min(1, Math.max(0, (tope - r.top) / (recorrido || 1)));
}

const cerca = (a: number, b: number) => Math.abs(a - b) < 0.0005;

// Las tres escenas: se quedan fijas mientras bajas y avanzan con el dedo.
// El avance persigue al scroll con suavidad (la rueda del mouse salta de a
// 100 px; así no se nota). Quien pidió menos movimiento las ve terminadas.
function useEscenas() {
  const refs = [
    useRef<HTMLElement>(null),
    useRef<HTMLElement>(null),
    useRef<HTMLElement>(null),
  ] as const;
  const [p, setP] = useState<[number, number, number]>([0, 0, 0]);
  useEffect(() => {
    const quieto =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (quieto) {
      setP([1, 1, 1]);
      return;
    }
    let pedido = 0;
    let actual: [number, number, number] = [0, 0, 0];
    const meta = () =>
      refs.map((r) => avance(r.current)) as [number, number, number];
    const paso = () => {
      pedido = 0;
      const m = meta();
      const sig = actual.map((a, i) =>
        cerca(a, m[i]) ? m[i] : a + (m[i] - a) * 0.2,
      ) as [number, number, number];
      if (sig.some((v, i) => v !== actual[i])) {
        actual = sig;
        setP(sig);
      }
      if (sig.some((v, i) => !cerca(v, m[i])))
        pedido = requestAnimationFrame(paso);
    };
    const alBajar = () => {
      if (!pedido) pedido = requestAnimationFrame(paso);
    };
    actual = meta();
    setP(actual);
    window.addEventListener("scroll", alBajar, { passive: true });
    window.addEventListener("resize", alBajar);
    return () => {
      window.removeEventListener("scroll", alBajar);
      window.removeEventListener("resize", alBajar);
      if (pedido) cancelAnimationFrame(pedido);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { refs, p };
}

// De 0 a 1 mientras `x` cruza la franja [desde, desde + ancho].
const tramo = (x: number, desde: number, ancho: number) =>
  Math.min(1, Math.max(0, (x - desde) / ancho));

// El letrero colgado del toldo: se mece cada vez que cambia el número.
function LetreroCarrito({ n }: { n: number }) {
  const [vez, setVez] = useState(0);
  const antes = useRef(n);
  useEffect(() => {
    if (antes.current !== n) {
      antes.current = n;
      setVez((v) => v + 1);
    }
  }, [n]);
  return (
    <div
      key={vez}
      className={`sc-k-letrero${vez ? " sc-k-mece" : ""}`}
      aria-live="polite"
    >
      <b>{n}</b>
      <small>en tu carrito</small>
    </div>
  );
}

function Escena1({ p }: { p: number }) {
  const hasta = Math.min(1, p / 0.7);
  return (
    <div className="sc-k-ticketera">
      <div className="sc-k-ranura" aria-hidden />
      <div
        className="sc-k-rollo"
        style={{ clipPath: `inset(0 0 ${((1 - hasta) * 100).toFixed(2)}% 0)` }}
      >
        <div className="sc-k-boleta">
          {RENGLONES.map((r, i) => {
            const o = tramo(hasta, (i + 0.6) / (RENGLONES.length + 1), 0.08);
            return (
              <div
                key={r.n}
                className="sc-k-renglon"
                style={{
                  opacity: o,
                  transform: `translateY(${((1 - o) * 6).toFixed(1)}px)`,
                }}
              >
                <span>{r.n}</span>
                <span>{r.c}</span>
              </div>
            );
          })}
          <div
            className="sc-k-renglon"
            style={{ opacity: tramo(hasta, 0.93, 0.07) }}
          >
            <span>… y {PRODUCTOS - RENGLONES.length} más</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// La etiqueta de la boleta más barata: chica, arriba de la boleta y sin tapar
// ningún número (PO, 2026-11-29: el sello encima «se veía feo y no se leía»).
function EtiquetaBarato({ monto, ve }: { monto: number; ve: boolean }) {
  return (
    <span className={`sc-k-etiqueta${ve ? " sc-k-ve" : ""}`} aria-hidden={!ve}>
      <b>★ Más barato</b>
      <span>{soles(monto)} menos</span>
    </span>
  );
}

function Escena2({ p }: { p: number }) {
  const e = Math.min(1, p / 0.62);
  // Cada renglón entra a la vez en las dos boletas y el total lo va sumando.
  const filas = RENGLONES.length + 1;
  const entra = (i: number) => tramo(e, (i + 0.3) / (filas + 0.3), 0.07);
  const resto = entra(RENGLONES.length);
  const boleta = (
    nombre: string,
    items: { n: string; c: string; monto: number }[],
    total: number,
    giro: string,
    gana: boolean,
    ve: boolean,
  ) => {
    const visto = items.reduce(
      (a, it, i) => a + (entra(i) > 0.5 ? it.monto : 0),
      0,
    );
    const suma = resto > 0.5 ? total : visto;
    const cuantos =
      items.filter((_, i) => entra(i) > 0.5).length + (resto > 0.5 ? 1 : 0);
    return (
      <div className={gana ? "sc-k-gana" : "sc-k-pierde"}>
        <div className="sc-k-cadena">{nombre}</div>
        <div className="sc-k-etiqueta-sitio">
          {gana && <EtiquetaBarato monto={TOTAL_WONG - TOTAL_METRO} ve={ve} />}
        </div>
        <div className="sc-k-boleta sc-k-chica" style={{ transform: giro }}>
          {items.map((it, i) => {
            const o = entra(i);
            return (
              <div
                key={it.n}
                className="sc-k-fila"
                style={{
                  opacity: o,
                  transform: `translateY(${((1 - o) * 5).toFixed(1)}px)`,
                }}
              >
                <span>{it.n}</span>
                <b>{soles(it.monto)}</b>
                <small>{it.c}</small>
              </div>
            );
          })}
          <div className="sc-k-fila" style={{ opacity: resto }}>
            <span>+ {PRODUCTOS - RENGLONES.length} más</span>
            <b>{soles(total - items.reduce((a, it) => a + it.monto, 0))}</b>
          </div>
          <div className="sc-k-total">
            <span>TOTAL</span>
            <span key={cuantos} className={cuantos ? "sc-k-suma" : undefined}>
              {soles(suma)}
            </span>
          </div>
        </div>
      </div>
    );
  };
  const ve = p > 0.7;
  return (
    <>
      <div className={`sc-k-comparo${ve ? " sc-k-elegida" : ""}`}>
        <div className="sc-k-par">
          {boleta(
            "Metro",
            RENGLONES.map((r) => ({
              n: r.n,
              c: r.c.replace("S/ ", ""),
              monto: r.m,
            })),
            TOTAL_METRO,
            "rotate(-1.5deg)",
            true,
            ve,
          )}
          {boleta(
            "Wong",
            RENGLONES.map((r) => ({ n: r.n, c: r.cw, monto: r.w })),
            TOTAL_WONG,
            "rotate(1.5deg) translateY(10px)",
            false,
            ve,
          )}
        </div>
      </div>
      <p className="sc-k-nota" style={{ marginTop: 18 }}>
        Mismos productos, precios de tu tienda. El envío va aparte y se ve.
      </p>
    </>
  );
}

// La web del supermercado, tal como la vas a ver: tu carrito se llena solo.
function Escena3({ p }: { p: number }) {
  const k = Math.max(0, Math.min(1, (p - 0.15) / 0.55));
  const visibles = RENGLONES.filter(
    (_, i) => k > (i + 0.5) / (RENGLONES.length + 1),
  );
  const completo = k >= 0.99;
  const enCarrito = completo ? PRODUCTOS : visibles.length * 2;
  const subtotal = completo
    ? TOTAL_METRO
    : visibles.reduce((a, r) => a + r.m, 0);
  return (
    <>
      <div style={{ position: "relative" }}>
        <div
          className="sc-k-web"
          aria-label="Así se ve tu carrito en la web de Metro"
        >
          <div className="sc-k-barra">
            <div className="sc-k-url">
              <svg width="11" height="13" viewBox="0 0 11 13" aria-hidden>
                <rect x="1" y="5.5" width="9" height="7" rx="1.5" fill="#555" />
                <path
                  d="M3 5.5V4a2.5 2.5 0 0 1 5 0v1.5"
                  stroke="#555"
                  strokeWidth="1.5"
                  fill="none"
                />
              </svg>
              <b>metro.pe</b>/checkout/#/cart
            </div>
          </div>
          <div
            className="sc-k-carga"
            style={{
              width: `${Math.min(100, (p / 0.15) * 100)}%`,
              opacity: p > 0.17 ? 0 : 1,
            }}
          />
          <div className="sc-k-metro">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/supers/metro.svg" alt="Metro" />
            <span>Mi carrito · {enCarrito}</span>
          </div>
          <div className="sc-k-web-cuerpo">
            <h4>Mi carrito</h4>
            {RENGLONES.map((r) => {
              const ve = visibles.includes(r);
              return (
                <div key={r.n} className={`sc-k-item${ve ? " sc-k-ve" : ""}`}>
                  <svg viewBox="0 0 40 40" aria-hidden>
                    {DIBUJOS[r.dibujo]}
                  </svg>
                  <span>
                    {r.n} × {r.c.split(" × ")[0]}
                  </span>
                  <em>{soles(r.m)}</em>
                </div>
              );
            })}
            <div
              className={`sc-k-item${completo ? " sc-k-ve" : ""}`}
              style={{ border: 0, color: "#666" }}
            >
              <span>+ {PRODUCTOS - RENGLONES.length} productos más</span>
            </div>
            <div className="sc-k-subtotal">
              <span>Subtotal</span>
              <span>{soles(subtotal)}</span>
            </div>
            <div className="sc-k-pagar">Finalizar compra</div>
          </div>
        </div>
        <div className={`sc-k-pegatina${p > 0.75 ? " sc-k-ve" : ""}`}>
          ARMADO POR
          <br />
          LISTAZA
        </div>
      </div>
      <p className={`sc-k-pagas${p > 0.82 ? " sc-k-ve" : ""}`}>
        Revisas, pagas en Metro y listo.
      </p>
      <p className="sc-k-nota">
        Así se ve tu carrito en la web del supermercado.
      </p>
    </>
  );
}

// Las tres puertas de la lista llegan aquí antes de que exista la casa: el
// texto se guarda tal cual y se anota en Mi lista cuando ya hay tienda.
export type Entrada =
  | { tipo: "texto"; texto: string; pegada?: boolean }
  | { tipo: "foto"; archivo: File }
  | { tipo: "menu" };

export default function Bienvenida({
  onEntrar,
  onCuenta,
  botonCuenta,
}: {
  onEntrar: (entrada: Entrada) => void;
  // Solo si la cuenta está encendida: quien ya tiene cuenta y llega desde otro
  // celular entra y recupera sus listas.
  onCuenta?: () => void;
  botonCuenta?: React.ReactNode; // en el toldo, junto al letrero del carrito
}) {
  const [lista, setLista] = useState("");
  const [pista, setPista] = useState("");
  const [pegada, setPegada] = useState(false);
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const { refs, p } = useEscenas();

  // «Pegar WhatsApp» pega de verdad en la libreta. Si el navegador no deja
  // leer el portapapeles, deja la caja lista para pegar a mano.
  async function pegar() {
    let texto = "";
    try {
      texto = (await navigator.clipboard?.readText?.()) ?? "";
    } catch {
      texto = "";
    }
    if (texto.trim()) {
      setLista((l) => (l.trim() ? `${l.trimEnd()}\n${texto}` : texto));
      setPista("");
      setPegada(true);
    } else
      setPista(
        "Mantén presionada la caja y elige «Pegar». Yo separo lo que es compra.",
      );
    campoRef.current?.focus();
  }

  // El letrero cuenta lo que escribes (cada renglón o coma es una cosa) y,
  // al bajar, lo que el ejemplo va metiendo al carrito.
  const escritas = lista.split(/[\n,;]+/).filter((x) => x.trim()).length;
  const delEjemplo =
    p[2] > 0.15 || p[1] > 0
      ? PRODUCTOS
      : p[0] >= 0.7
        ? PRODUCTOS
        : RENGLONES.filter(
            (_, i) =>
              Math.min(1, p[0] / 0.7) > (i + 0.6) / (RENGLONES.length + 1),
          ).length;
  const enCarrito = Math.max(escritas, delEjemplo);

  const atajo = (texto: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="sc-boton sc-k-atajo">
      {texto}
    </button>
  );

  return (
    <div className="sc-kiosko">
      <header className="sc-k-toldo">
        <div className="sc-k-franjas" aria-hidden />
        <div className="sc-k-ondas" aria-hidden />
        <div className="sc-k-toldo-in">
          <span className="sc-k-logo">
            {/* Al abrir, el check cae sobre la i: el único momento de marca del inicio. */}
            <Listaza px={20} momento="entra" />
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {botonCuenta}
            <LetreroCarrito n={enCarrito} />
          </span>
        </div>
      </header>

      <section className="sc-k-hero">
        <div className="sc-k-hero-texto">
          {/* El logo vive solo en el toldo (PO, 2026-12-04: dos veces sobraba);
              aquí queda el lema. */}
          <span className="sc-k-lema">Tu lista, del carrito a tu casa.</span>
          <h1>
            Pásame
            <br />
            tu lista.
          </h1>
          <p className="sc-k-bajada">
            Comparo los supermercados y te dejo el carrito armado en su web. Tú
            solo pagas.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (lista.trim()) onEntrar({ tipo: "texto", texto: lista, pegada });
          }}
        >
          <div className="sc-k-boleta sc-k-libreta">
            <div className="sc-k-cab">LO QUE FALTA EN CASA</div>
            <textarea
              ref={campoRef}
              aria-label="Lo que falta en casa"
              className="sc-campo"
              value={lista}
              onChange={(e) => setLista(e.target.value)}
              onPaste={() => setPegada(true)}
              placeholder={"pan, leche gloria, 2 kg de papa,\nhuevos…"}
              rows={4}
            />
            <div className="sc-k-atajos">
              {atajo("Pegar WhatsApp", () => void pegar())}
              {atajo("Foto o boleta", () => archivoRef.current?.click())}
              {atajo("Planificar la semana", () => onEntrar({ tipo: "menu" }))}
              <input
                ref={archivoRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const archivo = e.target.files?.[0];
                  if (archivo) onEntrar({ tipo: "foto", archivo });
                }}
              />
            </div>
            <button
              type="submit"
              className="sc-boton sc-k-armar"
              disabled={!lista.trim()}
            >
              Armar mi carrito
            </button>
          </div>
          {pista && (
            <p
              className="sc-k-nota"
              style={{ marginTop: 10, color: color.carbon }}
            >
              {pista}
            </p>
          )}
          <p
            className="sc-k-nota"
            style={{ marginTop: 12, textAlign: "center" }}
          >
            No necesitas cuenta. Tu lista se queda en tu celular.
          </p>
          {onCuenta && (
            <p className="sc-k-nota" style={{ marginTop: 6, textAlign: "center" }}>
              ¿Ya tienes cuenta?{" "}
              <button
                type="button"
                onClick={onCuenta}
                className="sc-boton"
                style={{ font: "inherit", color: "inherit", background: "none", border: 0, padding: "8px 4px", textDecoration: "underline", cursor: "pointer" }}
              >
                Entrar
              </button>
            </p>
          )}
        </form>
      </section>

      <section className="sc-k-supers">
        <span className="sc-k-paso">Trabajamos con estos supermercados</span>
        <h2>Te dejo el carrito listo en:</h2>
        <ul>
          {SUPERS.map((s) => (
            <Letrero key={s.nombre} s={s} />
          ))}
        </ul>
      </section>

      <section
        ref={refs[0]}
        className="sc-k-escena"
        style={{ height: "240vh" }}
      >
        <div className="sc-k-fija">
          <div className="sc-k-titulo">
            <span className="sc-k-paso">1 de 3</span>
            <h2>Me pasas tu lista.</h2>
          </div>
          <div className="sc-k-visual">
            <Escena1 p={p[0]} />
          </div>
        </div>
      </section>
      <section
        ref={refs[1]}
        className="sc-k-escena"
        style={{ height: "220vh" }}
      >
        <div className="sc-k-fija">
          <div className="sc-k-titulo">
            <span className="sc-k-paso">2 de 3</span>
            <h2>Comparo los supermercados.</h2>
          </div>
          <div className="sc-k-visual">
            <Escena2 p={p[1]} />
          </div>
        </div>
      </section>
      <section
        ref={refs[2]}
        className="sc-k-escena"
        style={{ height: "250vh" }}
      >
        <div className="sc-k-fija">
          <div className="sc-k-titulo">
            <span className="sc-k-paso">3 de 3</span>
            <h2>Te dejo el carrito armado.</h2>
          </div>
          <div className="sc-k-visual">
            <Escena3 p={p[2]} />
          </div>
        </div>
      </section>

      <section className="sc-k-ventajas">
        <div className="sc-k-titulo">
          <h2>Hasta la lista, baby.</h2>
          <p className="sc-k-bajada">Todo lo que Listaza hace por tu compra de la semana.</p>
        </div>
        <ul className="sc-k-boleta sc-k-rejilla">
          {VENTAJAS.map((v) => (
            <li key={v.t} className="sc-k-ventaja">
              {v.pronto && <span className="sc-k-pronto">Pronto</span>}
              <svg
                viewBox="0 0 40 40"
                aria-hidden
                fill="none"
                stroke={K_TINTA}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {v.dibujo}
              </svg>
              <div>
                <h3>{v.t}</h3>
                <p>{v.d}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="sc-k-cierre">
        <div className="sc-k-titulo">
          <h2>Así de fácil.</h2>
        </div>
        <div>
          <ol className="sc-k-boleta sc-k-resumen">
            {RESUMEN.map((r, i) => (
              <li key={r.t}>
                <b>{i + 1}</b>
                <span>
                  <strong>{r.t}</strong>
                  {r.d}
                </span>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="sc-boton sc-k-armar sc-k-empezar"
            style={{ fontFamily: fuente }}
            onClick={() => {
              if (lista.trim()) {
                onEntrar({ tipo: "texto", texto: lista, pegada });
                return;
              }
              window.scrollTo({ top: 0, behavior: "smooth" });
              campoRef.current?.focus({ preventScroll: true });
            }}
          >
            Empezar
          </button>
        </div>
      </section>

      <footer className="sc-k-pie">
        <div className="sc-k-pie-in">
          <div className="sc-k-pie-marca">
            <span className="sc-k-logo">
              <Listaza px={24} />
            </span>
            <p>Hecho en Lima para las compras de la casa.</p>
          </div>
          <ul className="sc-k-pie-datos">
            <li>Sin cuenta obligatoria: tu lista se queda en tu celular.</li>
            <li>Precios y stock de la web de tu supermercado.</li>
            <li>© {new Date().getFullYear()} Listaza</li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
