// «Mis preferencias» (PO, 2026-12-05): lo que la familia nos cuenta de cómo
// compra, y lo que notamos sin preguntar.
//
// Archivo PURO, como lib/preferencias.ts: tipos y reglas, sin React, sin
// localStorage y sin red. Dónde se guarda lo decide lib/perfil-store.ts (y la
// cuenta, si hay sesión: lib/cuenta.ts).
//
// Qué NO vive aquí, porque ya existe y no se duplica:
// - el producto elegido para cada término y su cantidad habitual → Perfil.preferencias
// - la tienda (supermercado favorito), el distrito y las tarjetas → Perfil.tienda / envio / pago
// - las marcas que más compraste → lib/gastos.ts (se calculan de las compras)
//
// Dos reglas que no se negocian:
// 1. Lo que la familia NECESITA evitar EXCLUYE productos; lo que PREFIERE solo
//    ORDENA. Una preferencia nunca deja una línea sin opciones.
// 2. Solo excluimos lo que el nombre o la categoría de la tienda dicen
//    claramente. Lo que no se sabe se queda: nunca decimos «sin gluten» de algo
//    que la etiqueta no dice.

import type { ProductoWong } from "@/lib/catalog";
import type { Historial } from "@/lib/historial";
import { leerTamano } from "@/lib/presentacion";

export type Dieta =
  | "sin-gluten"
  | "sin-lactosa"
  | "vegetariano"
  | "vegano"
  | "sin-azucar"
  | "organico"
  | "proteina"
  | "integral";

// «Me gusta» ordena; «Lo necesito» saca lo que claramente no sirve.
export type Nivel = "prefiero" | "necesito";

export type Valor = "ahorrar" | "marcas" | "calidad" | "promociones" | "saludable" | "equilibrio";

export type Mascota = "perro" | "gato" | "otra" | "ninguna";

export type Seccion = "marcas" | "comer" | "valoras" | "hogar" | "donde";

export type MisPreferencias = {
  version: 1;
  marcas: { favoritas: string[]; evitar: string[] };
  comer: Partial<Record<Dieta, Nivel>>;
  valoras: Valor[];
  // «Si hay uno parecido y más barato, ¿te lo digo?» Sin respuesta = no.
  parecidos?: "si" | "no";
  hogar?: { adultos?: number; ninos?: number; mascotas?: Mascota[] };
  donde?: { modo?: "uno" | "comparar"; entrega?: "delivery" | "recojo" | "da-igual" };
  // Lo que dijo «ahora no»: se ve como saltado, sin insistir.
  saltadas: Seccion[];
  // Marcas que notamos y nos dijo que no: no se vuelven a sugerir.
  descartadas: string[];
  // Otra marca en la comparación (PO, 2026-12-06): «cadena:sku de acá» → el sku
  // que eligió con «Cambiar», o "no" si no quiere otra marca para ese.
  otraMarca?: Record<string, string>;
  actualizado: string; // ISO
};

export function preferenciasVacias(): MisPreferencias {
  return {
    version: 1,
    marcas: { favoritas: [], evitar: [] },
    comer: {},
    valoras: [],
    saltadas: [],
    descartadas: [],
    actualizado: new Date(0).toISOString(),
  };
}

export const DIETAS: { id: Dieta; texto: string; necesitable: boolean }[] = [
  { id: "sin-gluten", texto: "Sin gluten", necesitable: true },
  { id: "sin-lactosa", texto: "Sin lactosa", necesitable: true },
  { id: "vegetariano", texto: "Vegetariano", necesitable: true },
  { id: "vegano", texto: "Vegano", necesitable: true },
  { id: "sin-azucar", texto: "Sin azúcar añadida", necesitable: true },
  { id: "organico", texto: "Orgánico", necesitable: false },
  { id: "proteina", texto: "Alto en proteína", necesitable: false },
  { id: "integral", texto: "Integral", necesitable: false },
];

