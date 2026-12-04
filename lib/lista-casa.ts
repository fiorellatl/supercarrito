// La Lista de la casa (decisión de la PO, 2026-12-03): UNA lista viva por
// casa, la misma en todos los celulares. Cada quien anota desde el suyo y quien
// va a comprar la pasa a Mi lista con un toque.
//
// El permiso es el enlace (elección de la PO: «cualquiera con el enlace», sin
// cuenta). La clave es larga y al azar: quien la tiene anota, como en un grupo
// de WhatsApp. «Cambiar el enlace» la renueva y deja fuera a quien tenía la
// anterior.
//
// Aquí vive solo lo puro: el modelo, cómo se aplica un cambio y el enlace. Dónde
// se guarda entra por contrato (`RepositorioListaDeCasa`): Supabase en
// producción (`lib/cuenta.ts`) y una muestra local para desarrollar sin red.
//
// Los cambios viajan como OPERACIONES (anotar, marcar, quitar), no como la lista
// entera: si dos personas anotan a la vez, ninguna pisa a la otra. El servidor
// aplica las mismas reglas que `aplicar` (supabase/esquema.sql).

export type PersonaDeCasa = { id: string; nombre: string };

export type LineaDeCasa = {
  id: string;
  nombre: string; // tal cual lo escribió la familia
  cantidad?: number;
  unidad?: "kg" | "un";
  quien?: string; // id de la persona que lo anotó
  creada: number;
  comprada?: number; // cuándo se compró (o se marcó a mano)
  compradaPor?: string; // id de la persona
};

export type ListaDeCasa = {
  nombre: string;
  lineas: LineaDeCasa[];
  personas: PersonaDeCasa[];
};

export type OpDeCasa =
  | { tipo: "anotar"; linea: LineaDeCasa }
  | { tipo: "marcar"; id: string; comprada: number | null; por?: string }
  | { tipo: "quitar"; id: string }
  | { tipo: "persona"; persona: PersonaDeCasa };

export const MAX_LINEAS = 200;
export const MAX_PERSONAS = 12;

export const listaDeCasaVacia = (): ListaDeCasa => ({ nombre: "Lista de la casa", lineas: [], personas: [] });

// Las mismas reglas que el servidor. Una operación que no aplica (anotar algo
// repetido, marcar algo que alguien ya quitó) no rompe nada: se ignora.
export function aplicar(lista: ListaDeCasa, ops: OpDeCasa[]): ListaDeCasa {
  return ops.reduce<ListaDeCasa>((l, op) => {
    switch (op.tipo) {
      case "anotar": {
        const nombre = op.linea.nombre.trim().slice(0, 120);
        if (!nombre || l.lineas.length >= MAX_LINEAS || l.lineas.some((x) => x.id === op.linea.id)) return l;
        return { ...l, lineas: [...l.lineas, { ...op.linea, nombre }] };
      }
      case "marcar":
        return {
          ...l,
          lineas: l.lineas.map((x) => {
            if (x.id !== op.id) return x;
            const { comprada: _c, compradaPor: _p, ...resto } = x;
            return op.comprada == null ? resto : { ...resto, comprada: op.comprada, ...(op.por ? { compradaPor: op.por } : {}) };
          }),
        };
      case "quitar":
        return { ...l, lineas: l.lineas.filter((x) => x.id !== op.id) };
      case "persona": {
        const nombre = op.persona.nombre.trim().slice(0, 30);
        const ya = l.personas.some((p) => p.id === op.persona.id);
        if (!ya && l.personas.length >= MAX_PERSONAS) return l;
        const persona = { id: op.persona.id, nombre };
        return { ...l, personas: ya ? l.personas.map((p) => (p.id === persona.id ? persona : p)) : [...l.personas, persona] };
      }
    }
  }, l0(lista));
}
const l0 = (l: ListaDeCasa): ListaDeCasa => ({ nombre: l.nombre, lineas: l.lineas ?? [], personas: l.personas ?? [] });

// Lo que la pantalla muestra: lo que falta, en el orden en que se anotó; y lo
// comprado, lo más reciente primero.
export function porComprar(l: ListaDeCasa): LineaDeCasa[] {
  return l.lineas.filter((x) => !x.comprada);
}
export function yaComprado(l: ListaDeCasa): LineaDeCasa[] {
  return l.lineas.filter((x) => x.comprada).sort((a, b) => (b.comprada ?? 0) - (a.comprada ?? 0));
}

// Leche, «leche», «Leché »: es lo mismo anotado.
export function mismoNombre(a: string, b: string): boolean {
  const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  return n(a) === n(b);
}

// Anotar algo que ya está por comprar no lo duplica: devuelve null.
export function opAnotar(l: ListaDeCasa, nombre: string, quien: string | undefined, ahora = Date.now(), extra?: Pick<LineaDeCasa, "cantidad" | "unidad">): OpDeCasa | null {
  const limpio = nombre.trim();
  if (!limpio) return null;
  if (porComprar(l).some((x) => mismoNombre(x.nombre, limpio))) return null;
  return { tipo: "anotar", linea: { id: nuevoId(), nombre: limpio, ...(extra ?? {}), ...(quien ? { quien } : {}), creada: ahora } };
}

// Al tocar «Comprar en Wong», lo que cruzó queda «Ya comprado» para todos, así
// nadie lo compra dos veces. Se reconoce por el nombre anotado.
export function opsAlComprar(l: ListaDeCasa, textosComprados: string[], quien: string | undefined, ahora = Date.now()): OpDeCasa[] {
  return porComprar(l)
    .filter((x) => textosComprados.some((t) => mismoNombre(t, x.nombre)))
    .map((x) => ({ tipo: "marcar" as const, id: x.id, comprada: ahora, ...(quien ? { por: quien } : {}) }));
}

export function nombreDe(l: ListaDeCasa, id: string | undefined): string | null {
  return l.personas.find((p) => p.id === id)?.nombre || null;
}

// --- El enlace ---------------------------------------------------------------
// 24 caracteres al azar (144 bits): no se adivina. Solo letras, números, - y _.

export function claveNueva(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const claveValida = (c: unknown): c is string => typeof c === "string" && /^[A-Za-z0-9_-]{20,64}$/.test(c);

export function enlaceDeCasa(clave: string, origen: string): string {
  return `${origen}/?casa=${clave}`;
}

// Un enlace roto o manipulado no rompe nada: null y la app sigue.
export function claveDeEnlace(busqueda: string): string | null {
  const c = new URLSearchParams(busqueda).get("casa");
  return claveValida(c) ? c : null;
}

export function nuevoId(): string {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(36).padStart(2, "0")).join("");
}

// --- Dónde se guarda ---------------------------------------------------------

export type LeidaDeCasa = { tipo: "ok"; lista: ListaDeCasa } | { tipo: "no-existe" } | { tipo: "sin-red" };

export interface RepositorioListaDeCasa {
  crear(clave: string, lista: ListaDeCasa): Promise<boolean>;
  leer(clave: string): Promise<LeidaDeCasa>;
  // Aplica en el servidor y devuelve la lista como quedó para todos.
  aplicar(clave: string, ops: OpDeCasa[]): Promise<LeidaDeCasa>;
  cambiarClave(clave: string, nueva: string): Promise<boolean>;
}

// Lo que este celular recuerda: qué lista es la suya, quién es él en ella, la
// última copia (para abrir al instante y sin red) y lo que aún no subió.
export type MiListaDeCasa = {
  clave: string;
  yo: PersonaDeCasa;
  copia: ListaDeCasa;
  pendientes: OpDeCasa[];
};
