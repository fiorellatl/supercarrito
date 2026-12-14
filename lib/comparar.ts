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
import {
  consultaDeTipo,
  consultaPara,
  delMismoTipo,
  mismoConOtraEtiqueta,
  consultasMasCortas,
  envasesParaCubrir,
  frescoSinMarca,
  otrasMarcasDelMismoTipo,
  parentesco,
  porMedida,
  semejanzaOtraMarca,
  tamanoTotal,
  nombreCorto,
  textoTamano,
  tituloDeTipo,
  type PorMedida,
} from "@/lib/homologar";
import { comoEs, motivoFuera, preferenciasVacias, type MisPreferencias } from "@/lib/mis-preferencias";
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
  precio?: number; // el de acá por envase: para buscar otra marca de la misma gama
};

// Otra marca del mismo tipo (PO, 2026-12-06): va aparte, con el precio por
// kilo de los dos lados y las demás que sirven, para «Cambiar».
// Lo que la tarjeta muestra de cada cambio, corto (Fiore, 2026-12-06: «está muy
// cargado»): el tipo una vez, y de cada lado marca + lo que lo distingue + tamaño.
// pagaAca / pagaAlla: lo que cuesta ESA línea en cada tienda (paquete × cuántos),
// para decir la diferencia como la piensa la familia: por bolsa, no por kilo.
export type Corto = { tipo: string; corto: string; cortoAlla: string; aca?: PorMedida; alla?: PorMedida; pagaAca?: number; pagaAlla?: number };

export type OtraMarca = Corto & {
  sku: string; // el de acá
  nombre: string;
  otro: string; // lo que va allá, con cuántos si no es uno por uno
  sku_alla: string;
  marca?: string; // la de acá: «Bimbo»
  mismaMarca?: boolean; // lo que va allá es de tu marca, otro producto (2026-12-10)
  aca?: PorMedida;
  alla?: PorMedida;
  opciones: { sku: string; nombre: string; corto: string; precio?: number; porMedida?: PorMedida; favorita?: boolean; mismaMarca?: boolean }[];
};

export type LadoComparado = {
  tienda: Tienda;
  total?: number; // lo que la tienda cobra por los productos comparados
  iguales?: number; // de ese total, los que son el mismo producto
  parecidos?: number; // y los parecidos (misma marca y tipo, otro tamaño…)
  otraMarca?: number; // y los de otra marca del mismo tipo
  envio?: EnvioDeTienda;
};

export type Comparacion = {
  comparados: number; // el MISMO producto en las dos
  // Parecidos que entran en la cuenta, marcados (aprobado por la PO el
  // 2026-11-28): misma marca y tipo, otro tamaño o una palabra de más.
  parecidos: ({ nombre: string; otro: string } & Partial<Corto>)[];
  otrasMarcas: OtraMarca[];
  origen: LadoComparado;
  destino: LadoComparado;
  // Lo que no entra en la suma, con el porqué en palabras de la familia.
  fuera: { nombre: string; motivo: string; sugerencia?: Sugerencia }[];
  // SKU de origen -> el mismo producto en la otra cadena, para «Pedir en Metro».
  equivalentes: Record<string, ProductoWong>;
  // Cuántos envases van allá cuando la presentación cambia (3 bolsas de 2 kg
  // por 5 kg). Solo los que no son uno por uno.
  unidadesAlla: Record<string, number>;
  // Cada producto de tu lista, como va allá (boletas lado a lado, 2026-12-14):
  // SKU de acá -> lo que se lleva allá y lo que cuesta ESA línea, o por qué no va.
  porLinea: Record<string, LineaAlla>;
};

// Lo más cercano allá cuando no hay nada que se pueda sumar (2026-12-14).
export type Sugerencia = { nombre: string; precio?: number; sku?: string };

export type LineaAlla = {
  sugerencia?: Sugerencia; // se ofrece, no se suma
  corto?: string; // lo que va allá, corto: «Arroz Extra Costeño 5 kg»
  cuantos?: string; // «2» o «1.2 kg»
  paga?: number; // lo que cuesta esa línea allá
  cambio?: "otra marca" | "otro producto" | "otro tamaño";
  // Elegido por la familia aunque el tamaño no se compare (10 unidades contra
  // 250 g): va en la cuenta de allá, pero ese total ya no es la misma compra.
  noComparable?: boolean;
  falta?: string; // por qué no va, en palabras de la familia
};

