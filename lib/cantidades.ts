// Cantidades: formato y opciones. Puro, sin React ni red.
//
// PRINCIPIO (decisión de la PO): **todo monto debe ser explicable por el propio
// producto.** El usuario nunca debería preguntarse de dónde salió un precio.
// De ahí se derivan dos reglas duras:
//   · si no sabemos la cantidad, el producto NO suma al total;
//   · nunca ajustamos una cantidad en silencio.
//
// Lo que este archivo NO hace, a propósito: conversiones entre unidades,
// paquetes, equivalencias ni cantidades "sugeridas". Ese es el modelado
// completo de cantidades, y no está abierto.

import type { UnidadVenta } from "@/lib/catalog";
import { piezasDelEnvase, tamanoTotal } from "@/lib/homologar";

// 0.25 -> "250 g" · 1 -> "1 kg" · 1.5 -> "1,5 kg" · 3 (un) -> "3"
export function formatearCantidad(cantidad: number, unidad: UnidadVenta): string {
  if (unidad !== "kg") return `${redondear(cantidad)}`;
  if (cantidad < 1) return `${Math.round(cantidad * 1000)} g`;
  return `${redondear(cantidad).toString().replace(".", ",")} kg`;
}

export function etiquetaUnitaria(unidad: UnidadVenta): string {
  return unidad === "kg" ? "/kg" : " c/u";
}

function redondear(n: number): number {
  return Math.round(n * 1000) / 1000;
}

// Opciones para "¿cuánto compras normalmente?".
//
// Se generan como MÚLTIPLOS de la cantidad mínima del producto, nunca como una
// lista fija: el queso se vende de 100 en 100 g y la trucha de 400 en 400, así
// que ofrecer "100 g" de trucha sería ofrecer algo que Wong no vende. Así el
// usuario solo puede elegir cantidades reales y no hay nada que redondear
// después a sus espaldas.
export function opcionesDeCantidad(cantidadMinima?: number, unidad?: UnidadVenta): number[] {
  if (unidad !== "kg") return [1, 2, 3, 4];

  const min = cantidadMinima && cantidadMinima > 0 ? cantidadMinima : 0.1;
  const TOPE = 2; // más de 2 kg de algo fresco es un caso raro, no la norma
  const opciones = [1, 2, 5, 10]
    .map((m) => redondear(min * m))
    .filter((c) => c <= TOPE);

  // Un mínimo grande (p. ej. 1 kg) dejaría la lista casi vacía: al menos dos.
  if (opciones.length < 2) return [redondear(min), redondear(min * 2)];
  return [...new Set(opciones)];
}

// --- Cuando lo pedido no calza con cómo se vende ------------------------------
//
// «6 huevos» y la tienda vende bandejas de 30; «3 kg de arroz» y vende bolsas de
// 5 kg. Hasta el 2026-11-29 la primera salía como 6 BANDEJAS (180 huevos) y la
// segunda dependía de la pantalla. Lo midieron los evals (C-022, C-023).
//
// Decisión de la PO (2026-11-29, «Proponer y pedir confirmar»): si la cuenta es
// exacta (30 huevos → 1 bandeja; 2 kg → 2 bolsas de 1 kg) se usa y se ve en la
// línea; si no, se PROPONE el envase más cercano por arriba y la línea queda
// pendiente —no suma— hasta que la familia toque. Nunca en silencio, y siempre
// con salida abierta: otra cantidad u otro producto.

export type SegunVenta = {
  cantidad?: number; // lo que se compra, si la cuenta es exacta
  propuesta?: { cantidad: number; boton: string; explicacion: string };
};

const mililitros = (ml: number) => (ml >= 1000 ? `${String(redondear(ml / 1000)).replace(".", ",")} L` : `${Math.round(ml)} ml`);
const kilos = (g: number) => (g >= 1000 ? `${String(redondear(g / 1000)).replace(".", ",")} kg` : `${Math.round(g)} g`);

// cantidad × precio, al céntimo y con medio céntimo hacia arriba, como en la
// boleta. Sin el paso por 6 decimales, 0,35 × 39,90 daba 13,96: en binario
// 13,965 es 13,96499… (evals F-007, 2026-11-29).
export function alCentimo(cantidad: number, precio: number): number {
  return Math.round(Math.round(cantidad * precio * 1e6) / 1e4) / 100;
}

// Más que esto no es una compra del hogar (evals C-029, 2026-11-29).
export const TOPE_KG = 50;

