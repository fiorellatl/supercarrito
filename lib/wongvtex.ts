// WongVTEX: conector real a Wong usando su API pública de VTEX.
// GET /api/io/_v/api/intelligent-search/product_search/?query=<texto>
// Devuelve el MISMO ProductoWong que FakeWong. Nada de scraping.
//
// Por qué Intelligent Search y no `catalog_system/pub/products/search` (cambio
// del 2026-11-27, medido contra wong.pe): el buscador viejo solo cruza texto y
// contestaba «leche» con un chocolate, «azúcar» con un azucarero de Snoopy y
// «atún» con un mueble. Intelligent Search es el buscador que usa la propia
// web de la tienda, es igual de público y devuelve los productos con la MISMA
// forma (items, sellers, commertialOffer, measurementUnit, unitMultiplier).
// Con él: leche → Leche Entera Danlac, azúcar → Azúcar Rubia, atún → Atún Primor.
//
// Degradación: ante un fallo de transporte (timeout, 429, 403, 5xx, endpoint
// caído) LANZA un error; el dispatcher (lib/wong.ts) lo captura y usa FakeWong.
// Una respuesta válida pero vacía NO es un fallo: se devuelve "no encontrado".

import { ofertaHastaDe, type ProductoWong } from "@/lib/catalog";
import { CADENA_POR_DEFECTO, type Cadena } from "@/lib/cadenas";
import { preciosConTarjeta, teasersDeIS } from "@/lib/tarjetas";
const TIMEOUT_MS = 8000;

// Forma parcial de la respuesta VTEX (solo lo que usamos).
type VtexOffer = {
  Price?: number;
  ListPrice?: number;
  Tax?: number; // Flora y Fauna: el IGV aparte, por unidad
  IsAvailable?: boolean;
  AvailableQuantity?: number;
  PriceValidUntil?: string;
  teasers?: Parameters<typeof teasersDeIS>[0];
};
type VtexItem = {
  itemId?: string;
  name?: string;
  measurementUnit?: string;
  ean?: string;
  unitMultiplier?: number;
  images?: { imageUrl?: string }[];
  sellers?: { commertialOffer?: VtexOffer }[];
};
export type VtexProduct = {
  productId?: string;
  productName?: string;
  brand?: string;
  linkText?: string;
  link?: string;
  categories?: string[];
  productReference?: string;
  items?: VtexItem[];
};

export async function buscarEnWongVtex(
  ingrediente: string,
  cadena: Cadena = CADENA_POR_DEFECTO
): Promise<ProductoWong> {
  // Ciclo 5: pedimos el Top-6, no el primero. Las alternativas son la materia
  // prima de la corrección y, por tanto, de todo el aprendizaje del perfil.
  // Pedimos 10: la reordenación por clase (lib/cart.ts) necesita margen para
  // pasar por delante el producto suelto cuando la tienda pone primero los packs.
  const url = `${cadena.base}/api/io/_v/api/intelligent-search/product_search/?query=${encodeURIComponent(
    ingrediente
  )}&count=24&page=1&locale=es-PE`;

  // fetch lanza en timeout/red; !ok lo convertimos en throw -> el dispatcher degrada.
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`VTEX HTTP ${res.status}`); // 403/429/5xx/endpoint caído
  }

  const json = (await res.json()) as { products?: VtexProduct[]; redirect?: string };
  let data = json?.products;
  if ((!Array.isArray(data) || data.length === 0) && json?.redirect) {
    data = await seguirRedireccion(json.redirect, cadena, ingrediente);
  }
  if (!Array.isArray(data) || data.length === 0) {
    return { ingrediente, encontrado: false, motivo: "sin resultados", proveedor: cadena.id };
  }

  // Mapeamos todos y nos quedamos con los que tienen precio. El primero es el
  // elegido por defecto (orden de relevancia de Wong); el resto, alternativas.
  const candidatos = data.map((p) => mapear(ingrediente, p, cadena)).filter((c) => c.encontrado);
  if (candidatos.length === 0) {
    return { ingrediente, encontrado: false, motivo: "sin precio", proveedor: cadena.id };
  }

  const [mejor, ...resto] = candidatos;
  return { ...mejor, alternativas: resto };
}