export const VALORES: { id: Valor; texto: string }[] = [
  { id: "ahorrar", texto: "Ahorrar lo más posible" },
  { id: "marcas", texto: "Mis marcas de siempre" },
  { id: "calidad", texto: "La mejor calidad" },
  { id: "promociones", texto: "Aprovechar ofertas" },
  { id: "saludable", texto: "Comer más sano" },
  { id: "equilibrio", texto: "Buen precio y buena calidad" },
];

// --- Guardar y leer ------------------------------------------------------------

const lista = (x: unknown): string[] =>
  Array.isArray(x) ? [...new Set(x.filter((s): s is string => typeof s === "string" && s.trim() !== "").map((s) => s.trim().slice(0, 40)))].slice(0, 60) : [];

const entero = (x: unknown, max: number): number | undefined =>
  typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.min(max, Math.round(x))) : undefined;

// Lo guardado puede venir roto, de una versión vieja o de otro celular: se
// rescata lo que sirve y lo demás se descarta. Nunca rompe la compra.
export function sanearPreferencias(crudo: unknown): MisPreferencias {
  const v = preferenciasVacias();
  if (!crudo || typeof crudo !== "object") return v;
  const c = crudo as Partial<MisPreferencias>;
  if (c.version !== 1) return v;
  const dietas = new Set(DIETAS.map((d) => d.id));
  const comer: MisPreferencias["comer"] = {};
  for (const [k, n] of Object.entries(c.comer ?? {}))
    if (dietas.has(k as Dieta) && (n === "prefiero" || n === "necesito"))
      comer[k as Dieta] = n === "necesito" && !DIETAS.find((d) => d.id === k)!.necesitable ? "prefiero" : n;
  const valores = new Set(VALORES.map((x) => x.id));
  const mascotas = new Set<Mascota>(["perro", "gato", "otra", "ninguna"]);
  const secciones = new Set<Seccion>(["marcas", "comer", "valoras", "hogar", "donde"]);
  const favoritas = lista(c.marcas?.favoritas);
  return {
    version: 1,
    marcas: {
      favoritas,
      // Una marca no puede ser favorita y a evitar a la vez: gana la última
      // decisión, que siempre deja la otra lista limpia (ver marcarMarca).
      evitar: lista(c.marcas?.evitar).filter((m) => !favoritas.some((f) => mismaMarca(f, m))),
    },
    comer,
    valoras: Array.isArray(c.valoras) ? [...new Set(c.valoras.filter((x) => valores.has(x)))] : [],
    ...(c.parecidos === "si" || c.parecidos === "no" ? { parecidos: c.parecidos } : {}),
    ...(c.hogar && typeof c.hogar === "object"
      ? {
          hogar: {
            ...(entero(c.hogar.adultos, 20) != null ? { adultos: entero(c.hogar.adultos, 20) } : {}),
            ...(entero(c.hogar.ninos, 20) != null ? { ninos: entero(c.hogar.ninos, 20) } : {}),
            ...(Array.isArray(c.hogar.mascotas) ? { mascotas: [...new Set(c.hogar.mascotas.filter((m) => mascotas.has(m)))] } : {}),
          },
        }
      : {}),
    ...(c.donde && typeof c.donde === "object"
      ? {
          donde: {
            ...(c.donde.modo === "uno" || c.donde.modo === "comparar" ? { modo: c.donde.modo } : {}),
            ...(c.donde.entrega === "delivery" || c.donde.entrega === "recojo" || c.donde.entrega === "da-igual" ? { entrega: c.donde.entrega } : {}),
          },
        }
      : {}),
    saltadas: Array.isArray(c.saltadas) ? [...new Set(c.saltadas.filter((s) => secciones.has(s)))] : [],
    descartadas: lista(c.descartadas),
    ...(c.otraMarca && typeof c.otraMarca === "object"
      ? {
          otraMarca: Object.fromEntries(
            Object.entries(c.otraMarca)
              .filter(([k, v]) => typeof k === "string" && typeof v === "string" && k.length < 80 && v.length < 40)
              .slice(-200)
          ),
        }
      : {}),
    actualizado: typeof c.actualizado === "string" ? c.actualizado : v.actualizado,
  };
}

