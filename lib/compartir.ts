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

// El carrito compartido por WhatsApp (auditoría 2026-12-11, F-02) también trae
// a Listaza: quien lo recibe puede llenar el carrito tal cual en su
// supermercado, o abrir la lista en Listaza y comparar en el suyo. Viaja lo
// mismo que en una lista guardada (nombre, cantidad, unidad) y `de=carrito`
// para contar cuántos llegan así. Nada de precios, tienda ni dirección.
export function enlaceDeCarrito(
  compra: { lineas: { nombre: string; cantidad?: number; unidad?: "kg" | "un" }[] },
  nombre: string,
  origen: string
): string {
  const lista = {
    nombre,
    lineas: compra.lineas.map((l) => ({ nombre: l.nombre, cantidad: l.cantidad, unidad: l.unidad, activa: true })),
  } as unknown as ListaGuardada;
  return `${enlaceDeLista(lista, origen)}&de=carrito`;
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

// Dos listas son la misma si se llaman igual y llevan lo mismo (nombre,
// cantidad, unidad de cada línea). Lo usa el enlace —abrirlo dos veces no la
// duplica— y la cuenta —subir las listas del celular no duplica las que ya
// estaban—.
export function huellaDeLista(l: Pick<ListaGuardada, "nombre" | "lineas">): string {
  return JSON.stringify([l.nombre, l.lineas.map((x) => [x.nombre, x.cantidad, x.unidad])]);
}

// Juntar las listas del celular con las de la cuenta, sin perder ninguna y sin
// duplicar. Gana la de la cuenta cuando las dos tienen el mismo id (la cuenta
// es lo que se vio por última vez en otro celular), y se descarta la del
// celular que es idéntica a otra de la cuenta aunque tenga otro id. Las más
// nuevas primero, como en Mis compras.
export function fusionarListas(celular: ListaGuardada[], cuenta: ListaGuardada[]): ListaGuardada[] {
  const ids = new Set(cuenta.map((l) => l.id));
  const huellas = new Set(cuenta.map(huellaDeLista));
  const soloCelular = celular.filter((l) => !ids.has(l.id) && !huellas.has(huellaDeLista(l)));
  return [...cuenta, ...soloCelular].sort((a, b) => b.creada - a.creada);
}

// Recetas propias y platos de la semana (2026-12-03): se juntan por id. Gana la
// versión de la cuenta; lo que solo estaba en el celular se suma. Nada se pierde.
export function juntarPorId<T extends { id: string }>(celular: T[], cuenta: T[]): T[] {
  const ids = new Set(cuenta.map((x) => x.id));
  return [...cuenta, ...celular.filter((x) => !ids.has(x.id))];
}
