// Comparar la misma compra en otra cadena (bloque B, aprobado por la PO el
// 2026-11-27 «si hay diferencia»; medido: la hay).
//
// La regla que sostiene todo: **solo se compara el MISMO producto.** Nada de
// «parecidos»: huevos Wong contra huevos Metro no es comparar precios, es
// comparar productos, y la familia no podría saber de dónde sale la diferencia.
// Un producto es el mismo en las dos cadenas cuando:
//   1. tiene el mismo SKU (Wong y Metro comparten catálogo: el arroz Costeño de
//      5 kg es el 521 en las dos, con precio propio), o
//   2. tiene el mismo código de barras (EAN), o
//   3. se llama EXACTAMENTE igual en las dos («Leche Reconstituida Gloria Lata
//      390g»), o
//   4. tiene la misma marca, el mismo tamaño total y dice lo mismo
//      (lib/homologar.ts): las marcas cambian el EAN entre cadenas.
//      Las marcas propias («Huevos Pardos Wong») nunca coinciden.
// Medido el 2026-11-27: los EAN no son fiables solos —el arroz Costeño de 5 kg
// es el SKU 521 en las dos cadenas y cada una le pone un EAN distinto—, así que
// el mismo SKU vale si coincide el EAN o el nombre.
// Lo que no cumple ninguna de las dos se queda FUERA de la suma y se dice
// cuántos son. Los dos totales son siempre de la misma lista de productos.
//
// Los totales no los calculamos: se los preguntamos a cada tienda con la
// simulación de su carrito, igual que el total de siempre (lib/tienda.ts).

import type { ProductoWong } from "@/lib/catalog";
import type { Cadena } from "@/lib/cadenas";
import { formatearCantidad } from "@/lib/cantidades";
import { buscarEnWongVtex, mapear, type VtexProduct } from "@/lib/wongvtex";
import { consultaPara, consultasMasCortas, frescoSinMarca, parentesco, semejanzaOtraMarca } from "@/lib/homologar";
import { catalogoDeTienda, type EnvioDeTienda, type Lugar, type Tienda } from "@/lib/tienda";

const TIMEOUT_MS = 9000;

export type LineaAComparar = {
  sku: string;
  ean?: string;
  unidades: number; // unidades de venta, las mismas que viajan en el enlace
  nombre: string;
  marca?: string;
  unidadVenta?: string;
  cantidadMinima?: number;
};

export type LadoComparado = {
  tienda: Tienda;
  total?: number; // lo que la tienda cobra por los productos comparados
  iguales?: number; // de ese total, los que son el mismo producto
  parecidos?: number; // y los parecidos (misma marca y tipo, otro tamaño…)
  envio?: EnvioDeTienda;
};

export type Comparacion = {
  comparados: number; // el MISMO producto en las dos
  // Parecidos que entran en la cuenta, marcados (aprobado por la PO el
  // 2026-11-28): misma marca y tipo, otro tamaño o una palabra de más.
  parecidos: { nombre: string; otro: string }[];
  origen: LadoComparado;
  destino: LadoComparado;
  // Lo que no entra en la suma, con el porqué en palabras de la familia.
  fuera: { nombre: string; motivo: string }[];
  // SKU de origen -> el mismo producto en la otra cadena, para «Pedir en Metro».
  equivalentes: Record<string, ProductoWong>;
};

