// La tienda de la familia. NO es una integración con Wong: es una preferencia de
// compra, del mismo tipo que "compro Gloria" o "el arroz de 5 kg". Por eso vive
// en el perfil (lib/preferencias.ts) y no en una sesión ni en un token.
//
// 🧱 Contrato, como todo proveedor externo: el producto no conoce a Wong,
// conoce `CatalogoDeTienda`. El día que la preferencia diga "Plaza Vea
// Primavera", cambia la implementación y no el modelo mental de nadie.
//
// POR QUÉ EXISTE ESTE ARCHIVO, medido el 2026-08-03 contra wong.pe: el catálogo
// público NO tiene tienda. Devuelve `AvailableQuantity: 100` para todo y un
// precio único. La realidad es otra: la misma trucha cuesta S/ 30.50 en
// Miraflores, S/ 33.90 en San Isidro y NO EXISTE en Los Olivos. De una compra
// semanal de 35 productos, 12 no estaban en una zona real de Lima. Los
// enseñábamos todos, con precio, sumados al total.
//
// La pieza que lo arregla es `orderForms/simulation`, que es la que Wong usa
// para calcular su propio carrito. Con ella dejamos de CALCULAR el total y
// pasamos a PREGUNTARLO. Un total que calculamos nosotros puede desviarse de lo
// que cobra la tienda; uno que nos da la tienda, no.

import { cadenaDe, type Cadena, type CadenaId } from "@/lib/cadenas";
import { buscarEnWongVtex } from "@/lib/wongvtex";
import { preciosConTarjeta, teasersDeCatalogo, type ConTarjeta, type Teaser } from "@/lib/tarjetas";

const TIMEOUT_MS = 9000;

// Dirección, canal de venta y seller salen de la cadena (lib/cadenas.ts): son
// los mismos que usa la entrega. Ver lib/entrega.ts.

export type Tienda = {
  id: string;
  nombre: string; // "Wong Óvalo Gutiérrez"
  // Opcional: una tienda guardada antes de que hubiera cadenas es de Wong.
  cadena?: CadenaId;
  distrito?: string;
  codigoPostal?: string; // lo necesitan las cadenas que ubican por código postal
  direccion?: string; // «Avenida Santiago de Surco 15039», tal cual la publica la cadena
  lon: number;
  lat: number;
};

// Lo que la tienda dice de un producto concreto. `disponible: false` no es un
// error: es una respuesta, y de las importantes.
export type PrecioEnTienda = {
  sku: string;
  precio?: number; // soles por unidad de venta (kg o pieza)
  disponible: boolean;
  // Si esta tienda rebaja hoy: su precio regular (se tacha como «antes»).
  precioAntes?: number;
  // Precio con tarjeta sobre el precio de ESTA tienda. Ausente = no se pudo
  // preguntar (se conserva lo que ya sabíamos); [] = hoy no hay.
  conTarjeta?: ConTarjeta[];
};

export type PreciosDeTienda = {
  tienda: string;
  lineas: PrecioEnTienda[];
  // El total tal y como lo calcula la tienda, no como lo calculamos nosotros.
  // Es la razón de ser de todo esto.
  total?: number;
  // Cómo lo enseña la tienda en su carrito, si resta rebajas aparte: Plaza Vea
  // pone «Subtotal» con precios de lista y debajo «Descuentos». Mismo total,
  // otros números: la boleta los repite para que la familia los reconozca.
  desglose?: { subtotal: number; descuentos: number };
};

export type LineaAValorar = { sku: string; unidades: number };

// Lo que la tienda cobraría por llevar la compra a un lugar. Es SU tarifa, tal
// cual la devuelve: no la calculamos ni la estimamos. `hay: false` también es
// una respuesta: la tienda no hace despacho a esa zona.
export type EnvioDeTienda = {
  hay: boolean;
  precio?: number; // soles, la franja más barata
  precioMaximo?: number; // si otras franjas cuestan más
  desde?: string; // ISO, inicio de la primera franja a ese precio
  hasta?: string; // ISO
};