// El otro buscador de la tienda, el de texto: último intento antes de decir
// «no lo encontré». Metro contesta «uva» con arándanos en Intelligent Search,
// pero aquí trae Uva Red Globe y Uva Sultana (2026-12-07).
export async function buscarPorTextoEnVtex(ingrediente: string, cadena: Cadena = CADENA_POR_DEFECTO): Promise<ProductoWong> {
  const data = await porTexto(ingrediente, cadena);
  const candidatos = (data ?? []).map((p) => mapear(ingrediente, p, cadena)).filter((c) => c.encontrado);
  if (candidatos.length === 0) return { ingrediente, encontrado: false, motivo: "sin resultados", proveedor: cadena.id };
  const [mejor, ...resto] = candidatos;
  return { ...mejor, alternativas: resto };
}

// Plaza Vea contesta las palabras más buscadas («arroz», «azúcar», «huevos»)
// sin productos y con una redirección a su categoría, que es lo que haría su web.
// Medido el 2026-11-27. Dos formas:
//   /abarrotes/arroz                → la misma categoría en Intelligent Search
//   /busca/?fq=C:431/434&ft=azucar  → el catálogo con esa categoría y ese texto
// Solo se siguen rutas de la propia tienda; si falla, es «sin resultados».
async function seguirRedireccion(destino: string, cadena: Cadena, texto: string): Promise<VtexProduct[] | undefined> {
  if (!destino.startsWith("/") || destino.startsWith("//")) return undefined;
  try {
    const u = new URL(destino, cadena.base);
    let url: string;
    if (u.pathname.startsWith("/busca")) {
      // Puede traer varios fq: la categoría y la MARCA («detergente bolívar» en
      // Makro → fq=C:/399/400/&fq=B:57925). Sin la marca salía Sapolio
      // (2026-12-06): se pasan todos.
      const ft = u.searchParams.get("ft") ?? "";
      const fqs = u.searchParams.getAll("fq").flatMap((fq) => {
        const cat = fq.match(/^C:([\d/]+)$/)?.[1];
        if (cat) return [`fq=${encodeURIComponent(`C:/${cat.replace(/^\/|\/$/g, "")}/`)}`];
        if (/^B:\d+$/.test(fq)) return [`fq=${encodeURIComponent(fq)}`];
        return [];
      });
      const filtros = [...fqs, ft ? `ft=${encodeURIComponent(ft)}` : ""].filter(Boolean).join("&");
      if (!filtros) return undefined;
      url = `${cadena.base}/api/catalog_system/pub/products/search?${filtros}&_from=0&_to=9`;
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      return res.ok ? ((await res.json()) as VtexProduct[]) : undefined;
    }
    // Makro (2026-11-27) redirige casi todo, y el último tramo a veces es la
    // MARCA: «leche gloria» → /lacteos-y-huevos/leche/gloria. Primero todo como
    // categorías; si no hay nada, el último tramo como marca.
    const partes = u.pathname.split("/").filter(Boolean).slice(0, 4).map((p) => encodeURIComponent(decodeURIComponent(p)));
    if (partes.length === 0) return undefined;
    const comoCategorias = (ps: string[]) => ps.map((p, i) => `category-${i + 1}/${p}`).join("/");
    const intentos = [comoCategorias(partes)];
    if (partes.length > 1) intentos.push(`${comoCategorias(partes.slice(0, -1))}/brand/${partes[partes.length - 1]}`);
    // Plaza Vea y Makro mandan las marcas a su página: «ajinomoto» → /ajinomoto,
    // «inca kola» → /inca-kola, «milo» → /milo. Era «no lo encontré» (prueba
    // con 119 productos, 2026-12-06). Un solo tramo también se prueba como marca.
    if (partes.length === 1) intentos.push(`brand/${partes[0]}`);
    for (const facetas of intentos) {
      url = `${cadena.base}/api/io/_v/api/intelligent-search/product_search/${facetas}?count=24&page=1&locale=es-PE`;
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) continue;
      const productos = ((await res.json()) as { products?: VtexProduct[] })?.products;
      if (productos?.length) return productos;
    }
    return await porTexto(texto, cadena);
  } catch {
    return undefined;
  }
}

