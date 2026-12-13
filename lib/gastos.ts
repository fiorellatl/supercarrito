// Mis gastos: lo que la familia armó cada mes, por categoría, y lo que cambió
// de precio desde la vez pasada.
//
// DECISIÓN DE LA PO (2026-12-03): no pedirle a la familia otra tarea. La boleta
// queda opcional y para después; la fuente es la compra que ya guardamos al
// tocar «Comprar en X» (`CompraCerrada`, lib/perfil-store.ts).
//
// Lo que eso NO sabe, y por eso la pantalla dice «Armaste» y no «Gastaste»: si
// la familia pagó, o si cambió algo en la web del supermercado después del
// salto. No lo fingimos.
//
// Todo monto sale de sumar líneas que ya traen su cuenta (cantidad × precio):
// el total del mes es la suma de sus categorías, sin redondeos aparte.

import type { CompraCerrada } from "@/lib/perfil-store";
import type { UnidadVenta } from "@/lib/catalog";

// --- Categorías --------------------------------------------------------------
// Cada cadena clasifica a su manera («Carnes, Aves y Pescados», «Carnes»,
// «Frescos/Carnes»…). Para la familia importan pocas, con nombres de casa. Se
// guarda la ruta de la tienda tal cual (hecho) y se traduce al mostrar
// (opinión): si mañana cambiamos estas reglas, las compras viejas se releen.

export type Familia = { id: string; nombre: string };

const REGLAS: [string, string, RegExp][] = [
  ["carnes", "Carnes y pescados", /\b(carne|carnes|aves|pollo|res|cerdo|pescado|pescados|mariscos|embutidos|fiambres)\b/],
  ["frutas", "Frutas y verduras", /\b(frutas?|verduras?|hortalizas|tuberculos|papa|cebolla|tomate|aji)\b/],
  ["lacteos", "Lácteos y huevos", /\b(lacteos|leche|leches|yogurt|yogures|quesos?|huevos?|mantequilla)\b/],
  ["panaderia", "Panadería", /\b(panaderia|pan|pasteleria|reposteria)\b/],
  ["congelados", "Congelados", /\bcongelados?\b/],
  ["bebidas", "Bebidas", /\b(bebidas|gaseosas|aguas?|jugos|cervezas?|vinos|licores)\b/],
  ["limpieza", "Limpieza", /\b(limpieza|detergentes?|lavanderia)\b/],
  ["cuidado", "Cuidado personal", /\b(cuidado personal|higiene|belleza|bebes?|farmacia)\b/],
  ["abarrotes", "Abarrotes", /\b(abarrotes|despensa|arroz|fideos|pastas|aceites?|azucar|conservas|menestras|desayunos?|cereales|snacks|galletas|salsas|condimentos)\b/],
];

export const OTROS: Familia = { id: "otros", nombre: "Otras cosas" };
// Las compras de antes del 2026-12-03 no guardaban la categoría. No se adivina:
// se dicen aparte.
export const SIN_CLASIFICAR: Familia = { id: "sin", nombre: "Compras de antes" };