async function buscarPor(cadena: Cadena, campo: "skuId" | "alternateIds_Ean", valores: string[]) {
  const productos: VtexProduct[] = [];
  for (let i = 0; i < valores.length; i += 50) {
    const fq = valores
      .slice(i, i + 50)
      .map((v) => `fq=${campo}:${encodeURIComponent(v)}`)
      .join("&");
    const res = await fetch(
      `${cadena.base}/api/catalog_system/pub/products/search?${fq}&_from=0&_to=49`,
      { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    if (!res.ok) throw new Error(`catálogo ${res.status}`);
    productos.push(...((await res.json()) as VtexProduct[]));
  }
  return productos;
}

// El mismo producto en la otra cadena, por SKU y si no, por código de barras.
async function equivalentesEn(cadena: Cadena, lineas: LineaAComparar[]) {
  const porSku = new Map<string, ProductoWong>();
  const parecidos = new Set<string>();
  const conItem = (p: VtexProduct, encaja: (it: { itemId?: string; ean?: string }) => boolean) => {
    const item = p.items?.find(encaja);
    return item ? mapear("", { ...p, items: [item] }, cadena) : undefined;
  };

  for (const p of await buscarPor(cadena, "skuId", lineas.map((l) => l.sku))) {
    for (const l of lineas) {
      const m = conItem(p, (it) => it.itemId === l.sku);
      // Mismo SKU y, además, mismo código de barras o mismo nombre.
      if (m?.encontrado && ((!!l.ean && m.ean === l.ean) || mismoNombre(m.nombre, l.nombre)))
        porSku.set(l.sku, m);
    }
  }

  const porEan = lineas.filter((l) => !porSku.has(l.sku) && l.ean);
  if (porEan.length > 0) {
    for (const p of await buscarPor(cadena, "alternateIds_Ean", porEan.map((l) => l.ean!))) {
      for (const l of porEan) {
        const m = conItem(p, (it) => !!it.ean && it.ean === l.ean);
        if (m?.encontrado && !porSku.has(l.sku)) porSku.set(l.sku, m);
      }
    }
  }
  // Último intento, con el buscador de la otra cadena: el mismo nombre exacto
  // o, si no, la misma marca, tipo y tamaño (lib/homologar.ts). Las marcas
  // cambian el código de barras entre cadenas: el pan Bimbo de 770 g lo hace.
  const porNombre = lineas.filter((l) => !porSku.has(l.sku));
  // De a pocos: con 60 productos eran ~300 búsquedas a la vez, la otra cadena
  // dejaba de contestar y esos salían «no lo encontré» aunque estaban (el
  // detergente Bolívar de 4 kg en Plaza Vea, 2026-12-06).
  const sinRespuesta = new Set<string>();
  await deAPocos(
    porNombre,
    async (l) => {
      try {
        // Y si nada, con menos palabras: Plaza Vea no tiene «Trucha Deshuesada
        // Corte Mariposa», pero sí «Trucha Congelada Deshuesada».
        const consultas = [
          l.nombre,
          ...(l.marca && !frescoSinMarca(l) ? [consultaPara(l)] : []),
          ...consultasMasCortas(l).slice(0, 3),
        ];
        const candidatos: ProductoWong[] = [];
        for (const q of consultas) {
          const r = await buscarEnWongVtex(q, cadena);
          candidatos.push(...[r, ...(r.alternativas ?? [])].filter((c) => c.encontrado));
          const igual =
            candidatos.find((c) => mismoNombre(c.nombre, l.nombre)) ??
            candidatos.find((c) => parentesco(l, c) === "mismo");
          if (igual) {
            porSku.set(l.sku, { ...igual, alternativas: undefined });
            return;
          }
        }
        // Sin el mismo: el parecido más cercano, vendido de la misma forma.
        const parecido = candidatos.find(
          (c) => parentesco(l, c) === "parecido" && (c.unidadVenta ?? "un") === (l.unidadVenta ?? "un")
        );
        if (parecido) {
          porSku.set(l.sku, { ...parecido, alternativas: undefined });
          parecidos.add(l.sku);
          return;
        }
        // Y si su marca no está allá, el mismo producto de otra marca, del
        // mismo tamaño (Cuisine & Co → Bell's). Se busca sin la marca.
        if (!candidatos.some((c) => c.marca && l.marca && c.marca.toLowerCase() === l.marca.toLowerCase())) {
          const sinMarca = consultasMasCortas(l)[0];
          if (sinMarca && !consultas.includes(sinMarca)) {
            const r = await buscarEnWongVtex(sinMarca, cadena);
            candidatos.push(...[r, ...(r.alternativas ?? [])].filter((c) => c.encontrado));
          }
        }
        const otraMarca = candidatos
          .map((c) => ({ c, s: semejanzaOtraMarca(l, c) }))
          .filter((x) => x.s > 0 && x.c.disponible !== false)
          .sort((x, y) => y.s - x.s)[0]?.c;
        if (otraMarca) {
          porSku.set(l.sku, { ...otraMarca, alternativas: undefined });
          parecidos.add(l.sku);
        }
      } catch {
        // Si la otra cadena no contesta para este, queda fuera y se dice que
        // no contestó: no es lo mismo que no tenerlo.
        sinRespuesta.add(l.sku);
      }
    },
    A_LA_VEZ
  );
  return { porSku, parecidos, sinRespuesta };
}

const A_LA_VEZ = 6;

async function deAPocos<T>(xs: T[], f: (x: T) => Promise<void>, n: number) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, xs.length) }, async () => {
      while (i < xs.length) await f(xs[i++]);
    })
  );
}

