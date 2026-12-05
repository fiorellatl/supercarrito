import { NextResponse } from "next/server";
import { catalogoDeTienda } from "@/lib/tienda";
import { CADENAS, type CadenaId } from "@/lib/cadenas";

// Qué tienda de cada cadena despacha a una dirección (PO, 2026-12-03). Va por
// el servidor como todo lo que habla con la tienda. Una cadena que no contesta
// no tumba a las otras: su respuesta es null y la pantalla usa la más cercana.
const GENERALES: CadenaId[] = ["wong", "metro", "plazavea", "makro", "florayfauna"];

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lat = Number(q.get("lat"));
  const lon = Number(q.get("lon"));
  const codigoPostal = q.get("cp") ?? undefined;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return NextResponse.json({ ok: false, almacenes: {} }, { status: 400 });
  const pares = await Promise.all(
    GENERALES.filter((c) => CADENAS[c]?.verificada).map(async (c) => {
      try {
        return [c, await catalogoDeTienda(CADENAS[c]).despacha({ lat, lon, codigoPostal })] as const;
      } catch {
        return [c, null] as const;
      }
    })
  );
  return NextResponse.json({ ok: true, almacenes: Object.fromEntries(pares) });
}
