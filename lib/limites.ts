// Límites de uso de la API (auditoría 2026-12-11, G-03). Las rutas preguntan a
// los supermercados (y la foto, a un modelo que cuesta): sin límite, cualquiera
// podía mandar 120 líneas de golpe o miles de pedidos por minuto.
//
// Dos reglas, y las dos dicen qué pasó en palabras de la familia:
//   · Por pedido: a lo más MAX_LINEAS líneas (413).
//   · Por persona: una ventana de un minuto por IP y por ruta (429).
// La ventana vive en la memoria de cada servidor: no es un muro, es un freno.
// Una familia normal (una llamada por línea al pegar su lista) no lo toca.


export const MAX_LINEAS = 80;

export const POR_MINUTO = {
  chat: 300, // una llamada por línea al pegar o repetir una lista
  precios: 120,
  comparar: 120,
  envio: 120,
  ubicacion: 60,
  foto: 8, // cada foto cuesta: el lector usa un modelo pago
} as const;

export type Ruta = keyof typeof POR_MINUTO;

const ventanas = new Map<string, { desde: number; n: number }>();

export function quienPide(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-nf-client-connection-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "local"
  );
}

// true si todavía puede pedir. Exportada pura para los evals.
export function cuentaPedido(quien: string, ruta: Ruta, ahora = Date.now(), tope: number = POR_MINUTO[ruta]): boolean {
  const k = `${ruta}:${quien}`;
  const v = ventanas.get(k);
  if (!v || ahora - v.desde >= 60_000) {
    ventanas.set(k, { desde: ahora, n: 1 });
    if (ventanas.size > 5000) for (const [kk, vv] of ventanas) if (ahora - vv.desde >= 60_000) ventanas.delete(kk);
    return true;
  }
  v.n++;
  return v.n <= tope;
}

export function frenar(req: Request, ruta: Ruta): Response | null {
  if (cuentaPedido(quienPide(req), ruta)) return null;
  return Response.json(
    { ok: false, motivo: "Vas muy rápido. Espera un minuto y vuelve a intentar." },
    { status: 429, headers: { "Retry-After": "60" } }
  );
}

export function demasiadas(n: number): Response | null {
  if (n <= MAX_LINEAS) return null;
  return Response.json(
    { ok: false, motivo: `Son ${n} líneas. Mándame hasta ${MAX_LINEAS} a la vez.` },
    { status: 413 }
  );
}
