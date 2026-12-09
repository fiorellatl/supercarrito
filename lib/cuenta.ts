// La cuenta de Listaza (decisión de la PO, 2026-11-29): OPCIONAL, con Google o
// con un código que llega al correo, sin contraseñas. Sirve para tener las
// listas en cualquier celular; armar el carrito nunca la pide.
//
// Proveedor: Supabase (login + base de datos). Entra por contrato, como todo
// proveedor: la app solo ve `Sesion` y `RepositorioListas`. Sin las variables
// NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_KEY la cuenta no existe: no se
// ofrece en pantalla y las listas siguen viviendo solo en el celular.
//
// La clave «publishable» de Supabase es pública por diseño (va al navegador);
// lo que protege los datos es la regla de la tabla: cada quien lee y escribe
// solo su fila (`supabase/esquema.sql`).

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ListaGuardada, RepositorioListas } from "@/lib/perfil-store";
import { fusionarListas, juntarPorId } from "@/lib/compartir";
import type { LeidaDeCasa, ListaDeCasa, RepositorioListaDeCasa } from "@/lib/lista-casa";
import type { Plato, Receta } from "@/lib/semana";
import { juntarPreferencias, sanearPreferencias, type MisPreferencias } from "@/lib/mis-preferencias";

export type Sesion = { id: string; correo: string | null };

const URL_CUENTA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE_CUENTA = process.env.NEXT_PUBLIC_SUPABASE_KEY;

let cliente: SupabaseClient | null = null;
function supabase(): SupabaseClient | null {
  if (typeof window === "undefined" || !URL_CUENTA || !CLAVE_CUENTA) return null;
  cliente ??= createClient(URL_CUENTA, CLAVE_CUENTA, {
    auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
  });
  return cliente;
}

// Cada forma de entrar se enciende aparte, cuando ya está configurada: un botón
// que no funciona es peor que no tenerlo.
// - Google (NEXT_PUBLIC_CUENTA_GOOGLE=1): Google Cloud + proveedor en Supabase.
// - Correo (NEXT_PUBLIC_CUENTA_CORREO=1): necesita un SMTP propio (Resend con
//   dominio verificado). Sin él, Supabase solo entrega correos al equipo del
//   proyecto y no deja editar la plantilla para mandar el código.
export const googleDisponible = process.env.NEXT_PUBLIC_CUENTA_GOOGLE === "1";
export const correoDisponible = process.env.NEXT_PUBLIC_CUENTA_CORREO === "1";
export const cuentaDisponible = Boolean(
  URL_CUENTA && CLAVE_CUENTA && (googleDisponible || correoDisponible)
);

// --- Entrar y salir ----------------------------------------------------------

export function alCambiarSesion(f: (s: Sesion | null) => void): () => void {
  const sb = supabase();
  if (!sb) return () => {};
  const { data } = sb.auth.onAuthStateChange((_evento, s) =>
    f(s?.user ? { id: s.user.id, correo: s.user.email ?? null } : null)
  );
  return () => data.subscription.unsubscribe();
}

// `volverA`: la ruta a la que se regresa después de Google (por defecto, el
// inicio). Si Supabase no la tiene en su lista de direcciones permitidas,
// regresa al inicio igual.
export async function entrarConGoogle(volverA = "/"): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "La cuenta no está disponible ahora.";
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin + volverA },
  });
  return error ? "Google no contestó. Prueba con tu correo." : null;
}

const correoValido = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.trim());

export async function pedirCodigo(correo: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "La cuenta no está disponible ahora.";
  if (!correoValido(correo)) return "Revisa el correo: le falta algo.";
  const { error } = await sb.auth.signInWithOtp({
    email: correo.trim(),
    // Si la plantilla manda un enlace en vez del código, tocarlo también entra.
    options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
  });
  if (!error) return null;
  return error.status === 429
    ? "Pediste muchos códigos seguidos. Espera un minuto y vuelve a pedirlo."
    : "No pude mandar el código. Revisa el correo o inténtalo en un rato.";
}

export async function verificarCodigo(correo: string, codigo: string): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "La cuenta no está disponible ahora.";
  const { error } = await sb.auth.verifyOtp({
    email: correo.trim(),
    token: codigo.replace(/\D/g, ""),
    type: "email",
  });
  return error ? "Ese código no es o ya venció. Pide otro." : null;
}

export async function salir(): Promise<void> {
  await supabase()?.auth.signOut();
  try {
    window.localStorage.removeItem(CLAVE_ENLAZADO);
    window.localStorage.removeItem("listaza.cuenta.recetas.enlazado");
    window.localStorage.removeItem("listaza.cuenta.preferencias.enlazado");
  } catch {}
}

