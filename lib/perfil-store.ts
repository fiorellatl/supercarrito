// Ciclo 5 — Dónde vive el perfil. La ÚNICA pieza que sabe de almacenamiento.
//
// Decisión de la PO: hoy localStorage, sin autenticación. Pero el diseño del
// perfil es independiente del mecanismo: `RepositorioPerfil` es un puerto de
// dos métodos. Migrar a backend cuando el producto esté validado = escribir un
// `RepositorioApi` que cumpla esta interfaz. Ni lib/preferencias.ts ni la UI
// cambian una línea.
//
// Por eso la interfaz es async aunque localStorage sea síncrono: el día que sea
// red, nadie tiene que refactorizar.

import { perfilVacio, type Perfil } from "@/lib/preferencias";
import { historialVacio, registrar, type Hecho, type Historial } from "@/lib/historial";
import { libretaVacia, type Libreta } from "@/lib/libreta";
import { casaVacia, type Casa } from "@/lib/casa";
import type { CarritoGuardado, ItemResuelto } from "@/lib/carrito";
import { ListasConCuenta, MisPreferenciasConCuenta } from "@/lib/cuenta";
import { preferenciasVacias, sanearPreferencias, type MisPreferencias } from "@/lib/mis-preferencias";

export interface RepositorioPerfil {
  cargar(): Promise<Perfil>;
  guardar(perfil: Perfil): Promise<void>;
  borrar(): Promise<void>;
}

const CLAVE = "supercarrito.perfil.v1";

// Un perfil corrupto o de una versión futura no debe romper la compra: se
// descarta y se empieza de cero. El activo importa, pero la compra importa más.
function sanear(crudo: string | null): Perfil {
  if (!crudo) return perfilVacio();
  try {
    const p = JSON.parse(crudo) as Perfil;
    if (p?.version !== 1 || typeof p.preferencias !== "object") return perfilVacio();
    return { ...perfilVacio(), ...p, metricas: { ...perfilVacio().metricas, ...p.metricas } };
  } catch {
    return perfilVacio();
  }
}

export class RepositorioLocalStorage implements RepositorioPerfil {
  async cargar(): Promise<Perfil> {
    if (typeof window === "undefined") return perfilVacio(); // SSR
    return sanear(window.localStorage.getItem(CLAVE));
  }

  async guardar(perfil: Perfil): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CLAVE, JSON.stringify(perfil));
    } catch {
      // Cuota llena o modo privado: preferimos perder el aprendizaje antes que
      // romper la compra en curso.
    }
  }

  async borrar(): Promise<void> {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(CLAVE);
  }
}

// Para tests y para SSR. Misma interfaz, cero dependencias del navegador.
export class RepositorioMemoria implements RepositorioPerfil {
  private perfil: Perfil = perfilVacio();
  async cargar() {
    return this.perfil;
  }
  async guardar(p: Perfil) {
    this.perfil = p;
  }
  async borrar() {
    this.perfil = perfilVacio();
  }
}

// El resto de la app importa SOLO esto. Cambiar de almacenamiento = cambiar
// esta línea.
export const repositorioPerfil: RepositorioPerfil = new RepositorioLocalStorage();

// --- Historial de hechos -----------------------------------------------------
// Mismo puerto, misma disciplina: la app nunca toca localStorage directamente.
// Append-only por contrato: `agregar`, no `guardar`. No se edita ni se borra un
// hecho; un hecho ocurrió.

export interface RepositorioHistorial {
  cargar(): Promise<Historial>;
  agregar(hecho: Hecho): Promise<void>;
}

const CLAVE_HISTORIAL = "supercarrito.historial.v1";

export class HistorialLocalStorage implements RepositorioHistorial {
  async cargar(): Promise<Historial> {
    if (typeof window === "undefined") return historialVacio();
    try {
      const crudo = window.localStorage.getItem(CLAVE_HISTORIAL);
      if (!crudo) return historialVacio();
      const h = JSON.parse(crudo) as Historial;
      if (h?.version !== 1 || !Array.isArray(h.hechos)) return historialVacio();
      return h;
    } catch {
      return historialVacio();
    }
  }

  async agregar(hecho: Hecho): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      const actual = await this.cargar();
      window.localStorage.setItem(
        CLAVE_HISTORIAL,
        JSON.stringify(registrar(actual, hecho))
      );
    } catch {
      // Registrar un hecho nunca puede romper la compra en curso.
    }
  }
}