// Toda escritura pasa por aquí: deja la fecha y, si la familia contestó algo
// de una sección, esa sección deja de estar «saltada».
export function cambiar(p: MisPreferencias, f: (p: MisPreferencias) => MisPreferencias, seccion?: Seccion): MisPreferencias {
  const n = f(p);
  return {
    ...n,
    saltadas: seccion ? n.saltadas.filter((s) => s !== seccion) : n.saltadas,
    actualizado: new Date().toISOString(),
  };
}

// Qué secciones ya tienen algo. Saltar no es contestar, pero tampoco es deuda.
export function estadoDe(p: MisPreferencias, s: Seccion): "contestada" | "saltada" | "pendiente" {
  const contestada =
    s === "marcas" ? p.marcas.favoritas.length + p.marcas.evitar.length > 0
    : s === "comer" ? Object.keys(p.comer).length > 0
    : s === "valoras" ? p.valoras.length > 0 || p.parecidos != null
    : s === "hogar" ? p.hogar?.adultos != null || p.hogar?.ninos != null || (p.hogar?.mascotas?.length ?? 0) > 0
    : p.donde?.modo != null || p.donde?.entrega != null;
  if (contestada) return "contestada";
  return p.saltadas.includes(s) ? "saltada" : "pendiente";
}

// --- Marcas --------------------------------------------------------------------

const normal = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’'`´]/g, "")
    .replace(/\s+/g, " ");

export const mismaMarca = (a?: string, b?: string) => !!a && !!b && normal(a) === normal(b);

/** Poner una marca como favorita, a evitar o en ninguna de las dos. */
export function marcarMarca(p: MisPreferencias, marca: string, como: "favorita" | "evitar" | null): MisPreferencias {
  const m = marca.trim();
  if (!m) return p;
  const sin = (xs: string[]) => xs.filter((x) => !mismaMarca(x, m));
  return cambiar(
    p,
    (x) => ({
      ...x,
      marcas: {
        favoritas: como === "favorita" ? [...sin(x.marcas.favoritas), m] : sin(x.marcas.favoritas),
        evitar: como === "evitar" ? [...sin(x.marcas.evitar), m] : sin(x.marcas.evitar),
      },
    }),
    "marcas"
  );
}

export function comoEs(p: MisPreferencias, marca?: string): "favorita" | "evitar" | null {
  if (!marca) return null;
  if (p.marcas.favoritas.some((m) => mismaMarca(m, marca))) return "favorita";
  if (p.marcas.evitar.some((m) => mismaMarca(m, marca))) return "evitar";
  return null;
}

// --- Cómo come la familia ----------------------------------------------------
// Se lee del nombre, la marca y la categoría que publica la tienda. Tres
// respuestas: «cumple» (la etiqueta lo dice), «no-cumple» (claramente lo lleva)
// y «no-se». Solo «no-cumple» excluye.

export type Veredicto = "cumple" | "no-cumple" | "no-se";

type Regla = {
  cumple: string[]; // la etiqueta lo dice
  noCumple: string[]; // el nombre dice que lo lleva
  gondola?: string[]; // la categoría de la tienda dice que lo lleva
  vegetal?: boolean; // «bebida de almendras», «leche de soya»: alternativa sin lácteos
};

const CARNES = [
  "carne", "res", "cerdo", "chancho", "pollo", "gallina", "pavo", "pato", "cordero", "pescado", "atun",
  "jamon", "jamonada", "salchicha", "hot dog", "chorizo", "tocino", "mortadela", "hamburguesa", "lomo",
  "bistec", "chuleta", "costilla", "langostino", "camaron", "marisco", "pulpo", "calamar",
  "trucha", "salmon", "bonito", "caballa", "sardina", "anchoveta", "filete", "pechuga", "mondongo",
  "higado", "anticucho", "gelatina",
];
const LACTEOS = [
  "leche", "yogur", "yogurt", "yoghurt", "queso", "mantequilla", "manjar", "manjarblanco", "helado",
  "crema de leche", "lacteo",
];
const VEGETAL = ["vegetal", "almendra", "soya", "soja", "avena", "coco", "plant based"];
const GONDOLA_CARNES = ["carnes", "aves", "pescados", "embutidos", "mariscos"];

