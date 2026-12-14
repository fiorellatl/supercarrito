// Homologar: saber si un producto de una cadena es el MISMO que el de otra
// cuando el código de barras no lo dice.
//
// Medido el 2026-11-28 con una canasta típica de 30 productos de Wong: las
// marcas cambian el EAN entre cadenas (el pan de molde Bimbo de 770 g es
// 7750727015056 en Wong y 7750727014165 en Plaza Vea) y cada cadena nombra a
// su manera («Pan de Molde Blanco Bimbo Extra Grande 770g» vs «Pan de Molde
// Blanco XL BIMBO Extra Grande Bolsa 770g»). Solo con EAN o nombre exacto,
// Plaza Vea encontraba el 47% de la canasta; con marca + tipo + tamaño, el 80%.
//
// Es el MISMO cuando coinciden las tres cosas:
//   · la marca, tal como la declara la tienda (campo `brand`),
//   · el tamaño total (contenido × unidades del paquete), y
//   · las palabras que dicen QUÉ es («molde», «blanco», «integral»…): las del
//     nuestro están casi todas en el otro y al revés. Una sola palabra de más
//     ya puede ser otro producto («Arroz Extra» vs «Arroz Añejo Extra»): ante
//     la duda, PARECIDO.
// Si la marca coincide y es el mismo tipo pero cambia el tamaño, es PARECIDO:
// nunca se confunde con el mismo.

const VACIAS = new Set(
  (
    "de del la el los las con y en x para al a por " +
    "bolsa botella lata caja frasco sachet doypack paquete paq tetrapack tarro " +
    "sobre unidad unidades un und unid pote envase bandeja vaso tubo bidon galonera " +
    "pack twopack tripack sixpack kg"
  ).split(" ")
);

