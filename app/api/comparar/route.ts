import { NextResponse } from "next/server";
import { demasiadas, frenar } from "@/lib/limites";
import { comparar, type LineaAComparar } from "@/lib/comparar";
import { cadenaDe, cadenasDisponibles } from "@/lib/cadenas";
import type { Tienda } from "@/lib/tienda";
import distritos from "@/data/distritos.json";
import { sanearPreferencias } from "@/lib/mis-preferencias";

// La misma compra en otra cadena (una por llamada; la pantalla pregunta a cada una). Ver lib/comparar.ts: solo el MISMO
// producto, y los dos totales los da cada tienda.
export async function POST(req: Request) {
  const frenado = frenar(req, "comparar");
  if (frenado) return frenado;
  try {
    const { tienda, lineas, distrito, punto, destino: idDestino, prefs } = (await req.json()) as {
      prefs?: unknown; // Mis preferencias: eligen la otra marca cuando la tuya no está
      destino?: string; // cuál de las otras cadenas; sin él, la primera
      tienda?: Tienda;
      lineas?: LineaAComparar[];
      distrito?: string;
      punto?: { lat: number; lon: number }; // «Mi casa», si la familia dio su ubicación
    };
    const muchas = demasiadas(Array.isArray(lineas) ? lineas.length : 0);
    if (muchas) return muchas;
    if (!tienda?.lon || !tienda?.lat || !Array.isArray(lineas) || lineas.length === 0) {
      return NextResponse.json({ ok: false, motivo: "faltan la tienda o las líneas" });
    }
    const origen = cadenaDe(tienda.cadena);
    const otras = cadenasDisponibles().filter((c) => c.id !== origen.id);
    const destino = otras.find((c) => c.id === idDestino) ?? otras[0];
    if (!destino) return NextResponse.json({ ok: false, motivo: "no hay otra cadena" });
    const delDistrito = distritos.find((d) => d.nombre === distrito);
    // Con la ubicación de la familia, el envío y la tienda se calculan para su
    // casa; el código postal sigue siendo el del distrito (Plaza Vea lo pide).
    const lugar =
      delDistrito && punto && Number.isFinite(punto.lat) && Number.isFinite(punto.lon)
        ? { ...delDistrito, lat: punto.lat, lon: punto.lon }
        : delDistrito;
    const r = await comparar(
      lineas.filter((l) => l?.sku && l.unidades > 0),
      { tienda, cadena: origen },
      destino,
      lugar,
      sanearPreferencias(prefs)
    );
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    console.warn("[comparar]", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, motivo: "una de las tiendas no respondió" });
  }
}
