// La semana — de «qué cocinamos y para cuántos» a cantidades que se compran.
//
// Puro: sin React, sin red, sin almacenamiento. La pantalla es
// `app/ui/Semana.tsx`; las recetas vienen de `data/recetas.json` y de las que
// la familia guarda en su celular (`lib/recetas-store.ts`).
//
// LA CUENTA (aprobada por la PO, 2026-11-29):
//
//   por porción = cantidad de la receta ÷ lo que rinde
//   porciones   = (adultos + niños × factor) × días
//   necesitas   = Σ por porción × porciones, sumando el mismo ingrediente de
//                 todos los platos de la semana
//
// Y tres reglas que vienen de los principios del producto:
//   · Lo que se vende por pieza se redondea HACIA ARRIBA y se dice
//     («7,5 → 8 huevos»): quedarse corto para cocinar no se arregla en la
//     cocina, y nunca ajustamos un dato en silencio.
//   · Una pieza que se vende al peso (limón, palta, ají) se pasa a gramos con
//     su peso aproximado, y la conversión se ve («8 limones ≈ 240 g»).
//   · La despensa (sal, aceite, especias) no se suma sola: casi toda casa la
//     tiene, y comprarla cada semana sería inventar una compra.
//
// Lo que este archivo NO hace: elegir el envase ni la marca. Eso lo decide la
// tienda con `cantidadSegunVenta` (lib/cantidades.ts), la misma regla de
// siempre, y por eso «600 g de arroz» puede ser una bolsa de 750 g en Wong y
// una de 1 kg en Metro.

export type Momento = "desayuno" | "almuerzo" | "lonchera";
export type UnidadCocina = "g" | "ml" | "un";
export type UnidadPedida = "kg" | "un" | "l";

export type Ingrediente = {
  producto: string;
  cantidad?: number;
  unidad?: UnidadCocina;
  pesoUnidad?: number; // gramos por pieza, cuando la pieza se vende al peso
  despensa?: boolean;
  // Recetas traídas de otro sitio: la línea tal como estaba escrita y, si se
  // convirtió una medida de cocina, cómo («2 tazas ≈ 400 g»). Se enseñan.
  original?: string;
  medida?: string;
};

export type Receta = {
  id: string;
  nombre: string;
  momento: Momento;
  emoji?: string;
  minutos?: number;
  rinde: number; // porciones de adulto que salen de la receta
  ingredientes: Ingrediente[];
  propia?: boolean; // la guardó la familia en su celular
  fuente?: { nombre: string; url?: string };
};

// 0 = lunes … 6 = domingo
export type Dia = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const DIAS = ["L", "M", "X", "J", "V", "S", "D"] as const;
export const DIAS_LARGOS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"] as const;

export type Plato = {
  id: string;
  recetaId: string;
  adultos: number;
  ninos: number;
  factorNino: number; // cuánto come un niño frente a un adulto
  dias: Dia[];
};

export const MOMENTOS: { clave: Momento; nombre: string }[] = [
  { clave: "desayuno", nombre: "Desayuno" },
  { clave: "almuerzo", nombre: "Almuerzo" },
  { clave: "lonchera", nombre: "Lonchera" },
];

// Decisión de la PO (2026-11-29): un niño come media porción de adulto. La
// lonchera es la excepción: una lonchera es una lonchera, sea de quien sea.
export function factorNinoPorDefecto(momento: Momento): number {
  return momento === "lonchera" ? 1 : 0.5;
}

export const FACTORES_NINO = [0.5, 0.75, 1] as const;

export function porcionesDe(p: Pick<Plato, "adultos" | "ninos" | "factorNino" | "dias">): number {
  const personas = Math.max(0, p.adultos) + Math.max(0, p.ninos) * p.factorNino;
  return redondear(personas * p.dias.length, 3);
}

// --- Lo que necesitas ----------------------------------------------------------