// --- Las listas en la cuenta -------------------------------------------------
// Una fila por persona con todas sus listas (son pocas: máximo 30). El celular
// sigue siendo la copia de trabajo: se guarda ahí siempre y, si hay sesión, se
// sube. Sin red la familia no nota nada; queda «pendiente» y se junta al volver.
//
// La primera vez que un celular entra a una cuenta, sus listas se JUNTAN con las
// de la cuenta (nadie pierde lo que guardó antes de tener cuenta). Desde ahí la
// cuenta manda, salvo que el celular tenga cambios que no alcanzaron a subir.

const CLAVE_ENLAZADO = "listaza.cuenta.enlazado"; // id de la cuenta ya juntada en este celular
const CLAVE_PENDIENTE = "listaza.cuenta.pendiente"; // hay cambios del celular sin subir

function leer(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave);
  } catch {
    return null;
  }
}
function escribir(clave: string, valor: string | null) {
  try {
    if (valor == null) window.localStorage.removeItem(clave);
    else window.localStorage.setItem(clave, valor);
  } catch {}
}

async function usuarioActual(sb: SupabaseClient): Promise<string | null> {
  const { data } = await sb.auth.getSession();
  return data.session?.user.id ?? null;
}

async function subir(sb: SupabaseClient, usuario: string, listas: ListaGuardada[]): Promise<boolean> {
  const { error } = await sb
    .from("listas_de_usuario")
    .upsert({ usuario, listas: listas.slice(0, 30), actualizada: new Date().toISOString() });
  return !error;
}

export class ListasConCuenta implements RepositorioListas {
  constructor(private local: RepositorioListas) {}

  cargar() {
    return this.local.cargar();
  }

  async guardar(listas: ListaGuardada[]): Promise<void> {
    await this.local.guardar(listas);
    const sb = supabase();
    if (!sb) return;
    const usuario = await usuarioActual(sb);
    if (!usuario || leer(CLAVE_ENLAZADO) !== usuario) return; // aún no se juntaron
    escribir(CLAVE_PENDIENTE, (await subir(sb, usuario, listas)) ? null : "1");
  }

  // Al entrar (o al abrir la app con sesión): trae las listas de la cuenta, las
  // junta o las toma según toque, y deja la misma versión en los dos lados.
  // Devuelve null si no se pudo hablar con la cuenta: la app sigue con lo del
  // celular, que es lo que ya estaba mostrando.
  async sincronizar(): Promise<ListaGuardada[] | null> {
    const sb = supabase();
    if (!sb) return null;
    const usuario = await usuarioActual(sb);
    if (!usuario) return null;
    const { data, error } = await sb
      .from("listas_de_usuario")
      .select("listas")
      .eq("usuario", usuario)
      .maybeSingle();
    if (error) return null;
    const enCuenta: ListaGuardada[] = Array.isArray(data?.listas) ? data.listas : [];
    const enCelular = await this.local.cargar();
    const juntar = leer(CLAVE_ENLAZADO) !== usuario || leer(CLAVE_PENDIENTE) === "1";
    const listas = juntar ? fusionarListas(enCelular, enCuenta) : enCuenta;
    await this.local.guardar(listas);
    if (await subir(sb, usuario, listas)) {
      escribir(CLAVE_ENLAZADO, usuario);
      escribir(CLAVE_PENDIENTE, null);
    }
    return listas;
  }
}

// --- La Lista de la casa (2026-12-03) ----------------------------------------
// No necesita cuenta: la clave del enlace es el permiso. Por eso la tabla no se
// lee directo (nadie puede listar las listas de otros): solo por funciones que
// piden la clave exacta (`supabase/esquema.sql`). La clave «publishable» basta.

function leidaDe(data: unknown, error: { message?: string } | null): LeidaDeCasa {
  if (error) return { tipo: "sin-red" };
  const l = data as ListaDeCasa | null;
  if (!l || !Array.isArray(l.lineas)) return { tipo: "no-existe" };
  return { tipo: "ok", lista: { nombre: l.nombre || "Lista de la casa", lineas: l.lineas, personas: Array.isArray(l.personas) ? l.personas : [] } };
}

export const listaDeCasaSupabase: RepositorioListaDeCasa = {
  async crear(clave, lista) {
    const sb = supabase();
    if (!sb) return false;
    const { error } = await sb.rpc("casa_crear", { p_clave: clave, p_lista: lista });
    return !error;
  },
  async leer(clave) {
    const sb = supabase();
    if (!sb) return { tipo: "sin-red" };
    const { data, error } = await sb.rpc("casa_leer", { p_clave: clave });
    return leidaDe(data, error);
  },
  async aplicar(clave, ops) {
    const sb = supabase();
    if (!sb) return { tipo: "sin-red" };
    const { data, error } = await sb.rpc("casa_aplicar", { p_clave: clave, p_ops: ops });
    return leidaDe(data, error);
  },
  async cambiarClave(clave, nueva) {
    const sb = supabase();
    if (!sb) return false;
    const { data, error } = await sb.rpc("casa_cambiar_clave", { p_clave: clave, p_nueva: nueva });
    return !error && data === true;
  },
};

