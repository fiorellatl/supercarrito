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
  ...COMPUESTOS.split(/[|\n]/).map((x) => clavePalabras(x)).filter(Boolean),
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

// --- Como se escribe y como se habla -------------------------------------------
//
// Medido en las 5 cadenas (2026-12-08): «tomatito» y «agüita» no traían nada,
// «lentejitas» daba caramelos, «limoncitos» un limoncello; «mantequiya» nada,
// «cocacola» una máquina de hot dogs, «inka cola» un combo de tres gaseosas. Las
// tiendas no entienden el diminutivo ni la falta de ortografía. Con esta misma
// lista de productos se le pregunta a la tienda por la palabra de siempre; la
// línea de la familia no se toca. Solo cambia una palabra que NO es un producto
// conocido («zapallito» y «canchita» sí lo son y se quedan).

// Cómo suena: «aseite» y «aceite», «mantequiya» y «mantequilla», «inka cola» e
// «inca kola» suenan igual. La «ch» se protege antes de borrar la «h».
const sonido = (t: string) =>
  plano(t)
    .replace(/ch/g, "§")
    .replace(/h/g, "")
    .replace(/ll/g, "y")
    .replace(/qu(?=[ei])/g, "k")
    .replace(/c(?=[ei])/g, "s")
    .replace(/z/g, "s")
    .replace(/c/g, "k")
    .replace(/v/g, "b")
    .replace(/§/g, "ch");
const sonidoDe = (t: string) => clavePalabras(t).split(" ").map(sonido).join(" ");

// sonido → como se escribe (el primero que aparece manda: «inca kola» antes que
// «inka kola», porque así lo escriben las tiendas).
const POR_SONIDO = new Map<string, string>();
const JUNTOS = new Map<string, string>(); // «cocacola» → «coca cola»
for (const c of [...COMPUESTOS.split(/[|\n]/), ...SUELTOS.split(/\s+/)].map((x) => clavePalabras(x)).filter(Boolean)) {
  const s = sonidoDe(c);
  if (!POR_SONIDO.has(s)) POR_SONIDO.set(s, c);
  if (c.includes(" ") && !JUNTOS.has(s.replace(/ /g, ""))) JUNTOS.set(s.replace(/ /g, ""), c);
}
const UNO_A_UNO = SUELTOS.split(/\s+/).filter(Boolean).map(clavePalabras);

// «tomatito» → tomate, «limoncitos» → limón, «agüita» → agua, «arrocito» → arroz.
function sinDiminutivo(palabra: string): string | undefined {
  const w = plano(palabra);
  if (CONOCIDOS.has(clavePalabras(w))) return undefined;
  for (const sufijo of [/ecit[oa]s?$/, /cit[oa]s?$/, /it[oa]s?$/]) {
    if (!sufijo.test(w)) continue;
    const raizDe = w.replace(sufijo, "");
    if (raizDe.length < 2) continue;
    const raices = [raizDe, raizDe.replace(/qu$/, "c"), raizDe.replace(/c$/, "z"), raizDe.replace(/gu$/, "g")];
    for (const r of raices)
      for (const fin of ["", "o", "a", "e"])
        if (CONOCIDOS.has(clavePalabras(r + fin))) return r + fin;
  }
  return undefined;
}

// Una letra de más, de menos o cambiada, con la primera igual («lehe» → leche,
// «salchica» → salchicha). Solo si hay UN producto conocido así: con dos, no se
// adivina.
function unaLetraDe(a: string, b: string): boolean {
  if (a === b || a[0] !== b[0] || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
function porUnaLetra(palabra: string): string | undefined {
  const w = clavePalabras(palabra);
  if (w.length < 4 || w.includes(" ") || CONOCIDOS.has(w)) return undefined;
  const salen = UNO_A_UNO.filter((c) => c.length >= 4 && unaLetraDe(w, c));
  return salen.length === 1 ? salen[0] : undefined;
}

const esPalabra = (w: string) => /^[a-záéíóúüñ]+$/i.test(w);

// Lo escrito con la palabra que la tienda conoce. `unaLetra` también corrige
// una letra de diferencia: es más arriesgado («pura» podría ser una marca), así
// que lib/cart.ts lo usa solo cuando la línea es una sola palabra o cuando la
// tienda no encontró nada parecido.
export function comoSeConoce(texto: string, { unaLetra = false } = {}): string {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let i = 0;
  while (i < palabras.length) {
    let hecho = false;
    // Lo que ya es un producto conocido no se toca (hasta 3 palabras juntas).
    for (let n = Math.min(3, palabras.length - i); n >= 1 && !hecho; n--) {
      const tramo = palabras.slice(i, i + n);
      if (!tramo.every(esPalabra)) continue;
      if (CONOCIDOS.has(clavePalabras(tramo.join(" ")))) {
        out.push(...tramo);
        i += n;
        hecho = true;
        break;
      }
      // También sin pasar a singular: «arros» no es el plural de «arro».
      const igual = [sonidoDe(tramo.join(" ")), tramo.map(sonido).join(" ")]
        .filter((s) => s.replace(/ /g, "").length >= 4)
        .map((s) => POR_SONIDO.get(s) ?? (n === 1 ? JUNTOS.get(s) : undefined))
        .find(Boolean);
      if (igual) {
        out.push(igual);
        i += n;
        hecho = true;
      }
    }
    if (hecho) continue;
    const w = palabras[i];
    const cambio = esPalabra(w) ? (sinDiminutivo(w) ?? (unaLetra ? porUnaLetra(w) : undefined)) : undefined;
    out.push(cambio ?? w);
    i += 1;
  }
  // «cebollita china» → «cebolla china»: después de quitar el diminutivo puede
  // quedar un nombre que suena distinto; se deja así, la tienda lo entiende.
  return out.join(" ");
}
