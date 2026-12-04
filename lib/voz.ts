// Lo dictado — de una frase hablada a algo que la familia confirma.
//
// Puro: sin React, sin micrófono, sin red. El micrófono vive en
// `app/ui/Microfono.tsx`; aquí solo se ENTIENDE el texto, se valida y se
// propone. Nada de este archivo cambia la lista por su cuenta: devuelve una
// propuesta y `aplicarPropuesta` la ejecuta recién cuando la familia toca
// «Agregar». Decisión de la PO (2026-12-03): micrófono del navegador + reglas
// propias, sin IA y sin costo.
//
// Separación de responsabilidades (pedido de la PO):
//   1. captura de audio ............ navegador (Web Speech API)
//   2. transcripción ............... navegador
//   3. interpretación de intención . `entenderParaLista` / `entenderBusqueda`
//   4. validación de parámetros .... aquí: sin producto, unidad rara, ya está
//   5. ejecución ................... `aplicarPropuesta` / `buscarRecetas`
//   6. presentación ................ `app/ui/Microfono.tsx`, `HojaDictado`
//
// REGLAS QUE ESTE ARCHIVO PROTEGE
//   · No inventa cantidades: «detergente» va sin cantidad.
//   · No convierte lo que no es seguro: «un atado de culantro» va tal cual.
//   · No duplica: si ya está en la lista, propone sumar o dejarlo.
//   · No quita nada: «saca la cebolla» dictado no borra; se dice cómo hacerlo.

import { anotar, claveDeCompra, cantidadEscrita, lecturaDe, type Libreta, type Linea } from "@/lib/libreta";
import { planificar, type Momento, type Receta } from "@/lib/semana";

export type Unidad = "kg" | "un" | "l";

export type Propuesta = {
  id: string;
  producto: string; // lo que se busca: «papa», «aceite»
  cantidad?: number;
  unidad?: Unidad;
  envase?: string; // «botella», «lata»: se ve y se escribe, no cambia la cuenta
  dicho: string; // el pedazo de frase de donde salió
  aviso?: string; // lo que no se pudo leer, dicho en palabras de casa
  // Ya está en la lista: qué hacer con ella. «sumar» solo existe si la cuenta
  // se puede hacer (misma unidad, ambas con cantidad).
  yaEsta?: { id: string; texto: string; cantidad?: number; unidad?: Unidad };
  decision: "agregar" | "sumar" | "dejar";
  incluir: boolean;
  despensa?: boolean; // de una receta: casi toda casa ya lo tiene
};

export type Entendido =
  | { tipo: "vacio" }
  | { tipo: "quitar"; producto: string }
  | { tipo: "productos"; propuestas: Propuesta[] }
  | { tipo: "receta"; receta: Receta; propuestas: Propuesta[] }
  | { tipo: "elegirReceta"; pedido: string; opciones: Receta[] }
  | { tipo: "sinReceta"; pedido: string };

// --- Palabras ---------------------------------------------------------------

export const sinTildes = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const NUMEROS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8,
  nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, veinte: 20,
  treinta: 30, cuarenta: 40, cincuenta: 50, cien: 100, ciento: 100, doscientos: 200,
  trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700,
  ochocientos: 800, novecientos: 900, mil: 1000,
};
const NUM = String.raw`(?:\d+(?:[.,]\d+)?|1\/2|${["medio", "media", ...Object.keys(NUMEROS)].sort((a, b) => b.length - a.length).join("|")})(?![a-záéíóúñ])`;
// Muletillas: si es todo lo que se oyó, no hay nada que agregar.
const MULETILLA = /^(?:e+h*|m+|mm+h*|a+h+|este|o sea|bueno|ya|nada|hola|ok|okey|listo|gracias)$/i;