const normal = (s?: string) =>
  (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/[^a-z0-9.\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Las palabras de la marca no dicen qué es el producto: se quitan.
function palabras(nombre: string, marca?: string) {
  const deMarca = new Set(normal(marca).split(" "));
  return new Set(
    normal(nombre)
      .replace(/\b\d+(\.\d+)?\s*[a-z]*\b/g, " ")
      .split(" ")
      // La marca, aunque la cadena la escriba con una letra de más («ALACENAA»).
      .filter(
        (t) =>
          t.length > 1 &&
          !VACIAS.has(t) &&
          !deMarca.has(t) &&
          ![...deMarca].some((m) => m.length >= 4 && t.startsWith(m) && t.length - m.length <= 1)
      )
  );
}

type Tamano = { valor: number; unidad: "g" | "ml" | "un" };

// El tamaño TOTAL: «Twopack Aceite 900ml» son 1800 ml; «Atún 140g Paquete
// 6un» son 840 g. Sin tamaño legible devuelve null (no se adivina).
export function tamanoTotal(nombre: string): Tamano | null {
  const n = normal(nombre);
  let contenido: Tamano | null = null;
  let unidades: number | null = null;
  for (const m of n.matchAll(/(\d+(?:\.\d+)?)\s*(kg|kilos?|g|gr|grs|gramos|ml|l|lt|lts|litros?|un|und|unid|unidades)\b/g)) {
    const v = Number(m[1]);
    const u = m[2];
    if (/^(kg|kilo)/.test(u)) contenido = { valor: v * 1000, unidad: "g" };
    else if (/^g/.test(u)) contenido = { valor: v, unidad: "g" };
    else if (u === "ml") contenido = { valor: v, unidad: "ml" };
    else if (/^l/.test(u)) contenido = { valor: v * 1000, unidad: "ml" };
    else unidades = v;
  }
  const multiplicador = piezasDelEnvase(nombre) ?? 1;
  if (contenido) {
    // «8un» junto a un contenido es el número de piezas del paquete.
    const veces = Math.max(multiplicador, unidades && unidades > 1 && /paquete|pack|x\s*\d/.test(n) ? unidades : 1);
    return { valor: Math.round(contenido.valor * veces), unidad: contenido.unidad };
  }
  // «Paquete 30un»: el 30 es el mismo número dos veces, no 30 × 30.
  if (unidades) return { valor: unidades === multiplicador ? unidades : unidades * multiplicador, unidad: "un" };
  return null;
}

// Cuántas piezas trae un envase que junta varias: «Sixpack», «Paquete 6un»,
// «Pack x6», «Plancha 24 Latas». Sin eso, la plancha de 24 latas de Makro
// pasaba por «parecida» a UNA lata y la comparación sumaba 6 planchas
// (S/ 515 por seis latas de leche; prueba de punta a punta, 2026-12-05).
// «Lata 140g Caja 48un» también: Makro la daba por parecida a UNA lata de atún
// (S/ 215 contra S/ 6.50; medido el 2026-12-06).
// null si el nombre no dice que sean varias.
export function piezasDelEnvase(nombre: string): number | null {
  const n = normal(nombre);
  const prefijo = n.match(/\b(two|tri|six)\s?pack\b/);
  if (prefijo) return { two: 2, tri: 3, six: 6 }[prefijo[1] as "two" | "tri" | "six"];
  const contadas = n.match(/\b(\d+)\s*(?:latas|botellas|sobres|bolsitas|cajitas|tarros|frascos|vasos|pouches)\b/);
  if (contadas && Number(contadas[1]) > 1) return Number(contadas[1]);
  const nPack = n.match(/\b(\d+)\s*pack\b/);
  if (nPack && Number(nPack[1]) > 1) return Number(nPack[1]);
  const porPack = n.match(/\b(?:pack|paquete|plancha|caja|x)\s*(?:x\s*)?(\d+)\s*(?:un|und|unid|unidades)?\b(?!\s*(?:g|gr|kg|ml|l|lt)\b)/);
  if (porPack && Number(porPack[1]) > 1) return Number(porPack[1]);
  return null;
}

const cubre = (a: Set<string>, b: Set<string>) => {
  if (a.size === 0) return 1;
  let i = 0;
  for (const x of a) if (b.has(x)) i++;
  return i / a.size;
};

export type Producto = { nombre?: string; marca?: string; unidadVenta?: string };
export type Parentesco = "mismo" | "parecido" | null;

// Lo fresco al peso (tomate, pechuga, trucha) no tiene marca de verdad: cada
// cadena le pone la suya o «Genérico». Entre dos así, la marca no cuenta
// (PO, 2026-12-05: «la trucha mariposa debería compararse con la más parecida»).
// Solo al peso: los envasados de marca propia («Huevos Pardos Wong») siguen sin
// coincidir nunca.
const SIN_MARCA = new Set(["generico", "wong", "metro", "plaza vea", "plazavea", "makro", "flora y fauna", "f f", "tottus", "bells", "bell s"]);
export const frescoSinMarca = (p: Producto) =>
  p.unidadVenta === "kg" && (!p.marca || SIN_MARCA.has(normal(p.marca)));

export function parentesco(nuestro: Producto, otro: Producto): Parentesco {
  if (!nuestro.nombre || !otro.nombre) return null;
  if (frescoSinMarca(nuestro) && frescoSinMarca(otro)) {
    const a = palabras(nuestro.nombre, nuestro.marca);
    const b = palabras(otro.nombre, otro.marca);
    if (cubre(a, b) >= 0.75 && cubre(b, a) >= 0.75) return "mismo";
    // Lo más parecido: lo mismo en lo principal («trucha») y la mitad de lo
    // demás («deshuesada»). «Trucha eviscerada» no lo es de una deshuesada.
    const [principal] = [...a];
    if (principal && b.has(principal) && cubre(a, b) >= 0.5 && cubre(b, a) >= 0.5) return "parecido";
    return null;
  }
  if (!nuestro.marca || !otro.marca) return null;
  if (normal(nuestro.marca).replace(/\s/g, "") !== normal(otro.marca).replace(/\s/g, "")) return null;
  const a = palabras(nuestro.nombre, nuestro.marca);
  const b = palabras(otro.nombre, otro.marca);
  const ta = tamanoTotal(nuestro.nombre);
  const tb = tamanoTotal(otro.nombre);
  const mismoTamano =
    ta && tb
      ? ta.unidad === tb.unidad && Math.abs(ta.valor - tb.valor) <= Math.max(2, ta.valor * 0.02)
      : !ta && !tb && nuestro.unidadVenta === "kg" && otro.unidadVenta === "kg";
  if (mismoTamano && cubre(a, b) >= 0.75 && cubre(b, a) >= 0.75) return "mismo";
  // Parecido: casi todo lo nuestro está en el otro, y el otro no es otra cosa
  // con más ingredientes («Pack Mixto Queso Edam + Jamón» no es queso edam).
  // Y de otra presentación de la misma marca (PO, 2026-12-06: «Makro la vende
  // de 5 kg y el usuario quiere 3 kg: le damos la de 5 kg con el precio por
  // kilo; si quiere 5 kg y allá solo hay de 2 kg, se llevan 3»). Cuántas se
  // llevan lo decide lib/comparar.ts con lo que la familia pide; aquí solo se
  // descarta lo que no tiene sentido cubrir: hasta 5 veces más o menos.
  const tamanoCercano =
    mismoTamano ||
    (ta && tb && ta.unidad === tb.unidad && tb.valor <= ta.valor * 5 && tb.valor * 5 >= ta.valor);
  // «Otro tamaño» es el mismo producto en otro envase: Gloria entera no es
  // otro tamaño de Gloria reconstituida (auditoría 2026-12-11, A-06, QA-23).
  if (tamanoCercano && cubre(a, b) >= 0.75 && cubre(b, a) >= 0.5 && mismasVariantes(nuestro.nombre, otro.nombre)) return "parecido";
  return null;
}

// La consulta para buscarlo en otra cadena: marca + lo que dice qué es. Sin el
// tamaño: si allá solo hay otro, que salga como parecido.
// Otra marca, mismo producto (PO, 2026-12-05: «compraba Cuisine & Co, que
// solo hay en Wong, y en Plaza Vea está el mismo de Bell's»). Es PARECIDO,
// nunca mismo: dice lo mismo en las dos direcciones y trae el mismo tamaño
// (±2%). Devuelve qué tanto se parece (0 = nada), para quedarse con el más
// cercano. Al peso no aplica: eso lo resuelve `frescoSinMarca`.
export function semejanzaOtraMarca(nuestro: Producto, otro: Producto): number {
  if (!nuestro.nombre || !otro.nombre || nuestro.unidadVenta === "kg" || otro.unidadVenta === "kg") return 0;
  const ta = tamanoTotal(nuestro.nombre);
  const tb = tamanoTotal(otro.nombre);
  if (!ta || !tb || ta.unidad !== tb.unidad || Math.abs(ta.valor - tb.valor) > Math.max(2, ta.valor * 0.02)) return 0;
  const a = palabras(nuestro.nombre, nuestro.marca);
  const b = palabras(otro.nombre, otro.marca);
  const ida = cubre(a, b);
  const vuelta = cubre(b, a);
  return ida >= 0.75 && vuelta >= 0.75 ? ida + vuelta : 0;
}

// Lo que dice qué es, sin marca ni tamaño, de más a menos palabras:
// «trucha deshuesada corte mariposa» → «trucha deshuesada corte» → «trucha
// deshuesada». Para cuando la otra cadena lo nombra más corto.
export function consultasMasCortas(p: Producto, minimo = 2): string[] {
  const ws = [...palabras(p.nombre ?? "", p.marca)];
  const r: string[] = [];
  for (let n = ws.length; n >= minimo; n--) r.push(ws.slice(0, n).join(" "));
  return r;
}

export function consultaPara(p: Producto): string {
  return [p.marca, ...palabras(p.nombre ?? "", p.marca)].filter(Boolean).join(" ");
}

// --- Otra marca del mismo tipo ------------------------------------------------
// PO, 2026-12-06: «si estoy comprando pan de molde Bimbo y no hay ese pan de
// molde en otro supermercado, debe haber otra marca. Ahí está nuestro valor.»
// Medido ese día con 60 productos de Wong: sin pareja, 10 en Plaza Vea y 23 en
// Makro; casi todos eran marcas que ese supermercado no vende.
//
// Solo se usa cuando no está el mismo producto ni la misma marca en otro
// tamaño. Es OTRA MARCA y así se dice en pantalla, nunca «igual». Las reglas:
//   1. el mismo tipo: las dos primeras palabras que dicen qué es («pan molde»,
//      «detergente polvo», «arroz extra»). Sin esto salía «Pan Dulce» por un
//      pan de molde;
//   2. lo que cambia el producto coincide (integral, light, sin lactosa,
//      extra/superior, polvo/líquido, el sabor…): ante la duda, no;
//   3. el tamaño a ±15% y el mismo número de piezas (nada de cajas contra una);
//   4. que haya hoy.
// Cuál va primero: la favorita de la familia; luego la de precio por kilo más
// parecido al nuestro, la misma gama (PO, 2026-12-06); o la más barata si la
// familia dijo que valora ahorrar.

// Variantes que, si una dice y la otra no, son otro producto. Lo que no dice
// ninguna es la versión de siempre (pan blanco, leche entera, arroz… el que
// diga su grado).
const VARIANTES: string[][] = [
  ["integral", "salvado", "multicereal", "multigrano", "granos", "semillas", "multisemilla", "multisemillas", "avena", "quinua", "quinuas", "linaza", "centeno"],
  ["light", "descremada", "descremado", "semidescremada", "0% grasa"],
  ["sin lactosa", "zero lacto", "deslactosada", "deslactosado"],
  ["sin sal"],
  ["sin azucar", "zero", "cero", "stevia"],
  ["sin gluten", "gluten free"],
  ["bebe", "kids", "junior", "nino"],
  ["finas hierbas", "ajo", "oregano", "queso", "mantequilla", "pasas", "chocolate", "vainilla", "fresa", "durazno", "limon", "naranja", "coco", "miel", "canela", "marmoleado", "chips", "dulce"],
  ["organico", "organica"],
  ["con quinua", "kiwicha", "canihua", "fortificada", "calcio", "hierro"],
];
// Grados y formas que se excluyen entre sí: si los dos dicen uno, el mismo.
const EXCLUYENTES: string[][] = [
  ["extra", "superior", "familiar", "corriente", "popular"],
  ["extra virgen", "puro", "pomace"],
  ["polvo", "liquido", "gel", "barra", "capsulas"],
  ["evaporada", "reconstituida", "entera", "concentrada", "diluir", "uht", "fresca", "condensada", "en polvo"],
  ["rubia", "blanca", "impalpable"],
  ["con sal", "sin sal"],
];

const frase = (texto: string) => ` ${normal(texto).replace(/[^a-z0-9% ]/g, " ").replace(/\s+/g, " ")} `;
const dice = (texto: string, palabra: string) => texto.includes(` ${palabra} `);

function mismasVariantes(a: string, b: string) {
  const ta = frase(a);
  const tb = frase(b);
  for (const fam of VARIANTES) for (const w of fam) if (dice(ta, w) !== dice(tb, w)) {
    // «granos» y «multigrano» dicen lo mismo: basta que los dos digan alguna de la familia.
    const algunaA = fam.some((x) => dice(ta, x));
    const algunaB = fam.some((x) => dice(tb, x));
    if (algunaA !== algunaB) return false;
    if (fam === VARIANTES[7] || fam === VARIANTES[9]) return false; // el sabor es exacto
  }
  for (const fam of EXCLUYENTES) {
    const ya = fam.filter((w) => dice(ta, w));
    const yb = fam.filter((w) => dice(tb, w));
    if (ya.length && yb.length && !ya.some((w) => yb.includes(w))) return false;
    // «Arroz Extra» no es «Arroz» a secas: el grado que dice el nuestro, allá también.
    if (fam === EXCLUYENTES[0] && ya.length && !yb.length) return false;
  }
  return true;
}

const SOBRAN_EN_TIPO = new Set(["nro", "tipo", "clasico", "clasica", "original", "tradicional", "premium", "selecto", "selecta", "especial", "grande", "mediano", "chico", "extra grande", "xl"]);

/** Las palabras que dicen QUÉ es, sin marca, tamaño ni adjetivos de catálogo. */
export function tipoDe(p: Producto): string[] {
  return [...palabras(p.nombre ?? "", p.marca)].filter((w) => !SOBRAN_EN_TIPO.has(w) && !/^\d/.test(w)).slice(0, 2);
}

/** Cómo buscar el tipo en otra cadena, como lo escribiría una persona: «pan de molde». */
export function consultaDeTipo(p: Producto): string | undefined {
  const tipo = tipoDe(p);
  if (tipo.length === 0) return undefined;
  const ws = normal(p.nombre).split(" ");
  const ultimo = ws.lastIndexOf(tipo[tipo.length - 1]);
  const primero = ws.indexOf(tipo[0]);
  if (primero < 0 || ultimo < primero) return tipo.join(" ");
  return ws.slice(primero, ultimo + 1).filter((w) => !normal(p.marca).split(" ").includes(w)).join(" ");
}

export type PorMedida = { precio: number; medida: "kg" | "L" | "un" };

/** Precio por kilo, litro o unidad, leyendo el tamaño TOTAL del nombre (packs incluidos). */
export function porMedida(nombre?: string, precio?: number): PorMedida | undefined {
  if (!nombre || precio == null || !(precio > 0)) return undefined;
  const t = tamanoTotal(nombre);
  if (!t || !(t.valor > 0)) return undefined;
  if (t.unidad === "un") return { precio: precio / t.valor, medida: "un" };
  return { precio: (precio * 1000) / t.valor, medida: t.unidad === "g" ? "kg" : "L" };
}

export type Candidato = Producto & { precio?: number; disponible?: boolean };

export function otrasMarcasDelMismoTipo<T extends Candidato>(
  nuestro: Candidato,
  candidatos: T[],
  opciones: { excluir?: (c: T) => boolean; favorita?: (c: T) => boolean; masBarata?: boolean; unidades?: number; mismaMarca?: boolean } = {}
): T[] {
  if (!nuestro.nombre || nuestro.unidadVenta === "kg" || !nuestro.marca) return [];
  const ta = tamanoTotal(nuestro.nombre);
  const tipo = tipoDe(nuestro);
  if (!ta || tipo.length === 0) return [];
  const piezas = piezasDelEnvase(nuestro.nombre) ?? 1;
  const marca = normal(nuestro.marca).replace(/\s/g, "");
  const vistos = new Set<string>();
  const sirven = candidatos.filter((c) => {
    if (!c.nombre || !c.marca || c.unidadVenta === "kg" || c.disponible === false) return false;
    // Otro de tu marca (PO, 2026-12-10: «¿aquí me puede aparecer otra marca
    // Bimbo?»): el blanco de siempre por el artesano, con las mismas reglas.
    // Nunca el mismo producto: ese ya se buscó antes y no estaba.
    if (normal(c.marca).replace(/\s/g, "") === marca && (!opciones.mismaMarca || normal(c.nombre) === normal(nuestro.nombre)))
      return false;
    if (vistos.has(c.nombre)) return false;
    vistos.add(c.nombre);
    const suyas = palabras(c.nombre, c.marca);
    if (!tipo.every((w) => suyas.has(w))) return false;
    const tb = tamanoTotal(c.nombre);
    if (!tb || tb.unidad !== ta.unidad || Math.abs(tb.valor - ta.valor) > ta.valor * 0.15) return false;
    if ((piezasDelEnvase(c.nombre) ?? 1) !== piezas) return false;
    if (!mismasVariantes(nuestro.nombre!, c.nombre)) return false;
    return !opciones.excluir?.(c);
  });
  const nuestroKg = porMedida(nuestro.nombre, nuestro.precio)?.precio;
  const kg = (c: T) => porMedida(c.nombre, c.precio)?.precio ?? Infinity;
  const distancia = (c: T) =>
    opciones.masBarata || !nuestroKg ? kg(c) : Math.abs(Math.log(kg(c) / nuestroKg));
  // Lo que sobra o falta al cubrir lo que se lleva: dos de 500 g por dos de
  // 500 g antes que tres de 450 g, aunque el kilo cueste casi lo mismo.
  const unidades = opciones.unidades ?? 1;
  const desfase = (c: T) => {
    const tb = tamanoTotal(c.nombre!)!;
    const n = envasesParaCubrir(nuestro.nombre!, unidades, c.nombre!) ?? Math.max(1, Math.round((ta.valor * unidades) / tb.valor));
    return Math.abs(n * tb.valor - ta.valor * unidades) / (ta.valor * unidades);
  };
  const puntaje = (c: T) => distancia(c) + (opciones.masBarata ? 0 : desfase(c) * 0.5);
  return sirven.sort(
    (x, y) =>
      Number(!!opciones.favorita?.(y)) - Number(!!opciones.favorita?.(x)) ||
      puntaje(x) - puntaje(y)
  );
}

/**
 * Cuántos envases de allá cubren lo que la familia lleva acá (PO, 2026-12-06):
 * quiere 3 kg y allá viene de 5 kg → 1; quiere 5 kg y allá viene de 2 kg → 3.
 * Si sobra apenas (2 × 560 g contra bolsas de 540 g) no se agrega otra bolsa
 * entera: se lleva lo más cercano y la pantalla dice cuánto es. undefined si el
 * tamaño no se lee o si cubrirlo es llevar más del doble (una caja de 48 latas
 * por una lata).
 */
export function envasesParaCubrir(nuestro: string, unidades: number, otro: string): number | undefined {
  const ta = tamanoTotal(nuestro);
  const tb = tamanoTotal(otro);
  if (!ta || !tb || ta.unidad !== tb.unidad || !(tb.valor > 0) || !(unidades > 0)) return undefined;
  const quiere = ta.valor * unidades;
  const x = quiere / tb.valor;
  const n = Math.max(1, x - Math.floor(x) <= 0.15 ? Math.floor(x) : Math.ceil(x));
  return n * tb.valor > quiere * 2 ? undefined : n;
}

/** «1.8 L», «560 g», «30 un»: el tamaño total, para decirlo en pantalla. */
export function textoTamano(nombre?: string, veces = 1): string | undefined {
  const t = nombre ? tamanoTotal(nombre) : null;
  if (!t) return undefined;
  const v = t.valor * veces;
  const n = (x: number) => String(Math.round(x * 100) / 100);
  if (t.unidad === "g") return v >= 1000 ? `${n(v / 1000)} kg` : `${n(v)} g`;
  if (t.unidad === "ml") return v >= 1000 ? `${n(v / 1000)} L` : `${n(v)} ml`;
  return `${n(v)} un`;
}

// --- Nombres cortos para la comparación ---------------------------------------
// Fiore (2026-12-06): la tarjeta de comparación «está muy cargada». Cada cambio
// repetía dos nombres de catálogo enteros («Pan de Molde Blanco DON MAMINO sin
// Corteza Bolsa 560g»). Lo que dice qué es («pan de molde») va una vez, como
// título; de cada producto queda la marca, lo que lo distingue y el tamaño.

const titulo = (s: string) =>
  s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a: string, b: string) => (a === "'" || a === "’" ? m : a + b.toUpperCase()));

