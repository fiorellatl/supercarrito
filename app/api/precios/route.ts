import { NextResponse } from "next/server";
import { demasiadas, frenar } from "@/lib/limites";
import { catalogoDeLaTienda, type LineaAValorar, type Tienda } from "@/lib/tienda";

// Precio y disponibilidad reales de la tienda de la familia, para la compra
// entera y en UNA sola llamada (~1 s con 35 productos, medido).
//
// Se le mandan las unidades de venta ya redondeadas —las mismas que viajarán en
// el enlace—, no las cantidades pedidas. Así el total que devuelve Wong es
// exactamente el que la familia va a ver en su carrito cinco segundos después.
export async function POST(req: Request) {
  const frenado = frenar(req, "precios");
  if (frenado) return frenado;
  try {
    const { tienda, lineas, punto } = (await req.json()) as {
      tienda?: Tienda;
      lineas?: LineaAValorar[];
      punto?: { lat?: number; lon?: number };
    };
    const muchas = demasiadas(Array.isArray(lineas) ? lineas.length : 0);
    if (muchas) return muchas;

    if (!tienda?.lon || !tienda?.lat || !Array.isArray(lineas)) {
      return NextResponse.json({ ok: false, motivo: "faltan la tienda o las líneas" });
    }

    const precios = await catalogoDeLaTienda(tienda).precios(
      lineas.filter((l) => l?.sku && l.unidades > 0),
      tienda,
      // La casa (si se sabe): el stock que vale es el del almacén que despacha allá.
      Number.isFinite(punto?.lat) && Number.isFinite(punto?.lon) ? { lat: punto!.lat!, lon: punto!.lon! } : undefined
    );
    return NextResponse.json({ ok: true, ...precios });
  } catch {
    // Si la tienda no contesta, el producto sigue: se pintan los precios de
    // catálogo y se DICE que son referenciales. Nunca en silencio.
    return NextResponse.json({ ok: false, motivo: "la tienda no respondió" });
  }
}
