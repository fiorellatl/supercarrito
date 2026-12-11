// El sujeto de los evals: SuperCarrito tal cual, sin copias de su lógica.
//
// Cada capa es una función pequeña que llama a las mismas funciones que usan
// la pantalla y /api/chat, y devuelve lo observado en una forma estable para
// los evaluadores. Si aquí hubiera una regla de negocio, sería un error: los
// evals medirían esta copia y no el producto.

import {
  anotar,
  aPedidos,
  editar,
  lecturaDe,
  libretaVacia,
  marcarCompra,
  quitar,
  resolverCompra,
  type Libreta,
  sacar,
} from "../../lib/libreta.ts";
import { conLoComprado, otraVez, soloLoNuevo, type ItemResuelto } from "../../lib/carrito.ts";
import { comprarLibreta, comoLoLlamaLaTienda, extraerNumeroMenu, subtotalDe, terminoDeBusqueda, type ItemCarrito } from "../../lib/cart.ts";
import { cadenaDe } from "../../lib/cadenas.ts";
import { cantidadSegunVenta, formatearCantidad, opcionesDeCantidad } from "../../lib/cantidades.ts";
import { cambiosDePrecio, familiaDe, mesesDeGasto } from "../../lib/gastos.ts";
import { cuentaDe, faltaEnReceta, planificar, pedidoLegible, porcionesDe, type Plato, type Receta } from "../../lib/semana.ts";
import { readFileSync } from "node:fs";
import { leerIngrediente } from "../../lib/receta-importada.ts";
import { preciosConTarjeta } from "../../lib/tarjetas.ts";
import { primeEnEnvio } from "../../lib/prime.ts";
import { convieneCambiar } from "../../lib/conviene.ts";
import { elegirProveedor } from "../../lib/lector.ts";
import { cuentaPedido, MAX_LINEAS } from "../../lib/limites.ts";
import { mapear } from "../../lib/wongvtex.ts";
import { deGamaMedia, envasesParaCubrir, otrasMarcasDelMismoTipo, parentesco, semejanzaOtraMarca } from "../../lib/homologar.ts";
import { recorrer } from "../../lib/navegacion.ts";
import { distritoDe, quienDespacha } from "../../lib/ubicacion.ts";
import { leerPhoton } from "../../lib/direcciones.ts";
import { anotar as anotarVoz, libretaVacia as libretaVaciaVoz } from "../../lib/libreta.ts";
import { aplicarPropuesta, buscarRecetas, entenderBusqueda, entenderParaLista, fichas, seAgrega, textoDeLinea } from "../../lib/voz.ts";
import { aplicar as aplicarEnCasa, claveDeEnlace, opAnotar, opsAlComprar, porComprar, yaComprado } from "../../lib/lista-casa.ts";
import { juntarPorId, enlaceDeCarrito, listaDeEnlace } from "../../lib/compartir.ts";
import { ofertaHastaDe } from "../../lib/catalog.ts";
import { embudo, queContar, seCuentaAqui, textoNoEncontrado, PASO_POR_ORIGEN, type MemoriaConteos, type Paso } from "../../lib/conteos.ts";
import { faltan as faltanEncuesta, limpiar as limpiarEncuesta, resumir as resumirEncuesta } from "../../lib/encuesta.ts";
import { juntarPreferencias, marcaParaSugerir, opcionesCon, parecidoMasBarato, sanearPreferencias, veredicto, type MisPreferencias } from "../../lib/mis-preferencias.ts";
import distritos from "../../data/distritos.json" with { type: "json" };
import limites from "../../data/distritos-limites.json" with { type: "json" };

export type Observado = {
  obtenido: Record<string, unknown>;
  herramientas: string[];
  historial?: unknown[];
};

const HERRAMIENTAS_LECTURA = [
  "libreta.partir",
  "contexto.naturalezaDe",
  "libreta.cantidadEscrita",
  "cart.terminoDeBusqueda",
];