const ENVASE_O_TAMANO = /^(\d+([.,]\d+)?\s*(kg|kilos?|g|gr|grs|gramos|ml|l|lt|lts|litros?|un|und|unid|unidades)?|c\/u)$/i;

/** «Don Mamino blanco sin corteza 560 g»: marca, lo que lo distingue y tamaño. */
export function nombreCorto(p: Producto, sinPalabras: string[] = [...tipoDe(p), "de", "fideo", "fideos"]): string {
  if (!p.nombre) return "";
  const marca = normal(p.marca).split(" ").filter(Boolean);
  const fuera = new Set([...sinPalabras.map(normal), ...VACIAS, ...SOBRAN_EN_TIPO]);
  const quedan = p.nombre
    .split(/\s+/)
    .filter((w) => {
      const n = normal(w).replace(/[^a-z0-9.%]/g, "");
      return (
        n &&
        !ENVASE_O_TAMANO.test(n) &&
        !/^(kg|g|gr|grs|ml|l|lt|lts|un|und|unid|nro|n°|#)$/.test(n) &&
        !fuera.has(n) &&
        !marca.includes(n) &&
        n !== marca.join("") &&
        !/^\d/.test(n)
      );
    })
    .map((w) => w.toLowerCase());
  return [p.marca ? titulo(p.marca) : "", ...quedan, textoTamano(p.nombre) ?? ""].filter(Boolean).join(" ");
}

/** «Pan de molde»: el tipo, para titular el cambio. */
export function tituloDeTipo(p: Producto): string {
  const t = consultaDeTipo(p) ?? "";
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}

// La propuesta por defecto la primera vez (PO, 2026-12-11, B-04: «propuesta por
// defecto»). Escrito sin marca y sin memoria, antes se preguntaba siempre: 5 de 5
// productos pedían elegir antes del primer total. Ahora se pone uno de precio
// medio y se dice («elegí uno de precio medio»), con «Ver otras» a un toque.
// Cuál: entre las primeras opciones de la tienda (su orden de relevancia), el
// primero cuyo precio por kilo, litro o unidad cae a ±15% de la mediana. Nunca
// el más caro de la lista ni uno sin precio comparable; si no hay al menos 3
// comparables en la misma medida, se sigue preguntando.
export function deGamaMedia<T extends Candidato & { nombre?: string; encontrado?: boolean }>(candidatos: T[], cuantas = 8): T | undefined {
  const vivos = candidatos.filter((c) => c.encontrado !== false && c.disponible !== false && c.precio != null).slice(0, cuantas);
  const medidos = vivos
    .map((c) => ({ c, m: porMedida(c.nombre, c.precio) }))
    .filter((x): x is { c: T; m: PorMedida } => !!x.m);
  if (medidos.length < 3) return undefined;
  const medida = medidos[0].m.medida;
  const misma = medidos.filter((x) => x.m.medida === medida);
  if (misma.length < 3) return undefined;
  const precios = misma.map((x) => x.m.precio).sort((a, b) => a - b);
  const mediana = precios.length % 2 ? precios[(precios.length - 1) / 2] : (precios[precios.length / 2 - 1] + precios[precios.length / 2]) / 2;
  const maximo = precios[precios.length - 1];
  return misma.find((x) => Math.abs(x.m.precio - mediana) <= mediana * 0.15 && x.m.precio < maximo)?.c;
}

/**
 * El mismo producto aunque cada cadena le ponga otra marca (2026-12-14): Wong
 * vende el «Helado Kit Kat Triple Layers 900ml» con marca «Donofrio» y Plaza
 * Vea el «Helado NESTLE Kit Kat Triple Layers Pote x 900ml» con «KIT KAT», y
 * salía «no está en Plaza Vea». Todo lo que dice el nuestro está en el otro,
 * el mismo tamaño, las mismas piezas y las mismas variantes (sabor incluido).
 */
export function mismoConOtraEtiqueta(nuestro: Producto, otro: Producto): boolean {
  if (!nuestro.nombre || !otro.nombre || nuestro.unidadVenta === "kg" || otro.unidadVenta === "kg") return false;
  const a = palabras(nuestro.nombre);
  const b = palabras(otro.nombre);
  if (a.size < 3) return false;
  const ta = tamanoTotal(nuestro.nombre);
  const tb = tamanoTotal(otro.nombre);
  if (!ta || !tb || ta.unidad !== tb.unidad || Math.abs(ta.valor - tb.valor) > Math.max(2, ta.valor * 0.02)) return false;
  if ((piezasDelEnvase(nuestro.nombre) ?? 1) !== (piezasDelEnvase(otro.nombre) ?? 1)) return false;
  return cubre(a, b) === 1 && cubre(b, a) >= 0.6 && mismasVariantes(nuestro.nombre, otro.nombre);
}

/**
 * Lo más cercano que hay allá cuando no se puede poner en la cuenta (Fiore,
 * 2026-12-14: «si no hay pan francés no busca un sustituto para ofrecer»): el
 * mismo tipo y las mismas variantes, aunque el tamaño no se pueda comparar
 * (10 unidades contra una bolsa de 250 g). Se OFRECE, no se suma: la familia lo
 * ve con su precio y decide.
 */
export function delMismoTipo(nuestro: Producto, otro: Producto): boolean {
  if (!nuestro.nombre || !otro.nombre) return false;
  const tipo = tipoDe(nuestro);
  if (tipo.length === 0) return false;
  const suyas = palabras(otro.nombre, otro.marca);
  return tipo.every((w) => suyas.has(w)) && mismasVariantes(nuestro.nombre, otro.nombre);
}