export const repositorioHistorial: RepositorioHistorial = new HistorialLocalStorage();

// --- La libreta --------------------------------------------------------------
// Mismo puerto, misma disciplina. Aquí importa más que en ningún otro sitio:
// "el trabajo del usuario no se pierde jamás" (§4) deja de ser una intención de
// diseño y pasa a ser esta clase. Se guarda en cada cambio, no al salir.

export interface RepositorioLibreta {
  cargar(): Promise<Libreta>;
  guardar(libreta: Libreta): Promise<void>;
}

const CLAVE_LIBRETA = "supercarrito.libreta.v1";

export class LibretaLocalStorage implements RepositorioLibreta {
  async cargar(): Promise<Libreta> {
    if (typeof window === "undefined") return libretaVacia();
    try {
      const crudo = window.localStorage.getItem(CLAVE_LIBRETA);
      if (!crudo) return libretaVacia();
      const l = JSON.parse(crudo) as Libreta;
      if (l?.version !== 1 || !Array.isArray(l.lineas)) return libretaVacia();
      return l;
    } catch {
      return libretaVacia();
    }
  }

  async guardar(libreta: Libreta): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CLAVE_LIBRETA, JSON.stringify(libreta));
    } catch {
      // Nada que hacer, pero tampoco se rompe lo que está en pantalla: la
      // familia sigue viendo su texto aunque no hayamos podido persistirlo.
    }
  }
}

export const repositorioLibreta: RepositorioLibreta = new LibretaLocalStorage();

// --- Las compras cerradas ----------------------------------------------------
// Lo mínimo para que "Casa" sea real y no una maqueta: qué se compró, cuándo y
// por cuánto, con la multiplicación de cada línea conservada. Append-only como
// el historial — una compra ocurrió.

export type CompraCerrada = {
  ts: number;
  total: number;
  // En qué tienda se pidió («Metro Chorrillos»). Las anteriores al 2026-11-27
  // no lo traen: todas eran de Wong.
  tienda?: string;
  // La cadena («wong», «metro»…): «mismo producto, misma cadena» para saber qué
  // cambió de precio. Desde el 2026-12-03.
  cadena?: string;
  lineas: {
    nombre: string;
    cuenta: string;
    monto: number;
    // Para «Repetir esta compra». Las compras anteriores al 2026-11-26 no lo
    // traen: se repiten sin cantidad y la lista la pregunta, nunca la inventa.
    cantidad?: number;
    unidad?: "kg" | "un";
    // Desde el 2026-12-03, para «Mis gastos» (lib/gastos.ts). La identidad del
    // producto y su categoría se guardan; el precio es el de ESE día.
    precio?: number; // por unidad de venta (el kilo, si es al peso)
    sku?: string;
    ean?: string;
    marca?: string;
    categoria?: string; // ruta de la tienda: «Abarrotes/Arroz/Arroz Extra»
  }[];
};

export interface RepositorioCompras {
  cargar(): Promise<CompraCerrada[]>;
  agregar(compra: CompraCerrada): Promise<void>;
}

const CLAVE_COMPRAS = "supercarrito.compras.v1";

export class ComprasLocalStorage implements RepositorioCompras {
  async cargar(): Promise<CompraCerrada[]> {
    if (typeof window === "undefined") return [];
    try {
      const crudo = window.localStorage.getItem(CLAVE_COMPRAS);
      const c = crudo ? JSON.parse(crudo) : [];
      return Array.isArray(c) ? c : [];
    } catch {
      return [];
    }
  }

  async agregar(compra: CompraCerrada): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      const actual = await this.cargar();
      window.localStorage.setItem(
        CLAVE_COMPRAS,
        JSON.stringify([compra, ...actual].slice(0, 50))
      );
    } catch {
      // Guardar el recuerdo de una compra nunca puede romper la siguiente.
    }
  }
}

export const repositorioCompras: RepositorioCompras = new ComprasLocalStorage();

// --- ¿Llegó todo? -------------------------------------------------------------
// Lo que pasó con una compra DESPUÉS del supermercado, según la familia (mapa
// del viaje, W4, 2026-12-04). Es un hecho aparte de la compra: la compra no se
// reescribe. Se pregunta una vez; «Ahora no» también cuenta como respuesta.

