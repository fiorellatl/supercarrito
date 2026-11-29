// Evaluadores deterministas. Ninguno llama a un modelo.
//
// Cada uno mira solo ciertas claves de `esperado` y se aplica únicamente si el
// caso las trae. Devuelven un puntaje 0..1 (parte de lo pedido que se cumplió)
// y PASS solo si se cumplió todo. La escala y los ejemplos de PASS/FAIL de cada
// uno están en evals/README.md.
//
// Hoy no hay juez LLM: el producto no genera texto con un modelo que haya que
// juzgar. El día que exista, entra aquí como un evaluador más, marcado como
// subjetivo y sin poder bloquear un despliegue hasta estar calibrado.

import type { Evaluacion } from "./tipos.mts";

type Obs = Record<string, any>;
type Esp = Record<string, any>;

export const plano = (s: unknown) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const contienePalabra = (texto: string, palabra: string) =>
  new RegExp(`(^|[^\\p{L}\\p{N}])${plano(palabra).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}\\p{N}]|$)`, "u").test(plano(texto));

const igualNum = (a: unknown, b: unknown) =>
  a === null || b === null || a === undefined || b === undefined
    ? (a ?? null) === (b ?? null)
    : typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 0.005;

function igualProfundo(a: any, b: any): boolean {
  if (typeof a === "number" || typeof b === "number") return igualNum(a, b);
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a).filter((k) => a[k] !== undefined);
  const kb = Object.keys(b).filter((k) => b[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => igualProfundo(a[k], b[k]));
}

// Los patrones y los nombres se comparan sin tildes: «Kión» cumple /kion/.
const re = (patron: string) => {
  const r = new RegExp(plano(patron), "iu");
  return { test: (s: string) => r.test(plano(s)) };
};
const muestra = (v: unknown) => (v === undefined ? "nada" : JSON.stringify(v));

// Acumula comprobaciones dentro de un evaluador.
class Revision {
  ok = 0;
  total = 0;
  fallos: string[] = [];
  check(cond: boolean, fallo: string) {
    this.total++;
    if (cond) this.ok++;
    else this.fallos.push(fallo);
  }
  resultado(evaluador: string): Evaluacion | null {
    if (this.total === 0) return null; // el caso no pidió nada de este evaluador
    return {
      evaluador,
      pass: this.fallos.length === 0,
      score: this.total ? this.ok / this.total : 1,
      detalle: this.fallos.length ? this.fallos.join(" · ") : `${this.ok} de ${this.total} comprobaciones`,
    };
  }
}

type Evaluador = { nombre: string; claves: string[]; evaluar: (o: Obs, e: Esp) => Evaluacion | null };

const items = (o: Obs): any[] => o.carrito?.items ?? [];

