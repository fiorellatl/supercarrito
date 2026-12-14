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

//
// Versión 2 (aprobada por la PO, 2026-12-08): además de los siete pasos, cómo
// llegó (enlace de una lista o invitación a la Lista de la casa), cómo anotó,
// cuántas veces el buscador dijo «no lo encontré» y qué contestó a «¿Llegó
// todo?». Y se cuenta SOLO en la web publicada y nunca desde un navegador
// automático (vistas previas de cada PR, capturas, robots): del 5 al 8 de
// diciembre 49 de 53 «celulares» eran eso.
//
// Lo que no se encontró se guarda aparte (`anotarNoEncontrado`): el texto
// buscado y la cadena, SIN el número del celular, para que el buscador aprenda
// de palabras reales sin saber quién las escribió.

export const PASOS = [
  "abrio", "anoto", "direccion", "precios", "comparo", "carrito", "volvio",
  "llego_enlace", "llego_casa",
  "anoto_escribio", "anoto_pego", "anoto_foto", "anoto_voz", "anoto_receta", "anoto_repitio",
  "no_encontro",
  "cierre_todo", "cierre_falto", "cierre_no_compro",
  "toco_logo", // tocó el logo para volver al inicio (PO, 2026-12-11)
  // Auditoría 2026-12-11 (F-02, D-02): ¿el carrito compartido trae gente?
  // ¿la invitación a la Lista de la casa después del primer carrito sirve?
  "llego_carrito", "casa_desde_carrito",
  "vio_boletas", // abrió las boletas lado a lado (2026-12-14)
] as const;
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

// Cómo entró cada línea nueva (OrigenLinea de lib/libreta.ts) → su paso.
export const PASO_POR_ORIGEN: Record<string, Paso> = {
  escrita: "anoto_escribio",
  pegada: "anoto_pego",
  captura: "anoto_foto",
  dictada: "anoto_voz",
  menu: "anoto_receta",
  repetida: "anoto_repitio",
};

// La respuesta de «¿Llegó todo?» → su paso. «Ahora no» no se cuenta.
export const PASO_POR_CIERRE: Record<string, Paso> = {
  todo: "cierre_todo",
  falto: "cierre_falto",
  "no-compre": "cierre_no_compro",
};

// ¿Se cuenta aquí? Solo en la web publicada y con una persona delante.
export const DOMINIOS_QUE_CUENTAN = ["listaza.netlify.app"];
export function seCuentaAqui(host: string, automatico: boolean): boolean {
  return !automatico && DOMINIOS_QUE_CUENTAN.includes(host);
}

// Lo que viaja de un «no lo encontré»: minúsculas, sin espacios de más, sin
// números de teléfono ni correos (por si alguien pega algo que no es compra),
// y a lo más 60 letras. Vacío = no se manda.
export function textoNoEncontrado(texto: string): string {
  const t = texto
    .toLowerCase()
    .replace(/\S+@\S+/g, " ")
    .replace(/\+?\d[\d\s-]{6,}\d/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .trim();
  return t;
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

function aqui(): boolean {
  if (!ENCENDIDO || typeof window === "undefined") return false;
  return seCuentaAqui(window.location.hostname, Boolean(navigator.webdriver));
}

export function contar(paso: Paso): void {
  if (!aqui()) return;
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

// Cada texto, una vez por visita: reabrir la misma lista no lo manda de nuevo.
const yaMandados = new Set<string>();
export function anotarNoEncontrado(cadena: string | undefined, texto: string): void {
  if (!aqui() || !cadena) return;
  const t = textoNoEncontrado(texto);
  const llave = `${cadena}|${t}`;
  if (!t || yaMandados.has(llave)) return;
  yaMandados.add(llave);
  contar("no_encontro");
  void fetch(`${URL_BASE}/rest/v1/rpc/anotar_no_encontrado`, {
    method: "POST",
    keepalive: true,
    headers: { apikey: CLAVE!, "Content-Type": "application/json" },
    body: JSON.stringify({ p_cadena: cadena, p_texto: t }),
  }).catch(() => {});
}

// --- Leer el embudo (/encuesta/respuestas, solo la PO) ------------------------
// Personas distintas por paso. Cada etapa con su «de cada 100 que abrieron» y
// el detalle debajo. Nada se redondea en silencio: va el número y el porcentaje.

export type FilaEmbudo = {
  paso: Paso;
  texto: string;
  personas: number;
  deCada100: number | null; // frente a «abrió»; null si nadie abrió
  detalle: { texto: string; personas: number }[];
};

const ETAPAS: { paso: Paso; texto: string; detalle?: [Paso, string][] }[] = [
  { paso: "abrio", texto: "Abrió Listaza", detalle: [["llego_enlace", "por una lista que le pasaron"], ["llego_casa", "por la Lista de la casa"], ["llego_carrito", "por un carrito que le pasaron"]] },
  {
    paso: "anoto",
    texto: "Anotó algo",
    detalle: [
      ["anoto_escribio", "escribió"], ["anoto_pego", "pegó un WhatsApp"], ["anoto_foto", "subió foto o boleta"],
      ["anoto_voz", "dictó"], ["anoto_receta", "desde una receta o su semana"], ["anoto_repitio", "repitió una compra"],
    ],
  },
  { paso: "direccion", texto: "Dio su dirección" },
  { paso: "precios", texto: "Vio precios", detalle: [["no_encontro", "le salió «no lo encontré»"]] },
  { paso: "comparo", texto: "Comparó supermercados", detalle: [["vio_boletas", "vio las boletas lado a lado"]] },
  { paso: "carrito", texto: "Abrió su carrito en el supermercado", detalle: [["casa_desde_carrito", "armó la Lista de la casa al terminar"]] },
  {
    paso: "cierre_todo",
    texto: "Contestó «¿Llegó todo?»",
    detalle: [["cierre_todo", "llegó todo"], ["cierre_falto", "faltó algo"], ["cierre_no_compro", "no la compró"]],
  },
  { paso: "volvio", texto: "Volvió entre 1 y 14 días después" },
  { paso: "toco_logo", texto: "Tocó el logo para volver al inicio" },
];

export function embudo(pasos: Partial<Record<string, number>>): FilaEmbudo[] {
  const n = (p: Paso) => pasos[p] ?? 0;
  const abrieron = n("abrio");
  return ETAPAS.map((e) => {
    // «¿Llegó todo?» no es un paso propio: es la suma de sus tres respuestas.
    const personas = e.paso === "cierre_todo" ? n("cierre_todo") + n("cierre_falto") + n("cierre_no_compro") : n(e.paso);
    return {
      paso: e.paso,
      texto: e.texto,
      personas,
      deCada100: abrieron > 0 ? Math.round((personas / abrieron) * 100) : null,
      detalle: (e.detalle ?? []).map(([p, texto]) => ({ texto, personas: n(p) })).filter((d) => d.personas > 0),
    };
  });
}
