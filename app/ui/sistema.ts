// El sistema visual, en un solo sitio.
//
// Es la traducción literal de `design/app.html` y de §🎨 Sistema visual de
// PROJECT_STATE.md. Ningún componente inventa un color, un tamaño ni un tiempo:
// los pide aquí. Si algo no está en este archivo, no debería estar en pantalla.
//
// 📌 LA REGLA QUE GOBIERNA TODO:
//    La familia escribe en TINTA. SuperCarrito habla en LÁPIZ.
//    Misma tipografía para ambos; la diferencia la hacen color y peso, de forma
//    que el producto nunca puede fingir ser ella.

import { flushSync } from "react-dom";
import type { CSSProperties } from "react";

// Estilo «puesto de mercado» (elegido por la PO, 2026-11-26): toldo rojo
// tomate, verde de hoja para el dinero y la acción, amarillo ají para lo que
// falta decidir. Los nombres de siempre se mantienen para no tocar cada
// componente; cambian los valores.
export const color = {
  // Identidad v2 (PO, 2026-12-03): el fondo es papel de boleta, blanco grisáceo;
  // tarjetas y hojas van en blanco encima. Neutros sin verde: tinta + rojo.
  fondo: "#F2F2EE", // el fondo de toda pantalla
  papel: "#FFFFFF", // tarjetas, hojas que suben y pies fijos sobre el fondo
  papel2: "#F6F6F2", // filas dentro de una tarjeta
  blanco: "#FFFFFF", // fondo de toda foto de producto
  tinta: "#141414", // TODO lo que escribe la familia, y todo botón lleno (tinta de Listaza)
  tinta2: "#3D3A36", // lo pegado por la familia, un paso atrás
  lapiz: "#5F5B55", // TODO lo que dice SuperCarrito
  lapiz2: "#6B675F", // lo que dice y casi no importa
  renglon: "#E2E1DB", // todo borde
  pino: "#141414", // confirmar y elegido. Era verde; desde la v2 es tinta.
  papaya: "#E8412C", // el rojo de la marca: rellenos, el check, el toldo. Nunca texto.
  rojo: "#C8321F", // el rojo para letras: se lee sobre blanco y sobre el fondo
  ladrillo: "#B8321F", // agotado y error
  aji: "#FFD23F", // lo que espera una decisión de la familia
  noche: "#141414", // la hoja oscura y el cartelito de «Elige»
  // Kiosko y boleta (PO, 2026-11-29): el mostrador es papel kraft y lo que
  // imprime SuperCarrito es una boleta. El rojo del toldo sigue siendo `papaya`.
  kraft: "#D6B78C",
  boleta: "#FFFFFF",
  carbon: "#141414", // tinta de ticketera: el letrero, la ranura, el botón
  // Botones (PO, 2026-11-30): uno solo en toda la app. Lleno = tinta con la
  // base roja; apagado = gris neutro, nunca marrón ni verde.
  apagado: "#BDBDBD",
} as const;

// Una sola familia, sin serif: Bricolage Grotesque. La PO probó Archivo,
// Schibsted, Familjen y Gabarito (2026-12-04) y se quedó con esta: «me gusta
// más ese estilo con más personalidad». Títulos en 800 y apretados; el texto,
// en 400–500.
export const fuente =
  "'Bricolage Grotesque', ui-rounded, 'SF Pro Rounded', 'Segoe UI', system-ui, -apple-system, sans-serif";

// El logo usa la misma letra en 800.
export const fuenteLogo = fuente;

// La letra de la boleta: monoespaciada, como la ticketera del supermercado.
// Solo para renglones de boleta y sellos; nunca para lo que escribe la familia.
export const fuenteBoleta = "'Space Mono', ui-monospace, Menlo, monospace";

// El renglón. Todo lo que vive en la libreta cae en él o en un múltiplo.
export const RENGLON = 38;

