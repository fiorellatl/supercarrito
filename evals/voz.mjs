// Voz en navegador (2026-12-03): dictar a Mi lista y buscar recetas hablando.
//
// El micrófono no se puede usar en un navegador de prueba, así que se reemplaza
// `SpeechRecognition` por uno simulado que «oye» la frase que le damos. Lo que
// se prueba es todo lo demás: los estados en pantalla (escuchando, permiso
// negado, navegador sin voz), la vista previa editable, que nada entre a la
// lista sin «Agregar», que «atrás» cierre la hoja, y la búsqueda de recetas.
// Lo que NO prueba: la calidad del reconocimiento de cada navegador.
//
//   CATALOG_PROVIDER=fake npm run build && CATALOG_PROVIDER=fake npx next start -p 3100 &
//   SUPERCARRITO_URL=http://localhost:3100 npm run recorrido:voz
//   CAPTURAS=carpeta npm run recorrido:voz     (guarda capturas a 375 px)

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("Falta Playwright: npm i --no-save playwright && npx playwright install chromium");
  process.exit(2);
}

const BASE = (process.env.SUPERCARRITO_URL || "http://localhost:3100").replace(/\/$/, "");
const CAPTURAS = process.env.CAPTURAS;
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const TAMANOS = { celular: { width: 375, height: 812 }, escritorio: { width: 1280, height: 800 } };

const fallos = [];
let pasos = 0;

// El micrófono simulado. `modo`: ok | denegado | silencio | sinvoz.
function microfono({ modo, frases }) {
  if (modo === "sinvoz") {
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
    return;
  }
  let turno = 0;
  class Falso {
    constructor() {
      this.continuous = false;
      this.interimResults = false;
      window.__escuchas = (window.__escuchas || 0) + 1;
    }
    start() {
      const frase = frases[Math.min(turno++, frases.length - 1)];
      this._vivo = true;
      if (modo === "denegado") {
        setTimeout(() => { this.onerror?.({ error: "not-allowed" }); this.onend?.(); }, 150);
        return;
      }
      if (modo === "silencio") {
        setTimeout(() => { this.onerror?.({ error: "no-speech" }); this.onend?.(); }, 300);
        return;
      }
      const mitad = frase.split(" ").slice(0, 3).join(" ");
      setTimeout(() => this._vivo && this.onresult?.({ results: [{ isFinal: false, 0: { transcript: mitad } }] }), 250);
      setTimeout(() => this._vivo && this.onresult?.({ results: [{ isFinal: true, 0: { transcript: frase } }] }), 600);
      if (!this.continuous) setTimeout(() => this._vivo && this.stop(), 900);
    }
    stop() {
      if (!this._vivo) return;
      this._vivo = false;
      setTimeout(() => this.onend?.(), 50);
    }
    abort() {
      this._vivo = false;
      setTimeout(() => { this.onerror?.({ error: "aborted" }); this.onend?.(); }, 10);
    }
  }
  window.webkitSpeechRecognition = Falso;
  window.SpeechRecognition = Falso;
}