// --- Recetas propias y semana en la cuenta (2026-12-03) ----------------------
// Igual que las listas: el celular es la copia de trabajo; con sesión, además
// sube. La primera vez que un celular entra, lo suyo se JUNTA con lo de la
// cuenta (por id: gana la cuenta; nada se pierde).

const CLAVE_RECETAS_ENLAZADO = "listaza.cuenta.recetas.enlazado";
const CLAVE_RECETAS_PENDIENTE = "listaza.cuenta.recetas.pendiente";


async function subirRecetas(sb: SupabaseClient, usuario: string, recetas: Receta[], semana: Plato[]): Promise<boolean> {
  const { error } = await sb
    .from("recetas_de_usuario")
    .upsert({ usuario, recetas: recetas.slice(0, 100), semana: semana.slice(0, 60), actualizada: new Date().toISOString() });
  return !error;
}

// Se llama después de guardar en el celular (recetas o semana).
export async function subirRecetasYSemana(recetas: Receta[], semana: Plato[]): Promise<void> {
  const sb = supabase();
  if (!sb) return;
  const usuario = await usuarioActual(sb);
  if (!usuario || leer(CLAVE_RECETAS_ENLAZADO) !== usuario) return;
  escribir(CLAVE_RECETAS_PENDIENTE, (await subirRecetas(sb, usuario, recetas, semana)) ? null : "1");
}

// Al entrar: devuelve lo que debe quedar en el celular, o null si no se pudo.
export async function sincronizarRecetas(
  enCelular: { recetas: Receta[]; semana: Plato[] }
): Promise<{ recetas: Receta[]; semana: Plato[] } | null> {
  const sb = supabase();
  if (!sb) return null;
  const usuario = await usuarioActual(sb);
  if (!usuario) return null;
  const { data, error } = await sb.from("recetas_de_usuario").select("recetas, semana").eq("usuario", usuario).maybeSingle();
  if (error) return null;
  const cuenta = {
    recetas: (Array.isArray(data?.recetas) ? data.recetas : []) as Receta[],
    semana: (Array.isArray(data?.semana) ? data.semana : []) as Plato[],
  };
  const juntar = leer(CLAVE_RECETAS_ENLAZADO) !== usuario || leer(CLAVE_RECETAS_PENDIENTE) === "1";
  const final = juntar
    ? { recetas: juntarPorId(enCelular.recetas, cuenta.recetas), semana: juntarPorId(enCelular.semana, cuenta.semana) }
    : cuenta;
  if (await subirRecetas(sb, usuario, final.recetas, final.semana)) {
    escribir(CLAVE_RECETAS_ENLAZADO, usuario);
    escribir(CLAVE_RECETAS_PENDIENTE, null);
  }
  return final;
}

// --- Mis preferencias en la cuenta (2026-12-05) -------------------------------
// Igual que las listas: el celular es la copia de trabajo y, con sesión, sube.
// La primera vez se JUNTAN (nada se pierde). Borrar en el celular con sesión
// también borra la fila de la cuenta: «borrar» tiene que significar borrar.

const CLAVE_PREFS_ENLAZADO = "listaza.cuenta.preferencias.enlazado";
const CLAVE_PREFS_PENDIENTE = "listaza.cuenta.preferencias.pendiente";

type RepoPrefs = { cargar(): Promise<MisPreferencias>; guardar(p: MisPreferencias): Promise<void>; borrar(): Promise<void> };

async function subirPreferencias(sb: SupabaseClient, usuario: string, p: MisPreferencias): Promise<boolean> {
  const { error } = await sb
    .from("preferencias_de_usuario")
    .upsert({ usuario, preferencias: p, actualizada: new Date().toISOString() });
  return !error;
}

export class MisPreferenciasConCuenta {
  constructor(private local: RepoPrefs) {}

  cargar() {
    return this.local.cargar();
  }

  async guardar(p: MisPreferencias): Promise<void> {
    await this.local.guardar(p);
    const sb = supabase();
    if (!sb) return;
    const usuario = await usuarioActual(sb);
    if (!usuario || leer(CLAVE_PREFS_ENLAZADO) !== usuario) return;
    escribir(CLAVE_PREFS_PENDIENTE, (await subirPreferencias(sb, usuario, p)) ? null : "1");
  }

