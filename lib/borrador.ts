// Lo escrito o pegado en el inicio no se pierde si la familia cierra en la
// pregunta de la dirección (auditoría 2026-12-11, A-04). Vive en el celular
// hasta que entra a Mi lista; ahí se borra. Solo texto: una foto no se guarda.

const CAJA = "listaza.inicio.caja"; // lo que está en la caja, mientras se escribe
const PENDIENTE = "listaza.inicio.pendiente"; // lo que se mandó y espera la tienda

export type TextoPendiente = { tipo: "texto"; texto: string; pegada?: boolean };

function leer(k: string): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(k);
  } catch {
    return null;
  }
}
function escribir(k: string, v: string | null) {
  try {
    if (typeof window === "undefined") return;
    if (v == null || v === "") window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, v);
  } catch {
    // Sin espacio o en privado: se sigue sin guardar, como antes.
  }
}

export const cajaGuardada = () => leer(CAJA) ?? "";
export const guardarCaja = (texto: string) => escribir(CAJA, texto.trim() ? texto : null);

export function pendienteGuardado(): TextoPendiente | null {
  const crudo = leer(PENDIENTE);
  if (!crudo) return null;
  try {
    const p = JSON.parse(crudo);
    return p?.tipo === "texto" && typeof p.texto === "string" && p.texto.trim() ? p : null;
  } catch {
    return null;
  }
}
export const guardarPendiente = (p: TextoPendiente | null) => escribir(PENDIENTE, p ? JSON.stringify(p) : null);

// Ya entró a Mi lista: no queda nada que recuperar.
export function olvidarInicio() {
  escribir(CAJA, null);
  escribir(PENDIENTE, null);
}