export type CierreDeCompra = {
  llego: "todo" | "falto" | "no-compre" | "ahora-no";
  faltaron?: string[]; // nombres de producto, si dijo «Faltó algo»
  pagado?: number; // lo que dice que pagó, si quiso decirlo (D-03, 2026-12-11)
  cuando: number;
};

export interface RepositorioCierres {
  cargar(): Promise<Record<string, CierreDeCompra>>;
  guardar(ts: number, cierre: CierreDeCompra): Promise<void>;
}

const CLAVE_CIERRES = "supercarrito.cierres.v1";

export class CierresLocalStorage implements RepositorioCierres {
  async cargar(): Promise<Record<string, CierreDeCompra>> {
    if (typeof window === "undefined") return {};
    try {
      const c = JSON.parse(window.localStorage.getItem(CLAVE_CIERRES) ?? "{}");
      return c && typeof c === "object" && !Array.isArray(c) ? c : {};
    } catch {
      return {};
    }
  }

  async guardar(ts: number, cierre: CierreDeCompra): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      const actual = await this.cargar();
      window.localStorage.setItem(CLAVE_CIERRES, JSON.stringify({ ...actual, [String(ts)]: cierre }));
    } catch {
      // Recordar la respuesta nunca puede romper la app.
    }
  }
}

export const repositorioCierres: RepositorioCierres = new CierresLocalStorage();

// --- Las listas con nombre ---------------------------------------------------
// Pedido de la PO (2026-11-27): «Compra del domingo», «Lonchera de los chicos».
// Una compra cerrada es un HECHO y no se toca; una lista guardada es una
// PLANTILLA que la familia edita (qué lleva esta vez, cómo se llama). Por eso
// viven separadas: editar la lista nunca reescribe lo que de verdad se compró.

export type ListaGuardada = {
  id: string;
  nombre: string;
  creada: number;
  desdeCompra?: number; // ts de la compra de la que nació
  lineas: {
    nombre: string;
    cantidad?: number;
    unidad?: "kg" | "un";
    // El producto que se compró (desde el 2026-12-11): «Repetir» lo pone tal
    // cual. Las listas escritas a mano no lo traen.
    sku?: string;
    marca?: string;
    // Desmarcada: sigue en la lista, pero no se pone en la libreta. Así se
    // «edita» sin perder lo que alguna vez se compró.
    activa: boolean;
  }[];
};

export interface RepositorioListas {
  cargar(): Promise<ListaGuardada[]>;
  guardar(listas: ListaGuardada[]): Promise<void>;
}

const CLAVE_LISTAS = "supercarrito.listas.v1";

export class ListasLocalStorage implements RepositorioListas {
  async cargar(): Promise<ListaGuardada[]> {
    if (typeof window === "undefined") return [];
    try {
      const crudo = window.localStorage.getItem(CLAVE_LISTAS);
      const l = crudo ? JSON.parse(crudo) : [];
      return Array.isArray(l) ? l : [];
    } catch {
      return [];
    }
  }

  async guardar(listas: ListaGuardada[]): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CLAVE_LISTAS, JSON.stringify(listas.slice(0, 30)));
    } catch {
      // Igual que las compras: guardar un recuerdo nunca rompe la siguiente.
    }
  }
}

// Con cuenta (opcional, 2026-11-29), las listas además suben a ella: ver
// `lib/cuenta.ts`. Sin cuenta configurada se comporta igual que antes.
export const repositorioListas = new ListasConCuenta(new ListasLocalStorage());

// --- El carrito en curso -----------------------------------------------------
// Mismo puerto, misma disciplina. Existe por la misma razón que la libreta —"el
// trabajo del usuario no se pierde jamás"— y por una más: un carrito que no se
// guarda hay que reconstruirlo, y reconstruirlo significaba volver a emparejar
// el texto y devolver un producto distinto. Ver `lib/carrito.ts`.
//
// `null` es un valor legítimo y quiere decir "no hay carrito": o nunca se armó,
// o ya se entregó. Guardar `null` BORRA, no deja el anterior a medias.

export interface RepositorioCarrito {
  cargar(): Promise<ItemResuelto[] | null>;
  guardar(items: ItemResuelto[] | null): Promise<void>;
}

const CLAVE_CARRITO = "supercarrito.carrito.v1";