// Los tiempos son de Design y no se negocian: son la diferencia entre un
// producto que acompaña y uno que reacciona.
export const tiempo = {
  linea: 220, // entra una línea escrita: sube 3 px. No rebota.
  clip: 260, // cae una captura, torcida, y se endereza
  eco: 180, // aparece una propuesta: SOLO opacidad, nada se mueve
  hoja: 320, // sube el carrito: salida rápida, llegada lenta
  trazo: 520, // se dibuja el visto de "listo"
  respirar: 2600, // una exhalación mientras se buscan precios. No gira.
} as const;

export const curva = "cubic-bezier(.22,.61,.36,1)";

// --- Piezas de texto ---------------------------------------------------------
// Dos voces y ni una más.

// La familia. 17 px, peso 500, tinta.
export const tinta: CSSProperties = {
  fontSize: 17,
  fontWeight: 500,
  color: color.tinta,
  letterSpacing: "-0.015em",
  lineHeight: 1.3,
};

// SuperCarrito. 12,5 px, peso 400, lápiz.
export const lapiz: CSSProperties = {
  fontSize: 12.5,
  fontWeight: 400,
  color: color.lapiz,
  lineHeight: 1.5,
};

// El dinero siempre en cifras tabulares: una columna de precios que baila es
// una columna que no se puede comparar de un vistazo.
export const plata: CSSProperties = {
  fontVariantNumeric: "tabular-nums",
  fontWeight: 500,
  color: color.tinta,
};

// El rótulo de una sección. Nunca compite con lo escrito.
// El rótulo de una sección. v2 (2026-12-03): en minúsculas y con la letra de la
// casa; las mayúsculas espaciadas sonaban a plantilla.
export const rotulo: CSSProperties = {
  fontSize: 13,
  fontWeight: 700,
  letterSpacing: "-0.005em",
  color: color.lapiz,
};

// --- Superficies -------------------------------------------------------------

// Una sola sombra con peso en todo el producto: la de la hoja al levantarse.
// Nada más flota. Las tarjetas elevadas convierten una libreta en un panel.
export const sombraHoja = "0 -24px 50px -28px rgba(0,0,0,.55)";

export const radio = { boton: 999, hoja: 26, foto: 12, fotoGrande: 14, fila: 16 } as const;

export function soles(n: number): string {
  return `S/ ${n.toFixed(2)}`;
}

// Un toque en la mano al elegir un producto (revisión de tendencias,
// 2026-12-05). Solo vibra donde el navegador deja (Android); en iPhone no hace
// nada y no pasa nada. 10 ms: se siente, no molesta.
export function tic() {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(10);
  } catch {
    // sin vibración, sin problema
  }
}

// Transiciones nativas del navegador (revisión de tendencias, 2026-12-05).
// Sin soporte (o con movimiento reducido), el cambio pasa seco, como antes.
// `clase` se pone en <html> mientras dura, para elegir qué se anima en CSS:
// por defecto nada (solo lo que tenga view-transition-name, como la foto que
// viaja del renglón a la hoja); «sc-vt-pestana» funde al cambiar de pestaña.
export function conTransicion(cambio: () => void, clase?: string) {
  const doc = typeof document !== "undefined" ? (document as Document & {
    startViewTransition?: (f: () => void) => {
      finished: Promise<void>;
      ready?: Promise<void>;
      updateCallbackDone?: Promise<void>;
    };
  }) : undefined;
  const quieto =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!doc?.startViewTransition || quieto) {
    cambio();
    return;
  }
  if (clase) doc.documentElement.classList.add(clase);
  try {
    // flushSync: React pinta el cambio ya, dentro de la transición, para que
    // el navegador tome la foto «nueva» (con requestAnimationFrame se trababa:
    // durante la transición el navegador no pinta cuadros).
    const t = doc.startViewTransition(() => flushSync(cambio));
    // Una transición que se salta (otra empezó encima) no es un error de la app.
    t.ready?.catch(() => {});
    t.updateCallbackDone?.catch(() => {});
    t.finished.catch(() => {}).finally(() => clase && doc.documentElement.classList.remove(clase));
  } catch {
    if (clase) doc.documentElement.classList.remove(clase);
    cambio();
  }
}

// «leche gloria» → «sc-foto-leche-gloria»: un nombre válido para CSS.
export function nombreVt(ingrediente: string) {
  const base = ingrediente
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `sc-foto-${base || "x"}`;
}