const REGLAS: Record<Dieta, Regla> = {
  "sin-gluten": {
    cumple: ["sin gluten", "gluten free", "libre de gluten", "glutenfree"],
    noCumple: [
      "pan", "trigo", "harina", "fideo", "tallarin", "spaghetti", "espagueti", "pasta", "galleta",
      "cebada", "centeno", "cerveza", "keke", "queque", "paneton", "tostada", "wafer", "bizcocho",
      "empanada", "pizza", "torta", "cereal", "avena",
    ],
    gondola: ["panaderia"],
  },
  "sin-lactosa": {
    cumple: ["sin lactosa", "deslactosada", "deslactosado", "lactose free", "libre de lactosa", "0% lactosa"],
    noCumple: LACTEOS,
    vegetal: true,
  },
  vegetariano: {
    cumple: ["vegetariano", "vegetariana", "vegano", "vegana", "plant based", "sin carne", "de soya"],
    noCumple: CARNES,
    gondola: GONDOLA_CARNES,
  },
  vegano: {
    cumple: ["vegano", "vegana", "plant based"],
    noCumple: [...CARNES, ...LACTEOS, "huevo", "miel", "mayonesa"],
    gondola: GONDOLA_CARNES,
    vegetal: true,
  },
  "sin-azucar": {
    cumple: ["sin azucar", "0% azucar", "cero azucar", "zero", "stevia", "sin azucares"],
    noCumple: [
      "azucar", "gaseosa", "nectar", "refresco", "caramelo", "chocolate", "mermelada", "manjar",
      "manjarblanco", "leche condensada", "golosina", "paneton", "chupetin", "gomitas", "helado",
    ],
  },
  organico: { cumple: ["organico", "organica", "organic"], noCumple: [] },
  proteina: { cumple: ["proteina", "protein", "griego", "griega"], noCumple: [] },
  integral: { cumple: ["integral", "whole grain", "multigrano"], noCumple: [] },
};

function palabras(texto: string): string[] {
  return normal(texto).split(/[^a-z0-9%]+/).filter(Boolean);
}

// «pan» vale para «pan» y «panes», no para «panela»; «galleta» vale para
// «galletas». Las frases («sin gluten») se buscan enteras.
function menciona(texto: string, terminos: string[]): boolean {
  const ws = palabras(texto);
  const t = ` ${ws.join(" ")} `;
  return terminos.some((term) => {
    const n = normal(term);
    if (n.includes(" ")) return t.includes(` ${n} `);
    return ws.some((w) => w === n || w === `${n}s` || w === `${n}es` || (n.length >= 6 && w.startsWith(n)));
  });
}

type ConNombre = Pick<ProductoWong, "nombre" | "marca" | "categoriaRuta" | "categoria" | "presentacion">;

export function veredicto(dieta: Dieta, p: ConNombre): Veredicto {
  const r = REGLAS[dieta];
  // El nombre manda sobre la góndola: «Bebida de almendras» vive en Lácteos y
  // no tiene leche; unos huevos viven en «Lácteos y Huevos» y no tienen lactosa.
  const nombre = [p.nombre, p.marca, p.presentacion].filter(Boolean).join(" ");
  if (menciona(nombre, r.cumple)) return "cumple";
  if (r.vegetal && menciona(nombre, VEGETAL) && menciona(nombre, [...LACTEOS, "bebida"])) return "cumple";
  if (r.noCumple.length && menciona(nombre, r.noCumple)) return "no-cumple";
  if (r.gondola && menciona(p.categoriaRuta ?? p.categoria ?? "", r.gondola)) return "no-cumple";
  return "no-se";
}

