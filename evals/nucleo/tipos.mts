// Tipos de los evals. Sin lógica: el contrato entre datasets, evaluadores,
// runner y reporte.

// Dónde vive lo que se prueba. De la más barata a la más cara.
export type Capa =
  | "lectura" // lib/libreta + lib/contexto + terminoDeBusqueda: qué entendemos de lo escrito
  | "carrito" // comprarLibreta con el catálogo ficticio (FakeWong): lista, totales
  | "lista" // la libreta editada en varios pasos (anotar, quitar, comprar, repetir)
  | "funciones" // funciones puras de cálculo: subtotales, tarjetas, Prime, formatos
  | "tienda" // comprarLibreta contra respuestas de Wong/Metro GRABADAS (o caídas a propósito)
  | "capturas"; // el lector con IA. Decisión de la PO (2026-11-29): sin gasto, no se ejecuta

export type Categoria = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M" | "N" | "P" | "Q";

export const CATEGORIAS: Record<Categoria, string> = {
  A: "Lenguaje peruano",
  B: "Identificación de productos",
  C: "Cantidades y unidades",
  D: "Menús y recetas",
  E: "Gestión de listas",
  F: "Presupuestos y precios",
  G: "Conversaciones en varios pasos",
  H: "Seguridad y robustez",
  I: "Porciones y semana",
  J: "Navegación",
  K: "Ubicación y dirección",
  L: "Mis gastos",
  M: "Lista de la casa y cuenta",
  N: "Voz (dictar y buscar)",
  P: "Mis preferencias",
  Q: "Conteos anónimos y encuesta",
};

export type Dimension =
  | "intencion"
  | "productos"
  | "cantidades"
  | "lista"
  | "recetas"
  | "calculos"
  | "herramientas"
  | "contexto"
  | "alucinacion"
  | "calidad"
  | "robustez"
  | "peruanismos"
  | "navegacion"
  | "ubicacion";

export const DIMENSIONES: Record<Dimension, string> = {
  intencion: "Intención (compra, contexto o duda)",
  productos: "Identificación de productos",
  cantidades: "Cantidades y unidades",
  lista: "Lista de compras",
  recetas: "Menús y recetas",
  calculos: "Cálculos y totales",
  herramientas: "Uso de herramientas",
  contexto: "Contexto en varios pasos",
  alucinacion: "No inventar (alucinación)",
  calidad: "Calidad de la respuesta",
  robustez: "Seguridad y robustez",
  peruanismos: "Peruanismos",
  navegacion: "Navegación (llegar sin pasos de más)",
  ubicacion: "Ubicación (el distrito correcto)",
};

// Dimensiones que hoy no tienen nada que medir, y por qué. Se muestran en el
// reporte como «no aplica» en vez de inventar un número.
export const NO_APLICA: Partial<Record<Dimension, string>> = {
  herramientas: "El producto no tiene agentes ni llamadas a herramientas.",
  calidad: "No hay texto generado por un modelo que juzgar; los textos de la app son fijos.",
};

export type Caso = {
  id: string;
  categoria: Categoria;
  titulo: string;
  capa: Capa;
  dimensiones: Dimension[];
  // «hoy»: el producto ya promete esto y cuenta en la tasa de aprobación.
  // «futuro»: lo pidió alguien pero el producto aún no lo hace. Se ejecuta y
  // se reporta aparte: nunca infla ni hunde la tasa de hoy.
  alcance: "hoy" | "futuro";
  entrada: Record<string, unknown>;
  esperado: Record<string, unknown>;
  por_que?: string;
  // Pregunta para una persona cuando el resultado correcto es discutible.
  revisar?: string;
};

export type Estado = "PASS" | "FAIL" | "ERROR_INFRA" | "NO_EJECUTADO";

export type Evaluacion = {
  evaluador: string;
  pass: boolean;
  score: number; // 0..1
  detalle: string;
};

export type Resultado = {
  id: string;
  categoria: Categoria;
  titulo: string;
  capa: Capa;
  alcance: "hoy" | "futuro";
  dimensiones: Dimension[];
  entrada: Record<string, unknown>;
  historial?: unknown[]; // pasos de una sesión de varios turnos
  esperado: Record<string, unknown>;
  obtenido: unknown;
  herramientas: string[]; // funciones del producto que se ejecutaron
  evaluaciones: Evaluacion[];
  score: number;
  estado: Estado;
  explicacion: string;
  revisar?: string;
  ms: number;
};

export type Condiciones = {
  fecha: string;
  commit: string;
  rama: string;
  cambiosSinCommit: boolean;
  etiqueta?: string;
  node: string;
  plataforma: string;
  // El producto de hoy no llama a ningún modelo fuera del lector de capturas.
  modelo: string;
  versionPrompt: string; // hash del prompt del extractor
  catalogo: Record<string, string>; // capa → proveedor usado
  grabaciones: string; // de cuándo son las respuestas de la tienda
  filtros: Record<string, unknown>;
};

export type Corrida = {
  version: 1;
  condiciones: Condiciones;
  resultados: Resultado[];
};
