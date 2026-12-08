// TEMPORAL (se borra antes del PR; Fiore lo aprobó el 8 dic): baja miniaturas de
// fotos candidatas con licencia libre (Commons + Openverse, sin NC/ND) para
// elegirlas a mano. Commons no se alcanza desde la nube.
import { mkdir, writeFile } from "node:fs/promises";
const UA = "Listaza/1.0 (https://listaza.netlify.app; fotos de recetas)";
const BUSCAR = {
  "choclo-con-queso": ["choclo con queso", "choclo queso fresco", "choclo peruano", "peruvian corn cheese"],
  "pollo-mostaza": ["pollo a la mostaza", "chicken mustard sauce", "dijon chicken"],
  "pollo-sillao": ["pollo al sillao", "pollo sillao", "soy sauce chicken rice", "teriyaki chicken thighs"],
  "papa-a-la-huancaina": ["papa a la huancaína", "papas a la huancaína", "huancaina"],
  "pan-palta-huevo": ["pan con palta", "avocado toast egg", "avocado egg toast"],
  "avena": ["avena con leche", "oatmeal milk cinnamon", "porridge cinnamon"],
  "tallarines-rojos": ["tallarines rojos", "spaghetti tomato sauce chicken", "spaghetti pomodoro"],
  "pollo-a-la-olla": ["pollo a la olla", "chicken stew potatoes carrots", "braised chicken vegetables"],
  "ajiaco-de-papa": ["ajiaco de papa", "ajiaco peruano", "potato stew aji"],
};
const NO = /\b(nc|nd)\b|non-?commercial|no derivatives|fair use/i;
const sinHtml = (s = "") => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
async function json(url) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: { "User-Agent": UA } }); if (r.ok) return r.json(); } catch {}
    await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
  }
  return {};
}
const commons = (p) => json(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...p })}`);
async function deCommons(q) {
  const r = await commons({ action: "query", generator: "search", gsrsearch: `${q} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "10",
    prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiurlwidth: "320",
    iiextmetadatafilter: "Artist|Credit|LicenseShortName|LicenseUrl" });
  return (r.query?.pages ?? []).filter((p) => p.imageinfo?.[0]).map((p) => {
    const ii = p.imageinfo[0], m = ii.extmetadata ?? {};
    return { fuente: "commons", titulo: p.title, pagina: ii.descriptionurl, mini: ii.thumburl, ancho: ii.width, alto: ii.height,
      autor: sinHtml(m.Artist?.value) || sinHtml(m.Credit?.value), licencia: sinHtml(m.LicenseShortName?.value), licenciaUrl: m.LicenseUrl?.value ?? null };
  });
}
async function deOpenverse(q) {
  const r = await json(`https://api.openverse.org/v1/images/?${new URLSearchParams({ q, license: "by,by-sa,cc0,pdm", page_size: "10", mature: "false" })}`);
  return (r.results ?? []).map((x) => ({ fuente: x.source, titulo: x.title, pagina: x.foreign_landing_url, mini: x.thumbnail, original: x.url,
    ancho: x.width, alto: x.height, autor: x.creator, licencia: `CC ${x.license} ${x.license_version ?? ""}`.trim(), licenciaUrl: x.license_url }));
}
const libre = (l = "") => /^(cc|public domain|pd)/i.test(l) && !NO.test(l);
const todo = {};
for (const [plato, qs] of Object.entries(BUSCAR)) {
  const vistos = new Map();
  for (const q of qs) {
    for (const f of [...(await deCommons(q)), ...(await deOpenverse(q))]) {
      if (!f.mini || vistos.has(f.pagina) || !libre(f.licencia)) continue;
      if (f.ancho && f.ancho < 600) continue;
      vistos.set(f.pagina, { ...f, q });
    }
    await new Promise((s) => setTimeout(s, 300));
  }
  const lista = [...vistos.values()].slice(0, 30);
  await mkdir(`fotos-candidatos/${plato}`, { recursive: true });
  let n = 0;
  for (const f of lista) {
    try {
      const r = await fetch(f.mini, { headers: { "User-Agent": UA } });
      if (!r.ok) continue;
      f.archivo = `${String(++n).padStart(2, "0")}.jpg`;
      await writeFile(`fotos-candidatos/${plato}/${f.archivo}`, Buffer.from(await r.arrayBuffer()));
    } catch {}
  }
  todo[plato] = lista.filter((f) => f.archivo);
  console.log(plato, todo[plato].length);
}
await writeFile("fotos-candidatos/candidatos.json", JSON.stringify(todo, null, 2) + "\n");