const NOMBRE: Record<Dieta, string> = Object.fromEntries(DIETAS.map((d) => [d.id, d.texto])) as Record<Dieta, string>;
const LLEVA: Record<Dieta, string> = {
  "sin-gluten": "lleva gluten",
  "sin-lactosa": "lleva lactosa",
  vegetariano: "lleva carne",
  vegano: "es de origen animal",
  "sin-azucar": "lleva azúcar",
  organico: "",
  proteina: "",
  integral: "",
};

/** Por qué un producto no sirve para lo que la familia necesita, o nada. */
export function motivoFuera(p: ConNombre, prefs: MisPreferencias): string | undefined {
  for (const [d, n] of Object.entries(prefs.comer) as [Dieta, Nivel][])
    if (n === "necesito" && veredicto(d, p) === "no-cumple") return LLEVA[d];
  return undefined;
}

// --- Las opciones de una línea -------------------------------------------------
// Lo que la familia ve al elegir, y lo que el carrito toma solo.

export type Opciones = {
  // Las que sirven, ordenadas: primero lo que la familia dijo que le gusta.
  candidatos: ProductoWong[];
  // Las que sacamos y por qué. Se dicen, no se esconden en silencio.
  fuera: { producto: ProductoWong; motivo: string }[];
  // Ninguna sirve: no se elige sola y la pantalla lo dice.
  ningunaSirve: boolean;
};

function puntaje(p: ProductoWong, prefs: MisPreferencias, escrito?: string): number {
  let s = 0;
  // Lo que la familia escribió manda sobre su costumbre: «arroz faraón» pone
  // Faraón primero aunque su marca de siempre sea Costeño.
  if (escrito && p.marca && ` ${palabras(escrito).join(" ")} `.includes(` ${palabras(p.marca).join(" ")} `)) s += 10;
  const como = comoEs(prefs, p.marca);
  if (como === "favorita") s += 4;
  if (como === "evitar") s -= 8;
  for (const [d] of Object.entries(prefs.comer) as [Dieta, Nivel][]) if (veredicto(d, p) === "cumple") s += 2;
  if (p.disponible === false) s -= 1;
  return s;
}

/** Precio por kilo, litro o unidad, si se puede leer con seguridad. */
export function precioPorMedida(p: ProductoWong): { precio: number; medida: "kg" | "L" | "un"; tamano: number } | undefined {
  if (p.precio == null || !(p.precio > 0)) return undefined;
  if (p.unidadVenta === "kg") return { precio: p.precio, medida: "kg", tamano: 1 };
  const t = leerTamano(p.presentacion) ?? leerTamano(p.nombre);
  if (!t) return undefined;
  const [n, medida] =
    t.unidad === "g" ? [t.cantidad / 1000, "kg" as const] :
    t.unidad === "kg" ? [t.cantidad, "kg" as const] :
    t.unidad === "ml" ? [t.cantidad / 1000, "L" as const] :
    t.unidad === "l" ? [t.cantidad, "L" as const] :
    [t.cantidad, "un" as const];
  if (!(n > 0)) return undefined;
  return { precio: p.precio / n, medida, tamano: n };
}

/**
 * Las opciones de una línea con lo que la familia nos contó. Sin preferencias
 * devuelve el orden del catálogo, intacto.
 */
export function opcionesCon(candidatos: ProductoWong[], prefs: MisPreferencias, escrito?: string): Opciones {
  const fuera: Opciones["fuera"] = [];
  const sirven: ProductoWong[] = [];
  for (const c of candidatos) {
    const motivo = c.encontrado ? motivoFuera(c, prefs) : undefined;
    if (motivo) fuera.push({ producto: c, motivo });
    else sirven.push(c);
  }
  const encontradas = sirven.filter((c) => c.encontrado);
  const ahorrar = prefs.valoras.includes("ahorrar");
  const indice = new Map(sirven.map((c, i) => [c, i]));
  const ordenadas = [...sirven].sort((a, b) => {
    const d = puntaje(b, prefs, escrito) - puntaje(a, prefs, escrito);
    if (d !== 0) return d;
    // «Ahorrar lo más posible»: a igual gusto, el kilo o el litro más barato.
    if (ahorrar) {
      const pa = precioPorMedida(a);
      const pb = precioPorMedida(b);
      if (pa && pb && pa.medida === pb.medida && pa.precio !== pb.precio) return pa.precio - pb.precio;
    }
    return indice.get(a)! - indice.get(b)!;
  });
  // Si todo lo encontrado quedó fuera, la línea no se queda sin nada que
  // mirar: se muestran todas, y ninguna se pone sola.
  if (encontradas.length === 0 && fuera.length > 0)
    return { candidatos, fuera, ningunaSirve: true };
  return { candidatos: ordenadas, fuera, ningunaSirve: false };
}

