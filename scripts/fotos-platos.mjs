// Fotos reales de los platos, desde Wikimedia Commons (PO, 2026-12-04).
//
// Reglas: solo fotos con licencia libre (CC BY, CC BY-SA, CC0 o dominio
// público), con autor y licencia guardados para mostrarlos bajo la foto.
// Nunca fotos de acomer.pe ni de buenazo.pe: se lee Commons y, a mano, Flickr.
//
// Para cada plato se prueban sus fuentes en orden:
//   "archivo:Nombre.jpg"  un archivo de Commons elegido a mano
//   "es:Título"           la foto principal del artículo de Wikipedia
//   "buscar:palabras"     la primera foto libre que da el buscador de Commons
//   "directa:clave"       una foto libre de fuera de Commons (DIRECTAS)
// Escribe public/platos/<plato>.jpg y data/fotos-platos.json. Después se
// achican (720 px y miniaturas cuadradas de 120 px en public/platos/mini/):
//   for f in public/platos/*.jpg; do
//     convert "$f" -auto-orient -strip -resize '720x720>' -quality 78 -interlace JPEG "$f"
//     convert "$f" -thumbnail 120x120^ -gravity center -extent 120x120 -strip -quality 75 "public/platos/mini/${f##*/}"
//   done
// Ojo: Commons no se alcanza desde el entorno de la nube; el 5 dic se corrió en
// GitHub Actions.
//   node scripts/fotos-platos.mjs            todos los platos
//   node scripts/fotos-platos.mjs lomo-saltado aji-de-gallina

import { mkdir, writeFile, readFile } from "node:fs/promises";

const UA = "Listaza/1.0 (https://listaza.netlify.app; fotos de recetas)";
const ANCHO = 640;