function observarLibreta(libreta: Libreta) {
  return {
    lineas: libreta.lineas.map((l) => {
      const lectura = lecturaDe(l);
      return { texto: l.texto, naturaleza: lectura.naturaleza, motivo: lectura.motivo, quedo: !!l.quedo };
    }),
    pedidos: aPedidos(libreta).map((p) => ({
      texto: p.texto,
      busca: terminoDeBusqueda(p.texto),
      cantidad: p.cantidad ?? null,
      unidad: p.unidad ?? null,
      menu: extraerNumeroMenu(p.texto),
    })),
  };
}

function observarItem(it: ItemCarrito) {
  return {
    ingrediente: it.ingrediente,
    terminoUsado: it.terminoUsado,
    encontrado: !!it.encontrado,
    degradado: !!it.degradado,
    disponible: it.disponible !== false,
    nombre: it.nombre ?? null,
    sku: it.sku ?? null,
    categoria: it.categoriaRuta ?? it.categoria ?? null,
    unidadVenta: it.unidadVenta ?? null,
    precio: it.precio ?? null,
    cantidad: it.cantidad ?? null,
    cantidadPedida: it.cantidadPedida ?? null,
    unidadPedida: it.unidadPedida ?? null,
    subtotal: subtotalDe(it) ?? null,
    alternativas: (it.alternativas ?? []).slice(0, 5).map((a) => a.nombre),
  };
}

const conSku = (it: { ingrediente: string; sku?: string }) => ({ ingrediente: it.ingrediente, elegido: { sku: it.sku } });

async function armar(libreta: Libreta, cadena: unknown) {
  const carrito = await comprarLibreta(aPedidos(libreta), cadenaDe(cadena));
  if (!carrito) return { carrito: null };
  return {
    carrito: {
      // Como en la pantalla: lo repetido no entra dos veces (soloLoNuevo).
      items: carrito.items
        .reduce((ya: typeof carrito.items, it) => [...ya, ...soloLoNuevo(ya.map(conSku), [conSku(it)]).map(() => it)], [])
        .map(observarItem),
      total: carrito.total,
      pendientes: carrito.pendientes,
      faltantes: carrito.faltantes,
      sinRespuesta: carrito.sinRespuesta,
    },
  };
}

// La entrada de un caso es lo que la familia escribe o pega, de una vez.
function libretaDeTexto(entrada: Record<string, unknown>): Libreta {
  const texto = String(entrada.texto ?? "");
  const origen = (entrada.origen as Parameters<typeof anotar>[2]) ?? "pegada";
  return anotar(libretaVacia(), texto, origen);
}

// Una sesión de varios pasos sobre la misma libreta, como en la pantalla.
type Paso =
  | { anotar: string; origen?: string; cantidad?: number; unidad?: "kg" | "un" | "l" }
  | { quitar: string }
  | { editar: { de: string; a: string } }
  | { marcar: { texto: string; compra: boolean } }
  | { comprar: string[] }
  | { sacar: string } // el toque «Sí, quitar» en la tarjeta de «saca la cebolla»
  | { repetir: { texto: string; cantidad?: number; unidad?: "kg" | "un" | "l" }[] };

const buscarLinea = (libreta: Libreta, texto: string) => {
  const l = libreta.lineas.find((x) => x.texto.trim().toLowerCase() === texto.trim().toLowerCase());
  if (!l) throw new Error(`el paso nombra una línea que no existe: «${texto}»`);
  return l;
};