/** Lo que se dice debajo de una opción: «Tu marca», «Sin gluten», «Lleva gluten». */
export function notaDe(p: ProductoWong, prefs: MisPreferencias): { texto: string; tono: "bien" | "fuera" } | undefined {
  const fuera = motivoFuera(p, prefs);
  if (fuera) return { texto: fuera.charAt(0).toUpperCase() + fuera.slice(1), tono: "fuera" };
  const partes: string[] = [];
  const como = comoEs(prefs, p.marca);
  if (como === "favorita") partes.push("Tu marca");
  for (const [d] of Object.entries(prefs.comer) as [Dieta, Nivel][])
    if (veredicto(d, p) === "cumple") partes.push(NOMBRE[d]);
  if (como === "evitar") return { texto: "Marca que evitas", tono: "fuera" };
  return partes.length ? { texto: partes.slice(0, 2).join(", "), tono: "bien" } : undefined;
}

// --- Uno parecido y más barato ------------------------------------------------
// Solo si la familia dijo que sí. Parecido = lo mismo vendido igual (al peso
// con al peso; envase con envase de tamaño cercano), de la misma góndola, que
// sirva para lo que come y no sea de una marca que evita. Más barato = el kilo,
// el litro o la unidad sale al menos 10 % menos.

// `ahorro` es por kilo, litro o unidad; si los dos envases traen lo mismo,
// `porEnvase` dice cuánto menos cuesta el envase (lo más fácil de entender).
export type Parecido = { producto: ProductoWong; ahorro: number; medida: "kg" | "L" | "un"; porEnvase?: number };

const gondola = (p: ProductoWong) => normal(p.categoriaRuta ?? p.categoria ?? "").split("/").slice(0, 2).join("/");
const primera = (p: ProductoWong) => palabras(p.nombre ?? "")[0];

export function parecidoMasBarato(elegido: ProductoWong | undefined, candidatos: ProductoWong[], prefs: MisPreferencias): Parecido | undefined {
  if (prefs.parecidos !== "si" || !elegido?.encontrado || elegido.disponible === false) return undefined;
  const base = precioPorMedida(elegido);
  if (!base) return undefined;
  let mejor: Parecido | undefined;
  for (const c of candidatos) {
    if (!c.encontrado || c.disponible === false || c.sku === elegido.sku) continue;
    if ((c.unidadVenta ?? "un") !== (elegido.unidadVenta ?? "un")) continue;
    if (motivoFuera(c, prefs) || comoEs(prefs, c.marca) === "evitar") continue;
    const mismaGondola = gondola(c) && gondola(elegido) ? gondola(c) === gondola(elegido) : primera(c) === primera(elegido);
    if (!mismaGondola) continue;
    const o = precioPorMedida(c);
    if (!o || o.medida !== base.medida) continue;
    const ratio = o.tamano / base.tamano;
    if (ratio < 0.5 || ratio > 2) continue;
    if (o.precio > base.precio * 0.9) continue;
    const ahorro = Math.round((base.precio - o.precio) * 100) / 100;
    const mismoTamano = Math.abs(ratio - 1) < 0.001 && elegido.unidadVenta !== "kg";
    const porEnvase = mismoTamano ? Math.round(((elegido.precio ?? 0) - (c.precio ?? 0)) * 100) / 100 : undefined;
    if (!mejor || ahorro > mejor.ahorro) mejor = { producto: c, ahorro, medida: base.medida, ...(porEnvase ? { porEnvase } : {}) };
  }
  return mejor;
}

