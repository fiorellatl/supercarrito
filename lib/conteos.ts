// Siete conteos anónimos, uno por etapa del viaje (aprobado por la PO,
// 2026-12-05, junto con las pruebas con familias).
//
// Sirven para saber en qué paso se va la gente cuando nadie la está mirando:
// abrió · anotó · dio su dirección · vio precios · comparó · abrió el carrito en
// el supermercado · volvió dentro de 14 días.
//
// Qué se manda: el nombre del paso y un número al azar que vive en este
// celular. Nada más: ni nombre, ni correo, ni dirección, ni productos, ni
// montos. Sin cookies. El día lo pone la base de datos (hora de Lima).
//
// Reglas permanentes de CLAUDE.md que esto cumple:
// - La instrumentación no altera lo que observa: contar nunca espera, nunca
//   falla hacia la pantalla y no cambia ningún estado de la app.
// - No cuesta cuando está apagada: sin NEXT_PUBLIC_CONTEOS=1 (o sin Supabase)
//   `contar` vuelve en la primera línea, sin tocar el almacenamiento ni la red.

export const PASOS = ["abrio", "anoto", "direccion", "precios", "comparo", "carrito", "volvio"] as const;
export type Paso = (typeof PASOS)[number];

export type MemoriaConteos = {
  visitante: string;
  primerDia: string; // YYYY-MM-DD, hora de Lima
  contados: Partial<Record<Paso, string>>; // paso → último día contado
};

// «Volvió» = abrió otra vez entre 1 y 14 días después de la primera vez.
export const VOLVER_DESDE = 1;
export const VOLVER_HASTA = 14;

export function diasEntre(desde: string, hasta: string): number {
  const dia = (s: string) => {
    const [a, m, d] = s.split("-").map(Number);
    return Date.UTC(a, m - 1, d) / 86_400_000;
  };
  return Math.round(dia(hasta) - dia(desde));
}

// La regla, sin navegador ni red (la usan los evals Q). Cada paso se cuenta a
// lo más una vez por día y por celular; «volvió», una sola vez en la vida.
export function queContar(
  memoria: MemoriaConteos | null,
  paso: Paso,
  hoy: string,
  nuevoId: () => string
): { contar: Paso[]; memoria: MemoriaConteos } {
  const m: MemoriaConteos = memoria
    ? { ...memoria, contados: { ...memoria.contados } }
    : { visitante: nuevoId(), primerDia: hoy, contados: {} };
  const contar: Paso[] = [];
  if (paso !== "volvio" && m.contados[paso] !== hoy) {
    contar.push(paso);
    m.contados[paso] = hoy;
  }
  if (paso === "abrio" && !m.contados.volvio) {
    const d = diasEntre(m.primerDia, hoy);
    if (d >= VOLVER_DESDE && d <= VOLVER_HASTA) {
      contar.push("volvio");
      m.contados.volvio = hoy;
    }
  }
  return { contar, memoria: m };
}

// --- En el navegador -------------------------------------------------------

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE = process.env.NEXT_PUBLIC_SUPABASE_KEY;
const ENCENDIDO = process.env.NEXT_PUBLIC_CONTEOS === "1" && Boolean(URL_BASE && CLAVE);
const LLAVE = "listaza.conteos.v1";

function hoyEnLima(): string {
  // en-CA escribe AAAA-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
}

function idAlAzar(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

export function contar(paso: Paso): void {
  if (!ENCENDIDO || typeof window === "undefined") return;
  try {
    const guardada = window.localStorage.getItem(LLAVE);
    const { contar: pasos, memoria } = queContar(guardada ? JSON.parse(guardada) : null, paso, hoyEnLima(), idAlAzar);
    if (pasos.length === 0) return;
    window.localStorage.setItem(LLAVE, JSON.stringify(memoria));
    for (const p of pasos) {
      // keepalive: «Abrir mi carrito» sale de la página justo después.
      void fetch(`${URL_BASE}/rest/v1/rpc/contar_paso`, {
        method: "POST",
        keepalive: true,
        headers: { apikey: CLAVE!, "Content-Type": "application/json" },
        body: JSON.stringify({ p_paso: p, p_visitante: memoria.visitante }),
      }).catch(() => {});
    }
  } catch {
    // Sin almacenamiento (modo privado) o con datos rotos: no se cuenta y ya.
  }
}