function limpiar(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Primero el tramo de arriba de la tienda («Abarrotes»), que es su decisión;
// solo si no dice nada, la ruta entera.
export function familiaDe(ruta: string | undefined): Familia {
  if (!ruta || !ruta.trim()) return SIN_CLASIFICAR;
  const partes = ruta.split("/").filter(Boolean);
  // Los huevos viven en «Carnes, Aves y Pescados/Aves y Huevos» en algunas
  // cadenas: para la casa son de la refrigeradora, con los lácteos (QA-13).
  if (partes.slice(1).some((p) => /\bhuevos?\b/.test(limpiar(p)) && !/\b(pascua|chocolate)\b/.test(limpiar(p))))
    return { id: "lacteos", nombre: "Lácteos y huevos" };
  for (const texto of [partes[0] ?? "", partes.join(" ")]) {
    const t = limpiar(texto);
    for (const [id, nombre, re] of REGLAS) if (re.test(t)) return { id, nombre };
  }
  return OTROS;
}

// --- El mes ------------------------------------------------------------------

export type LineaGasto = {
  nombre: string;
  cuenta: string;
  monto: number;
  tienda?: string;
  ts: number;
};

export type CategoriaDelMes = Familia & { monto: number; lineas: LineaGasto[] };

export type ResumenMes = {
  clave: string; // "2026-11"
  mes: string; // "noviembre"
  anio: number;
  total: number;
  compras: number;
  tiendas: string[];
  categorias: CategoriaDelMes[];
  marcas: MarcaDelMes[];
};

// Tus marcas del mes: las que más se repiten en lo que armaste. «Favorita» es
// la que más productos puso en el carrito; con empate, la de más plata. Las
// compras de antes del 2026-12-03 no guardaban la marca: no cuentan.
export type MarcaDelMes = { marca: string; productos: number; monto: number; ejemplos: string[] };

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const centimos = (n: number) => Math.round(n * 100);
const deCentimos = (c: number) => c / 100;

// Los meses con compras, del más reciente al más antiguo. Un mes sin compras no
// aparece: un «S/ 0.00» sería un total que nadie gastó.
export function mesesDeGasto(compras: CompraCerrada[]): ResumenMes[] {
  const porMes = new Map<string, { anio: number; mes: number; compras: CompraCerrada[] }>();
  for (const c of compras) {
    const d = new Date(c.ts);
    const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const m = porMes.get(clave) ?? { anio: d.getFullYear(), mes: d.getMonth(), compras: [] };
    m.compras.push(c);
    porMes.set(clave, m);
  }

  return [...porMes.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([clave, m]) => {
      const cats = new Map<string, { familia: Familia; c: number; lineas: LineaGasto[] }>();
      let total = 0;
      for (const compra of m.compras) {
        for (const l of compra.lineas) {
          const f = familiaDe(l.categoria);
          const cat = cats.get(f.id) ?? { familia: f, c: 0, lineas: [] };
          const c = centimos(l.monto);
          cat.c += c;
          total += c;
          cat.lineas.push({ nombre: l.nombre, cuenta: l.cuenta, monto: l.monto, tienda: compra.tienda, ts: compra.ts });
          cats.set(f.id, cat);
        }
      }
      const porMarca = new Map<string, { marca: string; productos: number; c: number; ejemplos: Set<string> }>();
      for (const compra of m.compras) {
        for (const l of compra.lineas) {
          const marca = l.marca?.trim();
          if (!marca) continue;
          const k = limpiar(marca);
          const x = porMarca.get(k) ?? { marca, productos: 0, c: 0, ejemplos: new Set<string>() };
          x.productos += 1;
          x.c += centimos(l.monto);
          x.ejemplos.add(l.nombre);
          porMarca.set(k, x);
        }
      }
      const marcas = [...porMarca.values()]
        .sort((a, b) => b.productos - a.productos || b.c - a.c)
        .map((x) => ({ marca: x.marca, productos: x.productos, monto: deCentimos(x.c), ejemplos: [...x.ejemplos] }));
      const al_final = (id: string) => (id === SIN_CLASIFICAR.id ? 2 : id === OTROS.id ? 1 : 0);
      const categorias = [...cats.values()]
        .filter((x) => x.c > 0)
        .sort((a, b) => al_final(a.familia.id) - al_final(b.familia.id) || b.c - a.c)
        .map((x) => ({
          ...x.familia,
          monto: deCentimos(x.c),
          lineas: x.lineas.sort((a, b) => b.monto - a.monto),
        }));
      return {
        clave,
        mes: MESES[m.mes],
        anio: m.anio,
        total: deCentimos(total),
        compras: m.compras.length,
        tiendas: [...new Set(m.compras.map((c) => c.tienda ?? "Wong"))],
        categorias,
        marcas,
      };
    })
    .filter((r) => r.total > 0);
}

// El mes calendario anterior, solo si también tuvo compras. Comparar con un mes
// lejano diría «más que en agosto» como si fuera el mes pasado.
export function mesAnterior(meses: ResumenMes[], i: number): ResumenMes | undefined {
  const actual = meses[i];
  const previo = meses[i + 1];
  if (!actual || !previo) return undefined;
  const [a, m] = actual.clave.split("-").map(Number);
  const esperado = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
  return previo.clave === esperado ? previo : undefined;
}

// --- Qué cambió de precio -----------------------------------------------------
// Mismo producto, misma cadena. Entre cadenas ya compara la lista; aquí solo se
// cuenta lo que le pasó a lo que la familia suele llevar donde lo suele llevar.
// Solo se comparan líneas que guardaron su precio por unidad (desde el
// 2026-12-03): deducirlo de monto ÷ cantidad sería ajustar un dato en silencio.

export type CambioDePrecio = {
  nombre: string;
  unidad: UnidadVenta;
  antes: number;
  ahora: number;
  diferencia: number; // ahora − antes; positivo = subió
  tsAntes: number;
  tsAhora: number;
  tienda?: string;
};

function claveDe(l: CompraCerrada["lineas"][number]): string {
  return l.sku ? `sku:${l.sku}` : l.ean ? `ean:${l.ean}` : `nombre:${limpiar(l.nombre)}`;
}

export function cambiosDePrecio(compras: CompraCerrada[]): CambioDePrecio[] {
  const orden = [...compras].sort((a, b) => b.ts - a.ts);
  const ultima = orden.find((c) => c.cadena && c.lineas.some((l) => l.precio != null));
  if (!ultima) return [];
  const anteriores = orden.filter((c) => c.ts < ultima.ts && c.cadena === ultima.cadena);

  const cambios: CambioDePrecio[] = [];
  for (const l of ultima.lineas) {
    if (l.precio == null) continue;
    const k = claveDe(l);
    for (const c of anteriores) {
      const previa = c.lineas.find((x) => x.precio != null && claveDe(x) === k);
      if (!previa) continue;
      const dif = deCentimos(centimos(l.precio) - centimos(previa.precio!));
      if (dif !== 0) {
        cambios.push({
          nombre: l.nombre,
          unidad: l.unidad ?? "un",
          antes: previa.precio!,
          ahora: l.precio,
          diferencia: dif,
          tsAntes: c.ts,
          tsAhora: ultima.ts,
          tienda: ultima.tienda,
        });
      }
      break; // solo la vez anterior más cercana
    }
  }
  return cambios.sort((a, b) => Math.abs(b.diferencia) - Math.abs(a.diferencia));
}
