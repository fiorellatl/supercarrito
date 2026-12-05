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
// fijo, el toldo del kiosko con el nombre pintado en la cenefa (PO, 2026-12-05:
// sin letreros colgados ni contador). Lo que Listaza imprime es una boleta. Al bajar, la historia se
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
import { useDictarEnCaja } from "@/app/ui/DictarEnCaja";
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
  // Altura del logo relativa a la de la tarjeta: los SVG traen aire distinto
  // (Metro es un círculo chico), así se ven del mismo tamaño (2026-12-04).
  escala?: number;
};
const SUPERS: Super[] = [
  { nombre: "Wong", logo: "/supers/wong.svg", fondo: color.carbon },
  { nombre: "Metro", logo: "/supers/metro.svg", escala: 1.5 },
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
        background: s.fondo ?? color.boleta,
        borderColor: s.fondo ?? undefined,
      }}
    >
      {sinLogo ? (
        <span
          style={{
            fontSize: 16,
            fontWeight: 700,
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
            height: `calc(var(--logo) * ${s.escala ?? 1})`,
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

const VENTAJAS: { t: string; d: string; dibujo: ReactNode }[] = [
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
    t: "Tu semana de menús",
    d: "Eliges los platos y cuántos son en casa; yo saco las cantidades.",
    dibujo: (
      <>
        {/* La hoja de la semana, con un día ya resuelto. */}
        <rect x="4" y="8" width="30" height="27" rx="3.5" />
        <path d="M4 16 H34 M11.5 4.5 V11 M26.5 4.5 V11" />
        <Check x={11} y={19.5} e={0.4} />
      </>
    ),
  },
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

function Escena1({ p }: { p: number }) {
  // Arranca con dos renglones impresos: la escena nunca se ve vacía (2026-12-04).
  const hasta = 0.32 + 0.68 * Math.min(1, p / 0.7);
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

// Comparo (2026-12-04): una sola boleta, el mismo producto en una fila y el
// precio de cada supermercado al lado. El más barato de cada fila va en rojo y,
// al final, cuánto ahorras en soles. Arranca con dos filas: nunca un total en
// S/ 0.00; el total y el ahorro salen recién cuando ya está todo sumado.
function Escena2({ p }: { p: number }) {
  const e = Math.min(1, p / 0.62);
  const filas = RENGLONES.length + 1;
  const entra = (i: number) =>
    i < 2 ? 1 : tramo(e, (i - 1.7) / (filas - 1.7), 0.08);
  const resto = entra(RENGLONES.length);
  const sumado = resto > 0.5;
  const restoM = TOTAL_METRO - RENGLONES.reduce((a, r) => a + r.m, 0);
  const restoW = TOTAL_WONG - RENGLONES.reduce((a, r) => a + r.w, 0);
  const ahorro = TOTAL_WONG - TOTAL_METRO;
  return (
    <>
      <div className="sc-k-boleta sc-k-compara">
        <div className="sc-k-cmp sc-k-cmp-cab">
          <span>Producto</span>
          <span>Metro</span>
          <span>Wong</span>
        </div>
        {RENGLONES.map((r, i) => {
          const o = entra(i);
          return (
            <div
              key={r.n}
              className="sc-k-cmp"
              style={{
                // Lo que aún no entra no ocupa lugar: la boleta crece al
                // imprimirse y nunca se ve un hueco en blanco.
                display: o > 0.01 ? undefined : "none",
                opacity: o,
                transform: `translateY(${((1 - o) * 6).toFixed(1)}px)`,
              }}
            >
              <span>
                {r.n}
                <small>{r.c.split(" × ")[0]}</small>
              </span>
              <b className={r.m <= r.w ? "sc-k-barato" : undefined}>
                {soles(r.m).replace("S/ ", "")}
              </b>
              <b className={r.w < r.m ? "sc-k-barato" : undefined}>
                {soles(r.w).replace("S/ ", "")}
              </b>
            </div>
          );
        })}
        <div className="sc-k-cmp" style={{ opacity: resto, display: resto > 0.01 ? undefined : "none" }}>
          <span>+ {PRODUCTOS - RENGLONES.length} productos más</span>
          <b>{soles(restoM).replace("S/ ", "")}</b>
          <b>{soles(restoW).replace("S/ ", "")}</b>
        </div>
        <div className={`sc-k-cmp sc-k-cmp-total${sumado ? " sc-k-ve" : ""}`}>
          <span>Total</span>
          <b>{soles(TOTAL_METRO).replace("S/ ", "")}</b>
          <b>{soles(TOTAL_WONG).replace("S/ ", "")}</b>
        </div>
        <div className={`sc-k-ahorro${sumado ? " sc-k-ve" : ""}`}>
          <span>Ahorras en Metro</span>
          <b>{soles(ahorro)}</b>
        </div>
      </div>
      <p className="sc-k-nota" style={{ marginTop: 16 }}>
        Mismos productos, precios de tu tienda. El envío va aparte y se ve.
      </p>
    </>
  );
}

// La web del supermercado, tal como la vas a ver: tu carrito se llena solo.
function Escena3({ p }: { p: number }) {
  const k = Math.max(0.1, Math.min(1, (p - 0.15) / 0.55));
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
              transform: `scaleX(${Math.min(1, p / 0.15).toFixed(3)})`,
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
            {visibles.map((r) => {
              return (
                <div key={r.n} className="sc-k-item">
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
            {completo && (
              <div className="sc-k-item" style={{ border: 0, color: "#666" }}>
                <span>+ {PRODUCTOS - RENGLONES.length} productos más</span>
              </div>
            )}
            <div className="sc-k-subtotal">
              <span>Subtotal</span>
              <span>{soles(subtotal)}</span>
            </div>
            {/* Es el botón de Metro, no nuestro: se ve, pero no se toca. */}
            <div className="sc-k-pagar" aria-hidden>
              Finalizar compra
            </div>
          </div>
        </div>
        <div className={`sc-k-pegatina${p > 0.75 ? " sc-k-ve" : ""}`}>
          Armado por
          <br />
          Listaza
        </div>
      </div>
      <p className={`sc-k-pagas${p > 0.82 ? " sc-k-ve" : ""}`}>
        Revisas, pagas en Metro y listo.
      </p>
      <p className="sc-k-nota sc-k-nota-web">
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
  botonCuenta?: React.ReactNode; // en la cenefa del toldo, a la derecha
}) {
  const [lista, setLista] = useState("");
  const [pista, setPista] = useState("");
  const [pegada, setPegada] = useState(false);
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const { refs, p } = useEscenas();
  // Dictar (voz, 2026-12-04): lo dicho se escribe en la caja y se corrige ahí.
  const dictar = useDictarEnCaja(
    (t) => setLista((l) => (l.trim() ? `${l.trimEnd()}, ${t}` : t)),
    () => campoRef.current?.focus(),
  );
  // Arriba, el toldo entero; al bajar se encoge a una franja con el logo y la
  // cuenta, para que no se coma la pantalla del celular (2026-12-04).
  const [chico, setChico] = useState(false);
  useEffect(() => {
    // Con dos umbrales: se encoge pasados los 56 px y vuelve a abrirse recién
    // cerca de arriba, así nunca duda en el borde (revisión, 2026-12-05).
    const mira = () =>
      setChico((c) => (c ? window.scrollY > 16 : window.scrollY > 56));
    mira();
    window.addEventListener("scroll", mira, { passive: true });
    return () => window.removeEventListener("scroll", mira);
  }, []);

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
      // Se nota que funcionó: el texto cae en la libreta y el botón dice
      // «Pegado ✓» un par de segundos (revisión de animaciones, 2026-12-05).
      marcar("pegado");
    } else
      setPista(
        "Mantén presionada la caja y elige «Pegar». Yo separo lo que es compra.",
      );
    campoRef.current?.focus();
  }

  // Un aviso corto en la libreta: «pegado» (cae el texto pegado) o «aqui»
  // (te traje a escribir). Se apaga solo; nada queda moviéndose.
  const [aviso, setAviso] = useState<"pegado" | "aqui" | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  function marcar(a: "pegado" | "aqui") {
    if (reloj.current) clearTimeout(reloj.current);
    setAviso(a);
    reloj.current = setTimeout(() => setAviso(null), 2000);
  }
  useEffect(() => () => {
    if (reloj.current) clearTimeout(reloj.current);
  }, []);

  // El texto que cambia se apila sobre el largo: el botón guarda el ancho de
  // «Pegar WhatsApp» y los de al lado no se corren.
  const atajo = (texto: string, onClick: () => void, otro?: string) => (
    <button type="button" onClick={onClick} className="sc-boton sc-k-atajo">
      <span className="sc-k-atajo-txt">
        <span style={{ visibility: otro ? "hidden" : undefined }} aria-hidden={otro ? true : undefined}>{texto}</span>
        {otro && <span className="sc-aparece">{otro}</span>}
      </span>
    </button>
  );

  return (
    <div className="sc-kiosko">
      <header className={`sc-k-toldo${chico ? " sc-k-toldo-chico" : ""}`}>
        <div className="sc-k-franjas" aria-hidden />
        <div className="sc-k-ondas" aria-hidden />
        <div className="sc-k-toldo-in">
          <span className="sc-k-logo">
            {/* Al abrir, el check cae sobre la i: el único momento de marca del inicio. */}
            <Listaza px={20} claro momento="entra" />
          </span>
          {botonCuenta}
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
            if (lista.trim()) {
              onEntrar({ tipo: "texto", texto: lista, pegada });
              return;
            }
            setPista("Escribe lo que falta, uno por renglón o con comas: pan, leche, huevos.");
            campoRef.current?.focus();
          }}
        >
          <div className="sc-k-boleta sc-k-libreta">
            <div className="sc-k-cab">Lo que falta en casa</div>
            <textarea
              ref={campoRef}
              aria-label="Lo que falta en casa"
              className={`sc-campo${aviso === "pegado" ? " sc-k-recien" : aviso === "aqui" ? " sc-k-aqui" : ""}`}
              value={lista}
              onChange={(e) => setLista(e.target.value)}
              onPaste={() => setPegada(true)}
              placeholder={"pan, leche gloria, 2 kg de papa,\nhuevos…"}
              rows={4}
              style={{ paddingRight: 52 }}
            />
            <div style={{ position: "relative", height: 0 }}>
              <div style={{ position: "absolute", right: 0, bottom: 6 }}>{dictar.boton}</div>
            </div>
            {dictar.aviso}
            <div className="sc-k-atajos">
              {atajo("Pegar WhatsApp", () => void pegar(), aviso === "pegado" ? "Pegado ✓" : undefined)}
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
            <button type="submit" className="sc-boton sc-k-armar">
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
          {onCuenta && (
            <p className="sc-k-nota" style={{ marginTop: 12, textAlign: "center" }}>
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
        style={{ height: "160vh" }}
      >
        <div className="sc-k-fija">
          <div className="sc-k-titulo">
            <h2>Escríbela como te salga.</h2>
          </div>
          <div className="sc-k-visual">
            <Escena1 p={p[0]} />
          </div>
        </div>
      </section>
      <section
        ref={refs[1]}
        className="sc-k-escena"
        style={{ height: "160vh" }}
      >
        <div className="sc-k-fija">
          <div className="sc-k-titulo">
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
        style={{ height: "170vh" }}
      >
        <div className="sc-k-fija">
          <div className="sc-k-titulo">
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
        {/* Sin «Así de fácil»: las tres escenas ya cuentan los pasos (PO, 2026-12-04). */}
        <div>
          <button
            type="button"
            className="sc-boton sc-k-armar sc-k-empezar"
            style={{ fontFamily: fuente }}
            onClick={() => {
              if (lista.trim()) {
                onEntrar({ tipo: "texto", texto: lista, pegada });
                return;
              }
              const quieto =
                window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
              window.scrollTo({ top: 0, behavior: quieto ? "auto" : "smooth" });
              campoRef.current?.focus({ preventScroll: true });
              // Al llegar arriba (no antes), la libreta se tiñe un instante: aquí se escribe.
              const llego = () => {
                if (window.scrollY > 8) return false;
                window.removeEventListener("scroll", alSubir);
                clearTimeout(tope);
                marcar("aqui");
                return true;
              };
              const alSubir = () => void llego();
              const tope = setTimeout(() => {
                window.removeEventListener("scroll", alSubir);
                marcar("aqui");
              }, 1500);
              if (!llego()) window.addEventListener("scroll", alSubir, { passive: true });
            }}
          >
            Empezar mi lista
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
            <li>Precios y stock de la web de tu supermercado.</li>
            <li>
              <a href="/privacidad" style={{ color: "inherit" }}>
                Privacidad
              </a>
            </li>
            <li>© {new Date().getFullYear()} Listaza</li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
