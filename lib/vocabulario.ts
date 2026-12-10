// Productos que casi cualquier casa pide por su nombre corto.
//
// Para qué sirve (y para qué no): Chrome escribe lo dictado sin comas, y
// «arroz azúcar aceite sal» llegaba como UN renglón que ninguna tienda
// encuentra (medido en las 5 cadenas, 2026-12-08). Con esta lista la voz sabe
// partir una seguidilla cuando TODOS sus pedazos son productos conocidos. No
// decide qué se busca ni cómo se ordena: eso sigue siendo de lib/cart.ts.
//
// Configuración, no IA: se agrega una palabra cuando una familia la dicta y no
// se parte. Van sin tildes, en singular y en minúsculas. Las de dos o más
// palabras («papel higienico») cuentan como UNA cosa: así nunca se parten.

const SUELTOS = `
aceite aceituna acelga agua aji ajinomoto ajo alcachofa alcohol algodon alverja ambientador anis apio arroz arveja atun avena azucar
betarraga beterraga bistec bisteck brocoli cafe calabaza camote canela cancha canchita carbon carne cebolla cebada cereal cerveza champu
champinon chancho chela chifle chocolate choclo chorizo chuleta coliflor comino culantro curita desinfectante desodorante detergente durazno
esponja espinaca fideo flan foco fosforo frejol fresa frijol galleta garbanzo gaseosa gelatina granadilla harina helado higado hierbabuena huacatay huevo
insecticida jabon jamon jamonada jugo keke kion lechuga leche lejia lenteja levadura lima limon limpiatodo lavavajilla maicena maiz mandarina
mango mani manjar mantequilla manzana manzanilla maracuya margarina mayonesa melon membrillo menestra mermelada miel milo mortadela mostaza
naranja nectar oregano palta pallar pan panal panetón paneton papa papaya pasas pavo pecana pechuga pepino pera perejil pescado pimienta pimiento pina pisco
platano pollo queso quinua rabanito refresco res salchicha sal sardina servilleta shampoo sillao suavizante tallarin te tocino tomate toronja
trucha tuna uva vainilla vainita vela vinagre vino yogur yogurt yuca zanahoria zapallo zapallito
`;

const COMPUESTOS = `
aceite de oliva | agua mineral | agua sin gas | agua con gas | aji amarillo | aji panca | aji limo | arroz extra | azucar rubia | azucar blanca
bolsa de basura | caldo de gallina | carne molida | carne de res | carne para guiso | cebolla china | cebolla roja | cepillo de dientes
chicha morada | choclo desgranado | coca cola | comida de perro | crema de leche | fideo canuto | galleta soda | hilo dental | hot dog
inca kola | inka kola | leche condensada | leche evaporada | leche fresca | leche de tarro | maiz morado | mantequilla de mani | papa amarilla
papa blanca | papa huayro | papel higienico | papel toalla | pan frances | pan de molde | pasta dental | pasta de dientes | pecho de pollo
pechuga de pollo | pollo entero | polvo de hornear | queso fresco | queso edam | queso andino | sal de mesa | toalla higienica | pañito humedo
panito humedo | te filtrante | cafe molido | lomo fino | pescado bonito | limpia vidrio
`;

// «limones» → limón, «panes» → pan, «tomates» → tomate.
const singular = (w: string) => (w.length > 4 && /[lnrdj]es$/.test(w) ? w.slice(0, -2) : w.replace(/(?<=[aeiou])s$/, ""));
export const plano = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export const clavePalabras = (t: string) => plano(t).split(" ").filter(Boolean).map(singular).join(" ");

const CONOCIDOS = new Set<string>([
  ...SUELTOS.split(/\s+/).filter(Boolean).map(clavePalabras),
  ...COMPUESTOS.split("|").map((x) => clavePalabras(x)).filter(Boolean),
]);
const LARGO = 4;

export function esProductoConocido(texto: string): boolean {
  return CONOCIDOS.has(clavePalabras(texto));
}

