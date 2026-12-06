// La encuesta para quienes prueban Listaza solas, sin sesión (pedido de la PO,
// 2026-12-05, plan de pruebas con familias). Las preguntas viven aquí y no en la
// pantalla: lo que se guarda es { id de pregunta: respuesta }.
//
// Seis preguntas (la PO la pidió corta; «lo más útil» lo sumó ella el 2026-12-05). Las dos últimas son la prueba del nombre: si lo recuerdan, cómo lo escriben y si
// lo dicen con naturalidad. Por eso la página no muestra el nombre ni el logo.
// Nunca se pregunta si el nombre gusta.

export type Pregunta = {
  id: string;
  texto: string;
  tipo: "opciones" | "escala" | "corta" | "larga";
  opciones?: string[];
  obligatoria?: boolean;
  ayuda?: string;
};

export const PREGUNTAS: Pregunta[] = [
  {
    id: "carrito",
    texto: "¿Llegaste a abrir tu carrito en la web del supermercado?",
    tipo: "opciones",
    opciones: ["Sí, y lo pagué", "Sí, pero no lo pagué", "No, me quedé antes"],
    obligatoria: true,
  },
  {
    id: "facil",
    texto: "Del 1 al 7, ¿qué tan fácil fue pasar tu lista al carrito?",
    tipo: "escala",
    obligatoria: true,
    ayuda: "1 = muy difícil · 7 = muy fácil",
  },
  { id: "util", texto: "¿Qué fue lo más útil, o lo que más te gustó?", tipo: "larga" },
  { id: "confuso", texto: "¿Qué te confundió, o dónde te quedaste?", tipo: "larga" },
  { id: "nombre_web", texto: "Sin mirar el link: ¿cómo se llama la web que usaste?", tipo: "corta" },
  { id: "recomendar", texto: "Si se la recomendaras a alguien por WhatsApp, ¿qué le escribirías?", tipo: "larga" },
];

export type Respuestas = Record<string, string>;

// Lo que falta para poder mandar: las obligatorias sin contestar.
export function faltan(r: Respuestas): string[] {
  return PREGUNTAS.filter((p) => p.obligatoria && !(r[p.id] ?? "").trim()).map((p) => p.id);
}

// Lo que viaja: solo ids conocidos, texto recortado, nada vacío.
export const LARGO_MAXIMO = 1000;
export function limpiar(r: Respuestas): Respuestas {
  const validos = new Set(PREGUNTAS.map((p) => p.id));
  return Object.fromEntries(
    Object.entries(r)
      .filter(([k, v]) => validos.has(k) && typeof v === "string" && v.trim())
      .map(([k, v]) => [k, v.trim().slice(0, LARGO_MAXIMO)])
  );
}

// --- Leer las respuestas (/encuesta/respuestas, solo la PO) -------------------
// Un resumen por pregunta, en el mismo orden de la encuesta. Nada se redondea en
// silencio: cada barra lleva su número y cada texto abierto se lee entero.

export type FilaEncuesta = { creada: string; respuestas: Respuestas };

export type ResumenPregunta =
  | { id: string; texto: string; tipo: "opciones"; contestaron: number; conteo: [string, number][] }
  | { id: string; texto: string; tipo: "escala"; contestaron: number; conteo: number[]; promedio: number | null }
  | { id: string; texto: string; tipo: "corta"; contestaron: number; conteo: [string, number][] }
  | { id: string; texto: string; tipo: "larga"; contestaron: number; textos: { texto: string; creada: string }[] };

export type ResumenEncuesta = { total: number; ultima: string | null; preguntas: ResumenPregunta[] };

// Las filas que dejamos al probar la encuesta no cuentan.
export const esDePrueba = (f: FilaEncuesta) =>
  Object.values(f.respuestas ?? {}).some((v) => typeof v === "string" && /prueba-claude/i.test(v));

function contar(valores: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const v of valores) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export function resumir(filas: FilaEncuesta[]): ResumenEncuesta {
  const reales = filas
    .filter((f) => f && typeof f.respuestas === "object" && !esDePrueba(f))
    .sort((a, b) => (a.creada < b.creada ? 1 : -1));
  const de = (id: string) =>
    reales
      .map((f) => ({ v: typeof f.respuestas[id] === "string" ? f.respuestas[id].trim() : "", creada: f.creada }))
      .filter((x) => x.v);

  const preguntas = PREGUNTAS.map((p): ResumenPregunta => {
    const dichas = de(p.id);
    const base = { id: p.id, texto: p.texto, contestaron: dichas.length };
    if (p.tipo === "opciones") {
      // Las opciones van en el orden de la encuesta, también las que nadie
      // eligió (un cero también dice algo); lo que no calce va al final.
      const c = new Map(contar(dichas.map((d) => d.v)));
      const conocidas = p.opciones!.map((o): [string, number] => [o, c.get(o) ?? 0]);
      const otras = [...c.entries()].filter(([o]) => !p.opciones!.includes(o));
      return { ...base, tipo: "opciones", conteo: [...conocidas, ...otras] };
    }
    if (p.tipo === "escala") {
      const conteo = [0, 0, 0, 0, 0, 0, 0];
      let suma = 0;
      let n = 0;
      for (const d of dichas) {
        const x = Number(d.v);
        if (Number.isInteger(x) && x >= 1 && x <= 7) {
          conteo[x - 1]++;
          suma += x;
          n++;
        }
      }
      return { ...base, tipo: "escala", contestaron: n, conteo, promedio: n ? Math.round((suma / n) * 10) / 10 : null };
    }
    if (p.tipo === "corta") {
      // El nombre: se junta lo que es igual sin mayúsculas, pero se muestra tal
      // como lo escribió la mayoría. Cómo lo escriben ES la respuesta: «Listasa»
      // y «Lista za» no se juntan con «Listaza».
      const grupos = new Map<string, string[]>();
      for (const d of dichas) {
        const k = d.v.toLocaleLowerCase("es");
        grupos.set(k, [...(grupos.get(k) ?? []), d.v]);
      }
      const conteo = [...grupos.values()]
        .map((vs): [string, number] => [contar(vs)[0][0], vs.length])
        .sort((a, b) => b[1] - a[1]);
      return { ...base, tipo: "corta", conteo };
    }
    return { ...base, tipo: "larga", textos: dichas.map((d) => ({ texto: d.v, creada: d.creada })) };
  });

  return { total: reales.length, ultima: reales[0]?.creada ?? null, preguntas };
}