// Lo que la familia contó en Mis preferencias, para elegir la otra marca.
// «Lo necesito» excluye, una marca a evitar nunca se propone (aquí elegimos
// nosotros), la favorita va primero y «ahorrar» pide la más barata.
function criterio(prefs: MisPreferencias) {
  return {
    excluir: (c: ProductoWong) => !!motivoFuera(c, prefs) || comoEs(prefs, c.marca) === "evitar",
    favorita: (c: ProductoWong) => comoEs(prefs, c.marca) === "favorita",
    masBarata: prefs.valoras.includes("ahorrar"),
  };
}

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
async function equivalentesEn(cadena: Cadena, lineas: LineaAComparar[], prefs: MisPreferencias) {
  const porSku = new Map<string, ProductoWong>();
  const parecidos = new Set<string>();
  const otras = new Map<string, ProductoWong[]>(); // sku de acá → opciones de otra marca, la elegida primero
  const sugeridos = new Map<string, ProductoWong>(); // sku de acá → lo más cercano, que no entra en la cuenta
  const elegidaAntes = (sku: string) => prefs.otraMarca?.[`${cadena.id}:${sku}`];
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
            candidatos.find((c) => parentesco(l, c) === "mismo") ??
            candidatos.find((c) => c.disponible !== false && mismoConOtraEtiqueta(l, c));
          if (igual) {
            porSku.set(l.sku, { ...igual, alternativas: undefined });
            return;
          }
        }
        // Sin el mismo: el parecido más cercano, vendido de la misma forma, y
        // de la presentación que mejor cubre lo que se lleva (la de 5 kg para
        // 3 kg; tres de 2 kg para 5 kg).
        const sobra = (c: ProductoWong) => {
          const n = envasesParaCubrir(l.nombre, l.unidades, c.nombre ?? "");
          const ta = tamanoTotal(l.nombre);
          const tb = tamanoTotal(c.nombre ?? "");
          return n && ta && tb ? Math.abs(n * tb.valor - ta.valor * l.unidades) : Infinity;
        };
        const parecido = candidatos
          .filter((c) => parentesco(l, c) === "parecido" && (c.unidadVenta ?? "un") === (l.unidadVenta ?? "un"))
          .sort((a, b) => sobra(a) - sobra(b))[0];
        if (parecido) {
          porSku.set(l.sku, { ...parecido, alternativas: undefined });
          parecidos.add(l.sku);
          return;
        }
        // Y si su marca no está allá, otra marca del mismo tipo (PO,
        // 2026-12-06). Se busca como lo escribiría una persona («pan de
        // molde»: Makro no contesta «pan molde») y sin la marca.
        for (const q of [consultasMasCortas(l)[0], consultaDeTipo(l)]) {
          if (!q || consultas.includes(q)) continue;
          consultas.push(q);
          const r = await buscarEnWongVtex(q, cadena);
          candidatos.push(...[r, ...(r.alternativas ?? [])].filter((c) => c.encontrado));
        }
        const yaDijo = elegidaAntes(l.sku);
        if (yaDijo === "no") return; // «No quiero otra marca para este»
        const c = criterio(prefs);
        let opciones = otrasMarcasDelMismoTipo(l, candidatos, { ...c, unidades: l.unidades, mismaMarca: true });
        // Lo que ya funcionaba (Cuisine & Co → Bell's): mismas palabras, mismo tamaño.
        if (opciones.length === 0)
          opciones = candidatos
            .map((x) => ({ x, s: semejanzaOtraMarca(l, x) }))
            .filter(({ x, s }) => s > 0 && x.disponible !== false && !c.excluir(x))
            .sort((a, b) => b.s - a.s)
            .map(({ x }) => x);
        if (yaDijo) {
          // La que la familia eligió con «Cambiar», si allá sigue. También la
          // que se le ofreció fuera de la cuenta (otro tamaño que no se compara):
          // si la eligió, va, y se cuenta como lo que es.
          const suya = opciones.find((x) => x.sku === yaDijo) ?? candidatos.find((x) => x.sku === yaDijo && x.disponible !== false);
          if (suya) opciones = [suya, ...opciones.filter((x) => x !== suya)];
        }
        if (opciones[0]) {
          porSku.set(l.sku, { ...opciones[0], alternativas: undefined });
          otras.set(l.sku, opciones.slice(0, 6));
          return;
        }
        // Nada que se pueda sumar: lo más cercano se ofrece igual, fuera de la cuenta.
        const cerca = candidatos.find((x) => x.disponible !== false && x.precio != null && !c.excluir(x) && delMismoTipo(l, x));
        if (cerca) sugeridos.set(l.sku, cerca);
      } catch {
        // Si la otra cadena no contesta para este, queda fuera y se dice que
        // no contestó: no es lo mismo que no tenerlo.
        sinRespuesta.add(l.sku);
      }
    },
    A_LA_VEZ
  );
  return { porSku, parecidos, otras, sinRespuesta, sugeridos };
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
  lugarEnvio?: Lugar,
  prefs: MisPreferencias = preferenciasVacias()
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

  const { porSku: equivalentes, parecidos, otras, sinRespuesta, sugeridos } = await equivalentesEn(destino, lineas, prefs);

  // Cuántos envases van allá: uno por uno si es el mismo tamaño; si cambia la
  // presentación, los que cubren lo que se lleva (PO, 2026-12-06).
  const alla = new Map<string, number>();
  for (const l of lineas) {
    const eq = equivalentes.get(l.sku);
    if (!eq || alPeso(l) || alPeso(eq)) continue;
    const ta = tamanoTotal(l.nombre);
    const tb = tamanoTotal(eq.nombre ?? "");
    if (ta && tb && ta.unidad === tb.unidad && Math.abs(ta.valor - tb.valor) <= Math.max(2, ta.valor * 0.02)) continue;
    const n = envasesParaCubrir(l.nombre, l.unidades, eq.nombre ?? "");
    if (n != null) alla.set(l.sku, n);
    else if (parecidos.has(l.sku)) alla.set(l.sku, 0); // no se puede cubrir: queda fuera
  }
  const unidadesAlla = (l: LineaAComparar) => alla.get(l.sku) ?? l.unidades;

  // Primera pasada: qué hay hoy en cada tienda.
  const mapeadas = lineas.filter((l) => equivalentes.has(l.sku));
  // La más cercana puede no repartir ahí: Metro Atocongo contesta
  // «cannotBeDelivered» a sus propias coordenadas (2026-12-05) y todo salía «hoy
  // no hay». Si no tiene nada, se prueba la siguiente (hasta tres) y se dice cuál.
  const deMapeadas = mapeadas.map((l) => ({ sku: equivalentes.get(l.sku)!.sku!, unidades: Math.max(1, unidadesAlla(l)) }));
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
    if (!eq) {
      const sug = sugeridos.get(l.sku);
      fuera.push({
        nombre: l.nombre,
        motivo: sinRespuesta.has(l.sku)
          ? `${destino.nombre} no contestó a tiempo`
          : sug
            ? `no está en ${destino.nombre}; lo más cercano no se puede comparar`
            : `no está en ${destino.nombre}, ni otra marca del mismo tipo`,
        ...(sug ? { sugerencia: { nombre: sug.nombre ?? "", precio: sug.precio, sku: sug.sku } } : {}),
      });
    }
    else if ((eq.cantidadMinima ?? 1) !== (l.cantidadMinima ?? 1) && !(alPeso(l) && alPeso(eq)))
      fuera.push({ nombre: l.nombre, motivo: `${destino.nombre} lo vende en otra medida` });
    else if (alla.get(l.sku) === 0)
      fuera.push({
        nombre: l.nombre,
        motivo: `${destino.nombre} solo lo tiene de ${textoTamano(eq.nombre) ?? "otro tamaño"}`,
      });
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
    ls.map((l) => ({ sku: equivalentes.get(l.sku)!.sku!, unidades: unidadesAlla(l) }));
  // Los de otro paso van con los parecidos: no es el mismo carrito, es el mismo
  // peso. Allá se valoran con su precio por kilo × el peso de acá.
  const esOtroPaso = (l: LineaAComparar) => otroPaso(l, equivalentes.get(l.sku)!);
  const deOtraMarca = comparables.filter((l) => otras.has(l.sku));
  const iguales = comparables.filter((l) => !otras.has(l.sku) && !parecidos.has(l.sku) && !esOtroPaso(l) && !alla.has(l.sku));
  const similares = comparables.filter(
    (l) => !otras.has(l.sku) && (parecidos.has(l.sku) || esOtroPaso(l) || alla.has(l.sku))
  );
  const porKiloAlla = new Map(hoyDestino.lineas.map((x) => [x.sku, x.precio]));
  const pesados = similares.filter(esOtroPaso);
  const alPesoAlla = pesados.reduce(
    (t, l) => t + Math.round((porKiloAlla.get(equivalentes.get(l.sku)!.sku!) ?? 0) * kilos(l) * 100) / 100,
    0
  );
  const similaresPorCarrito = similares.filter((l) => !esOtroPaso(l));
  const valorar = (cat: typeof catOrigen, ls: { sku: string; unidades: number }[], t: Tienda) =>
    ls.length ? cat.precios(ls, t).then((r) => r.total) : Promise.resolve(0);
  const [oIg, oPa, oOm, dIg, dPa, dOm, eOrigen, eDestino] = await Promise.all([
    valorar(catOrigen, deOrigen(iguales), origen.tienda),
    valorar(catOrigen, deOrigen(similares), origen.tienda),
    valorar(catOrigen, deOrigen(deOtraMarca), origen.tienda),
    valorar(catDestino, deDestino(iguales), tiendaDestino),
    valorar(catDestino, deDestino(similaresPorCarrito), tiendaDestino).then((t) =>
      t == null ? t : Math.round((t + alPesoAlla) * 100) / 100
    ),
    valorar(catDestino, deDestino(deOtraMarca), tiendaDestino),
    lugarEnvio && comparables.length ? catOrigen.envio(deOrigen(comparables), lugarEnvio).catch(() => undefined) : undefined,
    lugarEnvio && comparables.length ? catDestino.envio(deDestino(comparables), lugarEnvio).catch(() => undefined) : undefined,
  ]);
  const suma = (a?: number, b?: number, c?: number) =>
    comparables.length && a != null && b != null && c != null ? Math.round((a + b + c) * 100) / 100 : undefined;
  // «2 × Aceite Primor 1.8 L (3.6 L)»: cuántos van allá, dicho, nunca en silencio.
  const cuantos = (l: LineaAComparar, eq: ProductoWong) => {
    const n = alla.get(l.sku);
    return n && n !== l.unidades ? `${n} × ${eq.nombre ?? ""} (${textoTamano(eq.nombre, n) ?? ""})` : eq.nombre ?? "";
  };
  const precioAlla = new Map(hoyDestino.lineas.map((x) => [x.sku, x.precio]));
  const precioAca = new Map(hoyOrigen.lineas.map((x) => [x.sku, x.precio]));
  const plata = (n?: number) => (n == null || !Number.isFinite(n) ? undefined : Math.round(n * 100) / 100);
  const paga = (unit: number | undefined, cuantos: number) => (unit == null ? undefined : plata(unit * cuantos));

  const porLinea: Record<string, LineaAlla> = {};
  const deOtraMarcaSet = new Set(deOtraMarca.map((l) => l.sku));
  const similaresSet = new Set(similares.map((l) => l.sku));
  for (const l of lineas) {
    const eq = equivalentes.get(l.sku);
    const f = fuera.find((x) => x.nombre === l.nombre);
    if (!eq || f || !comparables.includes(l)) {
      porLinea[l.sku] = { falta: f?.motivo ?? `no está en ${destino.nombre}`, sugerencia: f?.sugerencia };
      continue;
    }
    const n = alla.get(l.sku);
    if (esOtroPaso(l)) {
      const kg = porKiloAlla.get(eq.sku!);
      porLinea[l.sku] = { corto: eq.nombre ?? nombreCorto(eq), cuantos: formatearCantidad(kilos(l), "kg"), paga: paga(kg, kilos(l)), cambio: "otro tamaño" };
      continue;
    }
    const cuantas = n ?? l.unidades;
    const mismaMarca =
      !!l.marca && normal(eq.marca).replace(/\s/g, "") === normal(l.marca).replace(/\s/g, "");
    const ta = tamanoTotal(l.nombre);
    const tb = tamanoTotal(eq.nombre ?? "");
    const noComparable = deOtraMarcaSet.has(l.sku) && (!ta || !tb || ta.unidad !== tb.unidad);
    porLinea[l.sku] = {
      noComparable: noComparable || undefined,
      corto: eq.nombre ?? nombreCorto(eq),
      cuantos: alPeso(eq) ? formatearCantidad(kilos(l), "kg") : String(cuantas),
      paga: alPeso(eq) ? paga(precioAlla.get(eq.sku!), kilos(l)) : paga(precioAlla.get(eq.sku!) ?? eq.precio, cuantas),
      cambio: noComparable
        ? "otro tamaño"
        : deOtraMarcaSet.has(l.sku)
        ? mismaMarca
          ? "otro producto"
          : "otra marca"
        : similaresSet.has(l.sku)
          ? "otro tamaño"
          : undefined,
    };
  }

  return {
    porLinea,
    comparados: iguales.length,
    parecidos: similares.map((l) => {
      const eq = equivalentes.get(l.sku)!;
      const kg = porKiloAlla.get(eq.sku!);
      const peso = formatearCantidad(kilos(l), "kg");
      const n = alla.get(l.sku);
      const aca = porMedida(l.nombre, precioAca.get(l.sku));
      return {
        nombre: l.nombre,
        tipo: tituloDeTipo(l),
        corto: nombreCorto(l),
        cortoAlla: esOtroPaso(l) ? `${nombreCorto(eq)} · ${peso}` : `${n && n !== l.unidades ? `${n} × ` : ""}${nombreCorto(eq)}`,
        aca: esOtroPaso(l) ? (precioAca.get(l.sku) ? { precio: precioAca.get(l.sku)!, medida: "kg" as const } : undefined) : aca,
        alla: esOtroPaso(l) ? (kg ? { precio: kg, medida: "kg" as const } : undefined) : porMedida(eq.nombre, precioAlla.get(eq.sku!)),
        otro: esOtroPaso(l) && kg
          ? `${eq.nombre ?? ""} · ${peso} a S/ ${kg.toFixed(2)} el kg`
          : alla.has(l.sku) && porMedida(eq.nombre, precioAlla.get(eq.sku!))
            ? `${cuantos(l, eq)} · ${aTexto(porMedida(eq.nombre, precioAlla.get(eq.sku!))!)}`
            : eq.nombre ?? "",
        pagaAca: paga(precioAca.get(l.sku), kilos(l)),
        pagaAlla: esOtroPaso(l) ? paga(kg, kilos(l)) : paga(precioAlla.get(eq.sku!), n ?? l.unidades),
      };
    }),
    otrasMarcas: deOtraMarca.map((l) => {
      const eq = equivalentes.get(l.sku)!;
      const c = criterio(prefs);
      const n = alla.get(l.sku);
      const deTuMarca = (o: ProductoWong) =>
        (!!l.marca && normal(o.marca).replace(/\s/g, "") === normal(l.marca).replace(/\s/g, "")) || undefined;
      return {
        sku: l.sku,
        nombre: l.nombre,
        marca: l.marca,
        mismaMarca: deTuMarca(eq),
        tipo: tituloDeTipo(l),
        corto: nombreCorto(l),
        cortoAlla: `${n && n !== l.unidades ? `${n} × ` : ""}${nombreCorto(eq)}`,
        otro: cuantos(l, eq),
        sku_alla: eq.sku!,
        aca: porMedida(l.nombre, precioAca.get(l.sku) ?? l.precio),
        alla: porMedida(eq.nombre, precioAlla.get(eq.sku!) ?? eq.precio),
        pagaAca: paga(precioAca.get(l.sku) ?? l.precio, kilos(l)),
        pagaAlla: paga(precioAlla.get(eq.sku!) ?? eq.precio, n ?? l.unidades),
        opciones: (otras.get(l.sku) ?? []).map((o) => ({
          sku: o.sku!,
          nombre: o.nombre ?? "",
          corto: nombreCorto(o),
          precio: o.sku === eq.sku ? precioAlla.get(o.sku!) ?? o.precio : o.precio,
          porMedida: porMedida(o.nombre, o.sku === eq.sku ? precioAlla.get(o.sku!) ?? o.precio : o.precio),
          favorita: c.favorita(o) || undefined,
          mismaMarca: deTuMarca(o),
        })),
      };
    }),
    origen: { tienda: origen.tienda, total: suma(oIg, oPa, oOm), iguales: oIg, parecidos: oPa, otraMarca: oOm, envio: eOrigen },
    destino: { tienda: tiendaDestino, total: suma(dIg, dPa, dOm), iguales: dIg, parecidos: dPa, otraMarca: dOm, envio: eDestino },
    fuera,
    equivalentes: Object.fromEntries(equivalentes),
    unidadesAlla: Object.fromEntries([...alla].filter(([, n]) => n > 0)),
  };
}

const aTexto = (m: PorMedida) => `S/ ${m.precio.toFixed(2)} ${m.medida === "un" ? "c/u" : `el ${m.medida}`}`;