const alPeso = (p: { unidadVenta?: string }) => p.unidadVenta === "kg";
// Al peso con otro paso (Wong de 150 en 150 g, Plaza Vea de 250 en 250 g):
// se compara el MISMO peso, al precio por kilo de cada tienda (PO, 2026-12-05).
const otroPaso = (l: LineaAComparar, eq: ProductoWong) =>
  alPeso(l) && alPeso(eq) && (eq.cantidadMinima ?? 1) !== (l.cantidadMinima ?? 1);
const kilos = (l: LineaAComparar) => Math.round(l.unidades * (l.cantidadMinima ?? 1) * 1000) / 1000;

const normal = (s?: string) =>
  (s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const mismoNombre = (a?: string, b?: string) => !!a && normal(a) === normal(b);

const distancia = (a: Lugar, b: Lugar) => Math.hypot(a.lon - b.lon, a.lat - b.lat);

export async function comparar(
  lineas: LineaAComparar[],
  origen: { tienda: Tienda; cadena: Cadena },
  destino: Cadena,
  lugarEnvio?: Lugar
): Promise<Comparacion> {
  const catOrigen = catalogoDeTienda(origen.cadena);
  const catDestino = catalogoDeTienda(destino);

  // La tienda de la otra cadena más cercana a la suya: es la que la familia
  // tendría a mano. Se dice cuál es; no se esconde la elección.
  const tiendasDestino = await catDestino.tiendas();
  if (tiendasDestino.length === 0) throw new Error("sin tiendas en la otra cadena");
  // Con «Mi casa» (2026-11-29), la más cercana a la casa, no a la otra tienda.
  const ref = lugarEnvio ?? origen.tienda;
  const cercanas = [...tiendasDestino].sort((a, b) => distancia(a, ref) - distancia(b, ref)).slice(0, 3);
  let tiendaDestino = cercanas[0];

  const { porSku: equivalentes, parecidos, sinRespuesta } = await equivalentesEn(destino, lineas);

  // Primera pasada: qué hay hoy en cada tienda.
  const mapeadas = lineas.filter((l) => equivalentes.has(l.sku));
  // La más cercana puede no repartir ahí: Metro Atocongo contesta
  // «cannotBeDelivered» a sus propias coordenadas (2026-12-05) y todo salía «hoy
  // no hay». Si no tiene nada, se prueba la siguiente (hasta tres) y se dice cuál.
  const deMapeadas = mapeadas.map((l) => ({ sku: equivalentes.get(l.sku)!.sku!, unidades: l.unidades }));
  const hoyOrigenP = catOrigen.precios(lineas.map((l) => ({ sku: l.sku, unidades: l.unidades })), origen.tienda);
  let hoyDestino = await catDestino.precios(deMapeadas, tiendaDestino);
  for (const otra of cercanas.slice(1)) {
    if (deMapeadas.length === 0 || hoyDestino.lineas.some((l) => l.disponible)) break;
    const r = await catDestino.precios(deMapeadas, otra).catch(() => undefined);
    if (r?.lineas.some((l) => l.disponible)) {
      hoyDestino = r;
      tiendaDestino = otra;
    }
  }
  const hoyOrigen = await hoyOrigenP;
  const hayOrigen = new Set(hoyOrigen.lineas.filter((l) => l.disponible).map((l) => l.sku));
  const hayDestino = new Set(hoyDestino.lineas.filter((l) => l.disponible).map((l) => l.sku));

  const fuera: Comparacion["fuera"] = [];
  const comparables: LineaAComparar[] = [];
  for (const l of lineas) {
    const eq = equivalentes.get(l.sku);
    if (!eq)
      fuera.push({
        nombre: l.nombre,
        motivo: sinRespuesta.has(l.sku) ? `${destino.nombre} no contestó a tiempo` : `no lo encontré en ${destino.nombre}`,
      });
    else if ((eq.cantidadMinima ?? 1) !== (l.cantidadMinima ?? 1) && !(alPeso(l) && alPeso(eq)))
      fuera.push({ nombre: l.nombre, motivo: `${destino.nombre} lo vende en otra medida` });
    else if (!hayOrigen.has(l.sku))
      fuera.push({ nombre: l.nombre, motivo: `hoy no hay en ${origen.tienda.nombre}` });
    else if (!hayDestino.has(eq.sku!))
      fuera.push({ nombre: l.nombre, motivo: `hoy no hay en ${tiendaDestino.nombre}` });
    else comparables.push(l);
  }

  // Segunda pasada: los totales, de exactamente la misma lista, en dos
  // grupos —iguales y parecidos— para que cada cifra se pueda explicar.
  const deOrigen = (ls: LineaAComparar[]) => ls.map((l) => ({ sku: l.sku, unidades: l.unidades }));
  const deDestino = (ls: LineaAComparar[]) =>
    ls.map((l) => ({ sku: equivalentes.get(l.sku)!.sku!, unidades: l.unidades }));
  // Los de otro paso van con los parecidos: no es el mismo carrito, es el mismo
  // peso. Allá se valoran con su precio por kilo × el peso de acá.
  const esOtroPaso = (l: LineaAComparar) => otroPaso(l, equivalentes.get(l.sku)!);
  const iguales = comparables.filter((l) => !parecidos.has(l.sku) && !esOtroPaso(l));
  const similares = comparables.filter((l) => parecidos.has(l.sku) || esOtroPaso(l));
  const porKiloAlla = new Map(hoyDestino.lineas.map((x) => [x.sku, x.precio]));
  const pesados = similares.filter(esOtroPaso);
  const alPesoAlla = pesados.reduce(
    (t, l) => t + Math.round((porKiloAlla.get(equivalentes.get(l.sku)!.sku!) ?? 0) * kilos(l) * 100) / 100,
    0
  );
  const similaresPorCarrito = similares.filter((l) => !esOtroPaso(l));
  const valorar = (cat: typeof catOrigen, ls: { sku: string; unidades: number }[], t: Tienda) =>
    ls.length ? cat.precios(ls, t).then((r) => r.total) : Promise.resolve(0);
  const [oIg, oPa, dIg, dPa, eOrigen, eDestino] = await Promise.all([
    valorar(catOrigen, deOrigen(iguales), origen.tienda),
    valorar(catOrigen, deOrigen(similares), origen.tienda),
    valorar(catDestino, deDestino(iguales), tiendaDestino),
    valorar(catDestino, deDestino(similaresPorCarrito), tiendaDestino).then((t) =>
      t == null ? t : Math.round((t + alPesoAlla) * 100) / 100
    ),
    lugarEnvio && comparables.length ? catOrigen.envio(deOrigen(comparables), lugarEnvio).catch(() => undefined) : undefined,
    lugarEnvio && comparables.length ? catDestino.envio(deDestino(comparables), lugarEnvio).catch(() => undefined) : undefined,
  ]);
  const suma = (a?: number, b?: number) =>
    comparables.length && a != null && b != null ? Math.round((a + b) * 100) / 100 : undefined;

  return {
    comparados: iguales.length,
    parecidos: similares.map((l) => {
      const eq = equivalentes.get(l.sku)!;
      const kg = porKiloAlla.get(eq.sku!);
      const peso = formatearCantidad(kilos(l), "kg");
      return {
        nombre: l.nombre,
        otro: esOtroPaso(l) && kg
          ? `${eq.nombre ?? ""} · ${peso} a S/ ${kg.toFixed(2)} el kg`
          : eq.nombre ?? "",
      };
    }),
    origen: { tienda: origen.tienda, total: suma(oIg, oPa), iguales: oIg, parecidos: oPa, envio: eOrigen },
    destino: { tienda: tiendaDestino, total: suma(dIg, dPa), iguales: dIg, parecidos: dPa, envio: eDestino },
    fuera,
    equivalentes: Object.fromEntries(equivalentes),
  };
}
