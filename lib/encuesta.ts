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
