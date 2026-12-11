// El carrito EN CURSO: lo que la familia tiene delante, ya emparejado y con sus
// decisiones encima (cuánto lleva, qué dejó anotado).
//
// ⚠️ No confundir con `lib/cart.ts`, que es la tubería del SERVIDOR —texto →
// matcher → producto— y ni siquiera se puede importar desde el navegador. Este
// archivo es el otro extremo: el RESULTADO de esa tubería, una vez que ya
// ocurrió.
//
// POR QUÉ EXISTE, y es la razón entera (2026-08-03):
// hasta hoy este carrito vivía SOLO en memoria de React. Al volver a la
// aplicación desaparecía, y la única forma de reconstruirlo era volver a pasar
// el texto de la libreta por el matcher:
//
//     texto → matcher → producto        ← lo que hacíamos, y estaba mal
//
// Eso rompía la promesa más básica del producto: un producto que la familia ya
// había visto —«Plátano Bellaco x kg»— podía volver siendo otro, porque se
// re-emparejaba desde cero contra un catálogo vivo. Y no hace falta que el
// matcher sea inestable para que ocurra: basta con que el Top-6 de hoy no traiga
// el SKU que ella eligió ayer, o con que exista ya una preferencia —se crea sola
// al responder «¿cuánto llevas?»— para que `elegir()` tome otro camino.
//
// La identidad de un producto NO se vuelve a deducir. Se guarda.
//
// Lo único que caduca de un carrito es lo que depende de la tienda:
//
//     sku → simulación de la tienda → precio y stock de hoy
//
// y eso ya lo hace la pantalla por SKU, sin tocar la identidad.

import type { ProductoWong } from "@/lib/catalog";
import { clave } from "@/lib/preferencias";

export type ItemResuelto = {
  ingrediente: string;
  candidatos: ProductoWong[];
  elegido: ProductoWong;
  porPerfil: boolean;
  // Lo escribió sin marca, no sabemos cuál compra esta casa y Wong tiene varios:
  // elige ella (decisión de la PO, 2026-11-27). Mientras tanto no suma, igual que
  // un producto sin cantidad. Al elegir, el perfil lo recuerda para la próxima.
  porElegir?: boolean;
  recienElegido?: boolean;
  // Lo puso Listaza la primera vez, de precio medio, sin preguntar (B-04).
  propuesto?: boolean; // la familia lo eligió en esta lista: «lo acabas de elegir»
  cantidadPedida?: number;
  unidadPedida?: "kg" | "un" | "l";
  envasePedido?: string; // «una bolsa de pan»: no se cuenta, se pregunta
  cantidadElegida?: number;
  fuera?: boolean; // "dejarlo anotado": sigue a la vista y no compra
  // De qué línea de la lista salió. Desde el rediseño (2026-11-26) la lista y el
  // carrito son la misma pantalla: cada línea se resuelve sola al anotarla, y
  // quitar o corregir la línea quita o rehace exactamente sus productos.
  lineaId?: string;
  // Escrito otra vez cuando ya estaba (2026-12-08): la familia quiere otro
  // sabor, otro tamaño o uno más. Guarda el `ingrediente` del que ya estaba.
  // Lo que se elija aquí no cambia lo que la app recuerda para ese término.
  otroDe?: string;
};

export type CarritoGuardado = { version: 1; items: ItemResuelto[] };

// Un producto que la familia ya tiene delante no se vuelve a emparejar.
//
// De una búsqueda nueva solo entra lo que TODAVÍA NO ESTABA —las líneas que
// acaba de anotar—. Todo lo demás conserva su SKU, su nombre, su precio, la
// cantidad que ya decidió y su «lo dejé anotado». Cambiar cualquiera de esas
// cosas por nuestra cuenta es exactamente el fallo que este archivo existe para
// impedir.
//
// Y al revés: lo que ya no sale de la libreta desaparece del carrito. La libreta
// sigue mandando sobre QUÉ hay; lo que no se vuelve a decidir es CUÁL es.
export function conservarIdentidad(
  previos: ItemResuelto[] | null | undefined,
  frescos: ItemResuelto[]
): ItemResuelto[] {
  if (!previos || previos.length === 0) return frescos;
  const antes = new Map(previos.map((it) => [clave(it.ingrediente), it]));
  return frescos.map((f) => antes.get(clave(f.ingrediente)) ?? f);
}