export type Lugar = { lon: number; lat: number; codigoPostal?: string };

export interface CatalogoDeTienda {
  tiendas(): Promise<Tienda[]>;
  // `punto`: la casa de la familia, si se sabe. Ver `precios` abajo.
  precios(lineas: LineaAValorar[], tienda: Tienda, punto?: { lat: number; lon: number }): Promise<PreciosDeTienda>;
  envio(lineas: LineaAValorar[], lugar: Lugar): Promise<EnvioDeTienda>;
  // Qué tienda despacha a esa dirección, según la propia cadena (PO, 2026-12-03:
  // «con tu ubicación se elige el supermercado que abastece tu dirección»).
  // Devuelve el código de su almacén («T115»), o null si no despacha ahí.
  despacha(lugar: Lugar): Promise<string | null>;
}

// --- Implementación Wong ------------------------------------------------------

// Puntos desde los que preguntamos por tiendas. NO son la ubicación de nadie: la
// API de puntos de retiro solo sabe responder "las 30 más cercanas a aquí", así
// que barremos el país con anclas fijas y unimos. La familia elige de la lista;
// nunca inferimos dónde está.
const ANCLAS: [number, number][] = [
  [-77.0428, -12.0464], // Lima centro
  [-77.0300, -12.1200], // Miraflores
  [-76.9900, -12.1450], // Surco
  [-77.0700, -11.9700], // Los Olivos
  [-77.1200, -12.0500], // Callao
  [-76.9200, -12.0300], // Ate
  [-77.0200, -12.1800], // Chorrillos
  [-76.9950, -11.9800], // San Juan de Lurigancho
  [-76.9500, -12.0800], // La Molina
  [-76.7000, -11.9400], // Chosica
  [-76.5300, -12.7900], // Asia
];

type PuntoVtex = {
  pickupPoint?: {
    id?: string;
    friendlyName?: string;
    address?: { street?: string; number?: string; neighborhood?: string; city?: string; postalCode?: string; geoCoordinates?: number[] };
  };
};

// El directorio cambia como mucho cuando abre una tienda: no tiene sentido
// pedirlo en cada compra. Doce llamadas cacheadas seis horas.
const cache = new Map<CadenaId, { ts: number; tiendas: Tienda[] }>();
const VIDA_CACHE_MS = 6 * 60 * 60 * 1000;

const limpiar = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

// Las promociones de cada SKU, del catálogo público (de 50 en 50).
async function teasersPorSku(base: string, skus: string[]) {
  const porSku = new Map<string, Teaser[]>();
  type Oferta = { PromotionTeasers?: Parameters<typeof teasersDeCatalogo>[0] };
  for (let i = 0; i < skus.length; i += 50) {
    const fq = skus.slice(i, i + 50).map((s) => `fq=skuId:${encodeURIComponent(s)}`).join("&");
    const res = await fetch(`${base}/api/catalog_system/pub/products/search?${fq}&_from=0&_to=49`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`catálogo ${res.status}`);
    const productos = (await res.json()) as {
      items?: { itemId?: string; sellers?: { commertialOffer?: Oferta }[] }[];
    }[];
    for (const p of productos)
      for (const it of p.items ?? [])
        if (it.itemId)
          porSku.set(it.itemId, teasersDeCatalogo(it.sellers?.[0]?.commertialOffer?.PromotionTeasers));
  }
  return porSku;
}