export type Parte = {
  receta: string;
  porciones: number;
  porPorcion: number; // en la unidad de cocina
  unidad: UnidadCocina;
  subtotal: number; // porPorcion × porciones, en la unidad de cocina
};

export type Necesidad = {
  producto: string;
  // Cómo se pide a la tienda: «kg» (gramos al peso), «un» (piezas), «l» (litros).
  pedido: { cantidad: number; unidad: UnidadPedida };
  // La cantidad para cocinar, antes de redondear nada.
  exacta: { cantidad: number; unidad: UnidadCocina };
  partes: Parte[];
  // Lo que se ajustó, dicho en pantalla. Nunca en silencio.
  redondeo?: string;
  conversion?: string;
};

export type Semana = {
  necesidades: Necesidad[];
  despensa: string[];
  porciones: number;
  platos: number;
};

type Acumulado = {
  producto: string;
  clase: UnidadPedida;
  cocina: UnidadCocina;
  total: number; // g, ml o piezas
  pesoUnidad?: number;
  partes: Parte[];
};

export function planificar(platos: Plato[], recetas: Receta[]): Semana {
  const porId = new Map(recetas.map((r) => [r.id, r]));
  const acumulados = new Map<string, Acumulado>();
  const despensa = new Map<string, string>();
  let porcionesTotales = 0;
  let platosConDias = 0;

  for (const plato of platos) {
    const receta = porId.get(plato.recetaId);
    const porciones = porcionesDe(plato);
    if (!receta || porciones <= 0 || !(receta.rinde > 0)) continue;
    porcionesTotales += porciones;
    platosConDias++;

    for (const ing of receta.ingredientes) {
      const k = clave(ing.producto);
      if (!k) continue;
      if (ing.despensa || !(ing.cantidad! > 0) || !ing.unidad) {
        if (!despensa.has(k)) despensa.set(k, ing.producto.trim());
        continue;
      }
      const clase: UnidadPedida =
        ing.unidad === "g" ? "kg" : ing.unidad === "ml" ? "l" : ing.pesoUnidad ? "kg" : "un";
      const id = `${k}|${clase}|${ing.unidad}`;
      const porPorcion = ing.cantidad! / receta.rinde;
      const subtotal = porPorcion * porciones;
      const a = acumulados.get(id) ?? {
        producto: ing.producto.trim(),
        clase,
        cocina: ing.unidad,
        total: 0,
        pesoUnidad: ing.pesoUnidad,
        partes: [],
      };
      a.total += subtotal;
      a.partes.push({ receta: receta.nombre, porciones, porPorcion: redondear(porPorcion, 3), unidad: ing.unidad, subtotal: redondear(subtotal, 3) });
      acumulados.set(id, a);
    }
  }

  // Lo que se compra no se compra dos veces: si un ingrediente necesita algo
  // de la despensa en otra receta con cantidad, ya va en la lista.
  const necesidades = [...acumulados.values()].map(aNecesidad);
  for (const n of necesidades) despensa.delete(clave(n.producto));

  return {
    necesidades: necesidades.sort((a, b) => a.producto.localeCompare(b.producto, "es")),
    despensa: [...despensa.values()].sort((a, b) => a.localeCompare(b, "es")),
    porciones: redondear(porcionesTotales, 3),
    platos: platosConDias,
  };
}

function aNecesidad(a: Acumulado): Necesidad {
  const total = redondear(a.total, 3);
  const exacta = { cantidad: total, unidad: a.cocina };

  if (a.cocina === "g") {
    const gramos = Math.ceil(total - 0.001);
    return { producto: a.producto, pedido: { cantidad: redondear(gramos / 1000, 3), unidad: "kg" }, exacta, partes: a.partes };
  }
  if (a.cocina === "ml") {
    const ml = Math.ceil(total - 0.001);
    return { producto: a.producto, pedido: { cantidad: redondear(ml / 1000, 3), unidad: "l" }, exacta, partes: a.partes };
  }

  // Piezas: enteras, hacia arriba, y dicho.
  const piezas = Math.max(1, Math.ceil(total - 0.001));
  const redondeo = Math.abs(piezas - total) > 0.001 ? `${numero(total)} → ${piezas}` : undefined;
  if (a.pesoUnidad) {
    const gramos = piezas * a.pesoUnidad;
    return {
      producto: a.producto,
      pedido: { cantidad: redondear(gramos / 1000, 3), unidad: "kg" },
      exacta,
      partes: a.partes,
      redondeo,
      conversion: `${piezas} × ${a.pesoUnidad} g ≈ ${gramosLegibles(gramos)}`,
    };
  }
  return { producto: a.producto, pedido: { cantidad: piezas, unidad: "un" }, exacta, partes: a.partes, redondeo };
}

