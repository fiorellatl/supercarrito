import type { CadenaId } from "@/lib/cadenas";
import type { ConTarjeta } from "@/lib/tarjetas";

// Contrato del catálogo. Es lo ÚNICO que conoce el resto del sistema.
// FakeWong y WongVTEX devuelven exactamente esta forma. Cambiar de proveedor
// no cambia este tipo ni el código que lo consume.

// Cómo se vende el producto. Es lo que decide si un monto se puede explicar
// solo ("1 × S/ 12.90") o necesita una cantidad ("0,25 kg × S/ 49.90/kg").
export type UnidadVenta = "kg" | "un";

export type ProductoWong = {
  ingrediente: string; // término buscado (contexto para la UI)
  encontrado: boolean;

  sku?: string;
  // Código de barras. Es lo único que dice que el producto de una cadena es el
  // MISMO que el de otra: sin él no hay comparación honesta entre tiendas.
  ean?: string;
  nombre?: string;
  marca?: string;
  imagen?: string;

  // ⚠️ `precio` es el precio POR UNIDAD DE VENTA, no el precio de "una pieza".
  // Para un producto por peso es el precio del KILO. Confundir ambas cosas fue
  // un error real: mostrábamos "0.1 kg — S/ 49.90" cuando S/ 49.90 es el kilo.
  precio?: number; // soles por `unidadVenta`
  unidadVenta?: UnidadVenta; // "kg" = se vende al peso · "un" = por pieza
  cantidadMinima?: number; // mínimo (y paso) de compra, en `unidadVenta`
  // El precio de siempre, cuando la TIENDA dice que hoy cobra menos (su
  // «precio regular» tachado). Solo si es al menos 3% más; nunca lo
  // calculamos nosotros (PO, 2026-12-05: «Buena oferta» en las opciones).
  precioAntes?: number;
  // Hasta cuándo dice la tienda que dura esa oferta («14 dic»), si lo dice y es
  // pronto (auditoría 2026-12-11, E-06). Si no, es «precio de hoy».
  ofertaHasta?: string;

  presentacion?: string; // "500 g", "Pack x6"… solo para productos envasados
  categoria?: string; // hoja legible: "Arroz Extra y Superior"

  // Ruta completa tal como la clasifica la tienda: "Abarrotes/Arroz/Arroz Extra
  // y Superior". No es para pintarla: es la única señal barata que distingue un
  // arroz de un *combo de pollo con arroz chaufa*, y la tienda ya nos la da.
  // Opcional a propósito: un proveedor que no clasifique sigue siendo válido.
  categoriaRuta?: string;
  disponible?: boolean;
  // El precio pagando con una tarjeta, si la tienda lo publica (lib/tarjetas.ts).
  // Es estado, como el precio: se vuelve a preguntar con la tienda.
  conTarjeta?: ConTarjeta[];
  url?: string; // enlace al producto

  // Palabras que la familia escribió y este producto no dice, ni en su nombre,
  // ni en su marca, ni en su sección («leche evaporada gloria» → Laive: «gloria»).
  // Se le dice en la línea: nunca cambiamos lo pedido en silencio (2026-12-07).
  noVi?: string[];

  motivo?: string; // por qué no se encontró (debug / QA)
  proveedor?: "fake" | CadenaId; // de dónde salió el dato (debug)
  degradado?: boolean; // true si Wong no respondió: no sabemos si existe, no que no exista

  // Ciclo 5: los otros candidatos del catálogo para el MISMO ingrediente.
  // Son la materia prima de la corrección ("esta no, quiero otra") y, por tanto,
  // de todo el aprendizaje. Nunca anidan: los candidatos no traen candidatos.
  alternativas?: ProductoWong[];
};

// Función de un proveedor de catálogo. Misma firma para FakeWong y WongVTEX.
export type Proveedor = (ingrediente: string) => Promise<ProductoWong>;

// La tienda publica `PriceValidUntil`. Casi siempre es relleno (2099, o un año
// desde hoy); solo se cree si cae entre mañana y 45 días. Hora de Lima.
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
export function ofertaHastaDe(validoHasta: string | undefined, ahora: number): string | undefined {
  if (!validoHasta) return undefined;
  const t = Date.parse(validoHasta);
  if (!Number.isFinite(t)) return undefined;
  const dias = (t - ahora) / 86_400_000;
  if (dias < 0.5 || dias > 45) return undefined;
  const lima = new Date(t - 5 * 3_600_000);
  return `${lima.getUTCDate()} ${MESES[lima.getUTCMonth()]}`;
}