export function catalogoDeTienda(cadena: Cadena): CatalogoDeTienda {
  const { base, canal, seller, zona } = cadena;

  // Dónde está la tienda, en el idioma que entiende la simulación de su cadena.
  //   · Wong/Metro: coordenadas. Medido: el código postal NO sirve en esas
  //     cuentas —devuelve todo sin stock—, que es justo lo único que daría una
  //     geolocalización por IP.
  //   · Plaza Vea: con coordenadas solas contesta «cannotBeDelivered»; con la
  //     dirección (código postal + coordenadas) en shippingData, sí (2026-11-27).
  const zonaDe = (t: Tienda) =>
    zona === "coordenadas" || !t.codigoPostal
      ? { geoCoordinates: [t.lon, t.lat] }
      : {
          shippingData: {
            address: {
              addressType: "search",
              country: "PER",
              postalCode: t.codigoPostal,
              geoCoordinates: [t.lon, t.lat],
            },
          },
        };
  return {
  async tiendas() {
    const guardado = cache.get(cadena.id);
    if (guardado && Date.now() - guardado.ts < VIDA_CACHE_MS) return guardado.tiendas;

    const respuestas = await Promise.all(
      ANCLAS.map(async ([lon, lat]) => {
        try {
          const res = await fetch(
            `${base}/api/checkout/pub/pickup-points?geoCoordinates=${lon};${lat}&sc=${canal}`,
            { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) }
          );
          if (!res.ok) return [];
          const d = await res.json();
          return (d?.items ?? d ?? []) as PuntoVtex[];
        } catch {
          return []; // un ancla caída no puede tumbar el directorio entero
        }
      })
    );

    const porNombre = new Map<string, Tienda>();
    for (const punto of respuestas.flat()) {
      const p = punto.pickupPoint;
      const bruto = p?.friendlyName ?? "";
      const coords = p?.address?.geoCoordinates;
      // Cada cadena dice cuáles de estas entradas son sus tiendas y cómo se
      // llaman (lib/cadenas.ts). El directorio de Wong trae también los Metro,
      // y una tienda se atiende con el catálogo, los precios y el carrito de SU
      // cadena, nunca con los de otra.
      const capturado = bruto.match(cadena.puntoDeRetiro)?.[1]?.trim();
      const nombre = capturado && cadena.prefijo ? `${cadena.prefijo} ${capturado}` : capturado;
      if (!nombre || !coords || coords.length < 2) continue;
      // La misma tienda llega también en MAYÚSCULAS por otra vía: fuera.
      if (nombre === nombre.toUpperCase()) continue;

      const clave = limpiar(nombre);
      if (porNombre.has(clave)) continue;
      porNombre.set(clave, {
        id: p?.id ?? clave,
        nombre,
        cadena: cadena.id,
        distrito: p?.address?.neighborhood ?? undefined,
        codigoPostal: p?.address?.postalCode ?? undefined,
        direccion: [p?.address?.street?.trim(), p?.address?.number?.trim()].filter(Boolean).join(" ") || undefined,
        lon: coords[0],
        lat: coords[1],
      });
    }

    const tiendas = [...porNombre.values()].sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es")
    );
    if (tiendas.length > 0) cache.set(cadena.id, { ts: Date.now(), tiendas });
    return tiendas;
  },

  async precios(lineas, tienda, punto) {
    if (lineas.length === 0) return { tienda: tienda.nombre, lineas: [] };
    // ¿Hay o no hay? Lo dice el almacén que despacha a la CASA, no el de la
    // tienda (auditoría 2026-12-11, A-05): Metro San Juan de Miraflores, con sus
    // coordenadas, decía «no hay» arroz Valle Norte y pollo entero; con las de
    // una casa en Surco, el mismo pedido salía disponible (lo despacha otro
    // almacén). Solo en las cadenas que ubican por coordenadas (Wong, Metro);
    // Plaza Vea necesita el código postal de la tienda.
    const donde = punto && zona === "coordenadas" ? { ...tienda, lat: punto.lat, lon: punto.lon } : tienda;
    // La simulación trae las promociones de tarjeta, pero sin decir de qué
    // producto son. El catálogo sí las da por producto: se le pregunta a la vez,
    // y si no contesta, el precio de siempre sigue valiendo.
    const promos = teasersPorSku(base, lineas.map((l) => l.sku)).catch(() => undefined);

    const res = await fetch(`${base}/api/checkout/pub/orderForms/simulation?sc=${canal}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        items: lineas.map((l) => ({ id: l.sku, quantity: l.unidades, seller })),
        country: "PER",
        ...zonaDe(donde),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    // Igual que el catálogo: un fallo de transporte LANZA y quien llama degrada.
    if (!res.ok) throw new Error(`simulation ${res.status}`);
    const d = await res.json();

    const porSku = new Map<
      string,
      {
        price?: number;
        listPrice?: number;
        sellingPrice?: number;
        tax?: number;
        availability?: string;
        unitMultiplier?: number;
        quantity?: number;
        priceDefinition?: { total?: number };
      }
    >();
    for (const it of d?.items ?? []) porSku.set(String(it.id), it);
    const teasers = await promos;

    return {
      tienda: tienda.nombre,
      // Un SKU que no vuelve en la respuesta no existe para esta tienda. Ausencia
      // es respuesta: se marca como no disponible, no como desconocido.
      lineas: lineas.map((l) => {
        const it = porSku.get(l.sku);
        // `price` es el de lista; `sellingPrice`, el que se cobra tras las
        // rebajas de la tienda (Plaza Vea: leche Gloria 24.60 → 19.90, y el
        // total ya lo resta en «Discounts»). Se enseña el que se cobra.
        // ⚠️ `price` es por kilo, pero `sellingPrice` es por PASO de venta
        // (`unitMultiplier`): tomate italiano de 150 en 150 g da price 719 y
        // sellingPrice 107 (2026-12-05: la app decía S/ 0.92 el kilo). Se lleva
        // al kilo antes de comparar; menos de 2% de diferencia es redondeo del paso.
        const multiplo = it?.unitMultiplier && it.unitMultiplier > 0 ? it.unitMultiplier : 1;
        const vende = it?.sellingPrice != null && it.sellingPrice > 0 ? it.sellingPrice / multiplo : undefined;
        // 🧾 Lo que de verdad cobra la tienda por ESAS unidades es
        // `priceDefinition.total`. Plaza Vea redondea el precio de cada paso y
        // no todos los pasos cuestan igual: limón a S/ 4.59 el kilo con rebaja,
        // 4 pasos de 50 g = 0.21 + 0.21 + 0.21 + 0.20 = S/ 0.83, mientras que
        // `sellingPrice` decía 0.20 por paso (S/ 0.80). La boleta decía 0.80 y
        // el carrito 0.83 (2026-12-10). Si la tienda da el total de la línea,
        // el precio por kilo sale de ahí y la cuenta cuadra al céntimo.
        const total = it?.priceDefinition?.total;
        const delTotal =
          total != null && total > 0 && it?.quantity && it.quantity > 0 ? total / it.quantity / multiplo : undefined;
        const cobra =
          delTotal != null
            ? delTotal
            : vende != null && it?.price != null && vende < it.price * 0.98
              ? Math.round(vende)
              : it?.price;
        // Flora y Fauna publica sin IGV y lo suma en `tax` (por unidad): se
        // enseña lo que se paga. En Wong/Metro/Plaza Vea `tax` es 0.
        const precio = cobra != null ? (cobra + (it?.tax ?? 0)) / 100 : undefined;
        // El regular es `listPrice` (o `price`, si la tienda no lo da).
        const lista = Math.max(it?.listPrice ?? 0, it?.price ?? 0);
        const regular = cobra != null && lista > cobra ? Math.round(lista * (1 + (it?.tax ?? 0) / cobra)) / 100 : undefined;
        const precioAntes = regular && precio && regular >= precio * 1.03 && regular <= precio * 2 ? regular : undefined;
        return {
          sku: l.sku,
          precio,
          precioAntes,
          disponible: it?.availability === "available",
          conTarjeta:
            teasers && precio
              ? preciosConTarjeta(teasers.get(l.sku) ?? [], precio, it?.listPrice ? it.listPrice / 100 : undefined)
              : teasers
                ? []
                : undefined,
        };
      }),
      total: sumarTotales(d),
      desglose: desgloseDe(d),
    };
  },

  // Medido el 2026-11-27 contra wong.pe: el precio del despacho NO viene en
  // `sla.price` (sale 0) sino en cada franja horaria de
  // `availableDeliveryWindows[].price`. Para Miraflores, «Despacho a domicilio»
  // a S/ 9.90 y el retiro en tienda gratis. La dirección se da como
  // coordenadas: el código postal no sirve en esta cuenta (ver `precios`).
  async envio(lineas, lugar) {
    if (lineas.length === 0) return { hay: false };
    const res = await fetch(`${base}/api/checkout/pub/orderForms/simulation?sc=${canal}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        items: lineas.map((l) => ({ id: l.sku, quantity: l.unidades, seller })),
        country: "PER",
        // Plaza Vea solo da tarifas con el código postal también arriba.
        ...(zona === "coordenadas" ? { geoCoordinates: [lugar.lon, lugar.lat] } : { postalCode: lugar.codigoPostal }),
        shippingData: {
          address: {
            addressType: "residential",
            country: "PER",
            geoCoordinates: [lugar.lon, lugar.lat],
            ...(zona === "codigoPostal" ? { postalCode: lugar.codigoPostal } : {}),
          },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`simulation ${res.status}`);
    return leerEnvio(await res.json());
  },

  // Medido el 2026-12-03 en wong.pe y metro.pe: la simulación con la dirección
  // trae, en el despacho a domicilio, el almacén que lo atiende
  // (`deliveryIds[].warehouseId` = «T115-Comun» → Wong Aldabas). Hace falta un
  // producto cualquiera para simular: se toma el primero que dé el buscador.
  async despacha(lugar) {
    // Un producto cualquiera que la cadena venda, con el buscador de siempre,
    // que sigue las redirecciones. Plaza Vea y Makro contestan a «arroz» (y a
    // casi todo) con una redirección a su categoría y SIN productos: por eso
    // Plaza Vea nunca «despachaba» y la app proponía un Wong a 2 km aunque
    // hubiera un Plaza Vea a dos cuadras (PO, 2026-12-05).
    const muestra = await buscarEnWongVtex("arroz", cadena);
    if (muestra.degradado) throw new Error("buscador");
    const sku = muestra.encontrado ? muestra.sku : undefined;
    if (!sku) return null;
    const res = await fetch(`${base}/api/checkout/pub/orderForms/simulation?sc=${canal}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        items: [{ id: sku, quantity: 1, seller }],
        country: "PER",
        ...(zona === "coordenadas" ? { geoCoordinates: [lugar.lon, lugar.lat] } : { postalCode: lugar.codigoPostal }),
        shippingData: {
          address: {
            addressType: "residential",
            country: "PER",
            geoCoordinates: [lugar.lon, lugar.lat],
            ...(zona === "codigoPostal" ? { postalCode: lugar.codigoPostal } : {}),
          },
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`simulation ${res.status}`);
    return almacenQueDespacha(await res.json());
  },
  };
}

export function almacenQueDespacha(d: unknown): string | null {
  const info = (d as { logisticsInfo?: { slas?: (SlaVtex & { deliveryIds?: { warehouseId?: string }[] })[] }[] })?.logisticsInfo ?? [];
  for (const li of info)
    for (const sla of li.slas ?? []) {
      if (sla.deliveryChannel !== "delivery") continue;
      const w = sla.deliveryIds?.[0]?.warehouseId;
      if (w) return w.split("-")[0];
    }
  return null;
}

/** La tienda del directorio que corresponde a ese almacén («T115» → …_T115). */
export function tiendaDelAlmacen(tiendas: Tienda[], cadena: string, codigo: string): Tienda | undefined {
  const c = codigo.toLowerCase();
  return tiendas.find(
    (t) => (t.cadena ?? "wong") === cadena && (t.id.toLowerCase().endsWith(`_${c}`) || t.id.toLowerCase().includes(`${c}wio`) || t.id.toLowerCase().includes(`pp002${c}`))
  );
}

type FranjaVtex = { startDateUtc?: string; endDateUtc?: string; price?: number };
type SlaVtex = { id?: string; deliveryChannel?: string; price?: number; availableDeliveryWindows?: FranjaVtex[] };

function leerEnvio(d: unknown): EnvioDeTienda {
  const info = (d as { logisticsInfo?: { slas?: SlaVtex[] }[] })?.logisticsInfo ?? [];
  // Cada modalidad de despacho llega repetida por producto. Lo que cobra es la
  // suma de su `price` en todos los productos (Plaza Vea reparte ahí sus S/ 8.90:
  // 1.78 + 5.34 + 1.78) más el precio de la franja (Wong pone ahí sus S/ 9.90 y
  // deja `price` en 0). La franja es de toda la compra: se cuenta una vez.
  const porSla = new Map<string, { base: number; ventanas: FranjaVtex[] }>();
  for (const li of info) {
    for (const sla of li.slas ?? []) {
      if (sla.deliveryChannel !== "delivery") continue;
      const clave = sla.id ?? "";
      const ya = porSla.get(clave) ?? { base: 0, ventanas: sla.availableDeliveryWindows ?? [] };
      ya.base += typeof sla.price === "number" ? sla.price : 0;
      porSla.set(clave, ya);
    }
  }
  const franjas: { precio: number; desde?: string; hasta?: string }[] = [];
  for (const { base, ventanas } of porSla.values()) {
    if (ventanas.length === 0) franjas.push({ precio: base });
    for (const v of ventanas)
      if (typeof v.price === "number")
        franjas.push({ precio: base + v.price, desde: v.startDateUtc, hasta: v.endDateUtc });
  }
  if (franjas.length === 0) return { hay: false };
  const min = Math.min(...franjas.map((f) => f.precio));
  const max = Math.max(...franjas.map((f) => f.precio));
  const primera = franjas
    .filter((f) => f.precio === min && f.desde)
    .sort((a, b) => (a.desde! < b.desde! ? -1 : 1))[0];
  return {
    hay: true,
    precio: Math.round(min) / 100,
    precioMaximo: max > min ? Math.round(max) / 100 : undefined,
    desde: primera?.desde,
    hasta: primera?.hasta,
  };
}

// La tienda de una cadena, por su id. Lo que no se reconoce es Wong.
export function catalogoDeLaTienda(tienda?: Pick<Tienda, "cadena">): CatalogoDeTienda {
  return catalogoDeTienda(cadenaDe(tienda?.cadena));
}

// VTEX devuelve el total desglosado ("Items", "Discounts", "Shipping"…). Nos
// quedamos con los conceptos de producto: el envío no es parte de la compra que
// preparamos y sumarlo aquí sería otro monto inexplicable.
function sumarTotales(d: unknown): number | undefined {
  const totals = (d as { totals?: { id?: string; value?: number }[] })?.totals;
  if (!Array.isArray(totals)) return undefined;
  const suma = totals
    .filter((t) => t.id === "Items" || t.id === "Discounts" || t.id === "Tax")
    .reduce((s, t) => s + (t.value ?? 0), 0);
  return Number.isFinite(suma) ? Math.round(suma) / 100 : undefined;
}

function desgloseDe(d: unknown): PreciosDeTienda["desglose"] {
  const totals = (d as { totals?: { id?: string; value?: number }[] })?.totals;
  if (!Array.isArray(totals)) return undefined;
  const de = (id: string) => totals.find((t) => t.id === id)?.value ?? 0;
  // Con impuesto aparte (Flora y Fauna) el subtotal de la tienda no es el de
  // lista: no se repite un número que la familia no va a ver.
  if (de("Tax") !== 0 || de("Discounts") >= 0 || de("Items") <= 0) return undefined;
  return { subtotal: de("Items") / 100, descuentos: de("Discounts") / 100 };
}
