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
import { fusionarListas } from "@/lib/compartir";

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

export async function entrarConGoogle(): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "La cuenta no está disponible ahora.";
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: window.location.origin },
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