// plato → recetas que lo usan y dónde buscar su foto. Sin foto libre que sea
// de verdad el plato (pollo a la olla, ajiaco de papa), queda el dibujo.
const PLATOS = {
  "avena": { recetas: ["avena-con-leche"], fuentes: ["directa:avena", "buscar:bowl of oatmeal", "buscar:oatmeal porridge bowl"] },
  "pan-palta-huevo": { recetas: ["pan-con-palta-y-huevo"], fuentes: ["archivo:Smashed Avocado On Toast (with one poached egg) - Jonny's 2026-01-06.jpg", "buscar:avocado toast egg"] },
  "quinua-manzana": { recetas: ["quinua-con-manzana"], fuentes: ["buscar:quinua con manzana", "buscar:quinoa drink Peru"] },
  "pan-con-chicharron": { recetas: ["pan-con-chicharron", "acomer-pan-con-chicharron"], fuentes: ["es:Pan con chicharrón", "buscar:pan con chicharrón"] },
  "lomo-saltado": { recetas: ["lomo-saltado", "acomer-lomo-saltado"], fuentes: ["es:Lomo saltado", "en:Lomo saltado"] },
  "aji-de-gallina": { recetas: ["aji-de-gallina"], fuentes: ["es:Ají de gallina", "en:Ají de gallina"] },
  "arroz-con-pollo": { recetas: ["arroz-con-pollo", "acomer-arroz-con-pollo"], fuentes: ["buscar:arroz con pollo peruano", "buscar:arroz con pollo Perú"] },
  "tallarines-rojos": { recetas: ["tallarin-rojo", "acomer-tallarines-rojos"], fuentes: ["archivo:Pinoy spaghetti and fried chicken.jpg", "buscar:tallarines rojos", "buscar:spaghetti tomato sauce chicken"] },
  "seco-de-carne": { recetas: ["seco-con-frejoles", "acomer-seco-de-carne-con-frejoles"], fuentes: ["buscar:seco de carne frejoles", "buscar:seco de res", "es:Seco (gastronomía)"] },
  "seco-de-pollo": { recetas: ["acomer-seco-de-pollo"], fuentes: ["buscar:seco de pollo"] },
  "estofado-de-pollo": { recetas: ["estofado-de-pollo"], fuentes: ["buscar:estofado de pollo"] },
  "estofado-de-carne": { recetas: ["acomer-estofado-de-carne"], fuentes: ["archivo:Plato de estofado de carne y patatas.jpg"] },
  "causa": { recetas: ["causa-limena", "acomer-causa-acebichada"], fuentes: ["es:Causa limeña", "en:Causa (food)"] },
  "sudado": { recetas: ["sudado-de-pescado", "acomer-sudado-de-pescado"], fuentes: ["buscar:sudado de pescado", "es:Sudado de pescado"] },
  "lentejas": { recetas: ["lentejas-con-arroz", "acomer-lentejas-guisadas"], fuentes: ["buscar:lentejas con arroz", "buscar:lentejas guisadas"] },
  "sandwich-pollo": { recetas: ["sandwich-de-pollo"], fuentes: ["buscar:sandwich de pollo", "buscar:chicken sandwich"] },
  "choclo-con-queso": { recetas: ["choclo-con-queso"], fuentes: ["archivo:Comida peruana.jpg"] },
  "ensalada-de-frutas": { recetas: ["ensalada-de-frutas"], fuentes: ["es:Ensalada de frutas", "buscar:fruit salad bowl"] },
  "arroz-tapado": { recetas: ["acomer-arroz-tapado"], fuentes: ["es:Arroz tapado", "buscar:arroz tapado"] },
  "tallarin-saltado": { recetas: ["acomer-tallarin-saltado-con-carne"], fuentes: ["es:Tallarín saltado", "buscar:tallarín saltado"] },
  "higado-encebollado": { recetas: ["acomer-higado-encebollado"], fuentes: ["buscar:hígado encebollado", "buscar:liver and onions"] },
  "pollo-mostaza": { recetas: ["acomer-pollo-a-la-mostaza"], fuentes: ["archivo:-2019-03-06 Creamy mustard chicken with broccoli.JPG", "directa:pollo-mostaza", "buscar:mustard chicken", "buscar:chicken mustard sauce"] },
  "sopa-garbanzos": { recetas: ["acomer-sopa-de-garbanzos-con-carne"], fuentes: ["buscar:chickpea soup", "buscar:sopa de garbanzos con carne"] },
  "chilcano": { recetas: ["acomer-chilcano-de-pescado"], fuentes: ["buscar:chilcano de pescado", "buscar:sopa de pescado Perú"] },
  "milanesa-pollo": { recetas: ["acomer-milanesa-de-pollo"], fuentes: ["buscar:milanesa de pollo", "es:Milanesa"] },
  "pollo-sillao": { recetas: ["acomer-pollo-al-sillao"], fuentes: ["archivo:Fried chicken thighs with rice.jpg", "buscar:pollo al sillao", "buscar:soy sauce chicken"] },
  "papa-a-la-huancaina": { recetas: ["acomer-papa-a-la-huancaina"], fuentes: ["archivo:Cuisine Perú Papa a la Huancaína.jpg", "es:Papa a la huancaína", "en:Papa a la Huancaína"] },
  "sancochado": { recetas: ["acomer-sancochado-limeno"], fuentes: ["es:Sancochado", "buscar:sancochado"] },
  "caldo-de-gallina": { recetas: ["acomer-caldo-de-gallina"], fuentes: ["es:Caldo de gallina", "buscar:caldo de gallina"] },
  "menestron": { recetas: ["acomer-menestron"], fuentes: ["buscar:menestrón peruano", "buscar:menestrón Perú", "es:Menestrón"] },
  "carapulcra": { recetas: ["acomer-carapulcra"], fuentes: ["es:Carapulcra", "en:Carapulcra"] },
  "locro-zapallo": { recetas: ["acomer-locro-de-zapallo"], fuentes: ["buscar:locro de zapallo", "es:Locro"] },
  "papa-rellena": { recetas: ["acomer-papa-rellena"], fuentes: ["es:Papa rellena", "en:Papa rellena"] },
  "tortilla-papas": { recetas: ["acomer-tortilla-de-papas"], fuentes: ["es:Tortilla de patatas"] },
  "chaufa": { recetas: ["acomer-arroz-chaufa-regional"], fuentes: ["buscar:arroz chaufa", "buscar:chaufa"] },
  "quinua-carretillera": { recetas: ["acomer-quinua-carretillera"], fuentes: ["buscar:quinua carretillera", "buscar:quinoa salad Peru"] },
  "panqueques": { recetas: ["acomer-panqueques"], fuentes: ["archivo:Pancake stack with honey.jpg"] },
  "tamales": { recetas: ["acomer-tamales-de-chancho"], fuentes: ["buscar:tamal peruano", "es:Tamal"] },
  "club-sandwich": { recetas: ["acomer-club-sandwich"], fuentes: ["es:Club sándwich", "en:Club sandwich"] },
};

