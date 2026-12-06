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
  // Y de un tamaño que se pueda comparar: un pack de dos contra una botella
  // no dice cuál es más barato (±35%: el pan de 480 g contra el de 590 g sí).
  const tamanoCercano =
    mismoTamano ||
    (ta && tb && ta.unidad === tb.unidad && Math.abs(ta.valor - tb.valor) <= ta.valor * 0.35);
  if (tamanoCercano && cubre(a, b) >= 0.75 && cubre(b, a) >= 0.5) return "parecido";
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
