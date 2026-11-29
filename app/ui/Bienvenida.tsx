"use client";

// La entrada al producto. La primera pantalla que ve alguien que nunca ha oído
// hablar de SuperCarrito.
//
// Tiene que contestar tres cosas en cinco segundos, y ni una más:
//   1. ¿Qué es esto?        → el logo grande y una frase, sin jerga.
//   2. ¿Cómo empiezo?       → la boleta en blanco y un botón.
//   3. ¿Qué pasa después?   → tres escenas que se cuentan al bajar.
//
// 2026-11-29 — «Kiosko y boleta» (PO, tras probarlo con una familia: «no es
// memorable» y no se entendía qué hacía). El mostrador es papel kraft; arriba,
// fijo, el toldo del kiosko con un letrero colgado que cuenta lo que va a tu
// carrito. Lo que SuperCarrito imprime es una boleta. Al bajar, la historia se
// cuenta sola: la ticketera imprime tu lista, dos boletas se comparan y la que
// gana se lleva el sello, y al final ves la web del supermercado con tu carrito
// llenándose. Ese último paso es la propuesta de valor y la PO pidió que se vea
// tal cual pasa allá.
//
// Lo que NO tiene, a propósito: contraseña, correo, permisos, términos,
// carrusel ni tour. Pedir una cuenta antes de demostrar valor es cobrar antes
// de servir. Lo de abajo es una demostración (PO, 2026-11-29: sin «Es un ejemplo»).

import { useEffect, useRef, useState } from "react";
import { MarcaCarrito } from "@/app/ui/Logo";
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
        cerca(a, m[i]) ? m[i] : a + (m[i] - a) * 0.22,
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
  const hasta = Math.min(1, p / 0.85);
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

// El sello de goma que cae sobre la boleta más barata: tinta roja gastada,
// anillo con el texto alrededor y el monto al centro.
function SelloBarato({ monto, ve }: { monto: number; ve: boolean }) {
  return (
    <div className={`sc-k-sello${ve ? " sc-k-ve" : ""}`} aria-hidden={!ve}>
      <svg
        viewBox="0 0 160 160"
        role="img"
        aria-label={`${soles(monto)} menos en Metro`}
      >
        <defs>
          <filter id="sc-tinta" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9"
              numOctaves="2"
              seed="7"
              result="ruido"
            />
            <feColorMatrix
              in="ruido"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.45"
              result="huecos"
            />
            <feComposite
              in="SourceGraphic"
              in2="huecos"
              operator="in"
              result="gastado"
            />
            <feTurbulence
              type="turbulence"
              baseFrequency="0.05"
              numOctaves="1"
              seed="3"
              result="onda"
            />
            <feDisplacementMap in="gastado" in2="onda" scale="1.6" />
          </filter>
          <path
            id="sc-anillo"
            d="M80 80 m-56 0 a56 56 0 1 1 112 0 a56 56 0 1 1 -112 0"
          />
        </defs>
        <g filter="url(#sc-tinta)" fill="var(--rojo)" stroke="var(--rojo)">
          <circle cx="80" cy="80" r="74" fill="none" strokeWidth="5" />
          <circle cx="80" cy="80" r="66" fill="none" strokeWidth="1.5" />
          <circle cx="80" cy="80" r="45" stroke="none" />
          <text
            fontFamily="'Space Mono', monospace"
            fontWeight="700"
            fontSize="12.5"
            letterSpacing="1.3"
            stroke="none"
          >
            <textPath href="#sc-anillo">
              MÁS BARATO AQUÍ ★ MÁS BARATO AQUÍ ★
            </textPath>
          </text>
          <text
            x="80"
            y="82"
            textAnchor="middle"
            fill="var(--boleta)"
            fontFamily="'Bricolage Grotesque', sans-serif"
            fontWeight="800"
            fontSize="26"
            letterSpacing="-1"
            stroke="none"
          >
            {soles(monto)}
          </text>
          <text
            x="80"
            y="101"
            textAnchor="middle"
            fill="var(--boleta)"
            fontFamily="'Space Mono', monospace"
            fontWeight="700"
            fontSize="12"
            letterSpacing="2"
            stroke="none"
          >
            MENOS
          </text>
        </g>
      </svg>
      <span className="sc-k-pum">¡pum!</span>
    </div>
  );
}

function Escena2({ p }: { p: number }) {
  const e = Math.min(1, p / 0.72);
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
  const ve = p > 0.8;
  return (
    <>
      <div className={`sc-k-comparo${ve ? " sc-k-golpe" : ""}`}>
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
          )}
          {boleta(
            "Wong",
            RENGLONES.map((r) => ({ n: r.n, c: r.cw, monto: r.w })),
            TOTAL_WONG,
            "rotate(1.5deg) translateY(10px)",
            false,
          )}
        </div>
        <SelloBarato monto={TOTAL_WONG - TOTAL_METRO} ve={ve} />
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
          SUPERCARRITO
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
}: {
  onEntrar: (entrada: Entrada) => void;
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
      : p[0] >= 0.85
        ? PRODUCTOS
        : RENGLONES.filter(
            (_, i) =>
              Math.min(1, p[0] / 0.85) > (i + 0.6) / (RENGLONES.length + 1),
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
            <MarcaCarrito px={26} id="toldo" />
            supercarrito
          </span>
          <LetreroCarrito n={enCarrito} />
        </div>
      </header>

      <section className="sc-k-hero">
        <div className="sc-k-hero-texto">
          <div className="sc-k-marca" aria-label="supercarrito">
            <MarcaCarrito px={96} momento="entra" id="inicio" />
            <span>supercarrito</span>
          </div>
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
              {atajo("Menú de la semana", () => onEntrar({ tipo: "menu" }))}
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
            Sin cuenta ni correo. Tu lista se queda en tu celular.
          </p>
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
        style={{ height: "300vh" }}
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
        style={{ height: "240vh" }}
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
        style={{ height: "280vh" }}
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
              <MarcaCarrito px={30} id="pie" />
              supercarrito
            </span>
            <p>Hecho en Lima para las compras de la casa.</p>
          </div>
          <ul className="sc-k-pie-datos">
            <li>Sin cuenta ni correo: tu lista se queda en tu celular.</li>
            <li>Precios y stock de la web de tu supermercado.</li>
            <li>© {new Date().getFullYear()} SuperCarrito</li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