export function cantidadSegunVenta(
  producto: { nombre?: string; presentacion?: string; unidadVenta?: UnidadVenta; cantidadMinima?: number },
  pedida: number,
  unidadPedida: "kg" | "un" | "l",
  // Lo que escribió la familia. «2 six pack de cerveza» ya cuenta paquetes.
  pedido?: string
): SegunVenta {
  const venta = producto.unidadVenta ?? "un";
  // «1000 kg de arroz» no es una compra del hogar: se conserva lo escrito y
  // la línea queda pendiente con «¿Cuánto?», sin proponer ni sumar.
  if (unidadPedida === "kg" && pedida > TOPE_KG) return {};
  if (unidadPedida === venta && venta === "kg") {
    // Al peso también hay un paso: la carne molida va de 400 en 400 g. «½ kg»
    // salía en la lista como 500 g y S/ 12,45, y al carrito viajaban 800 g
    // (el enlace redondea hacia arriba). Ahora se propone lo que de verdad se
    // puede llevar y se confirma de un toque (prueba de punta a punta, 2026-12-05).
    const paso = producto.cantidadMinima && producto.cantidadMinima > 0 ? producto.cantidadMinima : undefined;
    if (!paso) return { cantidad: pedida };
    const veces = pedida / paso;
    if (Math.abs(veces - Math.round(veces)) < 0.001 && Math.round(veces) >= 1) return { cantidad: pedida };
    const c = redondear(Math.max(1, Math.ceil(veces - 0.001)) * paso);
    const dijo = kilos(pedida * 1000);
    const lleva = kilos(c * 1000);
    return {
      propuesta: {
        cantidad: c,
        boton: `Llevar ${lleva}`,
        explicacion: pedida < paso ? `pediste ${dijo}; lo mínimo es ${kilos(paso * 1000)}` : `pediste ${dijo}; se vende de ${kilos(paso * 1000)} en ${kilos(paso * 1000)}`,
      },
    };
  }
  if (venta === "kg") return {}; // «3 pollos» y se vende al peso: ¿cuántos kilos? se pregunta

  const tam = tamanoTotal(producto.presentacion ?? producto.nombre ?? "");
  const proponer = (n: number, envase: string, dijo: string): SegunVenta => {
    const exacto = Math.abs(n - Math.round(n)) < 0.001 && Math.round(n) >= 1;
    if (exacto) return { cantidad: Math.round(n) };
    const c = Math.max(1, Math.ceil(n - 0.001));
    return { propuesta: { cantidad: c, boton: `Llevar ${c} de ${envase}`, explicacion: `pediste ${dijo}; viene de ${envase}` } };
  };

  // Litros (del planificador: «1 L de leche fresca») contra un envase en ml.
  // Sin contenido en ml no sabemos cuántos: se pregunta.
  if (unidadPedida === "l") {
    if (tam?.unidad !== "ml" || tam.valor <= 0) return {};
    // En Lima «un litro» de leche es la caja de 946 ml y «un litro» de aceite, la
    // botella de 900 ml: hasta un 12% de diferencia son esos envases, y la
    // línea dice cuál va (2026-12-10). Antes «1 litro de aceite» proponía
    // «Llevar 2 de 900 ml».
    const n = (pedida * 1000) / tam.valor;
    const cerca = Math.round(n);
    if (cerca >= 1 && cerca <= 6 && Math.abs(cerca * tam.valor - pedida * 1000) / (pedida * 1000) <= 0.12) return { cantidad: cerca };
    return proponer(n, mililitros(tam.valor), mililitros(pedida * 1000));
  }
  if (unidadPedida === "kg") {
    if (tam?.unidad !== "g" || tam.valor <= 0) return {};
    return proponer((pedida * 1000) / tam.valor, kilos(tam.valor), `${String(pedida).replace(".", ",")} kg`);
  }
  // Piezas contra un envase de varias piezas: «6 huevos» y la bandeja trae 30.
  if (tam?.unidad === "un" && tam.valor > 1) return proponer(pedida / tam.valor, `${tam.valor}`, `${pedida}`);
  // «leche gloria 6» y lo que hay es el paquete de 6 latas: 6 latas son UN
  // paquete, no seis (36 latas y S/ 125 en Plaza Vea, 2026-12-05).
  const piezas = piezasDelEnvase(producto.nombre ?? producto.presentacion ?? "");
  const cuentaPaquetes = /\b(?:six\s?pack|two\s?pack|tri\s?pack|pack|paquetes?|planchas?|cajas?|sixpacks?)\b/i.test(pedido ?? "");
  if (piezas && piezas > 1 && !cuentaPaquetes) return proponer(pedida / piezas, `${piezas}`, `${pedida}`);
  return { cantidad: pedida };
}