// Fotos libres de fuera de Commons (Flickr, vía Openverse), elegidas a mano el
// 8 dic porque Commons no tenía una que fuera de verdad el plato.
const DIRECTAS = {
  "avena": { titulo: "TP148 'The daly (oat)meal'", miniatura: "https://live.staticflickr.com/7072/7046817725_aa3c7150f7_b.jpg",
    pagina: "https://www.flickr.com/photos/56380734@N05/7046817725", autor: "Jens Rost", licencia: "CC BY-SA 2.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/2.0/", mime: "image/jpeg", ancho: 1024, alto: 768 },
  "pollo-mostaza": { titulo: "Pollo a la mostaza", miniatura: "https://live.staticflickr.com/2372/1527448636_0d99a34107_b.jpg",
    pagina: "https://www.flickr.com/photos/8104466@N08/1527448636", autor: "javYliz", licencia: "CC BY-SA 2.0",
    licenciaUrl: "https://creativecommons.org/licenses/by-sa/2.0/", mime: "image/jpeg", ancho: 768, alto: 1024 },
};

const LIBRE = /^(cc[ -]?by(-sa)?([ -][0-9.]+)?|cc0|public domain|pd\b|dominio público)/i;
const NO_LIBRE = /\b(nc|nd)\b|non-?commercial|no derivatives|fair use/i;

async function json(url) {
  for (let intento = 0; intento < 4; intento++) {
    const r = await fetch(url, { headers: { "User-Agent": UA } });
    if (r.ok) return r.json();
    await new Promise((s) => setTimeout(s, 1500 * (intento + 1)));
  }
  throw new Error(`No contestó: ${url}`);
}

const api = (base, params) =>
  json(`${base}?${new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...params })}`);
const commons = (p) => api("https://commons.wikimedia.org/w/api.php", p);

const sinHtml = (s = "") =>
  s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();

async function datosDe(titulos) {
  if (!titulos.length) return [];
  const r = await commons({
    action: "query",
    titles: titulos.join("|"),
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: String(ANCHO),
    iiextmetadatafilter: "Artist|Credit|LicenseShortName|LicenseUrl|AttributionRequired|UsageTerms",
  });
  const paginas = r.query?.pages ?? [];
  // el orden pedido manda (el buscador ya ordena por relevancia)
  return titulos
    .map((t) => paginas.find((p) => p.title === t || p.title === t.replace(/_/g, " ")))
    .filter((p) => p?.imageinfo?.[0])
    .map((p) => {
      const ii = p.imageinfo[0];
      const m = ii.extmetadata ?? {};
      return {
        titulo: p.title,
        ancho: ii.width,
        alto: ii.height,
        mime: ii.mime,
        miniatura: ii.thumburl,
        pagina: ii.descriptionurl,
        autor: sinHtml(m.Artist?.value) || sinHtml(m.Credit?.value) || "Autor desconocido",
        licencia: sinHtml(m.LicenseShortName?.value),
        licenciaUrl: m.LicenseUrl?.value ?? null,
      };
    });
}