  // Devuelve false si con sesión no se pudo borrar en la cuenta: la pantalla
  // lo dice, en vez de dar por borrado algo que sigue guardado.
  async borrar(): Promise<boolean> {
    await this.local.borrar();
    const sb = supabase();
    if (!sb) return true;
    const usuario = await usuarioActual(sb);
    if (!usuario) return true;
    const { error } = await sb.from("preferencias_de_usuario").delete().eq("usuario", usuario);
    return !error;
  }

  async sincronizar(): Promise<MisPreferencias | null> {
    const sb = supabase();
    if (!sb) return null;
    const usuario = await usuarioActual(sb);
    if (!usuario) return null;
    const { data, error } = await sb
      .from("preferencias_de_usuario")
      .select("preferencias")
      .eq("usuario", usuario)
      .maybeSingle();
    if (error) return null;
    const enCuenta = sanearPreferencias(data?.preferencias);
    const enCelular = await this.local.cargar();
    const juntar = leer(CLAVE_PREFS_ENLAZADO) !== usuario || leer(CLAVE_PREFS_PENDIENTE) === "1";
    const final = juntar ? juntarPreferencias(enCelular, enCuenta) : data ? enCuenta : enCelular;
    await this.local.guardar(final);
    if (await subirPreferencias(sb, usuario, final)) {
      escribir(CLAVE_PREFS_ENLAZADO, usuario);
      escribir(CLAVE_PREFS_PENDIENTE, null);
    }
    return final;
  }
}

// --- Borrar mi cuenta (2026-12-03) --------------------------------------------
// Borra la cuenta y lo guardado en ella. Lo del celular se queda: es de la
// familia y sigue funcionando sin cuenta, como siempre.
export async function borrarMiCuenta(): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "La cuenta no está disponible ahora.";
  const { data, error } = await sb.rpc("borrar_mi_cuenta");
  if (error || data !== true) return "No pude borrar tu cuenta ahora. Revisa tu conexión e inténtalo otra vez.";
  await salir();
  return null;
}

// --- Las respuestas de la encuesta (solo la PO) -------------------------------
// La función ver_encuestas (supabase/esquema.sql) mira quién entró y solo le
// contesta a la cuenta de la PO; a cualquier otra le dice «no autorizada». La
// clave pública de la web no alcanza para leer la tabla.

export type LecturaEncuestas =
  | { estado: "listo"; filas: { creada: string; respuestas: Record<string, string> }[] }
  | { estado: "sin-cuenta" | "fuera" | "no-autorizada" | "error" };

export async function leerEncuestas(): Promise<LecturaEncuestas> {
  const sb = supabase();
  if (!sb || !cuentaDisponible) return { estado: "sin-cuenta" };
  if (!(await usuarioActual(sb))) return { estado: "fuera" };
  const { data, error } = await sb.rpc("ver_encuestas");
  if (error) return { estado: /no autorizada|permission denied/i.test(error.message) ? "no-autorizada" : "error" };
  return { estado: "listo", filas: Array.isArray(data) ? data : [] };
}

// --- El viaje: conteos y lo que no se encontró (solo la PO) -------------------
// ver_conteos y ver_no_encontrados (supabase/esquema.sql) hacen la misma
// revisión que ver_encuestas: solo le contestan a la cuenta de la PO.

export type LecturaViaje =
  | {
      estado: "listo";
      pasos: Record<string, number>;
      noEncontrados: { texto: string; cadena: string; veces: number; ultimo: string }[];
    }
  | { estado: "sin-cuenta" | "fuera" | "no-autorizada" | "error" };

export async function leerViaje(dias = 14): Promise<LecturaViaje> {
  const sb = supabase();
  if (!sb || !cuentaDisponible) return { estado: "sin-cuenta" };
  if (!(await usuarioActual(sb))) return { estado: "fuera" };
  const [c, n] = await Promise.all([sb.rpc("ver_conteos", { p_dias: dias }), sb.rpc("ver_no_encontrados", { p_dias: 30 })]);
  const error = c.error ?? n.error;
  if (error) return { estado: /no autorizada|permission denied/i.test(error.message) ? "no-autorizada" : "error" };
  const pasos: Record<string, number> = {};
  for (const f of (c.data ?? []) as { paso: string; personas: number }[]) pasos[f.paso] = Number(f.personas);
  const noEncontrados = ((n.data ?? []) as { texto: string; cadena: string; veces: number; ultimo: string }[]).map((f) => ({
    ...f,
    veces: Number(f.veces),
  }));
  return { estado: "listo", pasos, noEncontrados };
}
