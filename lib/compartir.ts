// Pasar una lista guardada a otro celular o a la familia (decisión de la PO,
// 2026-11-29: «en el celular + enlace»). Sin cuentas ni servidor: la lista
// viaja ENTERA dentro del enlace. Quien lo abre la recibe en sus listas.
// Lo que viaja es solo lo que se ve en la lista (nombre, cantidad, unidad):
// nada de la casa, la tienda ni la ubicación.

import type { ListaGuardada } from "@/lib/perfil-store";

type Paquete = { n: string; l: [string, number?, ("kg" | "un" | "l")?][] };

function aBase64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function deBase64Url(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function enlaceDeLista(lista: ListaGuardada, origen: string): string {
  const paquete: Paquete = {
    n: lista.nombre,
    l: lista.lineas
      .filter((x) => x.activa)
      .map((x) => (x.cantidad != null ? [x.nombre, x.cantidad, x.unidad ?? "un"] : [x.nombre])),
  };
  return `${origen}/?lista=${aBase64Url(JSON.stringify(paquete))}`;
}

// Un enlace roto o manipulado no rompe nada: devuelve null y la app sigue.
export function listaDeEnlace(valor: string): Omit<ListaGuardada, "id" | "creada"> | null {
  try {
    const p = JSON.parse(deBase64Url(valor)) as Paquete;
    if (typeof p?.n !== "string" || !Array.isArray(p.l)) return null;
    const lineas = p.l
      .filter((x) => Array.isArray(x) && typeof x[0] === "string" && x[0].trim())
      .slice(0, 80)
      .map(([nombre, cantidad, unidad]) => ({
        nombre: nombre.slice(0, 120),
        ...(typeof cantidad === "number" && cantidad > 0 && cantidad < 1000
          ? { cantidad, unidad: unidad === "kg" ? ("kg" as const) : ("un" as const) }
          : {}),
        activa: true,
      }));
    if (lineas.length === 0) return null;
    return { nombre: p.n.slice(0, 40).trim() || "Lista compartida", lineas };
  } catch {
    return null;
  }
}