const esLibre = (f) => LIBRE.test(f.licencia) && !NO_LIBRE.test(f.licencia);
const sirve = (f) => /jpeg|png|webp/.test(f.mime) && f.ancho >= 600 && f.alto >= 400 && esLibre(f);

async function candidatosDe(fuente) {
  const [tipo, ...resto] = fuente.split(":");
  const valor = resto.join(":");
  if (tipo === "archivo") return datosDe([`File:${valor}`]);
  if (tipo === "directa") return DIRECTAS[valor] ? [DIRECTAS[valor]] : [];
  if (tipo === "es" || tipo === "en") {
    const r = await api(`https://${tipo}.wikipedia.org/w/api.php`, {
      action: "query", titles: valor, redirects: "1", prop: "pageimages", piprop: "name",
    });
    const nombre = r.query?.pages?.[0]?.pageimage;
    return nombre ? datosDe([`File:${nombre}`]) : [];
  }
  if (tipo === "buscar") {
    const r = await commons({
      action: "query", list: "search", srsearch: `${valor} filetype:bitmap`, srnamespace: "6", srlimit: "12",
    });
    return datosDe((r.query?.search ?? []).map((s) => s.title));
  }
  throw new Error(`Fuente desconocida: ${fuente}`);
}

const soloEstos = process.argv.slice(2);
const destino = "data/fotos-platos.json";
let previas = {};
try { previas = JSON.parse(await readFile(destino, "utf8")).platos ?? {}; } catch {}
const platos = { ...previas };
const informe = {};
await mkdir("public/platos", { recursive: true });

for (const [clave, plato] of Object.entries(PLATOS)) {
  if (soloEstos.length && !soloEstos.includes(clave)) continue;
  if (previas[clave]?.propia) { console.log(`· ${clave}: foto propia, no se toca`); continue; }
  const vistos = [];
  let elegida = null;
  for (const fuente of plato.fuentes) {
    let c = [];
    try { c = await candidatosDe(fuente); } catch (e) { vistos.push({ fuente, error: String(e) }); continue; }
    for (const f of c) vistos.push({ fuente, titulo: f.titulo, licencia: f.licencia, ancho: f.ancho, sirve: sirve(f) });
    elegida = c.find(sirve) ?? null;
    if (elegida) break;
  }
  informe[clave] = vistos;
  if (!elegida) { console.log(`✗ ${clave}: sin foto libre`); delete platos[clave]; continue; }
  const r = await fetch(elegida.miniatura, { headers: { "User-Agent": UA } });
  if (!r.ok) { console.log(`✗ ${clave}: no bajó (${r.status})`); continue; }
  await writeFile(`public/platos/${clave}.jpg`, Buffer.from(await r.arrayBuffer()));
  platos[clave] = {
    recetas: plato.recetas,
    foto: `/platos/${clave}.jpg`,
    autor: elegida.autor,
    licencia: elegida.licencia,
    licenciaUrl: elegida.licenciaUrl,
    pagina: elegida.pagina,
  };
  console.log(`✓ ${clave}: ${elegida.titulo} · ${elegida.autor} · ${elegida.licencia}`);
  await new Promise((s) => setTimeout(s, 400));
}

await writeFile(
  destino,
  JSON.stringify(
    {
      _nota: "Fotos con licencia libre de Wikimedia Commons y Flickr (scripts/fotos-platos.mjs), con autor y licencia bajo cada foto. Las marcadas «propia» son de Listaza: el script no las toca y no llevan crédito.",
      platos: Object.fromEntries(Object.entries(platos).sort()),
    },
    null,
    2,
  ) + "\n",
);
await mkdir("fotos-informe", { recursive: true });
await writeFile("fotos-informe/candidatos.json", JSON.stringify(informe, null, 2) + "\n");