async function abrir(browser, vp, mic) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: CAPTURAS ? 2 : 1 });
  await ctx.addInitScript(microfono, mic);
  const page = await ctx.newPage();
  const errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  await ctx.route("**/*", (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  await page.goto(BASE + "/");
  await page.waitForTimeout(1200);
  return { ctx, page, errores };
}

async function revisar(t, tamano, nombre, cond, detalle) {
  pasos++;
  let ok = false;
  try {
    ok = await cond;
  } catch {
    ok = false;
  }
  if (!ok) fallos.push(`[${tamano}] ${t} → ${nombre}${detalle ? `: ${await detalle()}` : ""}`);
}

async function sano(t, tamano, s) {
  const { ancho, vw } = await s.page.evaluate(() => ({ ancho: document.documentElement.scrollWidth, vw: innerWidth }));
  await revisar(t, tamano, `se sale del ancho (${ancho} px en ${vw})`, ancho <= vw + 1);
  // Las hojas son fijas: su desborde no agranda la página, hay que medirlo.
  const fuera = await s.page.evaluate(() =>
    [...document.querySelectorAll("[role=dialog] *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length
  );
  await revisar(t, tamano, `${fuera} elementos de la hoja se salen del ancho`, fuera === 0);
  await revisar(t, tamano, `error de JavaScript: ${s.errores.join(" | ")}`, s.errores.length === 0);
}

const toca = async (page, nombre, i = 0) => {
  await page.getByRole("button", { name: nombre }).nth(i).click({ timeout: 5000 });
  await page.waitForTimeout(500);
};
const hay = (page, texto) => page.getByText(texto).first().isVisible().catch(() => false);
const foto = async (page, tamano, nombre) => {
  if (CAPTURAS && tamano === "celular") await page.screenshot({ path: `${CAPTURAS}/${nombre}.png` });
};

async function hastaMiLista(page, texto = "pollo, arroz, 2 leche") {
  await page.locator("textarea").first().fill(texto);
  await toca(page, /Armar mi carrito/);
  const sel = page.locator("select").first();
  const v = await sel.evaluate((s) => [...s.options].find((o) => /Miraflores/.test(o.text))?.value);
  await sel.selectOption(v);
  await page.waitForTimeout(300);
  // La tienda es la que despacha a la dirección (igual que evals/recorrido.mjs).
  // Primero el supermercado, que lo elige la familia (PO, 2026-12-05).
  await page.getByRole("radio", { name: "Wong", exact: true }).click({ timeout: 25000 });
  await page.getByRole("button", { name: /Ver mi lista/ }).click({ timeout: 25000 });
  await page.waitForTimeout(2000);
}

const textosDeLista = (page) =>
  page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k) || "";
      if (/"lineas"/.test(v)) {
        try {
          return JSON.parse(v).lineas.map((l) => l.texto);
        } catch {}
      }
    }
    return [];
  });