// Medidas que se pueden convertir sin adivinar.
const MEDIDAS: { re: RegExp; unidad: Unidad; factor: number }[] = [
  { re: /^(?:kilos?|kilogramos?|kgs?|k)$/, unidad: "kg", factor: 1 },
  { re: /^(?:gramos?|grs?|g)$/, unidad: "kg", factor: 0.001 },
  { re: /^(?:litros?|lts?|l)$/, unidad: "l", factor: 1 },
  { re: /^(?:mililitros?|ml)$/, unidad: "l", factor: 0.001 },
  { re: /^docenas?$/, unidad: "un", factor: 12 },
  { re: /^cuartos?$/, unidad: "kg", factor: 0.25 },
  { re: /^(?:unidades?|unid|und)$/, unidad: "un", factor: 1 },
];
// Envases que se cuentan: «dos latas de atún» son 2 piezas.
const ENVASES = /^(?:botellas?|latas?|latitas?|tarros?|tarritos?|frascos?|potes?|cajas?|cajitas?|paquetes?|paquetitos?|sobres?|sixpack|six|packs?|galoneras?|galones?|bidones?)$/;
// Medidas que NO sabemos pasar a kilos: van tal cual, con aviso. «Bolsa» ya la
// pregunta Mi lista («¿cuántos panes trae?»).
const RARAS = /^(?:atados?|atadito|manojos?|ramas?|ramitas?|ramitos?|pu[nñ]ados?|bolsas?|bolsitas?|tazas?|cucharadas?|cucharaditas?|pizcas?|tiras?|trozos?|pedazos?|porciones?|rodajas?|tajadas?)$/;

// Lo que se dice antes de la compra y no es la compra.
const ARRANQUE = new RegExp(
  "^(?:" +
    [
      "oye", "hola", "listaza", "por ?favor", "porfa", "ya", "ok", "okey", "bueno", "entonces", "ademas", "tambien", "y", "e",
      "agrega(?:me|le|r)?", "agregue", "anade(?:me|r)?", "pon(?:me|le|er)?", "ponga", "anota(?:me|r)?", "apunta(?:me|r)?",
      "suma(?:me|r)?", "mete(?:me|r)?", "incluye", "compra(?:me|r)?", "trae(?:me|r)?", "necesito", "necesitamos", "quiero",
      "queremos", "me falta(?:n)?", "nos falta(?:n)?", "falta(?:n)?", "hay que comprar", "a la lista", "en la lista",
      "a mi lista", "en mi lista", "tambien", "mas",
    ].join("|") +
    ")\\b[\\s,]*",
  "i"
);
const FINAL = /[\s,]*(?:por ?favor|porfa|a la lista|a mi lista|en la lista|en mi lista|tambien|nomas|no mas|gracias)[\s.!]*$/i;

function limpiar(t: string): string {
  let s = t.trim().replace(/[.!¡¿?]+$/g, "").trim();
  for (let i = 0; i < 6; i++) {
    const antes = s;
    s = s.replace(ARRANQUE, "").replace(FINAL, "").trim();
    if (s === antes) break;
  }
  return s;
}

// La frase se parte en comas, puntos y en «y» — salvo «kilo y medio».
export function partirDictado(texto: string): string[] {
  return texto
    .replace(/\s+/g, " ")
    .split(/[,;\n]+|\.\s+|\s+y\s+(?!medio\b|media\b)|\s+e\s+(?=[ií])|\s+más\s+(?=\d|un|una|dos|tres|cuatro|cinco|seis)/i)
    .map(limpiar)
    .filter(Boolean);
}

// --- Un pedazo: «dos kilos de papa» -----------------------------------------

type Leido = Pick<Propuesta, "producto" | "cantidad" | "unidad" | "envase" | "aviso"> & { otra?: boolean };

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const numeroDe = (t: string) => {
  const k = sinTildes(t);
  if (k === "medio" || k === "media" || k === "1/2") return 0.5;
  return NUMEROS[k] ?? Number(k.replace(",", "."));
};

const singularEnvase = (w: string) => (/ones$/.test(w) ? w.slice(0, -2) : w.replace(/s$/, ""));