// «arroz azúcar aceite sal» → ["arroz", "azúcar", "aceite", "sal"]. Devuelve
// los pedazos en las palabras originales (con sus tildes) solo si TODO se
// parte en productos conocidos y son dos o más; si no, undefined. Prefiere el
// pedazo más largo: «papel higiénico» es uno, no «papel» + «higiénico».
export function partirEnConocidos(texto: string): string[] | undefined {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  const claves = palabras.map((w) => clavePalabras(w));
  if (palabras.length < 2 || claves.some((c) => !c)) return undefined;
  // mejor[i] = la partición de palabras[i..] con menos pedazos.
  const mejor: (number[] | undefined)[] = Array(palabras.length + 1).fill(undefined);
  mejor[palabras.length] = [];
  for (let i = palabras.length - 1; i >= 0; i--) {
    for (let n = Math.min(LARGO, palabras.length - i); n >= 1; n--) {
      const resto = mejor[i + n];
      if (!resto || !CONOCIDOS.has(claves.slice(i, i + n).join(" "))) continue;
      const opcion = [n, ...resto];
      if (!mejor[i] || opcion.length < mejor[i]!.length) mejor[i] = opcion;
    }
  }
  const largos = mejor[0];
  if (!largos || largos.length < 2) return undefined;
  const out: string[] = [];
  let i = 0;
  for (const n of largos) {
    const pedazo = palabras.slice(i, i + n).join(" ");
    // «yogurt fresa», «fideos tallarín», «jugo naranja»: el segundo es el sabor
    // o la forma del primero, no otra compra.
    const antes = out.length ? clavePalabras(out[out.length - 1]).split(" ")[0] : "";
    if (antes && esVariante(antes, clavePalabras(pedazo))) out[out.length - 1] += ` ${pedazo}`;
    else out.push(pedazo);
    i += n;
  }
  return out.length >= 2 ? out : undefined;
}

const SABORES = new Set(
  "fresa vainilla chocolate durazno mango pina lucuma maracuya coco limon naranja manzana uva platano mora arandano frutilla guanabana papaya melocoton cereza natural"
    .split(" ")
    .map(clavePalabras)
);
const CON_SABOR = new Set("yogur yogurt helado mermelada gelatina jugo nectar refresco galleta keke cereal te flan mazamorra leche avena chicha".split(" ").map(clavePalabras));
const FORMAS = new Set("tallarin canuto spaghetti espagueti cabello tornillo codito corbata cabellito lasagna lasana macarron".split(" ").map(clavePalabras));
function esVariante(cabeza: string, pedazo: string): boolean {
  return (CON_SABOR.has(cabeza) && SABORES.has(pedazo)) || (cabeza === clavePalabras("fideo") && FORMAS.has(pedazo));
}

// Lo dudoso: «leche gloria pan» tiene dos productos conocidos y una palabra que
// no (la marca). No se parte solo: se SUGIERE «leche gloria | pan» y la familia
// decide con un toque. Lo desconocido se pega al producto de antes, como se
// habla («leche gloria»). Con palabras que unen («pan con pollo», «arroz con
// leche») no se sugiere nada: es un solo producto.
const UNE = new Set(["con", "sin", "de", "del", "para", "en", "al", "a", "y", "o", "la", "el", "los", "las"]);
export function sugerirPartir(texto: string): string[] | undefined {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  const claves = palabras.map((w) => clavePalabras(w));
  if (palabras.length < 3 || claves.some((c) => !c || UNE.has(c))) return undefined;
  const grupos: string[][] = [];
  let i = 0;
  while (i < palabras.length) {
    let n = Math.min(LARGO, palabras.length - i);
    while (n >= 1 && !CONOCIDOS.has(claves.slice(i, i + n).join(" "))) n--;
    if (n >= 1) {
      grupos.push(palabras.slice(i, i + n));
      i += n;
    } else {
      // Desconocida al principio: no sabemos de qué es. Nada que sugerir.
      if (grupos.length === 0) return undefined;
      grupos[grupos.length - 1].push(palabras[i]);
      i += 1;
    }
  }
  if (grupos.length < 2) return undefined;
  return grupos.map((g) => g.join(" "));
}