function aplicar(libreta: Libreta, paso: Paso): Libreta {
  if ("anotar" in paso) {
    const extra = paso.cantidad != null ? { cantidad: paso.cantidad, unidad: paso.unidad } : undefined;
    return anotar(libreta, paso.anotar, (paso.origen as Parameters<typeof anotar>[2]) ?? "escrita", extra);
  }
  if ("quitar" in paso) return quitar(libreta, buscarLinea(libreta, paso.quitar).id);
  if ("editar" in paso) return editar(libreta, buscarLinea(libreta, paso.editar.de).id, paso.editar.a);
  if ("marcar" in paso) return marcarCompra(libreta, buscarLinea(libreta, paso.marcar.texto).id, paso.marcar.compra);
  if ("comprar" in paso) return resolverCompra(libreta, paso.comprar);
  if ("sacar" in paso) return sacar(libreta, buscarLinea(libreta, paso.sacar).id);
  if ("repetir" in paso)
    return paso.repetir.reduce(
      (lib, r) => anotar(lib, r.texto, "repetida", r.cantidad != null ? { cantidad: r.cantidad, unidad: r.unidad } : undefined),
      libreta
    );
  throw new Error(`paso desconocido: ${JSON.stringify(paso)}`);
}

const recetasDelProducto = (): Receta[] => [
  ...JSON.parse(readFileSync(new URL("../../data/recetas.json", import.meta.url), "utf8")).recetas,
  ...JSON.parse(readFileSync(new URL("../../data/recetas-acomer.json", import.meta.url), "utf8")).recetas,
];

// Lo que la pantalla pone por defecto, para escribir casos cortos.
const conDefectos = (p: Partial<Plato> & { recetaId: string }, i: number): Plato => ({
  id: `p${i}`,
  adultos: 0,
  ninos: 0,
  factorNino: 0.5,
  dias: [0],
  ...p,
});