export function leerPedazo(pedazo: string): Leido {
  let t = pedazo.trim();
  // «otra botella de aceite», «uno más de leche»: una más.
  const otra = /^(?:otr[oa]s?|un[oa]? mas)\b\s*/i.exec(sinTildes(t));
  if (otra) t = t.slice(otra[0].length).trim();

  // «medio kilo», «kilo y medio», «2 kilos y medio», «un cuarto de pollo»
  const m = new RegExp(String.raw`^(?:(${NUM})\s*)?([a-záéíóúñ]+)?(\s+y\s+medi[oa])?\s*(?:de\s+|del\s+)?(.*)$`, "i").exec(t);
  const num = m?.[1];
  const palabra = m?.[2] ? sinTildes(m[2]) : undefined;
  const yMedio = !!m?.[3];
  const resto = (m?.[4] ?? "").trim();

  // «kilo de papa» sin número = 1 kilo.
  const n = num != null ? numeroDe(num) : palabra && /^(?:kilo|litro|docena|cuarto)s?$/.test(palabra) ? 1 : otra ? 1 : undefined;
  if (n != null && (!Number.isFinite(n) || n <= 0)) return { producto: t };

  const medida = palabra ? MEDIDAS.find((x) => x.re.test(palabra)) : undefined;
  if (medida && n != null) {
    const cantidad = r3((n + (yMedio ? 0.5 : 0)) * medida.factor);
    if (!resto) return { producto: "", cantidad, unidad: medida.unidad, otra: !!otra };
    if (cantidad > 50) return { producto: resto, aviso: `«${pedazo}» parece mucho: escribe cuánto.`, otra: !!otra };
    return { producto: resto, cantidad, unidad: medida.unidad, otra: !!otra };
  }
  if (palabra && ENVASES.test(palabra) && n != null) {
    if (!resto) return { producto: "", cantidad: n, unidad: "un", envase: palabra, otra: !!otra };
    if (!Number.isInteger(n) || yMedio) return { producto: `${palabra} de ${resto}`, aviso: `No sé contar «${pedazo}»: va sin cantidad.` };
    return { producto: resto, cantidad: n, unidad: "un", envase: singularEnvase(palabra), otra: !!otra };
  }
  if (palabra && RARAS.test(palabra)) {
    // Tal cual: «un atado de culantro». Mi lista ya sabe preguntar por la bolsa.
    return { producto: t, aviso: /^bols/.test(palabra) ? undefined : `No sé cuánto es «${m?.[1] ? m[1] + " " : ""}${m?.[2]}»: va tal cual.` };
  }
  // Sin medida: «tres tomates», «6 huevos», «detergente», «medio pollo».
  const producto = [m?.[2], resto].filter(Boolean).join(" ").trim() || t;
  if (n == null) return { producto: t };
  if (yMedio || !Number.isInteger(n)) return { producto: t, aviso: `«${pedazo}»: ¿en kilos o en unidades? Va sin cantidad.` };
  if (n > 60) return { producto, aviso: `¿${n}? Revisa la cantidad.`, otra: !!otra };
  if (!producto) return { producto: "", cantidad: n, unidad: "un" };
  return { producto, cantidad: n, unidad: "un", otra: !!otra };
}

// --- Cómo se escribe en la lista --------------------------------------------

export function medidaLegible(p: Pick<Propuesta, "cantidad" | "unidad" | "envase">): string {
  if (p.cantidad == null || !p.unidad) return "";
  const n = (x: number) => `${r3(x)}`.replace(".", ",");
  if (p.unidad === "kg") return p.cantidad < 1 ? `${Math.round(p.cantidad * 1000)} g` : `${n(p.cantidad)} kg`;
  if (p.unidad === "l") return p.cantidad < 1 ? `${Math.round(p.cantidad * 1000)} ml` : `${n(p.cantidad)} l`;
  if (p.envase) return `${n(p.cantidad)} ${p.envase}${p.cantidad === 1 ? "" : /[aeiou]$/.test(p.envase) ? "s" : "es"}`;
  return n(p.cantidad);
}

// La línea tal como entra a Mi lista. Con medida va «2 kg de papa»; sin ella,
// solo el producto. El texto es el que leerá el mismo normalizador de siempre.
export function textoDeLinea(p: Pick<Propuesta, "producto" | "cantidad" | "unidad" | "envase">): string {
  const med = medidaLegible(p);
  if (!med) return p.producto.trim();
  if (p.unidad === "un" && !p.envase) return `${med} ${p.producto.trim()}`;
  return `${med} de ${p.producto.trim()}`;
}