export class CarritoLocalStorage implements RepositorioCarrito {
  async cargar(): Promise<ItemResuelto[] | null> {
    if (typeof window === "undefined") return null;
    try {
      const crudo = window.localStorage.getItem(CLAVE_CARRITO);
      if (!crudo) return null;
      const c = JSON.parse(crudo) as CarritoGuardado;
      if (c?.version !== 1 || !Array.isArray(c.items)) return null;
      // Un carrito guardado a medias no puede romper la compra de hoy: si no
      // trae lo mínimo para pintarse, se descarta y se empieza de nuevo.
      return c.items.filter((it) => it?.ingrediente && it?.elegido);
    } catch {
      return null;
    }
  }

  async guardar(items: ItemResuelto[] | null): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      if (!items) window.localStorage.removeItem(CLAVE_CARRITO);
      else
        window.localStorage.setItem(
          CLAVE_CARRITO,
          JSON.stringify({ version: 1, items } satisfies CarritoGuardado)
        );
    } catch {
      // Igual que la libreta: si no se puede guardar, la familia sigue viendo
      // su carrito. Lo que no puede pasar es que un fallo de disco la deje sin
      // compra en curso.
    }
  }
}

export const repositorioCarrito: RepositorioCarrito = new CarritoLocalStorage();

// --- La casa: quién entra ----------------------------------------------------
// Mismo puerto, misma disciplina. Sin contraseñas y sin servidor: hoy es un
// nombre en este navegador. El día que haya cuentas de verdad, esto se convierte
// en `CasaApi` y ni la UI ni el modelo cambian una línea.

export interface RepositorioCasa {
  cargar(): Promise<Casa>;
  guardar(casa: Casa): Promise<void>;
}

const CLAVE_CASA = "supercarrito.casa.v1";

export class CasaLocalStorage implements RepositorioCasa {
  async cargar(): Promise<Casa> {
    if (typeof window === "undefined") return casaVacia();
    try {
      const crudo = window.localStorage.getItem(CLAVE_CASA);
      if (!crudo) return casaVacia();
      const c = JSON.parse(crudo) as Casa;
      if (c?.version !== 1 || typeof c.nombre !== "string") return casaVacia();
      return c;
    } catch {
      return casaVacia();
    }
  }

  async guardar(casa: Casa): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CLAVE_CASA, JSON.stringify(casa));
    } catch {
      // Si no se puede guardar el nombre, se entra igual: la identidad nunca
      // puede ser un muro entre la familia y su compra.
    }
  }
}

export const repositorioCasa: RepositorioCasa = new CasaLocalStorage();

// --- Mis preferencias (2026-12-05) --------------------------------------------
// Lo que la familia nos cuenta de cómo compra (lib/mis-preferencias.ts). Mismo
// puerto, misma disciplina: vive en el celular sin cuenta; con sesión, además
// sube a la cuenta (lib/cuenta.ts). Se puede borrar entero desde la pantalla.

export interface RepositorioMisPreferencias {
  cargar(): Promise<MisPreferencias>;
  guardar(p: MisPreferencias): Promise<void>;
  borrar(): Promise<void>;
}

const CLAVE_MIS_PREFERENCIAS = "listaza.preferencias.v1";

export class MisPreferenciasLocalStorage implements RepositorioMisPreferencias {
  async cargar(): Promise<MisPreferencias> {
    if (typeof window === "undefined") return preferenciasVacias();
    try {
      return sanearPreferencias(JSON.parse(window.localStorage.getItem(CLAVE_MIS_PREFERENCIAS) ?? "null"));
    } catch {
      return preferenciasVacias();
    }
  }

  async guardar(p: MisPreferencias): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CLAVE_MIS_PREFERENCIAS, JSON.stringify(p));
    } catch {
      // Lo que nos contó se queda en pantalla aunque no se pueda guardar.
    }
  }

  async borrar(): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(CLAVE_MIS_PREFERENCIAS);
    } catch {}
  }
}

export const repositorioMisPreferencias = new MisPreferenciasConCuenta(new MisPreferenciasLocalStorage());

// «Carrito» hasta que se pague (regla del viaje; auditoría 2026-12-11, B-01).
// Un carrito pasa a ser «compra» solo cuando la familia dice que le llegó.
export const esCompraConfirmada = (cierre?: CierreDeCompra) => cierre?.llego === "todo" || cierre?.llego === "falto";
export const comoSeLlama = (cierre?: CierreDeCompra) => (esCompraConfirmada(cierre) ? "compra" : "carrito");
