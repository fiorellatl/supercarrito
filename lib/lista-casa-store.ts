// Dónde vive la Lista de la casa. Dos implementaciones del mismo contrato:
// - Supabase (`NEXT_PUBLIC_LISTA_CASA=supabase`): la de verdad, compartida
//   entre celulares (`lib/cuenta.ts`, tablas en `supabase/esquema.sql`).
// - Muestra (`NEXT_PUBLIC_LISTA_CASA=muestra`): en este navegador, para
//   desarrollar y para el recorrido sin red. Dos pestañas la comparten.
// Sin la variable, la Lista de la casa no se ofrece: un botón que no funciona
// es peor que no tenerlo.
//
// El celular guarda siempre su copia y lo que aún no subió: anotar sin red
// funciona, y se sube al volver.

import {
  aplicar,
  type LeidaDeCasa,
  type ListaDeCasa,
  type MiListaDeCasa,
  type OpDeCasa,
  type RepositorioListaDeCasa,
} from "@/lib/lista-casa";
import { listaDeCasaSupabase } from "@/lib/cuenta";

const PROVEEDOR = process.env.NEXT_PUBLIC_LISTA_CASA;

const CLAVE_MIA = "listaza.casa.lista.v1";
const CLAVE_MUESTRA = "listaza.casa.muestra.v1";

function leerJSON<T>(clave: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const c = window.localStorage.getItem(clave);
    return c ? (JSON.parse(c) as T) : null;
  } catch {
    return null;
  }
}
function escribirJSON(clave: string, valor: unknown) {
  if (typeof window === "undefined") return;
  try {
    if (valor == null) window.localStorage.removeItem(clave);
    else window.localStorage.setItem(clave, JSON.stringify(valor));
  } catch {}
}

const muestra: RepositorioListaDeCasa = {
  async crear(clave, lista) {
    const todas = leerJSON<Record<string, ListaDeCasa>>(CLAVE_MUESTRA) ?? {};
    todas[clave] = lista;
    escribirJSON(CLAVE_MUESTRA, todas);
    return true;
  },
  async leer(clave): Promise<LeidaDeCasa> {
    const l = (leerJSON<Record<string, ListaDeCasa>>(CLAVE_MUESTRA) ?? {})[clave];
    return l ? { tipo: "ok", lista: l } : { tipo: "no-existe" };
  },
  async aplicar(clave, ops) {
    const todas = leerJSON<Record<string, ListaDeCasa>>(CLAVE_MUESTRA) ?? {};
    if (!todas[clave]) return { tipo: "no-existe" };
    todas[clave] = aplicar(todas[clave], ops);
    escribirJSON(CLAVE_MUESTRA, todas);
    return { tipo: "ok", lista: todas[clave] };
  },
  async cambiarClave(clave, nueva) {
    const todas = leerJSON<Record<string, ListaDeCasa>>(CLAVE_MUESTRA) ?? {};
    if (!todas[clave]) return false;
    todas[nueva] = todas[clave];
    delete todas[clave];
    escribirJSON(CLAVE_MUESTRA, todas);
    return true;
  },
};

const repositorio: RepositorioListaDeCasa | null =
  PROVEEDOR === "muestra" ? muestra : PROVEEDOR === "supabase" ? listaDeCasaSupabase : null;

export const listaDeCasaDisponible = repositorio != null;

// --- La lista de ESTE celular -----------------------------------------------

export function cargarMia(): MiListaDeCasa | null {
  const m = leerJSON<MiListaDeCasa>(CLAVE_MIA);
  return m && typeof m.clave === "string" && m.yo && m.copia ? { ...m, pendientes: m.pendientes ?? [] } : null;
}

export function guardarMia(m: MiListaDeCasa | null) {
  escribirJSON(CLAVE_MIA, m);
}

export type EstadoDeCasa = "ok" | "sin-red" | "no-existe";

// Sube lo pendiente (si hay) y trae la lista como está para todos.
export async function sincronizar(m: MiListaDeCasa): Promise<{ mia: MiListaDeCasa; estado: EstadoDeCasa }> {
  if (!repositorio) return { mia: m, estado: "sin-red" };
  const r = m.pendientes.length > 0 ? await repositorio.aplicar(m.clave, m.pendientes) : await repositorio.leer(m.clave);
  if (r.tipo !== "ok") return { mia: m, estado: r.tipo };
  // Lo que se anotó en este celular MIENTRAS subía no se pierde: sigue pendiente.
  const actual = cargarMia();
  const nuevas = actual && actual.clave === m.clave ? actual.pendientes.slice(m.pendientes.length) : [];
  const mia: MiListaDeCasa = { ...m, copia: aplicar(r.lista, nuevas), pendientes: nuevas };
  guardarMia(mia);
  return { mia, estado: "ok" };
}

// Se ve al instante en este celular; se sube enseguida.
export function cambiar(m: MiListaDeCasa, ops: OpDeCasa[]): MiListaDeCasa {
  const mia = { ...m, copia: aplicar(m.copia, ops), pendientes: [...m.pendientes, ...ops] };
  guardarMia(mia);
  return mia;
}

export async function crear(mia: MiListaDeCasa): Promise<boolean> {
  if (!repositorio) return false;
  const ok = await repositorio.crear(mia.clave, mia.copia);
  if (ok) guardarMia(mia);
  return ok;
}

export async function leer(clave: string): Promise<LeidaDeCasa> {
  return repositorio ? repositorio.leer(clave) : { tipo: "sin-red" };
}

export async function cambiarClave(m: MiListaDeCasa, nueva: string): Promise<MiListaDeCasa | null> {
  if (!repositorio || !(await repositorio.cambiarClave(m.clave, nueva))) return null;
  const mia = { ...m, clave: nueva };
  guardarMia(mia);
  return mia;
}