// --- Lo que ya está en la lista ---------------------------------------------

function cantidadDeLinea(l: Linea): { cantidad: number; unidad: Unidad } | undefined {
  if (l.cantidad != null && l.unidad) return { cantidad: l.cantidad, unidad: l.unidad };
  return cantidadEscrita(l.texto);
}

function enLaLista(libreta: Libreta, producto: string): Propuesta["yaEsta"] {
  const k = claveDeCompra(producto);
  if (!k) return undefined;
  const l = libreta.lineas.find((x) => lecturaDe(x).naturaleza === "compra" && claveDeCompra(x.texto) === k);
  if (!l) return undefined;
  const c = cantidadDeLinea(l);
  return { id: l.id, texto: l.texto, ...(c ?? {}) };
}

export const puedeSumar = (p: Propuesta) =>
  !!p.yaEsta && p.cantidad != null && p.yaEsta.cantidad != null && p.unidad === p.yaEsta.unidad;

// La decisión por defecto ante algo que ya está: sumar si la cuenta existe;
// si no, dejar lo que hay (no duplicar). La familia puede cambiarla.
function decidir(p: Propuesta): Propuesta {
  if (!p.yaEsta) return { ...p, decision: "agregar" };
  return { ...p, decision: puedeSumar(p) ? "sumar" : "dejar" };
}

let n = 0;
const nuevoId = () => `v${Date.now().toString(36)}${(n++).toString(36)}`;

// --- Entender para Mi lista -------------------------------------------------

const QUITAR = /^(?:saca(?:r|me|le)?|quita(?:r|me|le)?|borra(?:r|me|le)?|elimina(?:r)?|ya no (?:compres|quiero|necesito)|no compres)\b\s*(?:el |la |los |las |de la lista )?(.*)$/i;
const RECETA = /(?:lo que (?:me |nos )?falta(?:n)?|los ingredientes|todo lo que (?:necesito|hace falta)|lo necesario|ingredientes)\s+(?:para|de)\s+(?:preparar|hacer|cocinar|un|una)?\s*(.+)$/i;

export function entenderParaLista(texto: string, libreta: Libreta, recetas: Receta[] = []): Entendido {
  const limpio = (texto ?? "").replace(/\s+/g, " ").trim();
  if (!limpio || !/[a-záéíóúñ]/i.test(limpio)) return { tipo: "vacio" };

  const sin = sinTildes(limpio);
  const q = QUITAR.exec(limpio);
  if (q) return { tipo: "quitar", producto: limpiar(q[1]) };

  const r = RECETA.exec(sin);
  if (r) {
    const pedido = r[1].replace(/[.!?]+$/, "").trim();
    const opciones = recetasPorNombre(recetas, pedido);
    if (opciones.length === 0) return { tipo: "sinReceta", pedido };
    if (opciones.length > 1) return { tipo: "elegirReceta", pedido, opciones };
    return { tipo: "receta", receta: opciones[0], propuestas: loQueFalta(opciones[0], libreta) };
  }

  const juntas: Propuesta[] = [];
  for (const pedazo of partirDictado(limpio)) {
    if (MULETILLA.test(sinTildes(pedazo))) continue;
    const l = leerPedazo(pedazo);
    const k = l.producto ? claveDeCompra(l.producto) : "";
    // Dicho dos veces en la misma frase: se junta si se puede, si no se deja una.
    const previa = k ? juntas.find((x) => claveDeCompra(x.producto) === k) : undefined;
    if (previa) {
      if (previa.cantidad != null && l.cantidad != null && previa.unidad === l.unidad) previa.cantidad = r3(previa.cantidad + l.cantidad);
      else previa.aviso = previa.aviso ?? `Lo dijiste dos veces: revisa la cantidad.`;
      continue;
    }
    juntas.push(
      decidir({
        id: nuevoId(),
        producto: l.producto,
        cantidad: l.cantidad,
        unidad: l.unidad,
        envase: l.envase,
        dicho: pedazo,
        aviso: l.producto ? l.aviso : `«${pedazo}» ¿de qué?`,
        yaEsta: l.producto ? enLaLista(libreta, l.producto) : undefined,
        decision: "agregar",
        incluir: !!l.producto,
      })
    );
  }
  if (juntas.length === 0) return { tipo: "vacio" };
  return { tipo: "productos", propuestas: juntas };
}

