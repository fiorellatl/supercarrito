import { NextResponse } from "next/server";
import { demasiadas, frenar } from "@/lib/limites";
import { catalogoDeLaTienda, type LineaAValorar, type Tienda } from "@/lib/tienda";
import distritos from "@/data/distritos.json";

// Lo que cobra la tienda por llevar la compra a un distrito. El distrito se
// traduce a un punto fijo (data/distritos.json): no pedimos la dirección de
// nadie, y la pantalla dice que el cálculo es para el distrito, no para la
// puerta de su casa.
export async function POST(req: Request) {
  const frenado = frenar(req, "envio");
  if (frenado) return frenado;
  try {
    const { tienda, lineas, distrito, punto } = (await req.json()) as {
      tienda?: Tienda;
      lineas?: LineaAValorar[];
      distrito?: string;
      punto?: { lat: number; lon: number }; // «Mi casa», si la familia dio su ubicación
    };
    const muchas = demasiadas(Array.isArray(lineas) ? lineas.length : 0);
    if (muchas) return muchas;
    const delDistrito = distritos.find((d) => d.nombre === distrito);
    // Con la ubicación de la familia, el envío y la tienda se calculan para su
    // casa; el código postal sigue siendo el del distrito (Plaza Vea lo pide).
    const lugar =
      delDistrito && punto && Number.isFinite(punto.lat) && Number.isFinite(punto.lon)
        ? { ...delDistrito, lat: punto.lat, lon: punto.lon }
        : delDistrito;
    if (!lugar || !Array.isArray(lineas)) {
      return NextResponse.json({ ok: false, motivo: "falta el distrito o las líneas" });
    }
    const envio = await catalogoDeLaTienda(tienda).envio(
      lineas.filter((l) => l?.sku && l.unidades > 0),
      lugar
    );
    return NextResponse.json({ ok: true, ...envio });
  } catch {
    // Sin respuesta no hay número: la pantalla dice que lo confirma la tienda.
    return NextResponse.json({ ok: false, motivo: "la tienda no respondió" });
  }
}