export async function observar(capa: string, entrada: Record<string, unknown>, quiereCarrito: boolean): Promise<Observado> {
  if (capa === "lectura") {
    return { obtenido: observarLibreta(libretaDeTexto(entrada)), herramientas: HERRAMIENTAS_LECTURA };
  }

  if (capa === "carrito" || capa === "tienda") {
    const libreta = libretaDeTexto(entrada);
    return {
      obtenido: { ...observarLibreta(libreta), ...(await armar(libreta, entrada.cadena)) },
      herramientas: [...HERRAMIENTAS_LECTURA, "cart.comprarLibreta", capa === "tienda" ? "wongvtex.buscarEnWongVtex" : "fakewong.buscarEnFakeWong"],
    };
  }

  if (capa === "lista") {
    let libreta = libretaVacia();
    const historial: unknown[] = [];
    for (const paso of (entrada.pasos as Paso[]) ?? []) {
      libreta = aplicar(libreta, paso);
      historial.push({ paso, lineas: libreta.lineas.map((l) => l.texto) });
    }
    const obtenido: Record<string, unknown> = observarLibreta(libreta);
    if (quiereCarrito) Object.assign(obtenido, await armar(libreta, entrada.cadena));
    return {
      obtenido,
      historial,
      herramientas: ["libreta.anotar", "libreta.quitar", "libreta.editar", "libreta.marcarCompra", "libreta.resolverCompra", "libreta.sacar", ...HERRAMIENTAS_LECTURA, ...(quiereCarrito ? ["cart.comprarLibreta"] : [])],
    };
  }

  if (capa === "funciones") {
    const args = (entrada.args as unknown[]) ?? [];
    const f = String(entrada.funcion);
    const tabla: Record<string, (...a: any[]) => unknown> = {
      subtotalDe: (it) => subtotalDe(it) ?? null,
      formatearCantidad,
      opcionesDeCantidad,
      preciosConTarjeta,
      // ¿Se recomienda otro supermercado? (auditoría 2026-12-11, A-01)
      convieneCambiar: (c) => convieneCambiar(c),
      // La propuesta por defecto la primera vez (B-04): cuál pone, o null.
      gamaMedia: (cands) => deGamaMedia(cands)?.nombre ?? null,
      // «Repetir esta compra» (A-02): con el producto comprado, cuál va y si se pregunta.
      repetirYElegir: (item, sku, cantidad) => {
        const r = conLoComprado(item, sku, cantidad ?? undefined);
        return { sku: r.elegido?.sku ?? null, porElegir: !!r.porElegir, cantidad: r.cantidadElegida ?? null, pedida: r.cantidadPedida ?? null };
      },
      // El lector de fotos en la web publicada sin clave: no hay lector, no hay muestra (A-03).
      proveedorLector: (env) => elegirProveedor(env),
      // Límites de la API (G-03): cuántos pasan de n pedidos seguidos en un minuto.
      limitePorMinuto: (quien, n, tope) => {
        let pasan = 0;
        for (let i = 0; i < n; i++) if (cuentaPedido(quien, "chat", 1_000_000 + i, tope)) pasan++;
        return { pasan, maxLineas: MAX_LINEAS };
      },
      primeEnEnvio: (...a) => primeEnEnvio(...(a as Parameters<typeof primeEnEnvio>)) ?? null,
      mapear: (ing, producto, cadena) => {
        const p = mapear(ing, producto, cadenaDe(cadena)) as Record<string, unknown>;
        return { encontrado: p.encontrado, precio: p.precio ?? null, unidadVenta: p.unidadVenta ?? null, cantidadMinima: p.cantidadMinima ?? null, conTarjeta: p.conTarjeta ?? null };
      },
      // «Oferta · antes S/ X»: solo con el precio regular que publica la tienda.
      ofertaDe: (ListPrice, Price, Tax, cadena) => {
        const p = mapear("x", { productName: "X", items: [{ itemId: "1", sellers: [{ commertialOffer: { ListPrice, Price, Tax, IsAvailable: true } }] }] }, cadenaDe(cadena));
        return { precio: p.precio ?? null, precioAntes: p.precioAntes ?? null };
      },
      parentesco: (a, b) => parentesco(a, b),
      otraMarca: (a, b) => semejanzaOtraMarca(a, b) > 0,
      // Otra marca del mismo tipo (PO, 2026-12-06): cuál propone, o null.
      otraMarcaDelTipo: (nuestro, candidatos, opciones) =>
        otrasMarcasDelMismoTipo(nuestro, candidatos, opciones ?? {})[0]?.nombre ?? null,
      // Todas las que propone, en orden (2026-12-10: también otro de tu marca).
      otrasDelTipo: (nuestro, candidatos, opciones) =>
        otrasMarcasDelMismoTipo(nuestro, candidatos, opciones ?? {}).map((c) => c.nombre),
      envasesParaCubrir: (a, n, b) => envasesParaCubrir(a, n, b) ?? null,
      // Lo mismo escrito otra vez (Alejandra, 2026-12-08): qué hace la línea nueva.
      otraVez: (yaEstan: ItemResuelto[], nuevo: ItemResuelto, desde?: string) => {
        const r = otraVez(yaEstan, nuevo, desde);
        if (!r) return null;
        return r.tipo === "mismo"
          ? { tipo: r.tipo, ya: r.ya.ingrediente }
          : { tipo: r.tipo, ya: r.item.otroDe, porElegir: !!r.item.porElegir, opciones: r.item.candidatos.map((c) => c.nombre) };
      },
      cantidadSegunVenta,
      // Lo que se le pregunta a la tienda por lo que escribió la familia (2026-12-10).
      comoLoLlamaLaTienda,
      porcionesDe,
      // La barra: lo que la familia ve después de cada toque.
      navegar: recorrer,
      faltaEnReceta,
      // Dónde vive la familia: el distrito que decide su envío.
      distritoDe: (lat: number, lon: number) => distritoDe({ lat, lon }),
      leerPhoton,
      // Qué se dice de la tienda que te toca (2026-12-05): «te despacha» solo
      // con la dirección exacta; nunca distancia.
      quienDespacha: (despacha: boolean, como: Parameters<typeof quienDespacha>[1], cadena: string) => quienDespacha(despacha, como, cadena),
      // Cada punto de referencia (el del envío por distrito) cae en su distrito,
      // y cada distrito con límite se puede elegir a mano.
      coherenciaDistritos: () => ({
        puntosFuera: distritos.filter((d) => distritoDe(d) !== d.nombre).map((d) => d.nombre),
        sinOpcion: (limites as { nombre: string }[]).map((l) => l.nombre).filter((n) => !distritos.some((d) => d.nombre === n)),
      }),
      leerIngrediente,
      // Mis gastos (lib/gastos.ts): lo que la familia armó, por mes y categoría.
      familia: (ruta) => familiaDe(ruta ?? undefined).id,
      meses: (compras) =>
        mesesDeGasto(compras).map((m) => ({
          clave: m.clave,
          total: m.total,
          compras: m.compras,
          categorias: Object.fromEntries(m.categorias.map((c) => [c.id, c.monto])),
        })),
      marcas: (compras) =>
        (mesesDeGasto(compras)[0]?.marcas ?? []).map((m) => ({ marca: m.marca, productos: m.productos, monto: m.monto })),
      cambios: (compras) =>
        cambiosDePrecio(compras).map((c) => ({ nombre: c.nombre, antes: c.antes, ahora: c.ahora, diferencia: c.diferencia })),
      // Voz (lib/voz.ts): lo dictado a Mi lista, como lo ve la familia en la
      // vista previa, y la lista después de tocar «Agregar» sin cambiar nada.
      dictado: (texto: string, lista: string[] = [], propias: Receta[] = []) => {
        const libreta = lista.reduce((l, t) => anotarVoz(l, t), libretaVaciaVoz());
        const e = entenderParaLista(texto, libreta, [...recetasDelProducto(), ...propias.map((r) => ({ ...r, propia: true }))]);
        if (e.tipo !== "productos" && e.tipo !== "receta") {
          return e.tipo === "elegirReceta" ? { tipo: e.tipo, opciones: e.opciones.length } : e.tipo === "quitar" ? { tipo: e.tipo, producto: e.producto } : { tipo: e.tipo };
        }
        const agrega = e.propuestas.filter((p) => seAgrega(p) && p.decision === "agregar").map(textoDeLinea);
        const suma = e.propuestas.filter((p) => seAgrega(p) && p.decision === "sumar").map((p) => p.producto);
        const deja = e.propuestas.filter((p) => p.incluir && p.decision === "dejar").map((p) => p.producto);
        const apagadas = e.propuestas.filter((p) => !p.incluir).map((p) => p.producto || p.dicho);
        const avisos = e.propuestas.filter((p) => p.aviso).length;
        // Cambiar, quitar y «¿separar?» solo salen cuando los hay: los casos de
        // antes siguen leyéndose igual.
        const cambia = e.propuestas.filter((p) => seAgrega(p) && p.decision === "cambiar").map((p) => `${p.yaEsta!.texto} → ${textoDeLinea(p)}`);
        const quita = e.propuestas.filter((p) => seAgrega(p) && p.decision === "quitar").map((p) => p.yaEsta!.texto);
        const separar = e.propuestas.filter((p) => p.separar).map((p) => p.separar!.join(" | "));
        return {
          tipo: e.tipo, agrega, suma, deja, apagadas, avisos,
          ...(cambia.length ? { cambia } : {}),
          ...(quita.length ? { quita } : {}),
          ...(separar.length ? { separar } : {}),
        };
      },
      dictadoAplicado: (texto: string, lista: string[] = []) => {
        const libreta = lista.reduce((l, t) => anotarVoz(l, t), libretaVaciaVoz());
        const e = entenderParaLista(texto, libreta, recetasDelProducto());
        const final = e.tipo === "productos" || e.tipo === "receta" ? aplicarPropuesta(libreta, e.propuestas) : libreta;
        return final.lineas.map((l) => l.texto);
      },
      buscarReceta: (texto: string, propias: Receta[] = []) => {
        const b = entenderBusqueda(texto);
        const r = buscarRecetas([...recetasDelProducto(), ...propias], b);
        return {
          filtros: fichas(b).map((f) => f.texto),
          noSe: b.noSe,
          cuantas: r.recetas.length,
          ...(r.cerca ? { cerca: r.cerca.sinFiltro } : {}),
        };
      },
      recetasEncontradas: (texto: string, propias: Receta[] = []) =>
        buscarRecetas([...recetasDelProducto(), ...propias], entenderBusqueda(texto)).recetas.map((r) => r.nombre),
      // La Lista de la casa (lib/lista-casa.ts): lo que ve cada celular tras
      // aplicar las operaciones de todos.
      casa: (lista, ops) => {
        const l = aplicarEnCasa(lista, ops);
        return {
          faltan: porComprar(l).map((x) => x.nombre),
          compradas: yaComprado(l).map((x) => x.nombre),
          personas: l.personas.map((x) => x.nombre),
        };
      },
      casaAnota: (lista, nombre) => opAnotar(lista, nombre, "yo", 1) != null,
      casaAlComprar: (lista, textos) => opsAlComprar(lista, textos, "yo", 9).map((o) => (o as { id: string }).id),
      claveDeEnlace: (busqueda) => claveDeEnlace(busqueda),
      // Conteos anónimos (lib/conteos.ts): qué pasos se mandan tras una serie
      // de eventos [paso, día], partiendo de un celular nuevo. Devuelve lo
      // mandado, en orden, como «día paso».
      conteos: (eventos: [Paso, string][]) => {
        let m: MemoriaConteos | null = null;
        const mandados: string[] = [];
        for (const [paso, dia] of eventos) {
          const r = queContar(m, paso, dia, () => "id-al-azar");
          m = r.memoria;
          mandados.push(...r.contar.map((p) => `${dia} ${p}`));
        }
        return mandados;
      },
      // Conteos v2: dónde se cuenta, qué viaja de un «no lo encontré», cómo
      // anotó y el embudo que lee la PO (como «paso personas deCada100 [detalle]»).
      seCuenta: (host: string, automatico: boolean) => seCuentaAqui(host, automatico),
      noEncontradoViaja: (texto: string) => textoNoEncontrado(texto),
      pasoDeOrigen: (origen: string) => PASO_POR_ORIGEN[origen] ?? null,
      embudo: (pasos: Record<string, number>) =>
        embudo(pasos).map((f) => [f.paso, f.personas, f.deCada100, f.detalle.map((d) => `${d.texto} ${d.personas}`).join(" · ")].join(" | ")),
      // La encuesta (/encuesta): qué falta para mandar y qué viaja.
      encuestaFalta: (r: Record<string, string>) => faltanEncuesta(r),
      encuestaViaja: (r: Record<string, string>) => limpiarEncuesta(r),
      // Leer la encuesta (/encuesta/respuestas): total y, por pregunta, lo que
      // se dibuja. Las abiertas, como «fecha texto».
      encuestaResumen: (filas: { creada: string; respuestas: Record<string, string> }[]) => {
        const r = resumirEncuesta(filas);
        return {
          total: r.total,
          ...Object.fromEntries(
            r.preguntas.map((p) => [
              p.id,
              p.tipo === "larga" ? p.textos.map((t) => `${t.creada} ${t.texto}`) : p.tipo === "escala" ? { conteo: p.conteo, promedio: p.promedio } : p.conteo,
            ])
          ),
        };
      },
      // El carrito compartido abre la lista en Listaza (auditoría F-02): ida y vuelta.
      carritoCompartido: (lineas: { nombre: string; cantidad?: number; unidad?: "kg" | "un" }[]) => {
        const url = enlaceDeCarrito({ lineas }, "Carrito de Wong", "https://listaza.netlify.app");
        const q = new URL(url).searchParams;
        const l = listaDeEnlace(q.get("lista") ?? "");
        return [`de=${q.get("de")}`, l?.nombre ?? "", ...(l?.lineas ?? []).map((x) => `${x.nombre}${x.cantidad ? ` ${x.cantidad} ${x.unidad}` : ""}`)];
      },
      // Hasta cuándo dura una oferta (E-06): solo fechas creíbles, en hora de Lima.
      ofertaHasta: (fechas: string[], ahora: string) => fechas.map((f) => ofertaHastaDe(f, Date.parse(ahora)) ?? "precio de hoy"),
      juntarPorId: (celular, cuenta) => juntarPorId(celular, cuenta).map((x: { id: string; nombre?: string }) => `${x.id}:${x.nombre ?? ""}`),
      // Mis preferencias (lib/mis-preferencias.ts): lo que se excluye, lo que
      // va primero, el parecido más barato y la marca que se nota sola.
      dieta: (d, producto) => veredicto(d, producto),
      opcionesConPrefs: (candidatos, prefs, escrito?: string) => {
        const o = opcionesCon(candidatos.map((c: object) => ({ encontrado: true, ...c })), sanearPreferencias({ version: 1, ...prefs }), escrito);
        return { orden: o.candidatos.map((c) => c.nombre), fuera: o.fuera.map((f) => `${f.producto.nombre}: ${f.motivo}`), ningunaSirve: o.ningunaSirve };
      },
      parecidoMasBarato: (elegido, candidatos, prefs) => {
        const conE = (c: object) => ({ encontrado: true, ...c });
        const r = parecidoMasBarato(conE(elegido), candidatos.map(conE), sanearPreferencias({ version: 1, ...prefs }));
        return r ? { nombre: r.producto.nombre, ahorro: r.ahorro, medida: r.medida, ...(r.porEnvase ? { porEnvase: r.porEnvase } : {}) } : null;
      },
      marcaParaSugerir: (elecciones: { marca: string; otras?: string[] }[], prefs) =>
        marcaParaSugerir(
          {
            version: 1,
            hechos: elecciones.map((e, i) => ({
              tipo: "eligio",
              ts: `2026-12-0${(i % 9) + 1}T10:00:00Z`,
              ingrediente: "x",
              marca: e.marca,
              origen: {},
              candidatos: [{ marca: e.marca }, ...(e.otras ?? ["Otra"]).map((m) => ({ marca: m }))],
            })),
          } as any,
          sanearPreferencias({ version: 1, ...prefs })
        ) ?? null,
      juntarPreferencias: (celular, cuenta) => {
        const j: MisPreferencias = juntarPreferencias(sanearPreferencias({ version: 1, ...celular }), sanearPreferencias({ version: 1, ...cuenta }));
        return { favoritas: j.marcas.favoritas, evitar: j.marcas.evitar, comer: j.comer, hogar: j.hogar ?? null };
      },
      sanearPreferencias: (crudo) => {
        const p = sanearPreferencias(crudo);
        return { favoritas: p.marcas.favoritas, evitar: p.marcas.evitar, comer: p.comer, valoras: p.valoras };
      },
      // La semana entera, como la ve la familia: producto → lo que se pide.
      // Sin recetas en el caso, usa las del producto (data/recetas.json).
      semana: (platos: Plato[], recetas?: Receta[]) => {
        const s = planificar(platos.map(conDefectos), recetas ?? recetasDelProducto());
        return {
          lista: Object.fromEntries(s.necesidades.map((n) => [n.producto, pedidoLegible(n.pedido)])),
          despensa: s.despensa,
          porciones: s.porciones,
        };
      },
      // Un solo producto de la semana, con su cuenta a la vista.
      necesidad: (platos: Plato[], producto: string, recetas?: Receta[]) => {
        const n = planificar(platos.map(conDefectos), recetas ?? recetasDelProducto()).necesidades.find((x) => x.producto === producto);
        if (!n) return null;
        return {
          pedido: pedidoLegible(n.pedido),
          cuentas: n.partes.map(cuentaDe),
          ...(n.redondeo ? { redondeo: n.redondeo } : {}),
          ...(n.conversion ? { conversion: n.conversion } : {}),
        };
      },
    };
    if (!tabla[f]) throw new Error(`función desconocida en el caso: ${f}`);
    return { obtenido: { valor: tabla[f](...args) }, herramientas: [`${f}`] };
  }

  throw new Error(`capa desconocida: ${capa}`);
}