// --- «Lo que falta para preparar ají de gallina» ----------------------------

export function recetasPorNombre(recetas: Receta[], pedido: string): Receta[] {
  // Solo se quita lo de adelante («el», «mi receta de»): «de la» dentro del
  // nombre («Pollo al horno de la abuela») es parte del nombre.
  const q = claveDeCompra(pedido)
    .replace(/^(?:(?:un|una|el|la|los|las|mi|mis|nuestr[oa]s?|tu|tus|receta|recetas|de|del)\s+)+/, "")
    .trim();
  if (!q) return [];
  const exactas = recetas.filter((r) => claveDeCompra(r.nombre) === q);
  if (exactas.length) return exactas;
  const contiene = recetas.filter((r) => {
    const nom = claveDeCompra(r.nombre);
    return nom.includes(q) || q.includes(nom);
  });
  if (contiene.length) return contiene;
  // Dicho a medias o en otro orden: todas las palabras con peso están en el nombre.
  const pesadas = q.split(" ").filter((w) => w.length > 2);
  if (!pesadas.length) return [];
  return recetas.filter((r) => {
    const ws = new Set(claveDeCompra(r.nombre).split(" "));
    return pesadas.every((w) => ws.has(w));
  });
}

// La receta entera, como viene (rinde N porciones), sin lo que ya está en la
// lista. Lo de despensa se ofrece apagado: no sabemos si queda en casa.
export function loQueFalta(receta: Receta, libreta: Libreta): Propuesta[] {
  const s = planificar(
    [{ id: "voz", recetaId: receta.id, adultos: receta.rinde, ninos: 0, factorNino: 0.5, dias: [0] }],
    [receta]
  );
  const conCantidad: Propuesta[] = s.necesidades.map((x) =>
    decidir({
      id: nuevoId(),
      producto: x.producto.toLowerCase(),
      cantidad: x.pedido.cantidad,
      unidad: x.pedido.unidad,
      dicho: x.producto,
      yaEsta: enLaLista(libreta, x.producto),
      decision: "agregar",
      incluir: true,
    })
  );
  // Lo que ya está no se suma solo: la receta no sabe para qué era lo otro.
  for (const p of conCantidad) if (p.yaEsta) p.decision = "dejar";
  const despensa: Propuesta[] = s.despensa.map((d) => ({
    id: nuevoId(),
    producto: d.toLowerCase(),
    dicho: d,
    yaEsta: enLaLista(libreta, d),
    decision: "dejar" as const,
    incluir: false,
    despensa: true,
  }));
  for (const d of despensa) if (!d.yaEsta) d.decision = "agregar";
  return [...conCantidad, ...despensa];
}

// --- Ejecutar (solo tras el toque de la familia) ----------------------------

// Lo que de verdad entra: incluido, con producto y que no se decidió dejar.
export function seAgrega(p: Propuesta): boolean {
  return p.incluir && !!p.producto.trim() && p.decision !== "dejar";
}

export function aplicarPropuesta(libreta: Libreta, propuestas: Propuesta[]): Libreta {
  let l = libreta;
  for (const p of propuestas.filter(seAgrega)) {
    if (p.decision === "sumar" && p.yaEsta && puedeSumar(p)) {
      const total = r3(p.yaEsta.cantidad! + p.cantidad!);
      const ya = l.lineas.find((x) => x.id === p.yaEsta!.id);
      if (ya) {
        // Se reescribe la línea con la cuenta a la vista: «3 kg de papa».
        const producto = p.producto;
        l = {
          ...l,
          lineas: l.lineas.map((x) =>
            x.id === ya.id ? { ...x, texto: textoDeLinea({ producto, cantidad: total, unidad: p.unidad, envase: p.envase }), cantidad: total, unidad: p.unidad } : x
          ),
        };
        continue;
      }
    }
    const extra = p.cantidad != null && p.unidad ? { cantidad: p.cantidad, unidad: p.unidad } : undefined;
    l = anotar(l, textoDeLinea(p).replace(/[,;]/g, " "), "dictada", extra);
  }
  return l;
}