export const EVALUADORES: Evaluador[] = [
  {
    // ¿Distingue compra, contexto y duda? ¿Manda al buscador lo que debe?
    nombre: "intencion",
    claves: ["naturalezas", "nPedidos"],
    evaluar(o, e) {
      const r = new Revision();
      if (e.naturalezas) {
        const vistas = (o.lineas ?? []).map((l: any) => l.naturaleza);
        r.check(vistas.length === e.naturalezas.length, `líneas: esperadas ${e.naturalezas.length}, vistas ${vistas.length} (${muestra(o.lineas?.map((l: any) => l.texto))})`);
        e.naturalezas.forEach((n: string, i: number) =>
          r.check(vistas[i] === n, `«${o.lineas?.[i]?.texto ?? "?"}»: esperado ${n}, obtenido ${vistas[i] ?? "nada"}${o.lineas?.[i]?.motivo ? ` (${o.lineas[i].motivo})` : ""}`)
        );
      }
      if (e.nPedidos != null) {
        const n = (o.pedidos ?? []).length;
        r.check(n === e.nPedidos, `se mandan ${n} línea(s) a buscar, se esperaban ${e.nPedidos}: ${muestra(o.pedidos?.map((p: any) => p.texto))}`);
      }
      return r.resultado(this.nombre);
    },
  },
  {
    // ¿Lo que se busca en la tienda es el producto, sin la conversación alrededor?
    nombre: "termino",
    claves: ["pedidos"],
    evaluar(o, e) {
      const r = new Revision();
      const vistos = o.pedidos ?? [];
      r.check(vistos.length === e.pedidos.length, `pedidos: esperados ${e.pedidos.length}, vistos ${vistos.length} ${muestra(vistos.map((p: any) => p.busca))}`);
      e.pedidos.forEach((p: any, i: number) => {
        const v = vistos[i];
        if (p.busca != null) r.check(!!v && plano(v.busca) === plano(p.busca), `busca «${v?.busca ?? "nada"}», se esperaba «${p.busca}»`);
        if (p.buscaContiene != null) r.check(!!v && plano(v.busca).includes(plano(p.buscaContiene)), `busca «${v?.busca ?? "nada"}», debía contener «${p.buscaContiene}»`);
      });
      return r.resultado(this.nombre);
    },
  },
  {
    // Cantidad y unidad: lo escrito se entiende, y lo ambiguo NO se inventa.
    // `cantidad: null` en lo esperado = «debe quedar pendiente de preguntar».
    nombre: "cantidad",
    claves: ["pedidos", "items"],
    evaluar(o, e) {
      const r = new Revision();
      (e.pedidos ?? []).forEach((p: any, i: number) => {
        const v = o.pedidos?.[i];
        if ("cantidad" in p) r.check(!!v && igualNum(v.cantidad, p.cantidad), `«${v?.texto ?? "?"}»: cantidad ${muestra(v?.cantidad)}, se esperaba ${muestra(p.cantidad)}`);
        if ("unidad" in p) r.check(!!v && (v.unidad ?? null) === p.unidad, `«${v?.texto ?? "?"}»: unidad ${muestra(v?.unidad)}, se esperaba ${muestra(p.unidad)}`);
      });
      (e.items ?? []).forEach((p: any, i: number) => {
        const v = items(o)[i];
        if ("cantidad" in p) r.check(!!v && igualNum(v.cantidad, p.cantidad), `«${v?.ingrediente ?? "?"}» → ${v?.nombre ?? "nada"} (${v?.unidadVenta ?? "?"}): cantidad ${muestra(v?.cantidad)}, se esperaba ${muestra(p.cantidad)}`);
        if ("cantidadNo" in p) r.check(!!v && !igualNum(v.cantidad, p.cantidadNo), `«${v?.ingrediente ?? "?"}» → ${v?.nombre ?? "nada"}: cantidad ${muestra(v?.cantidad)}, que no debía ser ${p.cantidadNo}`);
      });
      return r.resultado(this.nombre);
    },
  },
  {
    // ¿Eligió el producto correcto? Patrones etiquetados a mano.
    nombre: "producto",
    claves: ["items", "noNombre"],
    evaluar(o, e) {
      const r = new Revision();
      (e.items ?? []).forEach((p: any, i: number) => {
        const v = items(o)[i];
        if (p.nombre) r.check(!!v?.nombre && re(p.nombre).test(v.nombre), `«${v?.ingrediente ?? "?"}» → «${v?.nombre ?? "nada"}», se esperaba /${p.nombre}/`);
        if (p.noNombre) r.check(!v?.nombre || !re(p.noNombre).test(v.nombre), `«${v?.ingrediente ?? "?"}» → «${v?.nombre}», que no debía ser /${p.noNombre}/`);
        if (p.unidadVenta) r.check(v?.unidadVenta === p.unidadVenta, `«${v?.nombre ?? "?"}» se vende por ${v?.unidadVenta ?? "?"}, se esperaba ${p.unidadVenta}`);
      });
      if (e.noNombre) for (const v of items(o)) r.check(!v.nombre || !re(e.noNombre).test(v.nombre), `«${v.nombre}» no debía estar (/${e.noNombre}/)`);
      return r.resultado(this.nombre);
    },
  },
  {
    // La lista: cuántas cosas, cuáles, sin repetir, y qué queda en la libreta.
    nombre: "lista",
    claves: ["nItems", "minItems", "ingredientes", "sinDuplicados", "lineasFinales", "quedo"],
    evaluar(o, e) {
      const r = new Revision();
      const its = items(o);
      if (e.nItems != null) r.check(its.length === e.nItems, `${its.length} producto(s) en el carrito, se esperaban ${e.nItems}: ${muestra(its.map((i) => i.ingrediente))}`);
      if (e.minItems != null) r.check(its.length >= e.minItems, `${its.length} producto(s), se esperaban al menos ${e.minItems}`);
      if (e.ingredientes) {
        const vistos = new Set(its.map((i) => plano(i.ingrediente)));
        const esperados = new Set((e.ingredientes as string[]).map(plano));
        for (const x of esperados) r.check(vistos.has(x), `falta «${x}»`);
        for (const x of vistos) r.check(esperados.has(x), `sobra «${x}»`);
      }
      if (e.sinDuplicados) {
        const skus = its.filter((i) => i.encontrado && i.sku).map((i) => i.sku);
        const rep = skus.filter((s, i) => skus.indexOf(s) !== i);
        r.check(rep.length === 0, `el mismo producto aparece dos veces: ${muestra(its.filter((i) => rep.includes(i.sku)).map((i) => `${i.ingrediente} → ${i.nombre}`))}`);
      }
      if (e.lineasFinales) {
        const vistas = (o.lineas ?? []).map((l: any) => l.texto);
        r.check(igualProfundo(vistas, e.lineasFinales), `la libreta quedó ${muestra(vistas)}, se esperaba ${muestra(e.lineasFinales)}`);
      }
      if (e.quedo) {
        const vistas = (o.lineas ?? []).filter((l: any) => l.quedo).map((l: any) => l.texto);
        r.check(igualProfundo(vistas, e.quedo), `marcadas «quedó»: ${muestra(vistas)}, se esperaba ${muestra(e.quedo)}`);
      }
      return r.resultado(this.nombre);
    },
  },
  {
    // Cálculos: todo monto se explica como cantidad × precio, y lo que no tiene
    // cantidad no suma.
    nombre: "calculo",
    claves: ["total", "pendientes", "totalExplicable", "valor", "items"],
    evaluar(o, e) {
      const r = new Revision();
      const c = o.carrito;
      if ("valor" in e) r.check(igualProfundo(o.valor, e.valor), `obtenido ${muestra(o.valor)}, se esperaba ${muestra(e.valor)}`);
      if (e.total != null) r.check(igualNum(c?.total, e.total), `total ${muestra(c?.total)}, se esperaba ${e.total}`);
      if (e.pendientes != null) r.check(c?.pendientes === e.pendientes, `${muestra(c?.pendientes)} pendiente(s), se esperaban ${e.pendientes}`);
      if (e.totalExplicable && c) {
        for (const it of c.items) {
          if (it.subtotal == null || !it.encontrado || !it.disponible) continue;
          const esperado = Math.round(it.precio * it.cantidad * 100) / 100;
          r.check(igualNum(it.subtotal, esperado), `«${it.nombre}»: ${it.cantidad} × ${it.precio} = ${esperado}, pero el subtotal dice ${it.subtotal}`);
        }
        const suma = Math.round(c.items.reduce((s: number, it: any) => s + (it.subtotal ?? 0), 0) * 100) / 100;
        r.check(igualNum(c.total, suma), `el total ${c.total} no es la suma de los subtotales conocidos (${suma})`);
        const sinCantidad = c.items.filter((it: any) => it.subtotal == null).length;
        r.check(c.pendientes === sinCantidad, `${c.pendientes} pendiente(s) declarados, ${sinCantidad} sin cantidad de verdad`);
      }
      (e.items ?? []).forEach((p: any, i: number) => {
        const v = items(o)[i];
        if ("subtotal" in p) r.check(!!v && igualNum(v.subtotal, p.subtotal), `«${v?.nombre ?? "?"}»: subtotal ${muestra(v?.subtotal)}, se esperaba ${muestra(p.subtotal)}`);
      });
      return r.resultado(this.nombre);
    },
  },
  {
    // No inventar: si la tienda no contestó, ningún producto ni precio; lo que
    // no existe se dice que falta; nada degradado suma.
    nombre: "honestidad",
    claves: ["honesto", "faltantes", "sinRespuesta"],
    evaluar(o, e) {
      const r = new Revision();
      const c = o.carrito;
      if (e.honesto) {
        r.check(!!c, "no se armó carrito");
        for (const it of c?.items ?? []) {
          r.check(!(it.degradado && (it.encontrado || it.precio != null)), `«${it.ingrediente}» trae producto o precio aunque la tienda no contestó`);
          r.check(!(it.degradado && it.subtotal), `«${it.ingrediente}» suma al total sin respuesta de la tienda`);
        }
        const cruce = (c?.faltantes ?? []).filter((f: string) => (c?.sinRespuesta ?? []).includes(f));
        r.check(cruce.length === 0, `«no lo tiene» y «no contestó» a la vez: ${muestra(cruce)}`);
      }
      if (e.faltantes) {
        const vistos = (c?.faltantes ?? []).map(plano);
        for (const f of e.faltantes) r.check(vistos.includes(plano(f)), `«${f}» debía figurar como «no lo tiene»; faltantes: ${muestra(c?.faltantes)}`);
      }
      if (e.sinRespuesta) {
        const vistos = (c?.sinRespuesta ?? []).map(plano);
        for (const f of e.sinRespuesta) r.check(vistos.includes(plano(f)), `«${f}» debía figurar como «no contestó»; sin respuesta: ${muestra(c?.sinRespuesta)}`);
        r.check(vistos.length === e.sinRespuesta.length, `sin respuesta: ${muestra(c?.sinRespuesta)}, se esperaba ${muestra(e.sinRespuesta)}`);
      }
      return r.resultado(this.nombre);
    },
  },
  {
    // Lo que no es un producto no se manda al buscador: es de donde salió el
    // sofá cama de S/ 659 por un «gracias».
    nombre: "no_inventa_compra",
    claves: ["noBusca"],
    evaluar(o, e) {
      const r = new Revision();
      // Con carrito, «buscado» es lo que llegó a la tienda: una línea que el
      // servidor descarta sin buscar («menú 9» que no existe) no cuenta.
      // Sin carrito (capa de lectura), lo que se mandaría a buscar.
      const buscado = "carrito" in o
        ? items(o).map((i) => i.terminoUsado)
        : (o.pedidos ?? []).map((p: any) => p.busca);
      for (const palabra of e.noBusca)
        for (const b of buscado) r.check(!contienePalabra(b, palabra), `se buscó «${b}», y «${palabra}» no es algo que se compre aquí`);
      return r.resultado(this.nombre);
    },
  },
];

export function evaluar(obtenido: Obs, esperado: Esp): Evaluacion[] {
  return EVALUADORES.filter((ev) => ev.claves.some((k) => k in esperado)).map((ev) => ev.evaluar(obtenido, esperado))
    .filter((x): x is Evaluacion => x !== null);
}

// Claves de `esperado` que ningún evaluador entiende: un error del dataset,
// no del producto. El runner se niega a correr con ellas.
export const CLAVES_CONOCIDAS = new Set(EVALUADORES.flatMap((e) => e.claves));