async function voz(browser, tamano) {
  const vp = TAMANOS[tamano];

  // 0. En el inicio: lo dictado se escribe en la caja, ya ordenado, y se corrige ahí.
  {
    const t = "dictar en el inicio";
    const s = await abrir(browser, vp, { modo: "ok", frases: ["agrega dos kilos de papa, un litro de leche, seis huevos y detergente"] });
    await s.page.locator("textarea").first().fill("pan");
    await toca(s.page, /Dictar tu lista/);
    await revisar(t, tamano, "no dice que está escuchando", hay(s.page, "Te escucho…"));
    await s.page.waitForTimeout(700);
    await foto(s.page, tamano, "0-inicio-escuchando");
    await toca(s.page, /^Listo$/);
    const v = await s.page.locator("textarea").first().inputValue();
    await revisar(t, tamano, `la caja quedó «${v}»`, Promise.resolve(v === "pan, 2 kg de papa, 1 l de leche, 6 huevos, detergente"));
    await foto(s.page, tamano, "0-inicio-dictado");
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 1. Dictar a Mi lista: escuchar → Listo → vista previa → Cancelar no cambia nada → Agregar sí.
  {
    const t = "dictar a Mi lista";
    const s = await abrir(browser, vp, { modo: "ok", frases: ["agrega dos kilos de papa, un litro de leche, seis huevos y detergente"] });
    await hastaMiLista(s.page);
    const antes = await textosDeLista(s.page);
    await toca(s.page, /Dictar tu lista/);
    await revisar(t, tamano, "no dice que está escuchando", hay(s.page, "Te escucho…"));
    await revisar(t, tamano, "no dice quién transcribe ni que no guarda audio", hay(s.page, /Listaza no guarda audio/));
    await s.page.waitForTimeout(350);
    await foto(s.page, tamano, "1-escuchando");
    await s.page.waitForTimeout(500);
    await toca(s.page, /^Listo$/);
    await s.page.waitForTimeout(400);
    await revisar(t, tamano, "no muestra lo que escuchó", s.page.locator("#dicho").inputValue().then((v) => /dos kilos de papa/.test(v)));
    const filas = await s.page.locator('[aria-label="Lo que entendí"] > li').count();
    await revisar(t, tamano, `la vista previa tiene ${filas} filas, se esperaban 4`, filas === 4);
    await revisar(t, tamano, "la leche (ya en la lista, otra unidad) no ofrece dejarla", hay(s.page, "Ya está en tu lista:"));
    await revisar(t, tamano, "el botón no dice «Agregar 3 a mi lista»", s.page.getByRole("button", { name: "Agregar 3 a mi lista" }).isVisible());
    await foto(s.page, tamano, "2-vista-previa");
    await sano(t + " (vista previa)", tamano, s);
    await toca(s.page, /^Cancelar$/);
    const tras = await textosDeLista(s.page);
    await revisar(t, tamano, "Cancelar cambió la lista", JSON.stringify(tras) === JSON.stringify(antes), () => JSON.stringify(tras));

    // Otra vez, ahora con «atrás» y luego agregando.
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await s.page.goBack().catch(() => {});
    await s.page.waitForTimeout(600);
    await revisar(t, tamano, "«atrás» sacó de Listaza", Promise.resolve(s.page.url().startsWith(BASE)));
    await revisar(t, tamano, "«atrás» no cerró la hoja", s.page.locator("#dicho").count().then((n) => n === 0));
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    // Editar una fila antes de agregar: el detergente pasa a 2 unidades.
    await s.page.getByLabel("Cantidad de detergente").fill("2");
    await toca(s.page, /Agregar 3 a mi lista/);
    const despues = await textosDeLista(s.page);
    const esperadas = ["2 kg de papa", "6 huevos", "2 detergente"];
    await revisar(t, tamano, "no entró lo confirmado", Promise.resolve(esperadas.every((x) => despues.includes(x))), () => JSON.stringify(despues));
    await revisar(t, tamano, "la leche se duplicó", Promise.resolve(despues.filter((x) => /leche/.test(x)).length === 1), () => JSON.stringify(despues));
    await revisar(t, tamano, "no avisa lo agregado", hay(s.page, /Agregué 3 a tu lista/));
    await s.page.waitForTimeout(800);
    await foto(s.page, tamano, "3-agregado");
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 1b. De corrido, como escribe Chrome (sin comas), y corregir hablando (2026-12-08).
  {
    const t = "dictar de corrido y corregir";
    const s = await abrir(browser, vp, {
      modo: "ok",
      frases: [
        "eh agrégame dos kilos de papa un litro de aceite azúcar sal y 4 yogures de fresa y 2 de vainilla",
        "saca el pollo y cambia el arroz por arroz integral",
        "leche gloria pan",
      ],
    });
    await hastaMiLista(s.page);
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await s.page.waitForTimeout(400);
    const filas = await s.page.locator('[aria-label="Lo que entendí"] > li').count();
    await revisar(t, tamano, `la frase sin comas dio ${filas} filas, se esperaban 6`, filas === 6);
    await revisar(t, tamano, "el botón no dice «Agregar 6 a mi lista»", s.page.getByRole("button", { name: "Agregar 6 a mi lista" }).isVisible());
    await foto(s.page, tamano, "4-de-corrido");
    await sano(t + " (de corrido)", tamano, s);
    await toca(s.page, /Agregar 6 a mi lista/);
    const tras = await textosDeLista(s.page);
    const esperadas = ["2 kg de papa", "1 l de aceite", "azúcar", "sal", "4 yogures de fresa", "2 yogures de vainilla"];
    await revisar(t, tamano, "no entró lo dicho de corrido", Promise.resolve(esperadas.every((x) => tras.includes(x))), () => JSON.stringify(tras));

    // Quitar y cambiar: se proponen; recién con el toque cambian la lista.
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await s.page.waitForTimeout(400);
    await revisar(t, tamano, "no propone quitar el pollo", hay(s.page, "Quitar de tu lista"));
    await revisar(t, tamano, "no propone cambiar el arroz", s.page.getByRole("radio", { name: /Cambiar a arroz integral/ }).isVisible());
    await foto(s.page, tamano, "5-quitar-y-cambiar");
    await sano(t + " (quitar y cambiar)", tamano, s);
    await toca(s.page, /Guardar 2 cambios en mi lista/);
    const final = await textosDeLista(s.page);
    await revisar(t, tamano, "el pollo sigue o el arroz no cambió", Promise.resolve(!final.includes("pollo") && final.includes("arroz integral") && !final.includes("arroz")), () => JSON.stringify(final));

    // Lo dudoso no se parte solo: «¿Son 2 cosas?» y se separa con un toque.
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await s.page.waitForTimeout(400);
    await revisar(t, tamano, "no pregunta si son 2 cosas", hay(s.page, "¿Son 2 cosas?"));
    await foto(s.page, tamano, "6-son-dos-cosas");
    await toca(s.page, /^Separar/);
    const separadas = await s.page.locator('[aria-label="Lo que entendí"] > li').count();
    await revisar(t, tamano, `al separar quedaron ${separadas} filas, se esperaban 2`, separadas === 2);
    await foto(s.page, tamano, "7-separado");
    await sano(t + " (separar)", tamano, s);
    await s.ctx.close();
  }

  // 2. Sumar a lo que ya está y receta («lo que falta para…»).
  {
    const t = "sumar y receta";
    const s = await abrir(browser, vp, { modo: "ok", frases: ["agrega un kilo de pollo", "lo que falta para preparar ají de gallina"] });
    await hastaMiLista(s.page, "2 kg de pollo, arroz");
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await revisar(t, tamano, "no ofrece sumar (queda 3 kg)", hay(s.page, "Sumar · queda 3 kg"));
    await toca(s.page, /Sumar a 1 de tu lista/);
    const tras = await textosDeLista(s.page);
    await revisar(t, tamano, "no sumó a 3 kg sin repetir", Promise.resolve(tras.includes("3 kg de pollo") && !tras.includes("2 kg de pollo")), () => JSON.stringify(tras));
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await revisar(t, tamano, "no muestra la receta", hay(s.page, "Para Ají de gallina"));
    await revisar(t, tamano, "no separa la despensa", hay(s.page, "¿Te falta algo de esto?"));
    await foto(s.page, tamano, "4-receta");
    await sano(t + " (receta)", tamano, s);
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 3. Permiso negado: se dice y se puede escribir.
  {
    const t = "micrófono denegado";
    const s = await abrir(browser, vp, { modo: "denegado", frases: [""] });
    await hastaMiLista(s.page);
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(400);
    await revisar(t, tamano, "no explica el permiso", hay(s.page, "No me diste permiso para el micrófono."));
    await foto(s.page, tamano, "5-denegado");
    await toca(s.page, /^Escribirlo$/);
    await revisar(t, tamano, "«Escribirlo» no abre el campo", s.page.locator("#dicho").isVisible());
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 4. Navegador sin voz (Firefox, el de WhatsApp): se escribe o se dicta con el teclado.
  {
    const t = "navegador sin voz";
    const s = await abrir(browser, vp, { modo: "sinvoz", frases: [] });
    await hastaMiLista(s.page);
    await toca(s.page, /Dictar tu lista/);
    await revisar(t, tamano, "no invita a dictar con el teclado", hay(s.page, "Escríbelo o díctalo con tu teclado"));
    await s.page.locator("#dicho").fill("medio kilo de arroz y tres tomates");
    await s.page.locator("#dicho").press("Enter");
    await s.page.waitForTimeout(300);
    await revisar(t, tamano, "no entendió lo escrito", s.page.getByRole("button", { name: /Agregar 1 a mi lista/ }).isVisible());
    await foto(s.page, tamano, "6-sin-voz");
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 5. Silencio: «No te escuché» y «Otra vez».
  {
    const t = "no se oyó nada";
    const s = await abrir(browser, vp, { modo: "silencio", frases: [""] });
    await hastaMiLista(s.page);
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(500);
    await revisar(t, tamano, "no dice que no escuchó", hay(s.page, "No te escuché. ¿Probamos otra vez?"));
    await revisar(t, tamano, "no ofrece «Otra vez»", s.page.getByRole("button", { name: "Otra vez" }).isVisible());
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 7. Tu propia receta: «lo que falta para…» trae sus ingredientes.
  {
    const t = "receta propia";
    const s = await abrir(browser, vp, { modo: "ok", frases: ["agrega lo que falta para el pollo al horno de la abuela"] });
    await s.page.evaluate(() =>
      localStorage.setItem(
        "listaza.recetas.v1",
        JSON.stringify([
          {
            id: "propia-abuela",
            nombre: "Pollo al horno de la abuela",
            momento: "almuerzo",
            rinde: 4,
            ingredientes: [
              { producto: "pollo entero", cantidad: 1, unidad: "un" },
              { producto: "chicha de jora", cantidad: 500, unidad: "ml" },
              { producto: "comino", despensa: true },
            ],
          },
        ])
      )
    );
    await hastaMiLista(s.page);
    await toca(s.page, /Dictar tu lista/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await revisar(t, tamano, "no encontró tu receta", hay(s.page, "Para Pollo al horno de la abuela"));
    await revisar(t, tamano, "no trae sus ingredientes", s.page.getByRole("button", { name: /Agregar 2 a mi lista/ }).isVisible());
    await toca(s.page, /Agregar 2 a mi lista/);
    const tras = await textosDeLista(s.page);
    await revisar(t, tamano, "no entraron sus ingredientes", Promise.resolve(tras.includes("1 pollo entero") && tras.includes("500 ml de chicha de jora")), () => JSON.stringify(tras));
    await foto(s.page, tamano, "9-receta-propia");
    await sano(t, tamano, s);
    await s.ctx.close();
  }

  // 6. Recetas: buscar hablando, filtros que se quitan, y sin resultados honesto.
  {
    const t = "buscar recetas";
    const s = await abrir(browser, vp, { modo: "ok", frases: ["algo con pollo en 30 minutos", "recetas con pollo y champiñones"] });
    await toca(s.page, /^Recetas/);
    await toca(s.page, /Buscar recetas con la voz/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await revisar(t, tamano, "no muestra el filtro «pollo»", s.page.getByRole("button", { name: "Quitar pollo" }).isVisible());
    await revisar(t, tamano, "no muestra el filtro de tiempo", s.page.getByRole("button", { name: "Quitar hasta 30 min" }).isVisible());
    const n = Number((await s.page.getByText(/^\d+ recetas?$/).first().innerText().catch(() => "0")).split(" ")[0]);
    await revisar(t, tamano, `con pollo en 30 min salen ${n} recetas`, Promise.resolve(n > 0));
    await foto(s.page, tamano, "7-recetas-voz");
    await toca(s.page, /Quitar hasta 30 min/);
    const m = Number((await s.page.getByText(/^\d+ recetas?$/).first().innerText().catch(() => "0")).split(" ")[0]);
    await revisar(t, tamano, "quitar el tiempo no amplió la búsqueda", Promise.resolve(m > n));
    await toca(s.page, /Buscar recetas con la voz/);
    await s.page.waitForTimeout(800);
    await toca(s.page, /^Listo$/);
    await revisar(t, tamano, "sin resultados no lo dice", hay(s.page, /No tengo recetas con pollo y champiñones/));
    await revisar(t, tamano, "sin resultados no ofrece lo más cerca", s.page.getByRole("button", { name: /Ver \d+ sin «champiñones»/ }).isVisible());
    await foto(s.page, tamano, "8-recetas-sin-resultado");
    await sano(t, tamano, s);
    await s.ctx.close();
  }
}

const browser = await chromium.launch();
try {
  for (const tamano of Object.keys(TAMANOS)) {
    try {
      await voz(browser, tamano);
    } catch (e) {
      fallos.push(`[${tamano}] se cortó: ${String(e.message).split("\n")[0]}`);
    }
  }
} finally {
  await browser.close();
}

console.log(`\nVoz en navegador: ${pasos - fallos.length}/${pasos} controles bien`);
for (const f of fallos) console.log("  ✗ " + f);
process.exit(fallos.length ? 1 : 0);