// Para decirlo en el botón y en el aviso: «Agregar 3» / «Sumé papa».
export function resumen(propuestas: Propuesta[]): { nuevas: number; sumadas: number } {
  const ok = propuestas.filter(seAgrega);
  return { nuevas: ok.filter((p) => p.decision === "agregar").length, sumadas: ok.filter((p) => p.decision === "sumar").length };
}

// --- Buscar recetas ---------------------------------------------------------

export type Busqueda = {
  ingredientes: string[]; // cada uno debe estar en la receta (o en su nombre)
  sin: string[]; // grupos («lacteos», «carne») o ingredientes sueltos
  maxMinutos?: number;
  momento?: Momento;
  noSe: string[]; // lo que se pidió y todavía no sabemos medir, dicho
};

const GRUPOS: Record<string, string[]> = {
  lacteos: ["leche", "queso", "mantequilla", "crema", "yogur", "yogurt", "nata", "manjar", "quesillo", "requeson", "mozzarella", "parmesano"],
  carne: ["carne", "res", "pollo", "gallina", "pescado", "chancho", "cerdo", "atun", "higado", "jamon", "chicharron", "lomo", "bistec", "pechuga", "tocino", "salchicha", "chorizo", "cecina", "choro", "langostino", "pierna", "costillar", "panceta", "pellejo", "prosciutto", "bonito", "asado", "punta de pecho", "espinazo"],
};
const NOMBRE_GRUPO: Record<string, string> = { lacteos: "lácteos", carne: "carne" };

const RELLENO = new Set(
  ("busca buscar buscame busco encuentra encuentrame muestra muestrame ensename dame dime quiero quisiera queremos necesito " +
    "recetas receta ideas idea algo alguna algun platos plato comida comidas preparacion opciones opcion " +
    "con de del la las el los un una unos unas para preparar hacer cocinar que pueda podamos puedo pueda se " +
    "en a al me mi mis nos por favor porfa hoy manana rico rica ricas ricos sabroso sabrosa casa tengo tenemos " +
    "lleve lleven lleva tenga tengan tiene usar usando aprovechar y o e como hay sea sean solo nomas mas " +
    "hola como estas esta estoy oye listaza gracias eh ehh mmm bueno " +
    "peruana peruanas peruano peruanos criolla criollas tipica tipicas tipico casera caseras").split(" ")
);