// Lo mismo dos veces (un «arroz» suelto y el arroz de un menú, «leche» y
// «2 leches») es memoria repetida, no dos compras: se queda lo que ya estaba.
// Mismo ingrediente escrito igual, o el mismo producto de la tienda. Lo usan la
// pantalla y los evals: una sola regla.
export function soloLoNuevo<T extends { ingrediente: string; elegido?: { sku?: string } | null }>(
  yaEstan: T[],
  nuevos: T[]
): T[] {
  const igual = (s: string) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const nombres = new Set(yaEstan.map((x) => igual(x.ingrediente)));
  const skus = new Set(yaEstan.map((x) => x.elegido?.sku).filter(Boolean));
  return nuevos.filter((n) => !nombres.has(igual(n.ingrediente)) && !(n.elegido?.sku && skus.has(n.elegido.sku)));
}

// Lo mismo escrito otra vez, solo en su línea (Alejandra, 2026-12-08: quería un
// yogurt Vakimu de fresa y otro de arándano, y la app decía «ya está en tu
// lista» sin salida). Quien escribe de nuevo algo que ya tiene quiere otro:
// otro sabor, otro tamaño o uno más del mismo.
//   - «otro»: la tienda trajo más opciones. La línea pide elegir cuál, sin las
//     que ya están en la lista; la hoja ofrece sumar uno al que ya está.
//   - «mismo»: no hay otra opción. «Ya lo tienes» y «Sumar 1».
//   - null: lo que ya estaba aún no se eligió; no hay con qué comparar.
// Lo que ya estaba no se toca, y la memoria («la próxima me acuerdo») sigue con
// el primero que eligió: esta línea lleva otro nombre interno.
export function otraVez(
  yaEstan: ItemResuelto[],
  nuevo: ItemResuelto,
  // Desde qué renglón se pidió «otro sabor o tamaño», si fue desde uno.
  desde?: string
): { tipo: "otro"; item: ItemResuelto } | { tipo: "mismo"; ya: ItemResuelto } | null {
  const igual = (t: string) => clave(t.replace(/ · \d+$/, ""));
  const elegidos = yaEstan.filter((x) => !x.porElegir && x.elegido?.encontrado);
  const ya = (desde ? elegidos.find((x) => x.ingrediente === desde && igual(x.ingrediente) === igual(nuevo.ingrediente)) : undefined) ?? elegidos.find(
    (x) => igual(x.ingrediente) === igual(nuevo.ingrediente) || (!!nuevo.elegido?.sku && x.elegido?.sku === nuevo.elegido.sku)
  );
  if (!ya) return null;
  const enLista = new Set(elegidos.map((x) => x.elegido?.sku).filter(Boolean));
  const otras = nuevo.candidatos.filter((c) => c.encontrado && !!c.sku && !enLista.has(c.sku));
  if (otras.length === 0) return { tipo: "mismo", ya };
  const usados = new Set(yaEstan.map((x) => clave(x.ingrediente)));
  let n = 2;
  while (usados.has(clave(`${nuevo.ingrediente} · ${n}`))) n++;
  return {
    tipo: "otro",
    item: {
      ...nuevo,
      ingrediente: `${nuevo.ingrediente} · ${n}`,
      otroDe: ya.ingrediente,
      candidatos: otras,
      elegido: otras[0],
      porElegir: true,
      porPerfil: false,
    },
  };
}

// Cómo se llama para la familia: sin el número interno de «otro».
export function nombreDeLinea(ingrediente: string): string {
  return ingrediente.replace(/ · \d+$/, "");
}

// «Repetir esta compra» (auditoría 2026-12-11, A-02): lo que ya se compró
// vuelve con el MISMO producto y la misma cantidad, sin preguntar marca ni
// cuántos. Antes se anotaba el nombre y se buscaba de nuevo: la leche volvía a
// «falta elegir cuál» y los huevos a «pediste 1; viene de 12». Si ese producto
// ya no sale en la tienda, la línea queda como la dejó la búsqueda y se pregunta.
export function conLoComprado(it: ItemResuelto, sku: string, cantidad?: number): ItemResuelto {
  const mismo = [it.elegido, ...it.candidatos].find((c) => c?.encontrado && c.sku === sku);
  if (!mismo) return it;
  return {
    ...it,
    elegido: mismo,
    porPerfil: true,
    porElegir: false,
    propuesto: false,
    cantidadPedida: undefined,
    unidadPedida: undefined,
    envasePedido: undefined,
    ...(cantidad != null && cantidad > 0 ? { cantidadElegida: cantidad } : {}),
  };
}