// --- Cómo se dice ----------------------------------------------------------------

// 1125 g → «1.125 g»; 600 g → «600 g»; 0,25 → «0,25». Hasta 3 decimales: los
// kilos se dicen al gramo («1,125 kg»), nunca redondeados a la vista.
export function numero(n: number, decimales = 3): string {
  const r = redondear(n, decimales);
  const [entero, dec] = String(r).split(".");
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return dec ? `${miles},${dec}` : miles;
}

export function gramosLegibles(g: number): string {
  return g >= 1000 ? `${numero(g / 1000)} kg` : `${numero(Math.round(g))} g`;
}

export function cantidadCocina(cantidad: number, unidad: UnidadCocina): string {
  if (unidad === "g") return `${numero(cantidad)} g`;
  if (unidad === "ml") return cantidad >= 1000 ? `${numero(cantidad / 1000)} L` : `${numero(cantidad)} ml`;
  return numero(cantidad);
}

// Lo que se pide, como lo dice una persona: «1,125 kg», «1 L», «8».
export function pedidoLegible(p: Necesidad["pedido"]): string {
  if (p.unidad === "kg") return gramosLegibles(p.cantidad * 1000);
  if (p.unidad === "l") return p.cantidad >= 1 ? `${numero(p.cantidad)} L` : `${numero(p.cantidad * 1000)} ml`;
  return numero(p.cantidad);
}

// «150 g × 7,5 porciones = 1.125 g», una por receta.
export function cuentaDe(parte: Parte): string {
  const u = parte.unidad === "un" ? "" : ` ${parte.unidad}`;
  return `${numero(parte.porPorcion)}${u} × ${numero(parte.porciones)} ${parte.porciones === 1 ? "porción" : "porciones"} = ${numero(parte.subtotal)}${u}`;
}

// Los días, como se dicen: «L M X», «toda la semana», «sáb y dom».
export function diasLegibles(dias: Dia[]): string {
  const orden = [...new Set(dias)].sort();
  if (orden.length === 7) return "toda la semana";
  if (orden.length === 5 && orden.every((d, i) => d === i)) return "de lunes a viernes";
  return orden.map((d) => DIAS[d]).join(" ");
}

// La línea que entra a Mi lista: el producto, con su cantidad y su unidad.
export function aLinea(n: Necesidad): { texto: string; cantidad: number; unidad: UnidadPedida } {
  return { texto: n.producto, cantidad: n.pedido.cantidad, unidad: n.pedido.unidad };
}

function clave(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function redondear(n: number, decimales: number): number {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
}

// --- Recetas propias -------------------------------------------------------------

// Lo mínimo para que una receta escrita por la familia sirva para planificar.
// Devuelve qué falta, en palabras de la pantalla; vacío = se puede guardar.
export function faltaEnReceta(r: Partial<Receta>): string[] {
  const falta: string[] = [];
  if (!r.nombre?.trim()) falta.push("el nombre");
  if (!(r.rinde! > 0)) falta.push("para cuántas porciones es");
  const conCantidad = (r.ingredientes ?? []).filter((i) => i.producto?.trim() && (i.despensa || (i.cantidad! > 0 && i.unidad)));
  if (conCantidad.length === 0) falta.push("al menos un ingrediente con su cantidad");
  return falta;
}
