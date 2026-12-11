// Recorrido en navegador (revisión de navegación, 2026-12-03).
//
// Los evals J prueban la REGLA de navegación sin navegador (lib/navegacion.ts).
// Este recorrido prueba que la app real la cumple: abre Listaza en un Chromium
// a 375×812 y a 1280×800, hace lo que haría una familia y en cada paso revisa:
//   - que «atrás» deshace un paso y no saca de la app,
//   - que ninguna pantalla que no sea Mi lista pide tienda,
//   - que nada se sale del ancho y no hay errores de JavaScript.
// Cero IA, cero red: necesita la app corriendo con CATALOG_PROVIDER=fake.
//
//   CATALOG_PROVIDER=fake npm run build && CATALOG_PROVIDER=fake npx next start -p 3100 &
//   SUPERCARRITO_URL=http://localhost:3100 npm run recorrido
//
// Playwright no es dependencia del producto: el CI lo instala solo para esto.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("Falta Playwright: npm i --no-save playwright && npx playwright install chromium");
  process.exit(2);
}

const BASE = (process.env.SUPERCARRITO_URL || "http://localhost:3100").replace(/\/$/, "");
const TAMANOS = { celular: { width: 375, height: 812 }, escritorio: { width: 1280, height: 800 } };
const LISTA = Buffer.from(
  JSON.stringify({ n: "Lista de mamá", l: [["leche", 2, "un"], ["pan"], ["huevos", 1, "kg"]] })
).toString("base64url");

const fallos = [];
let pasos = 0;

async function abrir(browser, vp, ruta = "/") {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  // Solo la app: lo de afuera (fuentes, supermercados) no se toca.
  await ctx.route("**/*", (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  await page.goto(BASE + ruta);
  await page.waitForTimeout(1200);
  return { ctx, page, errores };
}

const titulos = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("h1,h2,[role=dialog]")]
      .filter((x) => x.getBoundingClientRect().height > 0)
      .map((x) => (x.getAttribute("aria-label") || x.innerText).trim().split("\n")[0])
  );

async function revisar(t, tamano, nombre, cond, detalle) {
  pasos++;
  if (!(await cond)) fallos.push(`[${tamano}] ${t} → ${nombre}${detalle ? `: ${await detalle()}` : ""}`);
}

async function sano(t, tamano, s) {
  const { ancho, vw } = await s.page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, vw: innerWidth }));
  await revisar(t, tamano, `se sale del ancho (${ancho} px en ${vw})`, ancho <= vw + 1);
  await revisar(t, tamano, `error de JavaScript: ${s.errores.join(" | ")}`, s.errores.length === 0);
}