// Último recurso cuando la redirección lleva a una página que no se puede
// leer («vino» → /master-brindis, una campaña): el catálogo buscando el texto
// tal cual. Ordena peor que Intelligent Search, pero la reordenación por clase
// (lib/cart.ts) pone delante lo que calza, y es mejor que «no lo encontré».
async function porTexto(texto: string, cadena: Cadena): Promise<VtexProduct[] | undefined> {
  const url = `${cadena.base}/api/catalog_system/pub/products/search?ft=${encodeURIComponent(texto)}&_from=0&_to=23`;
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) return undefined;
  const productos = (await res.json()) as VtexProduct[];
  return Array.isArray(productos) && productos.length ? productos : undefined;
}

export function mapear(ingrediente: string, p: VtexProduct, cadena: Cadena): ProductoWong {
  const item = p.items?.[0];
  const oferta = item?.sellers?.[0]?.commertialOffer;
  // Lo que se paga: Flora y Fauna publica sin IGV y lo da en `Tax`.
  const precio =
    typeof oferta?.Price === "number" ? Math.round((oferta.Price + (oferta.Tax ?? 0)) * 100) / 100 : undefined;

  if (typeof precio !== "number" || precio <= 0) {
    return { ingrediente, encontrado: false, motivo: "sin precio", proveedor: cadena.id };
  }

  // categoría: VTEX la da como "/Abarrotes/Arroz/Arroz Extra y Superior/".
  // Guardamos la hoja para leerla y la ruta entera para clasificar.
  const partes = (p.categories?.[0] ?? "").split("/").filter(Boolean);
  const categoria = partes.length ? partes[partes.length - 1] : undefined;
  const categoriaRuta = partes.length ? partes.join("/") : undefined;

  // Cómo se vende. Verificado contra la API y contra una boleta real:
  //   · `Price` es el precio POR `measurementUnit` — para "x kg", el del KILO.
  //   · `unitMultiplier` NO es la presentación: es la cantidad MÍNIMA de compra
  //     (queso de 100 en 100 g, trucha de 400 en 400 g).
  // Antes pintábamos unitMultiplier como presentación y Price como el precio de
  // esa presentación. Cada número era correcto y la pareja era mentira.
  const unidadVenta = item?.measurementUnit === "kg" ? "kg" : "un";
  const cantidadMinima =
    typeof item?.unitMultiplier === "number" && item.unitMultiplier > 0
      ? item.unitMultiplier
      : 1;

  // Presentación solo para envasados: el nombre del ítem cuando difiere del
  // producto ("Pack x6", "180 g"). Nunca se deriva del multiplicador.
  const presentacion =
    item?.name && item.name !== p.productName ? item.name : undefined;

  const disponible =
    oferta?.IsAvailable ?? ((oferta?.AvailableQuantity ?? 0) > 0);

  // Oferta: la tienda publica su precio regular (`ListPrice`) junto al que
  // cobra. En Flora y Fauna ambos vienen sin IGV: se escala igual que el precio.
  // Se muestra solo si baja al menos 3% y como mucho a la mitad: más que eso
  // suele ser un «precio de lista» que nadie cobra (aceites esenciales a -70%).
  const regular =
    typeof oferta?.ListPrice === "number" && oferta.Price
      ? Math.round(oferta.ListPrice * (1 + Math.round(((oferta.Tax ?? 0) / oferta.Price) * 100) / 100) * 100) / 100
      : undefined;
  const precioAntes =
    regular && regular >= precio * 1.03 && regular <= precio * 2 ? regular : undefined;

  const conTarjeta = preciosConTarjeta(teasersDeIS(oferta?.teasers), precio, oferta?.ListPrice);

  return {
    ingrediente,
    encontrado: true,
    sku: item?.itemId ?? p.productReference ?? p.productId,
    ean: item?.ean || undefined,
    nombre: p.productName,
    marca: p.brand,
    imagen: item?.images?.[0]?.imageUrl,
    precio,
    precioAntes,
    ofertaHasta: precioAntes ? ofertaHastaDe(oferta?.PriceValidUntil, Date.now()) : undefined,
    unidadVenta,
    cantidadMinima,
    presentacion,
    categoria,
    categoriaRuta,
    disponible,
    conTarjeta: conTarjeta.length ? conTarjeta : undefined,
    url: p.linkText ? `${cadena.base}/${p.linkText}/p` : p.link,
    proveedor: cadena.id,
  };
}
