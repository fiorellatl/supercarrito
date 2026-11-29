// Dónde viven la semana y las recetas propias de la familia.
//
// Igual que `perfil-store.ts`: hoy en el celular (localStorage), detrás de una
// interfaz async. El día que haya cuentas (hilo del login, 2026-11-29), otra
// implementación de estas mismas interfaces las guarda en el servidor y ni la
// pantalla ni `lib/semana.ts` cambian.

import type { Plato, Receta } from "@/lib/semana";

export interface RepositorioRecetas {
  cargar(): Promise<Receta[]>;
  guardar(recetas: Receta[]): Promise<void>;
}

export interface RepositorioSemana {
  cargar(): Promise<Plato[]>;
  guardar(platos: Plato[]): Promise<void>;
}

const CLAVE_RECETAS = "listaza.recetas.v1";
const CLAVE_SEMANA = "listaza.semana.v1";

function leer<T>(clave: string, valido: (x: unknown) => x is T): T[] {
  if (typeof window === "undefined") return [];
  try {
    const crudo = JSON.parse(window.localStorage.getItem(clave) ?? "[]");
    return Array.isArray(crudo) ? crudo.filter(valido) : [];
  } catch {
    return []; // dato roto: se empieza de cero antes que romper la compra
  }
}

function escribir(clave: string, valor: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Cuota llena o modo privado: la compra en curso importa más.
  }
}

const esReceta = (x: unknown): x is Receta =>
  !!x && typeof (x as Receta).id === "string" && typeof (x as Receta).nombre === "string" && Array.isArray((x as Receta).ingredientes);

const esPlato = (x: unknown): x is Plato =>
  !!x && typeof (x as Plato).recetaId === "string" && Array.isArray((x as Plato).dias);

export const repositorioRecetas: RepositorioRecetas = {
  async cargar() {
    return leer(CLAVE_RECETAS, esReceta).map((r) => ({ ...r, propia: true }));
  },
  async guardar(recetas) {
    escribir(CLAVE_RECETAS, recetas);
  },
};

export const repositorioSemana: RepositorioSemana = {
  async cargar() {
    return leer(CLAVE_SEMANA, esPlato);
  },
  async guardar(platos) {
    escribir(CLAVE_SEMANA, platos);
  },
};