// --- Aprender sin preguntar ---------------------------------------------------
// Si la familia elige la misma marca 3 veces entre varias, se lo decimos una
// vez y con una salida: «¿Es tu marca?». Se cuenta del historial (lo que pasó),
// no de una suposición.

export const VECES_PARA_SUGERIR = 3;

export function marcaParaSugerir(h: Historial, prefs: MisPreferencias): { marca: string; veces: number } | undefined {
  const cuenta = new Map<string, { marca: string; veces: number; ultima: string }>();
  for (const hecho of h.hechos) {
    if (hecho.tipo !== "eligio" || !hecho.marca) continue;
    // Solo cuenta si había de verdad otra marca para elegir.
    const otras = hecho.candidatos.some((c) => c.marca && !mismaMarca(c.marca, hecho.marca));
    if (!otras) continue;
    const k = normal(hecho.marca);
    const x = cuenta.get(k) ?? { marca: hecho.marca, veces: 0, ultima: hecho.ts };
    cuenta.set(k, { marca: x.marca, veces: x.veces + 1, ultima: hecho.ts > x.ultima ? hecho.ts : x.ultima });
  }
  const candidatas = [...cuenta.values()]
    .filter((x) => x.veces >= VECES_PARA_SUGERIR)
    .filter((x) => !comoEs(prefs, x.marca) && !prefs.descartadas.some((d) => mismaMarca(d, x.marca)))
    .sort((a, b) => b.veces - a.veces || (a.ultima < b.ultima ? 1 : -1));
  return candidatas[0] ? { marca: candidatas[0].marca, veces: candidatas[0].veces } : undefined;
}

export function descartarSugerencia(p: MisPreferencias, marca: string): MisPreferencias {
  return cambiar(p, (x) => ({ ...x, descartadas: [...x.descartadas.filter((d) => !mismaMarca(d, marca)), marca] }));
}

// --- Cuenta: juntar lo del celular con lo de la cuenta --------------------------
// La primera vez que un celular entra, nada se pierde: las listas de marcas se
// juntan y, en lo demás, gana lo que se cambió más tarde.

export function juntarPreferencias(celular: MisPreferencias, cuenta: MisPreferencias): MisPreferencias {
  const [nuevo, viejo] = celular.actualizado > cuenta.actualizado ? [celular, cuenta] : [cuenta, celular];
  const unir = (a: string[], b: string[]) => [...a, ...b.filter((x) => !a.some((y) => mismaMarca(x, y)))];
  const favoritas = unir(nuevo.marcas.favoritas, viejo.marcas.favoritas.filter((m) => !nuevo.marcas.evitar.some((e) => mismaMarca(e, m))));
  return sanearPreferencias({
    ...viejo,
    ...nuevo,
    marcas: {
      favoritas,
      evitar: unir(nuevo.marcas.evitar, viejo.marcas.evitar).filter((m) => !favoritas.some((f) => mismaMarca(f, m))),
    },
    comer: { ...viejo.comer, ...nuevo.comer },
    valoras: nuevo.valoras.length ? nuevo.valoras : viejo.valoras,
    hogar: { ...viejo.hogar, ...nuevo.hogar },
    donde: { ...viejo.donde, ...nuevo.donde },
    descartadas: unir(nuevo.descartadas, viejo.descartadas),
    otraMarca: { ...viejo.otraMarca, ...nuevo.otraMarca },
    saltadas: nuevo.saltadas,
  });
}

/** «Cambiar» u «No quiero otra marca para este», en la comparación con otra cadena. */
export function elegirOtraMarca(p: MisPreferencias, cadena: string, sku: string, eleccion: string | null): MisPreferencias {
  return cambiar(p, (x) => {
    const otraMarca = { ...x.otraMarca };
    if (eleccion == null) delete otraMarca[`${cadena}:${sku}`];
    else otraMarca[`${cadena}:${sku}`] = eleccion;
    return { ...x, otraMarca };
  });
}