export function entenderBusqueda(texto: string): Busqueda {
  // Dos copias alineadas letra por letra: `s` sin tildes para reconocer, `o`
  // con tildes para mostrar («champiñones», no «champinones»).
  let o = ` ${(texto ?? "").toLowerCase().normalize("NFC").replace(/[¿?¡!.,;]/g, " ").replace(/\s+/g, " ")} `;
  let s = sinTildes(o);
  if (s.length !== o.length) o = s; // por si alguna letra rara cambia el largo
  const b: Busqueda = { ingredientes: [], sin: [], noSe: [] };
  // Borra lo reconocido en las dos copias, sin mover nada de lugar.
  const borra = (re: RegExp, alBorrar?: (m: RegExpExecArray, original: string) => void) => {
    const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
    let m: RegExpExecArray | null;
    let hubo = false;
    while ((m = g.exec(s))) {
      if (!m[0]) { g.lastIndex++; continue; }
      hubo = true;
      alBorrar?.(m, o.slice(m.index, m.index + m[0].length));
      const blanco = " ".repeat(m[0].length);
      s = s.slice(0, m.index) + blanco + s.slice(m.index + m[0].length);
      o = o.slice(0, m.index) + blanco + o.slice(m.index + m[0].length);
      if (!re.flags.includes("g")) break;
    }
    return hubo;
  };

  // Tiempo
  const MINUTOS = /(?:\b(?:en|de|menos de|maximo|max|hasta|unos?)\s+)?(\d+|veinte|treinta|quince|diez|cuarenta|cincuenta|sesenta)\s*(?:minutos?|mins?|min)\b/;
  if (!borra(MINUTOS, (m) => (b.maxMinutos = numeroDe(m[1])))) {
    if (borra(/(?:\b(?:en|menos de)\s+)?\bmedia hora\b/)) b.maxMinutos = 30;
    else if (borra(/(?:\b(?:en|menos de)\s+)?\b(?:una|1) hora\b/)) b.maxMinutos = 60;
  }
  if (borra(/\b(?:rapid[oa]s?|al toque|ligerit[oa])\b/g)) b.maxMinutos = b.maxMinutos ?? 30;

  // Momento
  for (const [re, m] of [[/\b(?:desayunos?|desayunar)\b/g, "desayuno"], [/\b(?:almuerzos?|almorzar|segundos?)\b/g, "almuerzo"], [/\b(?:loncheras?)\b/g, "lonchera"]] as const) {
    if (borra(re)) b.momento = m;
  }

  // Lo que no sabemos medir todavía: se dice, no se inventa.
  for (const [re, dicho] of [
    [/\b(?:facil(?:es|ito|itas?)?|sencill[oa]s?|simples?)\b/g, "fáciles"],
    [/\b(?:economic[oa]s?|barat[oa]s?|baratit[oa]s?|presupuesto)\b/g, "económicas"],
    [/\bsin gluten\b/g, "sin gluten"],
    [/\b(?:cenas?|cenar)\b/g, "para la cena"],
    [/\b(?:saludables?|sanas?|light|dieta)\b/g, "saludables"],
  ] as const) {
    if (borra(re)) b.noSe.push(dicho);
  }

  // Restricciones
  if (borra(/\b(?:vegetarian[oa]s?|veganas?|veganos?|sin carnes?)\b/g)) b.sin.push("carne");
  if (borra(/\bsin (?:lacteos?|leche)\b/g)) b.sin.push("lacteos");
  borra(/\bsin ([a-zñ]+(?: [a-zñ]+)?)/g, (_, original) => {
    const t = original.replace(/^sin /, "").split(" ").filter((w) => !RELLENO.has(sinTildes(w))).join(" ");
    if (t) b.sin.push(t);
  });

  // Lo que queda: ingredientes o nombres. Las palabras de relleno separan.
  let actual: string[] = [];
  const cerrar = () => { if (actual.length) b.ingredientes.push(actual.join(" ")); actual = []; };
  for (const m of s.matchAll(/\S+/g)) {
    const w = m[0];
    if (RELLENO.has(w) || /^\d+$/.test(w)) cerrar();
    else actual.push(o.slice(m.index!, m.index! + w.length));
  }
  cerrar();
  b.ingredientes = [...new Set(b.ingredientes)];
  b.sin = [...new Set(b.sin)];
  return b;
}

const palabras = (t: string) => claveDeCompra(t).split(" ").filter(Boolean);

function contiene(receta: Receta, termino: string): boolean {
  const ws = palabras(termino);
  if (!ws.length) return true;
  const enTexto = (t: string) => {
    const p = new Set(palabras(t));
    return ws.every((w) => p.has(w));
  };
  return enTexto(receta.nombre) || receta.ingredientes.some((i) => enTexto(i.producto));
}

function lleva(receta: Receta, prohibido: string): boolean {
  const grupo = GRUPOS[prohibido];
  if (!grupo) return receta.ingredientes.some((i) => contiene({ ...receta, nombre: "", ingredientes: [i] }, prohibido));
  return receta.ingredientes.some((i) => {
    const t = ` ${claveDeCompra(i.producto)} `;
    return grupo.some((g) => t.includes(` ${claveDeCompra(g)} `));
  });
}

