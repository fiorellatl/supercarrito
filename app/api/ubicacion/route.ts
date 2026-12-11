import { NextResponse } from "next/server";
import { demasiadas, frenar } from "@/lib/limites";
import { distritoDe } from "@/lib/ubicacion";
import { buscadorDeDirecciones } from "@/lib/direcciones";

// Dónde vive la familia, sin que el navegador hable con terceros:
//   ?lat=&lon=  → en qué distrito cae ese punto («Usar mi ubicación») y cerca
//                 de qué calle, para que la familia vea qué punto usamos
//   ?q=texto    → direcciones de Lima que se parecen a lo escrito
// Los límites pesan ~120 KB: viven aquí, no en el celular.
export async function GET(req: Request) {
  const frenado = frenar(req, "ubicacion");
  if (frenado) return frenado;
  const p = new URL(req.url).searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 120);
  if (q) {
    if (q.length < 3) return NextResponse.json({ ok: true, direcciones: [] });
    try {
      return NextResponse.json({ ok: true, direcciones: await buscadorDeDirecciones().buscar(q) });
    } catch {
      return NextResponse.json({ ok: false, direcciones: [] });
    }
  }
  const lat = Number(p.get("lat"));
  const lon = Number(p.get("lon"));
  if (!p.has("lat") || !p.has("lon") || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ ok: false, distrito: null });
  }
  // La calle es un extra: si el proveedor no contesta, el distrito vale igual.
  const cerca = await buscadorDeDirecciones().cerca({ lat, lon }).catch(() => null);
  return NextResponse.json({ ok: true, distrito: distritoDe({ lat, lon }), cerca });
}