const toca = async (page, nombre, i = 0) => {
  await page.getByRole("button", { name: nombre }).nth(i).click({ timeout: 5000 });
  await page.waitForTimeout(700);
};
const atras = async (page) => {
  await page.goBack({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(700);
};
const enApp = (page) => page.url().startsWith(BASE);
const ve = async (page, re) => (await titulos(page)).some((x) => re.test(x));

async function hastaMiLista(page) {
  await page.locator("textarea").first().fill("pollo, arroz, 2 leche");
  await toca(page, /Armar mi carrito/);
  const sel = page.locator("select").first();
  const v = await sel.evaluate((s) => [...s.options].find((o) => /Miraflores/.test(o.text))?.value);
  await sel.selectOption(v);
  await page.waitForTimeout(300);
  // Sin fila de supermercados (2026-12-03): la tienda es la que despacha a la
  // dirección, y preguntarlo a las cadenas puede tardar unos segundos.
  // Primero el supermercado, que lo elige la familia (PO, 2026-12-05).
  await page.getByRole("radio", { name: "Wong", exact: true }).click({ timeout: 25000 });
  await page.getByRole("button", { name: /Ver mi lista/ }).click({ timeout: 25000 });
  await page.waitForTimeout(700);
  await page.waitForTimeout(2000);
}

async function recorrido(browser, tamano) {
  const vp = TAMANOS[tamano];
  const lista = (p) => titulos(p).then((h) => h.join(" / "));

  // 1. Inicio → pregunta de tienda → atrás: vuelve al inicio, sigue en la app.
  {
    const t = "inicio → tienda → atrás";
    const s = await abrir(browser, vp);
    await s.page.locator("textarea").first().fill("pollo");
    await toca(s.page, /Armar mi carrito/);
    await revisar(t, tamano, "no llegó a la pregunta de la tienda", ve(s.page, /A dónde te llevan/), () => lista(s.page));
    await atras(s.page);
    await revisar(t, tamano, "«atrás» sacó de Listaza", enApp(s.page));
    await revisar(t, tamano, "«atrás» no volvió al inicio", ve(s.page, /Pásame/), () => lista(s.page));
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 1b. «Entrar» del toldo del inicio abre la hoja de entrar (estaba tapado por el toldo).
  {
    const t = "inicio → Entrar del toldo";
    const s = await abrir(browser, vp);
    const boton = s.page.locator("header.sc-k-toldo").getByRole("button", { name: "Entrar" });
    if (await boton.count()) {
      const abrio = await boton
        .first()
        .click({ timeout: 3000 })
        .then(async () => {
          await s.page.waitForTimeout(600);
          return ve(s.page, /cuenta|aparatos|Entrar a Listaza/i);
        })
        .catch(() => false);
      await revisar(t, tamano, "«Entrar» del toldo no abre la hoja de entrar", abrio, () => lista(s.page));
    }
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 2. Mi lista → hoja de elegir → atrás cierra la hoja; Revisar y pedir → atrás vuelve a Mi lista.
  {
    const t = "Mi lista → elegir → revisar";
    const s = await abrir(browser, vp);
    await hastaMiLista(s.page);
    await revisar(t, tamano, "no llegó a Mi lista", ve(s.page, /Tu lista/), () => lista(s.page));
    await toca(s.page, /Elegir (los \d+ que faltan|el que falta)/);
    await revisar(t, tamano, "no se abrió la hoja de elegir", ve(s.page, /¿Cuál/), () => lista(s.page));
    await atras(s.page);
    await revisar(t, tamano, "«atrás» en la hoja sacó de Listaza", enApp(s.page));
    await revisar(t, tamano, "«atrás» no cerró la hoja", ve(s.page, /¿Cuál/).then((x) => !x), () => lista(s.page));
    await revisar(t, tamano, "«atrás» en la hoja no dejó en Mi lista", ve(s.page, /Tu lista/), () => lista(s.page));
    // Elegir todo (la primera opción de cada tarjeta) y pasar a revisar.
    await toca(s.page, /Elegir (los \d+ que faltan|el que falta)/);
    for (let k = 0; k < 5; k++) {
      const op = s.page.locator("[role=dialog] button", { hasText: "S/" }).first();
      if (!(await op.count())) break;
      await op.click();
      await s.page.waitForTimeout(700);
      // Al peso, la cantidad se pide en la misma hoja (PO, 2026-12-05).
      const peso = s.page.locator("[role=dialog] button", { hasText: /^\s*[\d,]+\s*(g|kg)?\s*$/ }).first();
      if (await s.page.locator("[role=dialog]", { hasText: /¿Cuánto/ }).count() && (await peso.count())) {
        await peso.click();
        await s.page.waitForTimeout(700);
      }
    }
    if (tamano === "escritorio") {
      // En la computadora no hay paso aparte: «Dónde te conviene» está al lado de la lista.
      await s.page.waitForTimeout(2500);
      await revisar(t, tamano, "«Dónde te conviene» no está al lado de Mi lista", ve(s.page, /Dónde te conviene/), () => lista(s.page));
      await revisar(t, tamano, "sigue el botón «Revisar y pedir» en la computadora", s.page.getByRole("button", { name: /Revisar y pedir/ }).count().then((n) => n === 0));
      await sano(t, tamano, s);
    } else {
      await toca(s.page, /Revisar y pedir/);
      await revisar(t, tamano, "no llegó a Revisar y pedir", ve(s.page, /Revisar y pedir/), () => lista(s.page));
      await sano(t, tamano, s);
      await atras(s.page);
      await revisar(t, tamano, "«atrás» en Revisar y pedir sacó de Listaza", enApp(s.page));
      await revisar(t, tamano, "«atrás» en Revisar y pedir no volvió a Mi lista", ve(s.page, /Tu lista/), () => lista(s.page));
      await toca(s.page, /Revisar y pedir/);
    }
    // Pedir, y ver la compra en Mis compras.
    await s.page.getByRole("link", { name: /Abrir mi carrito/ }).click({ timeout: 5000 }).catch(() => {});
    await s.page.waitForTimeout(1200);
    for (const p of s.ctx.pages()) if (p !== s.page) await p.close();
    // El carrito se puede compartir y guardar desde la pantalla final (PO, 2026-12-10).
    await revisar(t, tamano, "la pantalla final no ofrece «Compartir carrito»", s.page.getByRole("button", { name: "Compartir carrito" }).count().then((n) => n === 1));
    await toca(s.page, "Guardar lista");
    await s.page.locator("[role=dialog] input").fill("Compra del recorrido");
    await s.page.locator("[role=dialog]").getByRole("button", { name: "Guardar" }).click({ timeout: 5000 });
    await s.page.waitForTimeout(700);
    await revisar(t, tamano, "guardar el carrito no lo marca como guardado", s.page.getByRole("button", { name: /Guardado como lista «Compra del recorrido»/ }).count().then((n) => n === 1));
    // La pantalla final es un final, no un paso (PO, 2026-12-11): sin flecha,
    // con el logo y la barra.
    await revisar(t, tamano, "la pantalla final todavía tiene la flecha «Volver»", s.page.getByRole("button", { name: "Volver", exact: true }).count().then((n) => n === 0));
    await revisar(t, tamano, "la pantalla final no tiene el logo que lleva al inicio", s.page.getByRole("button", { name: "Ir al inicio" }).count().then((n) => n === 1));
    await revisar(t, tamano, "la pantalla final no tiene la barra", s.page.locator("nav[aria-label=Listaza]").count().then((n) => n === 1));
    await toca(s.page, /Volver a mi lista/);
    await toca(s.page, /^Compras/);
    const anidados = await s.page.evaluate(() => document.querySelectorAll("button button, a button button").length);
    await revisar(t, tamano, `hay ${anidados} botones dentro de otro botón en Mis compras`, anidados === 0);
    await revisar(t, tamano, "el carrito guardado no aparece en Compras", s.page.getByText("Compra del recorrido").count().then((n) => n > 0));
    await s.page.getByRole("button", { name: /^Hoy/ }).first().click({ timeout: 5000 });
    await s.page.waitForTimeout(700);
    await revisar(t, tamano, "la compra no ofrece «Repetir este carrito»", s.page.getByRole("button", { name: /^Repetir est[ea] (compra|carrito)$/ }).count().then((n) => n === 1));
    await atras(s.page);
    await revisar(t, tamano, "«atrás» en la compra no volvió a Mis compras", ve(s.page, /Tus compras/), () => lista(s.page));
    await atras(s.page);
    await revisar(t, tamano, "«atrás» en Mis compras no volvió a Mi lista", ve(s.page, /lista/i), () => lista(s.page));
    await revisar(t, tamano, "se salió de Listaza antes del inicio", enApp(s.page));
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 3. Sin tienda: Compras y Semana no piden tienda, y volver lleva al inicio (no a la pregunta).
  // Compras también es pestaña sin flecha (2026-12-05): las dos se dejan con «atrás».
  for (const lugar of ["Compras", "Semana"]) {
    const t = `sin tienda: inicio → ${lugar} → volver`;
    const s = await abrir(browser, vp);
    await toca(s.page, new RegExp(`^${lugar}`));
    await revisar(t, tamano, `${lugar} pidió la tienda`, ve(s.page, /A dónde te llevan/).then((x) => !x), () => lista(s.page));
    // Semana, Recetas y Compras son pestañas, sin X ni flecha: se sale con «atrás».
    await atras(s.page);
    await revisar(t, tamano, "volver dejó en la pregunta de la tienda", ve(s.page, /A dónde te llevan/).then((x) => !x), () => lista(s.page));
    await revisar(t, tamano, "volver no llevó al inicio", ve(s.page, /Pásame/), () => lista(s.page));
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 4. Una lista que te pasan: se ve antes de pedir la tienda.
  {
    const t = "enlace compartido";
    const s = await abrir(browser, vp, `/?lista=${LISTA}`);
    await revisar(t, tamano, "no se ve la lista que te pasaron", s.page.getByText("Te pasaron «Lista de mamá»").count().then((n) => n > 0), () => lista(s.page));
    // «Elegir tu tienda de la lista»: volver se ve sin bajar.
    await s.page.getByRole("button", { name: "Elegir tu tienda de la lista" }).click({ timeout: 5000 });
    await s.page.waitForTimeout(500);
    const volverVisible = await s.page
      .getByRole("button", { name: /Volver a elegir por distrito/ })
      .evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight)
      .catch(() => false);
    await revisar(t, tamano, "«Volver» no se ve sin bajar en la lista de tiendas", volverVisible);
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 5. Quien vuelve con su lista ve su portada, no el inicio largo, y el
  //    inicio sigue a un toque (mapa del viaje, W3, 2026-12-04).
  {
    const t = "regreso con lista";
    const s = await abrir(browser, vp);
    await hastaMiLista(s.page);
    await s.page.goto(BASE);
    await s.page.waitForTimeout(1500);
    await revisar(t, tamano, "al volver con lista no se ve «Hola de nuevo»", ve(s.page, /Hola de nuevo/), () => lista(s.page));
    // Con una lista a medias no se ofrece «Empezar una lista nueva»: ya está
    // «Seguir con mi lista» (PO, 2026-12-11).
    await revisar(t, tamano, "con lista a medias sigue «Empezar una lista nueva»", s.page.getByRole("button", { name: /Empezar una lista nueva/ }).count().then((n) => n === 0));
    await toca(s.page, /Seguir con mi lista/);
    await revisar(t, tamano, "«Seguir con mi lista» no lleva a Mi lista", ve(s.page, /Tu lista/), () => lista(s.page));
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 5b. El logo lleva al inicio desde cualquier pantalla de la barra, y la
  //     lista sigue en Mi lista (revisión de navegación, PO 2026-12-11).
  {
    const t = "logo → inicio";
    const s = await abrir(browser, vp);
    await hastaMiLista(s.page);
    for (const lugar of ["Compras", "Semana", "Recetas", "Mi lista"]) {
      await toca(s.page, new RegExp(`^${lugar}`));
      // Semana y Recetas se abren encima de Mi lista: su logo es el último.
      const logo = s.page.getByRole("button", { name: "Ir al inicio" }).last();
      await revisar(t, tamano, `${lugar} no tiene el logo que lleva al inicio`, logo.isVisible());
      if (!(await logo.count())) continue;
      await logo.click({ timeout: 5000 });
      await s.page.waitForTimeout(700);
      await revisar(t, tamano, `el logo en ${lugar} no llevó a «Hola de nuevo»`, ve(s.page, /Hola de nuevo/), () => lista(s.page));
      await revisar(t, tamano, `el logo en ${lugar} sacó de Listaza`, enApp(s.page));
    }
    await toca(s.page, /Seguir con mi lista/);
    await revisar(t, tamano, "después del logo la lista ya no estaba", s.page.getByText(/pollo/i).count().then((n) => n > 0), () => lista(s.page));
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 6. La Lista de la casa (necesita NEXT_PUBLIC_LISTA_CASA=muestra): crearla
  // sin cuenta ni tienda, anotar, marcar comprado; «atrás» vuelve a Compras; y
  // quien abre el enlace entra con una pregunta y ve lo anotado.
  {
    const t = "Lista de la casa";
    const s = await abrir(browser, vp);
    await toca(s.page, /^Compras/);
    if ((await s.page.getByRole("button", { name: "Crear la de mi casa" }).count()) === 0) {
      console.log(`[${tamano}] Lista de la casa apagada: falta NEXT_PUBLIC_LISTA_CASA=muestra. Se salta.`);
      await s.ctx.close();
      return;
    }
    await toca(s.page, "Crear la de mi casa");
    await s.page.getByPlaceholder("Tu nombre").fill("Fiore");
    await toca(s.page, "Copiar el enlace");
    await revisar(t, tamano, "crear no abrió la lista", ve(s.page, /Lista de la casa/), () => lista(s.page));
    await revisar(t, tamano, "la hoja de invitar quedó abierta sobre la lista", ve(s.page, /Lista de la casa|Invita a tu casa/).then(async () => (await s.page.locator("[role=dialog]").count()) === 0));
    for (const x of ["Leche", "Pan", "leche"]) {
      await s.page.getByLabel("Anota algo que falta").fill(x);
      await s.page.getByLabel("Anota algo que falta").press("Enter");
      await s.page.waitForTimeout(200);
    }
    const filas = await s.page.getByRole("button", { name: /: marcar como comprado$/ }).count();
    await revisar(t, tamano, `«leche» repetida no debía duplicarse (hay ${filas} por comprar)`, filas === 2);
    await toca(s.page, /^Pan: marcar como comprado/);
    await revisar(t, tamano, "marcar no pasó a «Ya comprado»", s.page.getByText("Ya comprado").count().then((n) => n > 0));
    await sano(t, tamano, s);
    const muestra = await s.page.evaluate(() => localStorage.getItem("listaza.casa.muestra.v1"));
    const clave = await s.page.evaluate(() => JSON.parse(localStorage.getItem("listaza.casa.lista.v1") || "{}").clave);
    await atras(s.page);
    await revisar(t, tamano, "«atrás» en la lista no volvió a Mis compras", ve(s.page, /Tus compras/), () => lista(s.page));
    await revisar(t, tamano, "«atrás» sacó de Listaza", enApp(s.page));
    await s.ctx.close();

    // Otro celular abre el enlace (la muestra vive en el navegador: se copia).
    const ctx = await browser.newContext({ viewport: vp });
    await ctx.addInitScript((m) => {
      try {
        if (!sessionStorage.getItem("sembrada")) {
          localStorage.setItem("listaza.casa.muestra.v1", m);
          sessionStorage.setItem("sembrada", "1");
        }
      } catch {}
    }, muestra);
    await ctx.route("**/*", (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
    const page = await ctx.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    await page.goto(`${BASE}/?casa=${clave}`);
    await page.waitForTimeout(1200);
    await revisar(t, tamano, "el enlace no invita a la lista", ve(page, /te invitó a la Lista de la casa/), () => lista(page));
    await page.getByPlaceholder("Tu nombre").fill("Wenz");
    await toca(page, "Entrar a la lista");
    await revisar(t, tamano, "entrar pidió la tienda", ve(page, /A dónde te llevan/).then((x) => !x), () => lista(page));
    await revisar(t, tamano, "quien entra no ve lo anotado", page.getByText("Leche").count().then((n) => n > 0));
    await sano(t, tamano, { page, errores });
    await ctx.close();

    // 7. Una lista, una puerta (W5): lo que la casa anotó y no está en Mi lista
    // se ve en Mi lista y se trae con un toque; lo que ya está no se repite.
    {
      const t = "la casa anotó → Mi lista";
      const s = await abrir(browser, vp);
      await hastaMiLista(s.page);
      await toca(s.page, /^Compras/);
      await toca(s.page, "Crear la de mi casa");
      await s.page.getByPlaceholder("Tu nombre").fill("Fiore");
      await toca(s.page, "Copiar el enlace");
      for (const x of ["Pan", "leche"]) {
        await s.page.getByLabel("Anota algo que falta").fill(x);
        await s.page.getByLabel("Anota algo que falta").press("Enter");
        await s.page.waitForTimeout(200);
      }
      await atras(s.page);
      await toca(s.page, /^Mi lista/);
      await revisar(t, tamano, "Mi lista no avisa lo que anotó la casa", s.page.getByText("La casa anotó 1 cosa").count().then((n) => n > 0));
      await toca(s.page, "Traer");
      await s.page.waitForTimeout(1500);
      await revisar(t, tamano, "«Traer» no pasó el pan a Mi lista", s.page.getByText("La casa anotó").count().then((n) => n === 0));
      await sano(t, tamano, s);
      await s.ctx.close();
    }
  }
}

const browser = await chromium.launch();
try {
  for (const tamano of Object.keys(TAMANOS)) {
    try {
      await recorrido(browser, tamano);
    } catch (e) {
      fallos.push(`[${tamano}] el recorrido se cortó: ${String(e.message).split("\n").slice(0,2).join(" ")}`);
    }
  }
} finally {
  await browser.close();
}

console.log(`\nRecorrido en navegador: ${pasos - fallos.length}/${pasos} controles bien`);
for (const f of fallos) console.log("  ✗ " + f);
process.exit(fallos.length ? 1 : 0);