export function filtrar(recetas: Receta[], b: Busqueda): Receta[] {
  return recetas.filter(
    (r) =>
      (!b.momento || r.momento === b.momento) &&
      (b.maxMinutos == null || (r.minutos != null && r.minutos <= b.maxMinutos)) &&
      b.ingredientes.every((t) => contiene(r, t)) &&
      !b.sin.some((x) => lleva(r, x))
  );
}

export type Resultado = {
  recetas: Receta[];
  // Sin resultados: lo más cerca que sí existe, quitando un solo filtro.
  cerca?: { sinFiltro: string; cuantas: number; busqueda: Busqueda };
};

export function buscarRecetas(recetas: Receta[], b: Busqueda): Resultado {
  const hallo = filtrar(recetas, b);
  const orden = (xs: Receta[]) =>
    b.maxMinutos != null ? [...xs].sort((x, y) => (x.minutos ?? 999) - (y.minutos ?? 999)) : xs;
  if (hallo.length) return { recetas: orden(hallo) };
  const alternativas: { sinFiltro: string; busqueda: Busqueda }[] = [
    ...b.ingredientes.map((i) => ({ sinFiltro: i, busqueda: { ...b, ingredientes: b.ingredientes.filter((x) => x !== i) } })),
    ...(b.maxMinutos != null ? [{ sinFiltro: `${b.maxMinutos} min`, busqueda: { ...b, maxMinutos: undefined } }] : []),
    ...(b.momento ? [{ sinFiltro: b.momento, busqueda: { ...b, momento: undefined } }] : []),
    ...b.sin.map((x) => ({ sinFiltro: `sin ${NOMBRE_GRUPO[x] ?? x}`, busqueda: { ...b, sin: b.sin.filter((y) => y !== x) } })),
  ];
  let mejor: Resultado["cerca"];
  for (const a of alternativas) {
    const vacia = !a.busqueda.ingredientes.length && a.busqueda.maxMinutos == null && !a.busqueda.momento && !a.busqueda.sin.length;
    if (vacia) continue;
    const c = filtrar(recetas, a.busqueda).length;
    if (c > 0 && (!mejor || c > mejor.cuantas)) mejor = { sinFiltro: a.sinFiltro, cuantas: c, busqueda: a.busqueda };
  }
  return { recetas: [], cerca: mejor };
}

export const busquedaVacia = (b: Busqueda) =>
  !b.ingredientes.length && !b.sin.length && b.maxMinutos == null && !b.momento;

// Las fichas que ve la familia, cada una quitable.
export function fichas(b: Busqueda): { clave: string; texto: string }[] {
  return [
    ...b.ingredientes.map((i) => ({ clave: `i:${i}`, texto: i })),
    ...b.sin.map((x) => ({ clave: `s:${x}`, texto: `sin ${NOMBRE_GRUPO[x] ?? x}` })),
    ...(b.maxMinutos != null ? [{ clave: "t", texto: `hasta ${b.maxMinutos} min` }] : []),
    ...(b.momento ? [{ clave: "m", texto: b.momento }] : []),
  ];
}

export function sinFicha(b: Busqueda, clave: string): Busqueda {
  if (clave.startsWith("i:")) return { ...b, ingredientes: b.ingredientes.filter((x) => `i:${x}` !== clave) };
  if (clave.startsWith("s:")) return { ...b, sin: b.sin.filter((x) => `s:${x}` !== clave) };
  if (clave === "t") return { ...b, maxMinutos: undefined };
  if (clave === "m") return { ...b, momento: undefined };
  return b;
}

// --- La caja del inicio -----------------------------------------------------

// Lo dictado en la caja del inicio entra como texto que se ve y se corrige ahí
// mismo: «agrega dos kilos de papa y detergente» → «2 kg de papa, detergente».
// No hay lista todavía, así que no hay nada que sumar ni dejar. Lo que no es
// una lista de productos (una receta, «saca…») entra tal cual lo dijo.
export function textoParaLaCaja(dicho: string): string {
  const e = entenderParaLista(dicho, { version: 1, lineas: [] });
  if (e.tipo !== "productos") return dicho.trim();
  return e.propuestas.map((p) => (p.producto ? textoDeLinea(p) : p.dicho)).join(", ");
}
