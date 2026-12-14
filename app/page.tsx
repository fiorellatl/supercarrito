"use client";

// SuperCarrito — la aplicación.
//
// Este archivo ORQUESTA. Todo lo que se ve vive en `app/ui/`, una sola vez cada
// pieza; aquí solo hay estado, reglas y quién habla con quién. Si algo de esta
// pantalla necesita un color, un tamaño o un tiempo, está mal: lo pide al
// sistema.
//
// ARQUITECTURA: tres lugares y cuatro formas de empezar.
//   · Mi compra — el Home. Donde se prepara. 95 % del uso.
//   · Carrito   — la compra ya con precios de Wong. Una vez por semana.
//   · Mi casa   — lo aprendido y las compras anteriores.
//
// 🗣 VOCABULARIO (decisión de la PO, 2026-08-02): de cara a la familia esto es
// **su compra**, nunca "la libreta". La libreta es cómo está hecho por dentro
// —`lib/libreta.ts`, la ruta `"libreta"`— y ese nombre no sale a pantalla: nadie
// abre una aplicación pensando "voy a usar mi libreta".
//
// ⚖️ NINGÚN CAMINO ES EL PRINCIPAL. Escribir, pegar un WhatsApp, importar una
// compra y cargar un menú son equivalentes: mismo peso visual, ningún "también
// puedes" que subordine, y el cursor NO se pone solo en una compra vacía.
//
// Lo que esta pantalla NO hace, por principio: fotos o precios mientras se
// prepara · badges · contadores de progreso · pedir cuenta antes de comprar ·
// sumar al total algo cuya cantidad no conocemos · sugerir que hay una forma
// correcta de escribir.

import { primeEnEnvio } from "@/lib/prime";
import { cloneElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  aprenderCantidad,
  aprenderDeCorreccion,
  contarPreguntasEvitadas,
  elegir,
  elegirDistrito,
  elegirTienda,
  perfilVacio,
  responderPago,
  preferenciaDe,
  clave,
  type Perfil,
  type Preferencia,
} from "@/lib/preferencias";
import { guardarPendiente, olvidarInicio, pendienteGuardado } from "@/lib/borrador";
import { alCentimo, cantidadSegunVenta, etiquetaUnitaria, formatearCantidad } from "@/lib/cantidades";
import {
  repositorioCarrito,
  repositorioCompras,
  repositorioCierres,
  type CierreDeCompra,
  repositorioHistorial,
  repositorioLibreta,
  repositorioListas,
  repositorioPerfil,
  repositorioMisPreferencias,
  type CompraCerrada,
  type ListaGuardada,
  comoSeLlama,
  esCompraConfirmada,
} from "@/lib/perfil-store";
import { deGamaMedia } from "@/lib/homologar";
import Boletas, { estiloEnlace, type CeldaBoleta, type ColumnaBoleta } from "@/app/ui/Boletas";
import { franja } from "@/app/ui/Revisar";
import { conLoComprado, nombreDeLinea, otraVez, soloLoNuevo, type ItemResuelto } from "@/lib/carrito";
import { ahora } from "@/lib/historial";
import {
  anotar,
  aPedidos,
  deshacerUltimoBloque,
  lecturaDe,
  libretaVacia,
  lineasQueSaca,
  marcarCompra,
  partir,
  quitar,
  quitarCantidadInicial,
  sacar,
  type Libreta,
  type Linea,
} from "@/lib/libreta";
import type { LineaExtraida } from "@/lib/evidencia";
import type { ProductoWong } from "@/lib/catalog";
import type { ConTarjeta } from "@/lib/tarjetas";
import { enlaceSoloWeb, entregaPorEnlace, unidadesDeVenta } from "@/lib/entrega";
import { anotarNoEncontrado, contar, PASO_POR_CIERRE, PASO_POR_ORIGEN } from "@/lib/conteos";
import { cadenaDe, cadenasDisponibles } from "@/lib/cadenas";
import type { LineaAValorar, Tienda } from "@/lib/tienda";

import { casaVacia, crearCasa, monograma, saludo, tieneCasa, type Casa } from "@/lib/casa";
import { repositorioCasa } from "@/lib/perfil-store";

import { color, fuente, lapiz, plata, rotulo, soles, tic, conTransicion, nombreVt } from "@/app/ui/sistema";
import Aviso from "@/app/ui/Aviso";
import Bienvenida, { type Entrada } from "@/app/ui/Bienvenida";
import Regreso from "@/app/ui/Regreso";
import Cabecera from "@/app/ui/Cabecera";
import Navegacion from "@/app/ui/Navegacion";
import { vistaDe, volver, type Lugar } from "@/lib/navegacion";
import { useCapa, volverAtras } from "@/lib/atras";
import Boton from "@/app/ui/Boton";
import Fila from "@/app/ui/Fila";
import Gastos from "@/app/ui/Gastos";
import ComprasEjemplo from "@/app/ui/ComprasEjemplo";
import Hoja from "@/app/ui/Hoja";
import HojaCuenta from "@/app/ui/HojaCuenta";
import BotonCuenta, { avatarDe } from "@/app/ui/BotonCuenta";
import MenuCuenta, { Renglon } from "@/app/ui/MenuCuenta";
import { alCambiarSesion, borrarMiCuenta, cuentaDisponible, salir, type Sesion } from "@/lib/cuenta";
import { enlaceDeLista, huellaDeLista, listaDeEnlace } from "@/lib/compartir";
import { claveDeEnlace, claveNueva, listaDeCasaVacia, nuevoId, opsAlComprar, porComprar, type ListaDeCasa, type MiListaDeCasa, type OpDeCasa } from "@/lib/lista-casa";
import * as tiendaCasa from "@/lib/lista-casa-store";
import { CabeceraListaDeLaCasa, CuerpoListaDeLaCasa, HojaInvitar, HojaUnirse } from "@/app/ui/ListaDeLaCasa";
import { sincronizarRecetasConCuenta } from "@/lib/recetas-store";
import HojaCantidad from "@/app/ui/HojaCantidad";
import HojaOpciones from "@/app/ui/HojaOpciones";
import Semana, { type LugarSemana } from "@/app/ui/Semana";
import EligeTienda, { ListaTiendas } from "@/app/ui/EligeTienda";
import { Compositor } from "@/app/ui/Libreta";
import HojaDictado from "@/app/ui/HojaDictado";
import { BotonMicrofono } from "@/app/ui/Microfono";
import LineaCarrito, { type EstadoLinea } from "@/app/ui/LineaCarrito";
import { Pantalla, Seccion } from "@/app/ui/Pantalla";
import {
  Desplegable,
  FilaPago,
  HojaPago,
  HojaTottus,
  OTRO_DISTRITO,
  OtraTienda,
  TottusCard,
  comparable,
  cuentaConOtra,
  convieneOtra,
  TuTienda,
  type EstadoComparar,
  type EstadoTottus,
  type EstadoEnvio,
} from "@/app/ui/Revisar";
import type { LineaAComparar } from "@/lib/comparar";
import PantallaCalma from "@/app/ui/PantallaCalma";
import MisPreferenciasPantalla, { SugerenciaMarca } from "@/app/ui/MisPreferencias";
import {
  descartarSugerencia,
  estadoDe as estadoPrefs,
  motivoFuera,
  marcaParaSugerir,
  marcarMarca,
  opcionesCon,
  notaDe as notaDeOpcion,
  parecidoMasBarato,
  preferenciasVacias,
  type MisPreferencias,
  elegirOtraMarca,
} from "@/lib/mis-preferencias";
import CarritoListo, { type CarritoEntregado } from "@/app/ui/CarritoListo";
import Chequeo, { type Pepa } from "@/app/ui/Chequeo";

// Rediseño del flujo (2026-11-26, PO): dos pasos y no cinco. La lista ES el
// carrito —cada línea se convierte en su producto al anotarla— y «pedir» es el
// único paso aparte. Desaparecen la revisión, la pantalla de tienda (ahora una
// hoja) y el carrito como lugar propio.
type Ruta = "lista" | "pedir" | "entregado" | "casa" | "boleta" | "milista" | "listacasa";

type Item = ProductoWong & {
  alternativa: boolean;
  terminoUsado: string;
  cantidadPedida?: number;
  unidadPedida?: "kg" | "un" | "l";
  envasePedido?: string;
};

type CarritoApi = {
  menu: string;
  titulo?: string;
  platos: string[];
  items: Item[];
  total: number;
  pendientes: number;
  faltantes: string[];
  sinRespuesta?: string[];
};

// Qué tan adentro está cada lugar. Solo sirve para saber si un cambio de
// pantalla es entrar o salir; no ordena nada más.
const profundidad: Record<Ruta, number> = {
  lista: 0,
  casa: 0,
  boleta: 1,
  milista: 1,
  listacasa: 1,
  pedir: 1,
  entregado: 2,
};

// `ItemResuelto` vive en `lib/carrito.ts`: es un modelo que se GUARDA, y por eso
// ya no puede vivir dentro de una pantalla.

type MenuResumen = { numero: string; nombre: string; platos: string[] };

// --- Reglas puras -------------------------------------------------------------
// El servidor propone candidatos; quien elige es la memoria de la familia. Cada
// ambigüedad que el perfil resuelve es una pregunta que no hicimos.

function resolver(data: CarritoApi, perfil: Perfil, prefs: MisPreferencias = preferenciasVacias()) {
  let evitadas = 0;

  const items: ItemResuelto[] = data.items.map((it) => {
    const { alternativas, ...defecto } = it;
    // Mis preferencias (2026-12-05): lo que la familia necesita evitar sale de
    // las opciones; lo que le gusta va primero. Sin preferencias, el orden del
    // catálogo queda intacto (lib/mis-preferencias.ts).
    const opciones = opcionesCon([defecto as ProductoWong, ...(alternativas ?? [])], prefs, it.ingrediente);
    // Se elige solo entre las que sirven; las que se sacaron se guardan al
    // final para que la hoja diga cuántas fueron y deje verlas igual.
    const candidatos = opciones.candidatos;
    const guardados = opciones.ningunaSirve ? candidatos : [...candidatos, ...opciones.fuera.map((f) => f.producto)];
    const pref = preferenciaDe(perfil, it.ingrediente);
    const eleccion = elegir(candidatos, pref);
    let elegido = eleccion.elegido;
    const { porPerfil } = eleccion;
    // «pan» no dice cuál; «pan bimbo integral» sí. Si la marca del propuesto ya
    // está en lo que escribió, no hay nada que preguntar.
    const encontrados = candidatos.filter((c) => c.encontrado);
    const dijoLaMarca = !!elegido?.marca && clave(it.ingrediente).includes(clave(elegido.marca));
    // Pero la marca sola no dice cuál: «leche gloria» es lata, caja o six
    // pack; «detergente bolívar», polvo o líquido. Si la marca tiene varios,
    // se pregunta SOLO con los de esa marca (decisión de la PO, 2026-12-05).
    // Si lo escrito nombra uno solo de ellos (lo que viene de una boleta o de
    // «Repetir» trae el nombre entero), ese es y no se pregunta.
    const deLaMarca = dijoLaMarca ? encontrados.filter((c) => !!c.marca && clave(c.marca) === clave(elegido!.marca!)) : [];
    const palabras = clave(it.ingrediente).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    const nombrados = deLaMarca.filter((c) => palabras.every((w) => clave(c.nombre ?? "").includes(w)));
    const unoNombrado = nombrados.length === 1 && deLaMarca.length > 1 ? nombrados[0] : undefined;
    if (unoNombrado && !porPerfil) elegido = unoNombrado;
    const preguntarMarca = dijoLaMarca && deLaMarca.length > 1 && !unoNombrado;
    // Si ninguna sirve para lo que necesita evitar, nada se pone solo.
    // Y si se sacó alguna, la familia elige igual: ve por qué y decide ella.
    let porElegir =
      opciones.ningunaSirve ||
      (!porPerfil && (((encontrados.length > 1 || opciones.fuera.length > 0) && !dijoLaMarca) || preguntarMarca));
    // La primera vez, sin marca y sin memoria: uno de precio medio, dicho, en
    // vez de preguntar (PO, 2026-12-11, B-04). Solo si nada se sacó por Mis
    // preferencias y no es una marca con varios productos.
    let propuesto = false;
    if (porElegir && !opciones.ningunaSirve && opciones.fuera.length === 0 && !preguntarMarca && !dijoLaMarca) {
      const medio = deGamaMedia(encontrados);
      if (medio) {
        elegido = medio;
        porElegir = false;
        propuesto = true;
      }
    }

    if (porPerfil && candidatos.length > 1) evitadas++;

    const esPeso = (elegido?.unidadVenta ?? "un") === "kg";
    const veniaEnLaEvidencia = it.cantidadPedida != null && it.unidadPedida === "kg";
    if (esPeso && !veniaEnLaEvidencia && pref?.cantidadHabitual != null) evitadas++;

    return {
      ingrediente: it.ingrediente,
      candidatos: preguntarMarca ? deLaMarca : guardados,
      elegido,
      porPerfil: opciones.ningunaSirve ? false : porPerfil,
      porElegir,
      ...(propuesto ? { propuesto: true } : {}),
      cantidadPedida: it.cantidadPedida,
      unidadPedida: it.unidadPedida,
      envasePedido: it.envasePedido,
    };
  });

  return { items, evitadas };
}

// Orden de prioridad, del más fuerte al más débil: lo que acaba de responder ·
// lo que traía la evidencia (si habla la misma unidad) · lo que ya sabemos de
// esta casa · nada, y entonces el producto queda PENDIENTE.
//
// Lo envasado ya no está clavado en 1. Antes esta función devolvía 1 para todo
// lo que no fuera peso, y esa línea convertía "cuánto llevo" en una decisión que
// el producto tomaba por la familia: nadie compra un solo yogur. Ahora 1 es solo
// el último recurso —el valor por defecto más honesto— y se puede cambiar.
// Cuánto se ahorra pidiendo en la otra cadena, para ordenar las tarjetas.
function ahorroDe(e: EstadoComparar): number {
  if (e.tipo !== "listo" || e.origen.total == null || e.destino.total == null) return -Infinity;
  return e.origen.total - e.destino.total;
}

// El precio con tarjeta solo se enseña a quien dijo que la tiene.
function tarjetaDeLaFamilia(p: ProductoWong | undefined, perfil: Perfil): ConTarjeta | undefined {
  const suyas = perfil.pago?.tarjetas ?? [];
  return p?.conTarjeta?.filter((c) => suyas.includes(c.tarjeta)).sort((a, b) => a.precio - b.precio)[0];
}

function cantidadDe(it: ItemResuelto, perfil: Perfil): number | undefined {
  const unidad = it.elegido?.unidadVenta ?? "un";
  if (it.cantidadElegida != null) return it.cantidadElegida;
  // Lo pedido se cruza con cómo se vende (lib/cantidades.ts, la misma regla
  // que usa el servidor). «2 kg de papa» y la bolsa es de 1 kg: 2 bolsas. Si
  // no calza («3 kg» y la bolsa es de 5 kg, «6 huevos» y la bandeja trae 30)
  // NO se redondea en silencio: queda pendiente con una propuesta que la
  // familia confirma de un toque (decisión de la PO, 2026-11-29).
  // «una bolsa de pan»: no sabemos cuántos trae. Se pregunta; ni 1 ni lo de siempre.
  if (it.envasePedido) return undefined;
  if (it.cantidadPedida != null && it.unidadPedida)
    return cantidadSegunVenta(it.elegido ?? {}, it.cantidadPedida, it.unidadPedida, it.ingrediente).cantidad;

  const pref = preferenciaDe(perfil, it.ingrediente);
  const habitual = pref?.cantidadHabitual;

  // El hábito se guarda en la unidad de venta del producto con el que se
  // aprendió. Si hoy el producto se vende de otra forma, "0,4" unidades no es
  // una cantidad: es un dato traído de otro mundo. Preferimos no usarlo.
  // (Los perfiles antiguos no guardaban la unidad: ahí se deduce por la forma
  // del número, que para unidades solo puede ser un entero.)
  const otraUnidad = pref?.unidadHabitual != null && pref.unidadHabitual !== unidad;
  if (otraUnidad) return unidad === "un" ? 1 : undefined;

  if (unidad === "un") return Number.isInteger(habitual) && habitual! >= 1 ? habitual : 1;
  return habitual;
}

// Lo que se propone cuando lo pedido no calza con el envase. Solo mientras la
// familia no haya elegido una cantidad.
function propuestaDe(it: ItemResuelto) {
  if (it.cantidadElegida != null || it.cantidadPedida == null || !it.unidadPedida || !it.elegido) return undefined;
  return cantidadSegunVenta(it.elegido, it.cantidadPedida, it.unidadPedida, it.ingrediente).propuesta;
}

function subtotalDe(it: ItemResuelto, perfil: Perfil): number | undefined {
  const p = it.elegido;
  if (!p?.encontrado || p.disponible === false) return 0;
  if (it.porElegir) return undefined;
  const cantidad = cantidadDe(it, perfil);
  if (cantidad == null || p.precio == null) return undefined;
  return alCentimo(cantidad, p.precio);
}

// El total solo cuenta lo confirmado. Un total que aparenta estar completo
// cuando no lo está es el mismo pecado que un precio inexplicable, una escala
// más arriba. Lo que se dejó anotado no suma y tampoco cuenta como pendiente:
// ya no es una pregunta abierta, es una decisión tomada.
//
// Y hace falta saber CUÁNTOS productos aportan de verdad un monto. Un producto
// agotado suma cero —correcto: no se va a pagar— pero si todos lo están, la
// suma da 0 y la pantalla enseñaba «TOTAL S/ 0.00» con tres productos a la
// vista. Ese número no es un total, es la ausencia de uno, y presentarlo como
// total es la misma mentira que un monto inventado. La casa ya tiene la regla
// escrita en cada línea del carrito: lo que no sabemos vale un guion, jamás un
// cero.
function totalDe(items: ItemResuelto[], perfil: Perfil) {
  let total = 0;
  let pendientes = 0;
  let cuentan = 0;
  for (const it of items) {
    if (it.fuera) continue;
    const s = subtotalDe(it, perfil);
    if (s === undefined) pendientes++;
    else {
      total += s;
      if (s > 0) cuentan++;
    }
  }
  return { total: Math.round(total * 100) / 100, pendientes, cuentan };
}

function estadoDe(it: ItemResuelto, subtotal?: number): EstadoLinea {
  if (!it.elegido?.encontrado) return "sin-resultado";
  // Sin elegir no hay producto puesto: que el primero del catálogo esté agotado
  // no dice nada de la compra de la familia. Las opciones lo muestran una a una.
  if (it.porElegir) return "pendiente";
  if (it.elegido.disponible === false) return "agotado";
  if (subtotal === undefined) return "pendiente";
  return "confirmado";
}

// La interfaz comunica GRADO DE CONFIANZA, nunca origen técnico. No "del
// perfil" sino "el de siempre" / "lo acabas de confirmar".
function confianzaDe(
  it: ItemResuelto,
  perfil: Perfil,
  estado: EstadoLinea
): { tono: "confirmado" | "sabido" | "pendiente" | "problema"; texto: string; aLaVista?: boolean } | undefined {
  // Un producto agotado se nombra con la tienda que lo dijo. "No hay" a secas es
  // una limitación nuestra; "no hay en tu Wong de Óvalo Gutiérrez" es un dato
  // del mundo, y además explica por qué su compra no suma lo que esperaba.
  if (estado === "agotado")
    return {
      tono: "problema",
      texto: perfil.tienda
        ? `no hay en ${perfil.tienda.nombre} · lo dejé anotado`
        : "lo dejé anotado igual",
    };
  // Lo escrito sin marca ya dice «falta elegir cuál» en su línea: una pastilla
  // que lo repite es decoración (auditoría, 2026-12-03).
  if (estado === "pendiente" && it.porElegir) return undefined;
  if (estado === "pendiente") return { tono: "pendiente", texto: propuestaDe(it)?.explicacion ?? (it.envasePedido ? `pediste ${it.envasePedido}: ¿cuántos?` : "pendiente de confirmar") };
  if (estado === "sin-resultado") return undefined;
  if (it.cantidadElegida != null) return { tono: "confirmado", texto: "lo acabas de confirmar" };
  if (it.recienElegido) return { tono: "confirmado", texto: "lo acabas de elegir" };
  // Lo propuso Listaza (B-04): se dice, y «Ver otras» queda a un toque.
  if (it.propuesto) return { tono: "sabido", texto: "lo elegí yo · precio medio", aLaVista: true };
  if (it.porPerfil) {
    const veces = preferenciaDe(perfil, it.ingrediente)?.vecesConfirmada ?? 0;
    return veces >= 3
      ? { tono: "confirmado", texto: "el de siempre" }
      : { tono: "sabido", texto: "basado en tu compra anterior" };
  }
  return undefined;
}

function leerBase64(archivo: File): Promise<string> {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => {
      const url = String(lector.result);
      ok(url.slice(url.indexOf(",") + 1));
    };
    lector.onerror = () => mal(new Error("no se pudo leer el archivo"));
    lector.readAsDataURL(archivo);
  });
}

// =============================================================================

export default function App() {
  const [ruta, setRuta] = useState<Ruta>("lista");

  const [libreta, setLibreta] = useState<Libreta>(libretaVacia());
  const [borrador, setBorrador] = useState("");

  const [casa, setCasa] = useState<Casa>(casaVacia());
  // Hasta que sepamos si esta casa ya existe no se pinta nada: enseñar la
  // bienvenida a alguien que lleva tres semanas usando el producto sería peor
  // que esperar 50 ms.
  const [listo, setListo] = useState(false);

  const [perfil, setPerfil] = useState<Perfil>(perfilVacio());
  // Mis preferencias (2026-12-05): lo que la familia nos contó. Sin cuenta, en
  // el celular; con sesión, también en la cuenta.
  const [misPrefs, setMisPrefs] = useState<MisPreferencias>(preferenciasVacias());
  const misPrefsRef = useRef(misPrefs);
  misPrefsRef.current = misPrefs;
  const [prefsAbiertas, setPrefsAbiertas] = useState(false);
  // La marca que elegiste 3 veces y aún no nos dijiste si es tuya.
  const [sugerencia, setSugerencia] = useState<{ marca: string; veces: number } | undefined>();
  const [verExcluidas, setVerExcluidas] = useState(false);
  const [compras, setCompras] = useState<CompraCerrada[]>([]);
  const [verCompra, setVerCompra] = useState<CompraCerrada | null>(null);
  // Lo que la familia dijo de cada compra después del supermercado (W4).
  const [cierres, setCierres] = useState<Record<string, CierreDeCompra>>({});
  // Listas con nombre (pedido de la PO, 2026-11-27). El nombre se pregunta
  // DESPUÉS del salto a Wong, sobre la compra que acaba de cruzar.
  const [listas, setListas] = useState<ListaGuardada[]>([]);
  const [verListaId, setVerListaId] = useState<string | null>(null);
  const [nombreLista, setNombreLista] = useState("");
  const [renombrando, setRenombrando] = useState(false);
  const verLista = listas.find((l) => l.id === verListaId) ?? null;

  const [items, setItems] = useState<ItemResuelto[] | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  // Dictar a la lista (voz, 2026-12-03): la hoja escucha y propone; nada entra
  // sin el toque de «Agregar».
  const [dictando, setDictando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; deshacer?: number; recuperar?: () => void } | null>(null);
  const [menus, setMenus] = useState<MenuResumen[]>([]);
  const [hojaMenus, setHojaMenus] = useState(false);
  const [semanaAbierta, setSemanaAbierta] = useState(false);
  // Al abrir el link, siempre el inicio (PO, 2026-11-30): se entra con
  // «Empezar», un atajo o la barra.
  const [abriendo, setAbriendo] = useState(true);
  const [pestanaSemana, setPestanaSemana] = useState<LugarSemana>("semana");
  const [hoja, setHojaSeco] = useState<{ tipo: "cantidad" | "opciones"; ingrediente: string } | null>(null);
  // Abrir y cerrar la hoja pasa por una transición del navegador: la foto del
  // producto viaja del renglón a la hoja y vuelve (revisión de tendencias,
  // 2026-12-05). Sin soporte o con movimiento reducido, es seco como antes.
  const setHoja = (h: { tipo: "cantidad" | "opciones"; ingrediente: string } | null) =>
    conTransicion(() => setHojaSeco(h));
  const [ultimaCompra, setUltimaCompra] = useState<{ n: number; quedaron: number } | null>(null);
  // Lo que se enseña después del salto: una foto del momento, porque en cuanto
  // se entrega la lista se resuelve y Revisar ya no tiene qué comparar.
  const [entregado, setEntregado] = useState<CarritoEntregado | null>(null);

  // La tienda de la familia. `preciosDeTienda` es lo que decide si el carrito
  // enseña precios reales o referenciales, y hay que poder distinguir "todavía
  // no pregunté" de "pregunté y no me contestaron": callar la diferencia sería
  // enseñar un número sin decir de dónde viene.
  const [tiendas, setTiendas] = useState<Tienda[] | null>(null);
  const [preciosDeTienda, setPreciosDeTienda] = useState<boolean | null>(null);
  const [totalTienda, setTotalTienda] = useState<number | null>(null);
  // Subtotal de lista y descuentos, como los enseña el carrito de la tienda.
  const [desgloseTienda, setDesgloseTienda] = useState<{ subtotal: number; descuentos: number } | null>(null);
  // Para qué tienda ya contestó la valoración (bien o mal). Mientras la tienda
  // elegida no haya contestado, el total del pie NO se enseña: el de catálogo
  // cambiaba un segundo después al llegar el de la tienda (bitácora O2), y un
  // total que se mueve solo enseña a desconfiar del total.
  const [valoradaPara, setValoradaPara] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [envio, setEnvio] = useState<EstadoEnvio>({ tipo: "sin-distrito" });
  // Las boletas lado a lado (2026-12-14): se abren desde «Comparado con».
  const [verBoletas, setVerBoletas] = useState(false);
  // Mientras se vuelve a comparar (cambió un producto), las boletas de antes siguen a la vista.
  const boletasPrevias = useRef<ColumnaBoleta[]>([]);
  const [hojaPago, setHojaPago] = useState(false);
  // Una comparación por cada otra cadena, en el orden de lib/cadenas.ts.
  const [comparaciones, setComparaciones] = useState<{ id: string; estado: EstadoComparar }[]>([]);
  // Tottus, aparte: solo se compara (lib/tottus.ts).
  const [tottus, setTottus] = useState<EstadoTottus>({ tipo: "nada" });
  const [hojaTottus, setHojaTottus] = useState(false);
  const [marcadosTottus, setMarcadosTottus] = useState<string[]>([]);

  const compRef = useRef<HTMLInputElement>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const cargada = useRef(false);
  const lineasAntes = useRef<Set<string> | null>(null);
  const carritoCargado = useRef(false);
  const rutaPrevia = useRef<Ruta>("lista");
  // Líneas que ya se le preguntaron a Wong y todavía no contestaron. El ref evita
  // preguntar dos veces lo mismo; el estado es para pintar «buscando…».
  const enVuelo = useRef(new Set<string>());
  const [buscandoIds, setBuscandoIds] = useState<Set<string>>(new Set());
  // Hasta tener la lista Y el carrito guardados no se resuelve nada: si no, una
  // línea que ya tenía su producto se volvería a emparejar al abrir.
  const [arrancado, setArrancado] = useState(false);
  const [hojaTienda, setHojaTienda] = useState(false);
  // «Así funciona»: solo justo después de elegir la tienda por primera vez.
  // Lo que la familia anotó en el inicio, esperando a que elija tienda.
  const [pendiente, setPendiente] = useState<Entrada | null>(null);
  const [verAtajos, setVerAtajos] = useState(false);
  // La lista guardada que está ahora en Mi lista, si vino de una o se guardó.
  const [listaActualId, setListaActualId] = useState<string | null>(null);
  const [hojaGuardar, setHojaGuardar] = useState(false);
  // La cuenta (opcional): quién entró y si está abierta la hoja para entrar.
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [hojaCuenta, setHojaCuenta] = useState(false);
  const [hojaMiCuenta, setHojaMiCuenta] = useState(false);
  // «Borrar mi cuenta» pide una confirmación que dice qué se borra y qué no.
  const [borrandoCuenta, setBorrandoCuenta] = useState<"no" | "confirmar" | "borrando">("no");
  const [errorBorrar, setErrorBorrar] = useState<string | null>(null);
  const sesionSincronizada = useRef<string | null>(null);
  // La Lista de la casa (2026-12-03): la de este celular, si hay; la hoja de
  // invitar; y la invitación que llegó por enlace, esperando «Entrar».
  const [casaMia, setCasaMia] = useState<MiListaDeCasa | null>(null);
  const [casaSinRed, setCasaSinRed] = useState(false);
  const [hojaInvitar, setHojaInvitar] = useState(false);
  // Invitar a la Lista de la casa al terminar el PRIMER carrito, una sola vez
  // (auditoría 2026-12-11, D-02). Se marca al mostrarla: no vuelve a salir.
  const [invitoCasa, setInvitoCasa] = useState(false);
  const casaDesdeCarrito = useRef(false);
  const [invitacion, setInvitacion] = useState<{ clave: string; lista: ListaDeCasa } | null>(null);
  // Un enlace que no abre se dice en una hoja: puede llegar antes de que haya
  // ninguna pantalla con avisos (quien abre Listaza por primera vez).
  const [invitacionFallida, setInvitacionFallida] = useState<string | null>(null);
  const [listaRecibida, setListaRecibida] = useState<ListaGuardada | null>(null);
  // «Una decisión a la vez»: al tocar Resolver, las hojas se suceden solas,
  // una por producto que espera algo de la familia, hasta que no queda nada.
  // `total` es cuántas había al empezar, para decir «2 de 3».
  const [cola, setCola] = useState<{ total: number } | null>(null);
  // Sin tienda no se entra a la lista (decisión de la PO, 2026-11-26). La única
  // excepción: Wong no devolvió sus tiendas y la familia eligió seguir sin ella.
  const [perfilListo, setPerfilListo] = useState(false);
  const [sinTiendaPorAhora, setSinTiendaPorAhora] = useState(false);
  // La lista que llegó por enlace, para enseñarla encima de la pregunta de la
  // tienda: quien abre «Lista de mamá» tiene que verla antes de que le pidamos
  // la dirección (revisión de navegación, 2026-12-03).
  const [recibida, setRecibida] = useState<{ nombre: string; cosas: string[] } | null>(null);
  // La tienda solo se pregunta donde hace falta (lib/navegacion.ts): Semana,
  // Recetas y Compras abren sin pedir dirección.
  const lugarActual: Lugar = semanaAbierta
    ? pestanaSemana
    : ruta === "casa" || ruta === "listacasa" ? "casa" : "lista";
  const pideTienda =
    perfilListo &&
    vistaDe({ conCasa: true, conTienda: !!perfil.tienda, sinTiendaPorAhora, lugar: lugarActual }) === "tienda";
  useEffect(() => {
    if (pideTienda && tiendas === null) void cargarTiendas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pideTienda, tiendas]);
  const [verRuido, setVerRuido] = useState(false);
  const [verConocidos, setVerConocidos] = useState(false);
  const [horaPrecios, setHoraPrecios] = useState<number | null>(null);
  // La cadena de la tienda elegida («Wong», «Metro»): todo lo que la pantalla
  // dice de «la tienda» la nombra así. Sin tienda, Wong, como siempre.
  const tuCadena = cadenaDe(perfil.tienda?.cadena).nombre;
  const perfilRef = useRef(perfil);
  perfilRef.current = perfil;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const libretaRef = useRef(libreta);
  libretaRef.current = libreta;
  // «Repetir tal cual» (D-01): cuando todo tiene precio, directo a Revisar y
  // pedir. Si algo espera una decisión, se queda en la lista.
  const irAPedirAlTerminar = useRef(false);
  // Al volver la conexión, lo que la tienda no contestó se vuelve a preguntar (A-08).
  useEffect(() => {
    const alVolver = () => reintentarCaidas();
    window.addEventListener("online", alVolver);
    return () => window.removeEventListener("online", alVolver);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Persistencia. El trabajo no se pierde jamás: se guarda en cada cambio.
  useEffect(() => {
    contar("abrio");
    void repositorioCasa.cargar().then((c) => {
      setCasa(c);
      setListo(true);
    });
    void repositorioPerfil.cargar().then((p) => {
      setPerfil(p);
      setPerfilListo(true);
    });
    void repositorioCompras.cargar().then(setCompras);
    void repositorioCierres.cargar().then(setCierres);
    void repositorioMisPreferencias.cargar().then(setMisPrefs);
    // La Lista de la casa: la copia de este celular se ve al instante; si llegó
    // un enlace de invitación, se lee la lista antes de entrar.
    const miaGuardada = tiendaCasa.listaDeCasaDisponible ? tiendaCasa.cargarMia() : null;
    setCasaMia(miaGuardada);
    const claveInvitada = tiendaCasa.listaDeCasaDisponible ? claveDeEnlace(window.location.search) : null;
    if (new URLSearchParams(window.location.search).has("casa"))
      window.history.replaceState(null, "", window.location.pathname);
    if (claveInvitada && claveInvitada === miaGuardada?.clave) {
      setAbriendo(false);
      setRuta("listacasa");
    } else if (claveInvitada) {
      void tiendaCasa.leer(claveInvitada).then((r) => {
        if (r.tipo === "ok") {
          contar("llego_casa");
          setInvitacion({ clave: claveInvitada, lista: r.lista });
        }
        else
          setInvitacionFallida(
            r.tipo === "no-existe"
              ? "Ese enlace ya no sirve: puede que le hayan cambiado el enlace a la lista. Pide uno nuevo a quien te lo mandó."
              : "No pude conectarme. Revisa tu conexión y abre el enlace otra vez."
          );
      });
    }
    void repositorioListas.cargar().then((ls) => {
      // ¿Llegó por un enlace con una lista? Se guarda en sus listas y se pone
      // en Mi lista; el enlace se limpia para que recargar no la duplique.
      const valor = new URLSearchParams(window.location.search).get("lista");
      const recibida = valor ? listaDeEnlace(valor) : null;
      const deCarrito = new URLSearchParams(window.location.search).get("de") === "carrito";
      if (valor) window.history.replaceState(null, "", window.location.pathname);
      if (!recibida) return setListas(ls);
      contar(deCarrito ? "llego_carrito" : "llego_enlace");
      // Abrir el mismo enlace dos veces no la duplica: se reconoce por nombre y líneas.
      const ya = ls.find((l) => huellaDeLista(l) === huellaDeLista(recibida));
      if (ya) {
        setListas(ls);
        return setListaRecibida(ya);
      }
      const nueva: ListaGuardada = { ...recibida, id: `l${Date.now()}`, creada: Date.now() };
      const todas = [nueva, ...ls];
      setListas(todas);
      void repositorioListas.guardar(todas);
      setListaRecibida(nueva);
    });
    // El carrito vuelve tal y como se dejó: los mismos productos, los mismos
    // SKU, las mismas cantidades. Los precios y el stock los volverá a preguntar
    // el efecto de la tienda —eso sí caduca—, pero nadie vuelve a decidir CUÁL
    // era el producto.
    void Promise.all([repositorioLibreta.cargar(), repositorioCarrito.cargar()]).then(
      ([l, c]) => {
        setLibreta(l);
        cargada.current = true;
        lineasAntes.current = new Set(l.lineas.map((x) => x.id));
        // Carritos guardados antes del rediseño no sabían de qué línea salía
        // cada producto. Se les devuelve su línea por el texto; lo que no
        // encaja se vuelve a buscar, nunca se inventa.
        const porTexto = new Map(l.lineas.map((x) => [clave(x.texto), x.id]));
        const conLinea = (c ?? [])
          .map((it) => (it.lineaId ? it : { ...it, lineaId: porTexto.get(clave(it.ingrediente)) }))
          .filter((it) => it.lineaId);
        if (conLinea.length > 0) setItems(conLinea);
        carritoCargado.current = true;
        setArrancado(true);
      }
    );
    fetch("/api/menus")
      .then((r) => r.json())
      .then((d) => setMenus(d.menus ?? []))
      .catch(() => setMenus([]));
  }, []);

  useEffect(() => {
    if (cargada.current) void repositorioLibreta.guardar(libreta);
  }, [libreta]);

  // Conteo «anotó»: la lista creció por algo que hizo la familia. La libreta que
  // vuelve del celular al abrir no cuenta: fija el punto de partida (lineasAntes).
  useEffect(() => {
    if (!cargada.current) return;
    // Además del «anotó», cómo: escribió, pegó, foto, voz, receta o repitió.
    const antes = lineasAntes.current;
    if (antes !== null) {
      const nuevas = libreta.lineas.filter((x) => !antes.has(x.id));
      if (nuevas.length > 0) contar("anoto");
      for (const o of new Set(nuevas.map((x) => x.origen))) {
        const paso = PASO_POR_ORIGEN[o];
        if (paso) contar(paso);
      }
    }
    lineasAntes.current = new Set(libreta.lineas.map((x) => x.id));
  }, [libreta.lineas]);

  useEffect(() => {
    if (carritoCargado.current) void repositorioCarrito.guardar(items);
  }, [items]);

  // El cursor ya está puesto: abrir y escribir son el mismo gesto.
  useEffect(() => {
    // El cursor se pone solo cuando ya hay algo empezado: volver a añadir una
    // línea es el gesto más frecuente y no debe costar un toque. Pero en una
    // compra vacía NO se enfoca —abrir el teclado de golpe convertiría escribir
    // en el camino principal, y escribir, pegar, importar y cargar un menú son
    // formas equivalentes de empezar (decisión de la PO, 2026-08-02).
    if (ruta === "lista" && libreta.lineas.length > 0)
      compRef.current?.focus({ preventScroll: true });
  }, [ruta, libreta.lineas.length]);

  // Los avisos caducan solos: nunca se acumulan como una bandeja.
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5200);
    return () => clearTimeout(t);
  }, [aviso]);

  const actualizarMisPrefs = useCallback((fn: (p: MisPreferencias) => MisPreferencias) => {
    setMisPrefs((actual) => {
      const nuevo = fn(actual);
      misPrefsRef.current = nuevo;
      void repositorioMisPreferencias.guardar(nuevo);
      return nuevo;
    });
  }, []);
  // Volver a mirar si hay una marca que notar (tras elegir, o al cambiar las
  // preferencias: si ya la marcaste, deja de sugerirse).
  const mirarSugerencia = useCallback(() => {
    void repositorioHistorial.cargar().then((h) => setSugerencia(marcaParaSugerir(h, misPrefsRef.current)));
  }, []);
  useEffect(() => {
    mirarSugerencia();
  }, [misPrefs, mirarSugerencia]);
  useCapa(prefsAbiertas, () => setPrefsAbiertas(false));
  useCapa(verBoletas, () => setVerBoletas(false));
  function responderSugerencia(si: boolean) {
    if (!sugerencia) return;
    const { marca } = sugerencia;
    actualizarMisPrefs((p) => (si ? marcarMarca(p, marca, "favorita") : descartarSugerencia(p, marca)));
    setSugerencia(undefined);
    if (si && !prefsAbiertas) setAviso({ texto: `¡Perfecto! ${marca} va primero en tus próximas compras.` });
  }
  // Las marcas que la familia ya compró o eligió: salen primero en «Tus marcas».
  const marcasTuyas = useMemo(() => {
    const veces = new Map<string, { marca: string; n: number }>();
    const sumar = (m?: string) => {
      if (!m?.trim()) return;
      const k = m.trim().toLowerCase();
      veces.set(k, { marca: veces.get(k)?.marca ?? m.trim(), n: (veces.get(k)?.n ?? 0) + 1 });
    };
    for (const c of compras) for (const l of c.lineas) sumar(l.marca);
    for (const p of Object.values(perfil.preferencias)) sumar(p.marca);
    return [...veces.values()].sort((a, b) => b.n - a.n).map((x) => x.marca);
  }, [compras, perfil.preferencias]);
  const estadoResumenPrefs = (["marcas", "comer", "valoras", "hogar", "donde"] as const).filter(
    (x) => estadoPrefs(misPrefs, x) === "contestada"
  ).length;
  function abrirPreferencias() {
    setHojaMiCuenta(false);
    setPrefsAbiertas(true);
  }
  // Cada hoja de opciones empieza escondiendo lo que no sirve.
  useEffect(() => setVerExcluidas(false), [hoja]);

  const actualizarPerfil = useCallback((fn: (p: Perfil) => Perfil) => {
    setPerfil((actual) => {
      const nuevo = fn(actual);
      void repositorioPerfil.guardar(nuevo);
      return nuevo;
    });
  }, []);

  const { total, pendientes, cuentan } = useMemo(
    () => totalDe(items ?? [], perfil),
    [items, perfil]
  );

  // --- Los precios de SU tienda ----------------------------------------------
  // Lo que la familia ve tiene que ser lo que va a pagar. El catálogo público no
  // tiene tienda —devuelve un precio único y "hay de todo"—, así que antes de
  // pintar el carrito le preguntamos a la suya.

  // Se pregunta en dos grupos, y la diferencia importa:
  //
  //   · `aCobrar` — lo que ya tiene cantidad. Va con las unidades de venta
  //     exactas que viajarán en el enlace, y de ahí sale EL TOTAL. Preguntar por
  //     otras cantidades daría un número que luego no cuadraría con el carrito de
  //     Wong, que es justo lo que venimos a arreglar.
  //   · `aTantear` — lo que todavía no tiene cantidad. Se pregunta por una
  //     unidad, solo para saber su precio y si lo hay. Su respuesta NO suma:
  //     enseñar el precio de catálogo de un producto pendiente sería seguir
  //     mintiendo en pequeño, y encima en el sitio donde la familia va a decidir
  //     cuánto lleva.
  const { aCobrar, aTantear } = useMemo(() => {
    const cobrar: LineaAValorar[] = [];
    const tantear: LineaAValorar[] = [];
    for (const it of items ?? []) {
      if (it.fuera) continue;
      const p = it.elegido;
      if (!p?.encontrado || !p.sku) continue;
      const c = cantidadDe(it, perfil);
      if (c != null) cobrar.push({ sku: p.sku, unidades: unidadesDeVenta(c, p) });
      else tantear.push({ sku: p.sku, unidades: 1 });
    }
    return { aCobrar: cobrar, aTantear: tantear };
  }, [items, perfil]);

  // Firma de lo que se va a preguntar. Si no cambia, no se vuelve a preguntar:
  // cambiar de producto o de cantidad sí, repintar no.
  const firmaValorar = useMemo(
    () =>
      // Con el grupo: el queso que pasa de «sin cantidad» (tanteo, 1 unidad) a
      // 100 g (cobro, también 1 unidad de venta) cambia el total aunque sus
      // unidades no cambien. Sin la letra no se volvía a preguntar y el total
      // de la tienda quedaba sin ese producto (auditoría 2026-12-11, B-02).
      [...aCobrar.map((l) => `c${l.sku}:${l.unidades}`), ...aTantear.map((l) => `t${l.sku}:${l.unidades}`)].join("|"),
    [aCobrar, aTantear]
  );

  const idTienda = perfil.tienda?.id;

  // En la computadora, «Dónde te conviene» vive al costado de Mi lista
  // (revisión de diseño, 2026-12-04): se compara y se pide sin cambiar de
  // pantalla. En el celular sigue siendo el paso «Revisar y pedir».
  const [esEscritorio, setEsEscritorio] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 900px)");
    const f = () => setEsEscritorio(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  const alLado = esEscritorio && ruta === "lista" && !semanaAbierta && !abriendo;
  // En el celular también se compara desde Mi lista, para que la barra del
  // total diga si en otro supermercado sale menos ANTES de arreglar nada (mapa
  // del viaje, W1, 2026-12-04). La cuenta completa sigue en «Revisar y pedir».
  const enListaCelular = !esEscritorio && ruta === "lista" && !semanaAbierta && !abriendo;
  const comparar = ruta === "pedir" || alLado || enListaCelular;
  // En Mi lista, la lista cambia mientras se escribe: se pregunta a los
  // supermercados cuando la lista se queda quieta, no con cada tecla.
  const espera = alLado || enListaCelular ? 1500 : 0;

  // La misma compra en la otra cadena (bloque B). Solo con tienda elegida, solo
  // en «Revisar y pedir» y solo con lo que tiene cantidad: lo mismo que viajaría.
  const aComparar = useMemo(() => {
    const ls: LineaAComparar[] = [];
    for (const it of items ?? []) {
      const p = it.elegido;
      if (it.fuera || !p?.encontrado || !p.sku) continue;
      const c = cantidadDe(it, perfil);
      if (c == null) continue;
      ls.push({
        sku: p.sku,
        ean: p.ean,
        unidades: unidadesDeVenta(c, p),
        nombre: p.nombre ?? it.ingrediente,
        marca: p.marca,
        unidadVenta: p.unidadVenta,
        cantidadMinima: p.cantidadMinima,
        precio: p.precio,
      });
    }
    return ls;
  }, [items, perfil]);
  const firmaComparar = aComparar.map((l) => `${l.sku}:${l.unidades}`).join("|");
  // Lo que elige la otra marca (Mis preferencias): si cambia, se vuelve a comparar.
  const firmaPrefsComparar = JSON.stringify([misPrefs.otraMarca, misPrefs.marcas, misPrefs.comer, misPrefs.valoras]);
  const hayOtraCadena = cadenasDisponibles().length > 1;
  useEffect(() => {
    if (!comparar || !perfil.tienda || !hayOtraCadena || aComparar.length === 0) {
      setComparaciones([]);
      setTottus({ tipo: "nada" });
      return;
    }
    let vivo = true;
    const otras = cadenasDisponibles().filter((c) => c.id !== cadenaDe(perfil.tienda?.cadena).id);
    setComparaciones(otras.map((c) => ({ id: c.id, estado: { tipo: "cargando" } })));
    const poner = (id: string, estado: EstadoComparar) =>
      vivo && setComparaciones((xs) => xs.map((x) => (x.id === id ? { id, estado } : x)));
    setTottus({ tipo: "cargando" });
    const reloj = setTimeout(() => {
    if (!vivo) return;
    fetch("/api/comparar-tottus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tienda: perfil.tienda, lineas: aComparar }),
    })
      .then((r) => r.json())
      .then((d) => vivo && setTottus(d.ok ? { tipo: "listo", ...d } : { tipo: "sin-respuesta" }))
      .catch(() => vivo && setTottus({ tipo: "sin-respuesta" }));
    for (const c of otras) {
      fetch("/api/comparar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tienda: perfil.tienda,
          lineas: aComparar,
          distrito: perfil.envio?.distrito,
          punto: perfil.envio?.punto,
          destino: c.id,
          prefs: misPrefsRef.current,
        }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.ok && vivo) contar("comparo");
          poner(c.id, d.ok ? { tipo: "listo", ...d } : { tipo: "sin-respuesta" });
        })
        .catch(() => poner(c.id, { tipo: "sin-respuesta" }));
    }
    }, espera);
    return () => {
      vivo = false;
      clearTimeout(reloj);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comparar, firmaComparar, firmaPrefsComparar, idTienda, perfil.envio?.distrito, perfil.envio?.punto?.lat, hayOtraCadena]);

  // El envío, preguntado a la tienda solo en «Revisar y pedir» y solo con lo
  // que de verdad va a viajar. Es SU tarifa para el distrito: no se calcula.
  const distritoEnvio = perfil.envio?.distrito;
  const firmaEnvio = aCobrar.map((l) => `${l.sku}:${l.unidades}`).join("|");
  useEffect(() => {
    if (!comparar) return;
    if (!distritoEnvio || distritoEnvio === OTRO_DISTRITO) {
      setEnvio({ tipo: "sin-distrito" });
      return;
    }
    if (aCobrar.length === 0) {
      setEnvio({ tipo: "sin-respuesta" });
      return;
    }
    let vivo = true;
    setEnvio({ tipo: "cargando" });
    const reloj = setTimeout(() => {
    if (!vivo) return;
    fetch("/api/envio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tienda: perfil.tienda, lineas: aCobrar, distrito: distritoEnvio, punto: perfil.envio?.punto }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!vivo) return;
        if (!d.ok) setEnvio({ tipo: "sin-respuesta" });
        else if (!d.hay || typeof d.precio !== "number") setEnvio({ tipo: "no-llega" });
        else
          setEnvio({
            tipo: "listo",
            precio: d.precio,
            precioMaximo: d.precioMaximo,
            desde: d.desde,
            hasta: d.hasta,
          });
      })
      .catch(() => vivo && setEnvio({ tipo: "sin-respuesta" }));
    }, espera);
    return () => {
      vivo = false;
      clearTimeout(reloj);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comparar, distritoEnvio, firmaEnvio, idTienda, perfil.envio?.punto?.lat]);

  useEffect(() => {
    if (!perfil.tienda || firmaValorar === "") return;
    let vivo = true;
    (async () => {
      try {
        const preguntar = (lineas: LineaAValorar[]) =>
          fetch("/api/precios", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tienda: perfil.tienda, lineas, punto: perfil.envio?.punto }),
          }).then((r) => r.json());

        // Las dos preguntas van en paralelo: la del total y la de tanteo.
        const [cobro, tanteo] = await Promise.all([
          aCobrar.length > 0 ? preguntar(aCobrar) : Promise.resolve({ ok: true, lineas: [] }),
          aTantear.length > 0 ? preguntar(aTantear) : Promise.resolve({ ok: true, lineas: [] }),
        ]);
        if (!vivo) return;
        setValoradaPara(perfil.tienda?.id ?? null);
        setHoraPrecios(Date.now());
        if (!cobro.ok || !tanteo.ok) {
          setPreciosDeTienda(false);
          return;
        }
        setPreciosDeTienda(true);
        contar("precios");
        // El total sale SOLO de lo que tiene cantidad. El tanteo no suma.
        setTotalTienda(typeof cobro.total === "number" ? cobro.total : null);
        setDesgloseTienda(cobro.desglose ?? null);
        const data = { lineas: [...(cobro.lineas ?? []), ...(tanteo.lineas ?? [])] };

        // El precio y la disponibilidad de la tienda SUSTITUYEN a los del
        // catálogo sobre el mismo producto. Se aplican aquí, una sola vez, para
        // que el resto de la pantalla —subtotales, estados, entrega— siga
        // funcionando igual sin saber que existe una tienda.
        type Dato = { sku: string; precio?: number; precioAntes?: number; disponible: boolean; conTarjeta?: ConTarjeta[] };
        const porSku = new Map<string, Dato>((data.lineas ?? []).map((l: Dato) => [l.sku, l]));
        setItems((xs) =>
          (xs ?? []).map((it) => {
            const p = it.elegido;
            const dato = p?.sku ? porSku.get(p.sku) : undefined;
            if (!p || !dato) return it;
            return {
              ...it,
              elegido: {
                ...p,
                // Un precio de cero no es un precio: es la tienda diciendo que
                // no tiene nada que cobrar por ese SKU hoy. Se conserva el que
                // ya sabíamos —un producto nunca "pierde" su precio— y quien
                // dice lo que pasa es `disponible`.
                precio: dato.precio != null && dato.precio > 0 ? dato.precio : p.precio,
                // La oferta vale solo si la tienda sigue cobrando menos que antes.
                precioAntes:
                  dato.precioAntes ??
                  (p.precioAntes && (dato.precio == null || dato.precio <= 0 || dato.precio < p.precioAntes)
                    ? p.precioAntes
                    : undefined),
                disponible: dato.disponible,
                // Sin dato de tarjeta (el catálogo no contestó) se conserva el
                // que ya había; una lista vacía es «hoy no hay».
                conTarjeta: dato.conTarjeta
                  ? dato.conTarjeta.length
                    ? dato.conTarjeta
                    : undefined
                  : p.conTarjeta,
              },
            };
          })
        );
      } catch {
        if (vivo) {
          setValoradaPara(perfil.tienda?.id ?? null);
          setPreciosDeTienda(false);
        }
      }
    })();
    return () => {
      vivo = false;
    };
    // Las listas cambian de identidad en cada render; su contenido es `firmaValorar`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firmaValorar, idTienda]);

  // La entrega se deriva del carrito, no se guarda: no hay un segundo estado
  // que se pueda desincronizar de lo que la familia está viendo.
  const entrega = useMemo(() => {
    const vivos = (items ?? []).filter((it) => !it.fuera);
    const decididos = vivos.filter(
      (it) => it.elegido?.encontrado && cantidadDe(it, perfil) != null
    );
    const listos = new Set(decididos.map((it) => it.ingrediente));

    const preparada = entregaPorEnlace(cadenaDe(perfil.tienda?.cadena)).preparar(
      decididos.map((it) => ({
        ingrediente: it.ingrediente,
        producto: it.elegido!,
        cantidad: cantidadDe(it, perfil)!,
      }))
    );

    // Lo que no llegó ni a la puerta: nunca lo encontramos, o sigue sin
    // cantidad. Se dice aquí y no del otro lado.
    const nuncaLlegaron = vivos
      .filter((it) => !listos.has(it.ingrediente))
      .map((it) => ({
        nombre: it.elegido?.nombre ?? it.ingrediente,
        motivo: it.elegido?.encontrado
          ? "falta saber cuánto llevas"
          : `no lo encontré en ${tuCadena}`,
      }));

    return { ...preparada, sequedan: [...nuncaLlegaron, ...preparada.sequedan] };
  }, [items, perfil]);

  // Wong vende en múltiplos: 500 g de trucha que se vende de 400 en 400 son 800.
  // Si la cantidad cambia, se enseña antes de saltar. Nunca en silencio.
  const ajustes = useMemo(
    () =>
      entrega.viajan
        .filter((v) => v.cantidadQueCruza !== v.cantidad)
        .map((v) => ({
          nombre: v.nombre,
          pedida: formatearCantidad(v.cantidad, v.unidad),
          cruza: formatearCantidad(v.cantidadQueCruza, v.unidad),
        })),
    [entrega]
  );

  // El total de la entrega NO es el del carrito: es el de lo que de verdad
  // cruza. Cuando hay redondeo son distintos, y el que vale es este.
  const totalEntrega = useMemo(
    () =>
      Math.round(
        entrega.viajan.reduce((s, v) => s + (v.subtotalQueCruza ?? 0), 0) * 100
      ) / 100,
    [entrega]
  );

  // Lo que la tienda descontaría con la tarjeta de la familia, producto a
  // producto (cantidad × diferencia por unidad). No se resta del total: la
  // tienda lo descuenta al pagar con ella. Se enseña aparte y con su cuenta.
  const conTuTarjeta = useMemo(() => {
    const porIngrediente = new Map((items ?? []).map((it) => [it.ingrediente, it.elegido]));
    const porTarjeta = new Map<string, { tarjeta: string; ahorro: number; productos: number }>();
    for (const v of entrega.viajan) {
      const p = porIngrediente.get(v.ingrediente);
      const tc = tarjetaDeLaFamilia(p, perfil);
      if (!tc || p?.precio == null) continue;
      const t = porTarjeta.get(tc.tarjeta) ?? { tarjeta: tc.tarjeta, ahorro: 0, productos: 0 };
      t.ahorro += (p.precio - tc.precio) * v.cantidadQueCruza;
      t.productos += 1;
      porTarjeta.set(tc.tarjeta, t);
    }
    const mejor = [...porTarjeta.values()].sort((a, b) => b.ahorro - a.ahorro)[0];
    return mejor && mejor.ahorro >= 0.01 ? { ...mejor, ahorro: Math.round(mejor.ahorro * 100) / 100 } : undefined;
  }, [entrega, items, perfil]);

  // El de la tienda manda, pero un cero no es un total: la simulación devuelve
  // `Items: 0` cuando todo lo que le preguntamos está sin stock, y repetirlo
  // como monto sería enseñar que la compra vale cero.
  const montoDeTienda = totalTienda != null && totalTienda > 0 ? totalTienda : null;
  const montoEntrega = montoDeTienda ?? totalEntrega;

  // ¿Estamos esperando a que la tienda elegida diga sus precios?
  const esperandoTienda =
    !!perfil.tienda && firmaValorar !== "" && valoradaPara !== perfil.tienda.id;

  // --- Hacia dónde va cada cambio de pantalla --------------------------------
  // Entrar y volver no pueden sentirse igual. Cada lugar tiene una profundidad y
  // el movimiento la respeta: hacia dentro entra desde la derecha, hacia fuera
  // desde la izquierda. Es lo único que le dice a la familia si está avanzando o
  // deshaciendo, y se dice sin una palabra.
  //
  // Entre lugares de la misma profundidad —las tres pestañas— cuenta como
  // avanzar: no hay jerarquía entre ellos, así que tampoco hay marcha atrás.
  const sentido = profundidad[ruta] >= profundidad[rutaPrevia.current] ? "adelante" : "atras";
  useEffect(() => {
    rutaPrevia.current = ruta;
  }, [ruta]);

  const ir = (r: Ruta) => {
    // Un aviso es de la pantalla donde pasó: no viaja a la siguiente.
    setAviso(null);
    setRuta(r);
  };

  // La barra de abajo: cuatro lugares. Semana y Recetas son la misma pantalla
  // (el planificador) abierta en otra pestaña; se cambian también arriba.
  function irA(l: Lugar) {
    // Cambiar de pestaña funde una pantalla en la otra (150 ms), sin saltos.
    conTransicion(() => irASeco(l), "sc-vt-pestana");
  }
  function irASeco(l: Lugar) {
    if (l === "semana" || l === "recetas") {
      setPestanaSemana(l);
      setSemanaAbierta(true);
      return;
    }
    setSemanaAbierta(false);
    ir(l === "lista" ? "lista" : "casa");
  }
  const lugarSemana: Lugar = pestanaSemana;

  // La lista que llegó por enlace: a quien ya usa la app se le pone en Mi lista;
  // a quien llega por primera vez, entra como lo anotado en el inicio y pasa
  // directo a elegir dónde le llevan la compra.
  useEffect(() => {
    if (!listaRecibida || !listo) return;
    const r = listaRecibida;
    setListaRecibida(null);
    setAbriendo(false); // una lista que te pasaron se abre directo
    if (!tieneCasa(casa)) {
      const nueva = crearCasa("");
      setCasa(nueva);
      void repositorioCasa.guardar(nueva);
      void cargarTiendas();
    }
    setListaActualId(r.id);
    setRecibida({
      nombre: r.nombre,
      cosas: r.lineas.map((x) =>
        x.cantidad == null ? x.nombre : x.unidad === "kg" ? `${x.nombre} ${x.cantidad} kg` : `${x.nombre} ×${x.cantidad}`
      ),
    });
    repetir({ lineas: r.lineas });
    setAviso({ texto: `Te pasaron «${r.nombre}». Quedó en tus listas.` });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listaRecibida, listo]);

  // Lo anotado en el inicio entra a Mi lista recién cuando ya hay tienda (o la
  // familia decidió seguir sin ella): antes no hay precios que buscar.
  // Si la familia cerró en la pregunta de la dirección, lo que había mandado
  // vuelve a esperar aquí (A-04, 2026-12-11).
  useEffect(() => {
    if (!perfilListo || pendiente) return;
    const guardado = pendienteGuardado();
    if (guardado) setPendiente(guardado);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfilListo]);
  useEffect(() => {
    if (!pendiente || !perfilListo || pideTienda) return;
    const entrada = pendiente;
    setPendiente(null);
    olvidarInicio();
    if (entrada.tipo === "texto") {
      if (entrada.pegada) pegarConversacion(entrada.texto);
      else anotarTexto(entrada.texto);
    }
    else if (entrada.tipo === "foto") void subirCaptura(entrada.archivo);
    else setSemanaAbierta(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendiente, perfilListo, pideTienda]);

  // --- Las cuatro puertas ----------------------------------------------------

  // Cuándo se escribió algo a mano en Mi lista (ver «se abren solas»).
  const recienEscrito = useRef<number | null>(null);
  // «Otro sabor o tamaño» tocado en un renglón: ese es el que «ya está».
  const otroDesde = useRef<string | null>(null);
  function anotarEscrito(texto: string) {
    recienEscrito.current = Date.now();
    return anotarTexto(texto);
  }

  function anotarTexto(texto: string, origen: Parameters<typeof anotar>[2] = "escrita") {
    const cuantas = partir(texto).length;
    if (!cuantas) return 0;
    setLibreta((l) => anotar(l, texto, origen));
    return cuantas;
  }

  function alPegar(e: React.ClipboardEvent<HTMLInputElement>) {
    const texto = e.clipboardData.getData("text");
    if (!texto || partir(texto).length < 2) return; // una línea suelta: pegado normal
    e.preventDefault();
    pegarConversacion(texto);
  }

  function pegarConversacion(texto: string) {
    const n = anotarTexto(texto, "pegada");
    setBorrador("");
    // Entra tal cual: con emojis, con "mami" y con faltas. No se toca nada.
    setAviso({ texto: "Pegado. Separé lo que es compra de la conversación.", deshacer: n });
  }

  // El botón «Pegar WhatsApp» pega de verdad. Si el navegador no deja leer el
  // portapapeles (o está vacío), deja la caja lista para pegar a mano.
  async function pegarDelPortapapeles() {
    let texto = "";
    try {
      texto = (await navigator.clipboard?.readText?.()) ?? "";
    } catch {
      texto = "";
    }
    if (texto.trim()) {
      pegarConversacion(texto);
      return;
    }
    compRef.current?.focus();
    setAviso({ texto: "Mantén presionada la caja y elige «Pegar». Yo separo lo que es compra." });
  }

  async function subirCaptura(archivo: File) {
    setLeyendo(true);
    try {
      const base64 = await leerBase64(archivo);
      const res = await fetch("/api/importar-captura", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaType: archivo.type, base64 }),
      });
      const data = await res.json();
      if (!data.ok || !data.reconocida || !data.lineas?.length) {
        // El producto asume la falla en primera persona y no borra nada. Si el
        // lector no está en este servidor, se dice eso (A-03, 2026-12-11).
        setAviso({ texto: data.sinLector ? data.motivo : "No pude leerla. Prueba con otra captura." });
        return;
      }
      const lineas = data.lineas as LineaExtraida[];
      setLibreta((l) =>
        lineas.reduce(
          (acc, x) => anotar(acc, x.producto, "captura", { cantidad: x.cantidad, unidad: x.unidad }),
          l
        )
      );
      setAviso({ texto: `Leí ${lineas.length} líneas. Nada tuyo se pierde.` });
    } catch {
      setAviso({ texto: "No pude leerla. Revisa tu conexión." });
    } finally {
      setLeyendo(false);
    }
  }

  // --- La compra -------------------------------------------------------------

  async function cargarTiendas() {
    if (tiendas && tiendas.length > 0) return;
    try {
      const res = await fetch("/api/tiendas");
      const data = await res.json();
      setTiendas(data.tiendas ?? []);
    } catch {
      setTiendas([]);
    }
  }

  // La tienda se elige en una hoja, sobre la propia lista. Es una preferencia
  // de compra, del mismo rango que la marca: cambiarla revalora lo que ya hay.
  function abrirTienda() {
    void cargarTiendas();
    setHojaTienda(true);
  }

  function tomarTienda(t: Tienda) {
    // Conteo «dio su dirección»: la primera tienda elegida cierra ese paso.
    if (!perfilRef.current.tienda) contar("direccion");
    // Cambiar de cadena es cambiar de catálogo: los productos se vuelven a
    // buscar en la nueva (la lista y lo aprendido —marcas, tamaños— se quedan).
    // Cambiar de tienda dentro de la misma cadena solo revalora precios.
    const otraCadena = cadenaDe(perfilRef.current.tienda?.cadena).id !== cadenaDe(t.cadena).id;
    perfilRef.current = elegirTienda(perfilRef.current, t);
    actualizarPerfil((p) => elegirTienda(p, t));
    if (otraCadena) setItems(null);
    setHojaTienda(false);
  }

  // «Pedir en Metro» desde la comparación: cambia la tienda y se lleva los
  // MISMOS productos que se compararon (no los vuelve a buscar: lo comparado es
  // lo que se pide). Las líneas con algo que no entró en la comparación se
  // vuelven a buscar enteras en la nueva cadena. Cantidades y lo aprendido, igual.
  // Otra presentación (PO, 2026-12-06): si allá van 3 bolsas de 2 kg por tus 5 kg,
  // el carrito lleva esas 3; nunca en silencio, la comparación ya lo dijo.
  // sinEstos: los de otra marca que la familia prefiere elegir allá ella misma.
  function pedirAlla(
    destino: Tienda,
    todos: Record<string, ProductoWong>,
    unidadesAlla: Record<string, number> = {},
    sinEstos: string[] = []
  ) {
    const equivalentes = Object.fromEntries(Object.entries(todos).filter(([sku]) => !sinEstos.includes(sku)));
    perfilRef.current = elegirTienda(perfilRef.current, destino);
    actualizarPerfil((p) => elegirTienda(p, destino));
    setItems((xs) => {
      const lista = xs ?? [];
      const incompletas = new Set(
        lista
          .filter((it) => !it.elegido?.sku || !equivalentes[it.elegido.sku])
          .map((it) => it.lineaId)
      );
      const quedan = lista
        .filter((it) => !incompletas.has(it.lineaId))
        .map((it) => {
          const eq = equivalentes[it.elegido.sku!];
          const elegido = { ...eq, ingrediente: it.elegido.ingrediente };
          const n = unidadesAlla[it.elegido.sku!];
          return { ...it, elegido, candidatos: [elegido], ...(n && eq.unidadVenta !== "kg" ? { cantidadElegida: n } : {}) };
        });
      return quedan.length > 0 ? quedan : null;
    });
  }

  // Una línea, una pregunta a Wong. Cada línea sabe qué productos salieron de
  // ella (`lineaId`): así quitarla o corregirla toca exactamente lo suyo, y un
  // menú que se abre en seis ingredientes sigue siendo una sola línea.
  // Volver a preguntar lo que la tienda no contestó: con el botón, al abrir y
  // al volver la conexión (auditoría 2026-12-11, A-08, QA-12: tras un «no
  // contestó» la lista no se recuperaba sola aunque la red volviera).
  function reintentarCaidas() {
    const ids = new Set((itemsRef.current ?? []).filter((i) => !i.elegido?.encontrado && i.elegido?.degradado).map((i) => i.lineaId));
    for (const l of libretaRef.current.lineas) if (ids.has(l.id)) void resolverLinea(l);
  }

  async function resolverLinea(l: Linea) {
    if (enVuelo.current.has(l.id)) return;
    enVuelo.current.add(l.id);
    setBuscandoIds((s) => new Set(s).add(l.id));
    const sinProducto = (nota: string): ItemResuelto => ({
      ingrediente: l.texto,
      candidatos: [],
      elegido: { ingrediente: l.texto, encontrado: false, motivo: nota, degradado: true },
      porPerfil: false,
      lineaId: l.id,
    });
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lineas: aPedidos({ version: 1, lineas: [l] }),
          cadena: perfilRef.current.tienda?.cadena,
        }),
      });
      const data = await res.json();
      let nuevos: ItemResuelto[];
      if (!data.ok || !Array.isArray(data.items) || data.items.length === 0) {
        nuevos = [
          {
            ...sinProducto("no lo entendí"),
            elegido: { ingrediente: l.texto, encontrado: false, motivo: "no lo entendí" },
          },
        ];
      } else {
        const r = resolver(data as CarritoApi, perfilRef.current, misPrefsRef.current);
        // Una línea de «Repetir» trae el producto que se compró: va ese (A-02).
        nuevos = r.items.map((it) => ({
          ...(l.sku && r.items.length === 1 ? conLoComprado(it, l.sku, l.cantidadVenta) : it),
          lineaId: l.id,
        }));
        // Conteo «no lo encontré»: el texto que buscó, sin quién (lib/conteos.ts).
        // Si la tienda no contestó (degradado) no es que no exista: no se cuenta.
        for (const it of r.items)
          if (!it.elegido?.encontrado && !it.elegido?.degradado)
            anotarNoEncontrado(perfilRef.current.tienda?.cadena, it.ingrediente);
        // Sin aviso «¡N productos agregados!» (revisión de tendencias, 2026-12-05):
        // tapaba la lista y el total justo cuando el renglón ya lo mostraba.
        // Lo confirma el renglón mismo, que entra en su lugar.
        if (r.evitadas > 0) actualizarPerfil((p) => contarPreguntasEvitadas(p, r.evitadas));
        void repositorioHistorial.agregar({
          tipo: "escribio",
          ts: ahora(),
          texto: l.texto,
          propuestas: r.items.map((it) => ({
            ingrediente: it.ingrediente,
            nombre: it.elegido?.nombre,
            marca: it.elegido?.marca,
            precio: it.elegido?.precio,
            porPerfil: it.porPerfil,
            origen: { proveedor: it.elegido?.proveedor, sku: it.elegido?.sku },
          })),
        });
      }
      // Si esta línea salió de «Otro sabor o tamaño», desde qué renglón.
      const desde =
        otroDesde.current && clave(nombreDeLinea(otroDesde.current)) === clave(l.texto) ? otroDesde.current : undefined;
      if (desde) otroDesde.current = null;
      setItems((xs) => {
        const otros = (xs ?? []).filter((x) => x.lineaId !== l.id);
        // Lo mismo dos veces es memoria repetida, no dos compras (lib/carrito.ts).
        const propios = soloLoNuevo(otros, nuevos);
        if (propios.length > 0) return [...otros, ...propios];
        // Escrito solo en su línea y ya estaba: quiere otro (otro sabor, otro
        // tamaño o uno más). Alejandra, 2026-12-08 (lib/carrito.ts otraVez).
        const otra = nuevos.length === 1 ? otraVez(otros, nuevos[0], desde) : null;
        // Solo lo escrito o dictado a mano pide «¿Otro…?». En una lista pegada,
        // una captura o una compra repetida, lo doble suele ser sin querer: se
        // dice «ya está» y sumar uno queda a un toque.
        const aMano = l.origen === "escrita" || l.origen === "dictada";
        if (otra?.tipo === "otro" && aMano) return [...otros, { ...otra.item, lineaId: l.id }];
        const yaEstaba = otra?.tipo === "mismo" ? otra.ya.ingrediente : otra?.tipo === "otro" ? otra.item.otroDe : undefined;
        // Si TODO lo de esta línea ya estaba, se dice: la línea se leyó y no
        // trae nada nuevo. Nunca se compra dos veces lo mismo por accidente,
        // pero sumar uno más queda a un toque.
        return [
          ...otros,
          {
            ...sinProducto("ya está en tu lista"),
            elegido: { ingrediente: l.texto, encontrado: false, motivo: "ya está en tu lista" },
            ...(yaEstaba ? { otroDe: yaEstaba } : {}),
          },
        ];
      });
    } catch {
      setItems((xs) => [
        ...(xs ?? []).filter((x) => x.lineaId !== l.id),
        sinProducto(`no pude preguntarle a ${tuCadena}`),
      ]);
    } finally {
      enVuelo.current.delete(l.id);
      setBuscandoIds((s) => {
        const n = new Set(s);
        n.delete(l.id);
        return n;
      });
    }
  }

  // La lista manda: lo que es compra y aún no tiene producto se busca solo; lo
  // que ya no está en la lista (o dejó de ser compra) se va del carrito.
  useEffect(() => {
    if (!arrancado) return;
    const compraIds = new Set(
      libreta.lineas.filter((l) => lecturaDe(l).naturaleza === "compra").map((l) => l.id)
    );
    const conItems = new Set((items ?? []).map((i) => i.lineaId));
    for (const l of libreta.lineas)
      if (compraIds.has(l.id) && !conItems.has(l.id)) void resolverLinea(l);
    if ((items ?? []).some((i) => !i.lineaId || !compraIds.has(i.lineaId)))
      setItems((xs) => {
        const quedan = (xs ?? []).filter((i) => i.lineaId && compraIds.has(i.lineaId));
        return quedan.length > 0 ? quedan : null;
      });
    // resolverLinea es estable en lo que importa: lee el perfil por ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrancado, libreta, items]);

  // Volver a preguntar por una línea: se borran sus productos y el efecto de
  // arriba la busca de nuevo.
  function reintentar(lineaId: string) {
    setItems((xs) => {
      const quedan = (xs ?? []).filter((x) => x.lineaId !== lineaId);
      return quedan.length > 0 ? quedan : null;
    });
  }

  // «Repetir esta compra»: lo que cruzó la última vez vuelve a la lista con su
  // cantidad, como líneas nuevas. Se busca por el nombre exacto del producto,
  // que es la búsqueda que mejor acierta en Wong.
  function repetir(c: { lineas: { nombre: string; sku?: string; cantidad?: number; unidad?: "kg" | "un" | "l" }[] }) {
    const ya = new Set(libreta.lineas.map((l) => clave(quitarCantidadInicial(l.texto))));
    const nuevas = c.lineas.filter((x) => !ya.has(clave(x.nombre)));
    if (nuevas.length === 0) {
      setAviso({ texto: "Todo eso ya está en tu lista." });
      ir("lista");
      return;
    }
    // Con el producto ya elegido (A-02, 2026-12-11): lo que trae SKU vuelve
    // como lo eligió la familia, con su cantidad en la unidad de la tienda, y
    // no se vuelve a preguntar (resolverLinea, conLoComprado). Lo que no lo
    // trae (listas escritas a mano) se anota con su cantidad, como antes.
    setLibreta((lb) =>
      nuevas.reduce(
        (acc, x) =>
          anotar(
            acc,
            x.nombre,
            "repetida",
            x.sku
              ? { sku: x.sku, ...(x.cantidad != null ? { cantidadVenta: x.cantidad } : {}) }
              : x.cantidad != null
                ? { cantidad: x.cantidad, unidad: x.unidad }
                : undefined
          ),
        lb
      )
    );
    setAviso({
      texto: `Puse ${nuevas.length} ${nuevas.length === 1 ? "producto" : "productos"} de tu compra anterior.`,
    });
    ir("lista");
  }

  // Al entrar a la cuenta (o abrir la app con sesión), las listas del celular y
  // las de la cuenta se juntan una vez por persona. Renovar la sesión no vuelve
  // a sincronizar.
  useEffect(
    () =>
      alCambiarSesion((s) => {
        setSesion(s);
        if (!s) {
          sesionSincronizada.current = null;
          return;
        }
        if (sesionSincronizada.current === s.id) return;
        sesionSincronizada.current = s.id;
        void sincronizarRecetasConCuenta();
        void repositorioMisPreferencias.sincronizar().then((p) => p && setMisPrefs(p));
        void repositorioListas.sincronizar().then((ls) => {
          if (!ls) return;
          setListas(ls);
          // Llegó desde otro celular, con listas en su cuenta: pasa del inicio
          // a elegir tienda y de ahí a Mis compras, donde están sus listas.
          if (ls.length === 0) return;
          void repositorioCasa.cargar().then((c) => {
            if (tieneCasa(c)) return;
            const nueva = crearCasa("");
            setCasa(nueva);
            void repositorioCasa.guardar(nueva);
            void cargarTiendas();
            ir("casa");
            setAviso({ texto: `Entraste. Trajimos ${ls.length === 1 ? "tu lista" : `tus ${ls.length} listas`}.` });
          });
        });
      }),
    []
  );

  // Mientras la Lista de la casa está abierta, lo que anotan los demás aparece
  // solo (cada 5 s, y al volver a la pestaña). Cerrada, no se pregunta nada.
  useEffect(() => {
    if (ruta !== "listacasa" || !casaMia?.clave) return;
    void sincronizarCasa();
    const t = window.setInterval(() => void sincronizarCasa(), 5000);
    const alVolver = () => document.visibilityState === "visible" && void sincronizarCasa();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", alVolver);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruta, casaMia?.clave]);

  // Se ofrece sola UNA vez, justo después de guardar una lista, que es cuando
  // se entiende para qué sirve. Después queda en Mis compras.
  function ofrecerCuenta() {
    if (!cuentaDisponible || sesion) return;
    try {
      if (window.localStorage.getItem("listaza.cuenta.ofrecida")) return;
      window.localStorage.setItem("listaza.cuenta.ofrecida", "1");
    } catch {
      return;
    }
    setHojaCuenta(true);
  }

  // --- La Lista de la casa -------------------------------------------------
  // Cada cambio se ve al instante en este celular y se sube enseguida. Si no
  // hay red, queda pendiente y se sube en la próxima vuelta.
  const casaRef = useRef<MiListaDeCasa | null>(null);
  casaRef.current = casaMia;
  const subiendoCasa = useRef(false);
  async function sincronizarCasa() {
    const m = casaRef.current;
    if (!m || subiendoCasa.current) return;
    subiendoCasa.current = true;
    const r = await tiendaCasa.sincronizar(m);
    subiendoCasa.current = false;
    // Si mientras tanto la familia salió de la lista o cambió de lista, no se pisa.
    if (casaRef.current?.clave !== m.clave) return;
    if (r.estado === "no-existe") {
      tiendaCasa.guardarMia(null);
      setCasaMia(null);
      setAviso({ texto: "Esa Lista de la casa ya no existe o le cambiaron el enlace. Pide uno nuevo." });
      return;
    }
    setCasaSinRed(r.estado === "sin-red");
    if (r.estado === "ok") setCasaMia(r.mia);
  }
  function cambiarCasa(ops: OpDeCasa[]) {
    const m = casaRef.current;
    if (!m) return;
    const nueva = tiendaCasa.cambiar(m, ops);
    casaRef.current = nueva;
    setCasaMia(nueva);
    void sincronizarCasa();
  }
  async function crearListaDeCasa(nombre: string): Promise<MiListaDeCasa | null> {
    const yo = { id: nuevoId(), nombre };
    const mia: MiListaDeCasa = {
      clave: claveNueva(),
      yo,
      copia: { ...listaDeCasaVacia(), personas: [yo] },
      pendientes: [],
    };
    if (!(await tiendaCasa.crear(mia))) return null;
    if (casaDesdeCarrito.current) contar("casa_desde_carrito");
    casaDesdeCarrito.current = false;
    setCasaMia(mia);
    // La hoja se cierra y queda la lista abierta: al volver de WhatsApp, la
    // familia está donde va a anotar.
    setHojaInvitar(false);
    ir("listacasa");
    return mia;
  }
  function unirseALaCasa(nombre: string) {
    if (!invitacion) return;
    const yo = { id: nuevoId(), nombre };
    const mia: MiListaDeCasa = { clave: invitacion.clave, yo, copia: invitacion.lista, pendientes: [] };
    tiendaCasa.guardarMia(mia);
    setInvitacion(null);
    // Quien llega por primera vez entra directo a la lista: no le pedimos la
    // dirección hasta que arme un carrito.
    if (!tieneCasa(casa)) {
      const nueva = crearCasa("");
      setCasa(nueva);
      void repositorioCasa.guardar(nueva);
      void cargarTiendas();
    }
    setAbriendo(false);
    setSemanaAbierta(false);
    casaRef.current = mia;
    setCasaMia(mia);
    ir("listacasa");
    cambiarCasa([{ tipo: "persona", persona: yo }]);
  }

  function cambiarListas(f: (ls: ListaGuardada[]) => ListaGuardada[]) {
    setListas((ls) => {
      const nuevas = f(ls);
      void repositorioListas.guardar(nuevas);
      return nuevas;
    });
  }

  // Guardar lo que está ahora en Mi lista, con nombre (PO, 2026-11-29). Cada
  // línea se guarda con el producto que quedó elegido (su nombre exacto es la
  // búsqueda que mejor acierta) y su cantidad; si aún no hay producto, con lo
  // que escribió la familia.
  function guardarListaActual(nombre: string) {
    const lineas = lineasCompra.map((l) => {
      const it = (items ?? []).find((i) => i.lineaId === l.id && i.elegido?.encontrado && !i.porElegir);
      if (!it?.elegido) return { nombre: l.texto, activa: true };
      const cantidad = cantidadDe(it, perfil);
      return {
        nombre: it.elegido.nombre ?? l.texto,
        ...(cantidad != null ? { cantidad, unidad: it.elegido.unidadVenta === "kg" ? ("kg" as const) : ("un" as const) } : {}),
        activa: true,
      };
    });
    const previa = listas.find((x) => x.id === listaActualId);
    const lista: ListaGuardada = {
      id: previa?.id ?? `l${Date.now()}`,
      nombre: nombre.trim(),
      creada: previa?.creada ?? Date.now(),
      lineas,
    };
    cambiarListas((ls) => [lista, ...ls.filter((x) => x.id !== lista.id)]);
    setListaActualId(lista.id);
    setHojaGuardar(false);
    setAviso({ texto: `Guardé «${lista.nombre}». La encuentras al empezar y en Compras.` });
    ofrecerCuenta();
  }

  // Guardar el carrito que ya cruzó al supermercado (PO, 2026-12-10). No es lo
  // que queda en Mi lista (eso ya no lo trae): son las líneas de la compra, con
  // el producto elegido y su cantidad. Una lista por carrito: volver a
  // guardarlo solo le cambia el nombre.
  function guardarCarrito(compra: CompraCerrada, nombre: string) {
    const previa = listas.find((x) => x.desdeCompra === compra.ts);
    const lista: ListaGuardada = {
      id: previa?.id ?? `l${compra.ts}`,
      nombre,
      creada: previa?.creada ?? Date.now(),
      desdeCompra: compra.ts,
      lineas: compra.lineas.map((l) => ({
        nombre: l.nombre,
        ...(l.cantidad != null ? { cantidad: l.cantidad, unidad: l.unidad ?? ("un" as const) } : {}),
        // El producto exacto, para repetirla sin volver a preguntar (A-02).
        ...(l.sku ? { sku: l.sku, ...(l.marca ? { marca: l.marca } : {}) } : {}),
        activa: true,
      })),
    };
    cambiarListas((ls) => [lista, ...ls.filter((x) => x.id !== lista.id)]);
    setAviso({ texto: previa ? `Ahora se llama «${nombre}».` : `Guardé «${nombre}». La encuentras en Compras.` });
    if (!previa) ofrecerCuenta();
  }

  function responderCantidad(ingrediente: string, cantidad: number) {
    setItems((xs) =>
      (xs ?? []).map((it) => (it.ingrediente === ingrediente ? { ...it, cantidadElegida: cantidad } : it))
    );
    const este = items?.find((it) => it.ingrediente === ingrediente);
    const unidad = este?.elegido?.unidadVenta;
    // Lo del «otro» no le enseña nada al término: la memoria es del primero.
    if (!este?.otroDe) actualizarPerfil((p) => aprenderCantidad(p, ingrediente, cantidad, unidad));
    setHoja(null);
  }

  // «Otro sabor o tamaño» (2026-12-08): se anota otra vez lo mismo y entra por
  // el mismo camino que escribirlo a mano: «¿Otro …?» se abre solo.
  function llevarOtro(it: ItemResuelto) {
    recienEscrito.current = Date.now();
    otroDesde.current = it.ingrediente;
    setLibreta((lb) => anotar(lb, nombreDeLinea(it.ingrediente), "escrita"));
  }

  // Restar y sumar con los pasos reales de la tienda. Nunca baja de un paso:
  // "cero" no es una cantidad, es "dejarlo anotado", y para eso ya hay un gesto
  // con su propio nombre.
  function moverCantidad(it: ItemResuelto, direccion: 1 | -1) {
    const unidad = it.elegido?.unidadVenta ?? "un";
    const paso =
      unidad === "kg" && it.elegido?.cantidadMinima && it.elegido.cantidadMinima > 0
        ? it.elegido.cantidadMinima
        : 1;
    const actual = cantidadDe(it, perfil) ?? paso;
    const nueva = Math.round((actual + paso * direccion) * 1000) / 1000;
    if (nueva < paso) return;
    responderCantidad(it.ingrediente, nueva);
  }

  // La captura de señal: corregir es el mecanismo de aprendizaje, no un fallo.
  function corregir(ingrediente: string, nuevo: ProductoWong) {
    tic();
    const antes = items?.find((it) => it.ingrediente === ingrediente);
    const candidatos = antes?.candidatos ?? [];
    // El renglón dice «lo acabas de elegir»: no hace falta un aviso encima.
    setItems((xs) =>
      (xs ?? []).map((it) =>
        it.ingrediente === ingrediente ? { ...it, elegido: nuevo, porPerfil: true, porElegir: false, recienElegido: true } : it
      )
    );
    setHoja(null);

    const anotado = repositorioHistorial.agregar({
      tipo: "eligio",
      ts: ahora(),
      ingrediente,
      nombre: nuevo.nombre,
      marca: nuevo.marca,
      presentacion: nuevo.presentacion,
      precio: nuevo.precio,
      origen: { proveedor: nuevo.proveedor, sku: nuevo.sku },
      candidatos: candidatos.map((c) => ({ nombre: c.nombre, marca: c.marca, precio: c.precio })),
    });
    // El «otro» (otro sabor, otro tamaño) no cambia lo que se recuerda para
    // el término: la próxima vez sigue saliendo el primero que eligió.
    if (antes?.otroDe) return;
    actualizarPerfil((p) => aprenderDeCorreccion(p, ingrediente, nuevo, candidatos));
    // Aprender sin preguntar: tras guardar el hecho, ¿ya hay una marca que notar?
    void anotado.then(mirarSugerencia);
  }

  // El salto ocurrió: la compra pasa a ser un hecho del historial y la libreta
  // se resuelve. Lo registramos al ABRIR el enlace, que es lo último que
  // podemos observar: si paga o no, ya no es asunto nuestro y no lo fingimos.
  // La foto de lo que acaba de cruzar, con las mismas cuentas que se vieron en
  // Revisar: el envío (con Prime), el «más barato que» (cuentaConOtra) y la
  // tarjeta. Si algo no se sabía en Revisar, aquí tampoco aparece.
  function fotoDeLaEntrega(compra: CompraCerrada, nueva: Libreta): CarritoEntregado {
    const cad = cadenaDe(perfil.tienda?.cadena);
    const distrito = perfil.envio?.distrito;
    const conDistrito = !!distrito && distrito !== OTRO_DISTRITO;
    const prime = primeEnEnvio(perfil.tienda?.cadena, perfil.pago?.tarjetas, montoEntrega);
    const envioFoto =
      conDistrito && envio.tipo === "listo"
        ? { precio: envio.precio, distrito: distrito!, gratis: envio.precio === 0 || !!prime?.aplica }
        : undefined;
    // Solo si TU tienda fue la más barata de las comparadas: contra la que le sigue.
    const cuentas = comparaciones
      .filter((c) => comparable(c.estado))
      .map((c) => {
        const e = c.estado as Extract<EstadoComparar, { tipo: "listo" }>;
        return { id: c.id, comparados: e.comparados, ...cuentaConOtra(e.origen, e.destino, conDistrito, perfil.pago?.tarjetas) };
      });
    const mas = cuentas.length > 0 && cuentas.every((c) => c.diferencia < 0)
      ? cuentas.sort((a, b) => b.diferencia - a.diferencia)[0]
      : undefined;
    const hoy = new Date(compra.ts);
    const delMes = [compra, ...compras].filter((c) => {
      const d = new Date(c.ts);
      return d.getMonth() === hoy.getMonth() && d.getFullYear() === hoy.getFullYear() && cierres[String(c.ts)]?.llego !== "no-compre";
    });
    const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
    return {
      compra,
      cadena: cad.nombre,
      tienda: perfil.tienda?.nombre,
      url: entrega.url ?? cad.base,
      carrito: `${cad.base}/checkout/#/cart`,
      quedaron: nueva.lineas.filter((l) => lecturaDe(l).naturaleza === "compra").map((l) => l.texto),
      envio: envioFoto,
      ahorro: mas && -mas.diferencia >= 0.5
        ? { frente: cadenaDe(mas.id).nombre, monto: -mas.diferencia, comparados: mas.comparados }
        : undefined,
      tarjeta: conTuTarjeta ? { tarjeta: conTuTarjeta.tarjeta, ahorro: conTuTarjeta.ahorro } : undefined,
      // Solo si su cuenta da el mismo total que la boleta: otro número que no
      // cuadra sería peor que ninguno.
      comoLoMuestra:
        desgloseTienda &&
        Math.abs(desgloseTienda.subtotal + desgloseTienda.descuentos - compra.total) < 0.015
          ? desgloseTienda
          : undefined,
      mes: { nombre: MESES[hoy.getMonth()], total: Math.round(delMes.reduce((s, c) => s + c.total, 0) * 100) / 100, compras: delMes.length },
    };
  }

  function entregar() {
    contar("carrito");
    setListaActualId(null); // la próxima lista empieza sin nombre
    // Se compró lo que CRUZÓ, ni uno más. Antes dábamos por comprado todo lo
    // que sumaba al total; ahora la única fuente de verdad es el enlace que la
    // familia acaba de abrir. Lo que no cruzó no se resuelve de la libreta.
    const cruzaron = new Set(entrega.viajan.map((v) => v.ingrediente));
    const comprados = (items ?? []).filter((it) => cruzaron.has(it.ingrediente));

    // El historial es HECHO, y el hecho es lo que cruzó: cantidades y montos de
    // la entrega, no los del carrito. Si Wong vendió 800 g donde pediste 500,
    // lo que pasó fueron 800 g — guardar 500 sería inventarle un recuerdo.
    const compra: CompraCerrada = {
      ts: Date.now(),
      tienda: perfil.tienda?.nombre ?? tuCadena,
      cadena: cadenaDe(perfil.tienda?.cadena).id,
      total: totalEntrega,
      lineas: entrega.viajan.map((v) => ({
        nombre: v.nombre,
        cuenta: `${formatearCantidad(v.cantidadQueCruza, v.unidad)} × ${soles(
          v.precio ?? 0
        )}${etiquetaUnitaria(v.unidad)}`,
        monto: v.subtotalQueCruza ?? 0,
        cantidad: v.cantidadQueCruza,
        unidad: v.unidad,
        precio: v.precio,
        sku: v.sku,
        ean: v.ean,
        marca: v.marca,
        categoria: v.categoria,
      })),
    };
    void repositorioCompras.agregar(compra);
    setCompras((cs) => [compra, ...cs]);
    setNombreLista("");

    // La lista no se vacía: se resuelve. Se va la línea cuyos productos
    // cruzaron todos; sobrevive lo demás, marcado «quedó de la vez pasada». La
    // conversación pegada (saludos, horas) ya cumplió y se va con la compra.
    const hechas = new Set(
      libreta.lineas
        .filter((l) => {
          const suyos = (items ?? []).filter((i) => i.lineaId === l.id);
          return suyos.length > 0 && suyos.every((i) => cruzaron.has(i.ingrediente));
        })
        .map((l) => l.id)
    );
    const nueva: Libreta = {
      ...libreta,
      lineas: libreta.lineas
        .filter((l) => !hechas.has(l.id) && lecturaDe(l).naturaleza !== "contexto")
        .map((l) => (lecturaDe(l).naturaleza === "compra" ? { ...l, quedo: true } : l)),
    };
    setLibreta(nueva);
    setUltimaCompra({ n: comprados.length, quedaron: nueva.lineas.length });
    setEntregado(fotoDeLaEntrega(compra, nueva));
    if (tiendaCasa.listaDeCasaDisponible && !casaMia) {
      try {
        if (!localStorage.getItem("listaza:casa-invitada")) {
          localStorage.setItem("listaza:casa-invitada", "1");
          setInvitoCasa(true);
        }
      } catch {
        /* sin almacenamiento, sin invitación */
      }
    }

    // Lo que se compró queda «Ya comprado» en la Lista de la casa, para todos:
    // así nadie lo compra dos veces.
    if (casaMia) {
      const textos = libreta.lineas.filter((l) => hechas.has(l.id)).map((l) => l.texto);
      const ops = opsAlComprar(casaMia.copia, textos, casaMia.yo.id);
      if (ops.length > 0) cambiarCasa(ops);
    }

    // Lo que no cruzó sigue siendo exactamente el producto que la familia ya
    // vio. El «lo dejé anotado» no sobrevive: fue una decisión sobre ESTA
    // compra, no sobre la próxima.
    const quedan = (items ?? [])
      .filter((it) => !cruzaron.has(it.ingrediente))
      .map((it) => (it.fuera ? { ...it, fuera: false } : it));
    setItems(quedan.length > 0 ? quedan : null);
    ir("entregado");
  }

  // ---------------------------------------------------------------------------

  const nPrefs = Object.keys(perfil.preferencias).length;
  const vacia = libreta.lineas.length === 0;
  // Lo que NO se busca no desaparece —se enseña aparte, con el motivo—, porque una línea
  // que se ignora en silencio es indistinguible de una línea que se perdió.
  const noSeBusca = libreta.lineas
    .map((l) => ({ linea: l, lectura: lecturaDe(l) }))
    .filter(({ lectura }) => lectura.naturaleza !== "compra");
  const itemHoja = hoja ? items?.find((it) => it.ingrediente === hoja.ingrediente) : undefined;
  // Si la hoja es de un «otro», el que ya estaba en la lista.
  const queYaEsta = itemHoja?.otroDe ? items?.find((it) => it.ingrediente === itemHoja.otroDe && !it.fuera) : undefined;
  // Las opciones de la hoja, con lo que la familia nos contó: lo que necesita
  // evitar sale (y se dice cuántas), lo que le gusta va primero.
  const prefsHoja = itemHoja ? opcionesCon(itemHoja.candidatos.filter((c) => c.encontrado), misPrefs, itemHoja.ingrediente) : undefined;
  const opcionesHoja = !prefsHoja
    ? []
    : verExcluidas && !prefsHoja.ningunaSirve
      ? [...prefsHoja.candidatos, ...prefsHoja.fuera.map((f) => f.producto)]
      : prefsHoja.candidatos;
  // «lleva gluten» de una; «llevan gluten» de varias.
  const enPlural = (m: string) => m.replace(/^lleva /, "llevan ").replace(/^es /, "son ");
  const motivosFuera = [...new Set(prefsHoja?.fuera.map((f) => (prefsHoja.fuera.length > 1 ? enPlural(f.motivo) : f.motivo)) ?? [])];
  const avisoHoja = !prefsHoja?.fuera.length ? undefined : prefsHoja.ningunaSirve ? (
    <>Todas {motivosFuera.join(" o ")}, según su nombre. Elige una solo si lo tienes claro, o escribe otra cosa en tu lista.</>
  ) : (
    <>
      Saqué {prefsHoja.fuera.length === 1 ? "1 que" : `${prefsHoja.fuera.length} que`} {motivosFuera.join(" o ")}.{" "}
      <button type="button" onClick={() => setVerExcluidas((v) => !v)} style={{ ...enlaceTexto, fontSize: 14, display: "inline", minHeight: 0 }}>
        {verExcluidas ? "Esconderlas" : "Verlas igual"}
      </button>
    </>
  );

  // Las opciones con el precio de TU tienda, no el general del supermercado
  // (2026-12-05: la hoja decía tomate a S/ 7.19 y la lista, S/ 6.19). Se
  // pregunta al abrir la hoja; mientras no contesta, se ve el general.
  const [enTuTienda, setEnTuTienda] = useState<Map<string, { precio?: number; precioAntes?: number; disponible: boolean }>>(new Map());
  const skusHoja =
    hoja?.tipo === "opciones" && itemHoja
      ? itemHoja.candidatos.filter((c) => c.encontrado && c.sku).map((c) => c.sku!).join(",")
      : "";
  useEffect(() => {
    if (!skusHoja || !perfil.tienda) return;
    const faltan = skusHoja.split(",").filter((s) => !enTuTienda.has(s));
    if (faltan.length === 0) return;
    let vivo = true;
    fetch("/api/precios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tienda: perfil.tienda, lineas: faltan.map((sku) => ({ sku, unidades: 1 })), punto: perfil.envio?.punto }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (!vivo || !d.ok || !Array.isArray(d.lineas)) return;
        setEnTuTienda((m) => {
          const n = new Map(m);
          for (const l of d.lineas as { sku: string; precio?: number; precioAntes?: number; disponible: boolean }[]) n.set(l.sku, l);
          return n;
        });
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skusHoja, perfil.tienda?.id]);
  // La tienda cambió: lo sabido de la otra ya no vale.
  useEffect(() => setEnTuTienda(new Map()), [perfil.tienda?.id]);
  const conPrecioDeTienda = (p: ProductoWong): ProductoWong => {
    const d = p.sku ? enTuTienda.get(p.sku) : undefined;
    // Sin precio la tienda no dijo nada de ese producto: queda el general.
    if (!d || d.precio == null || d.precio <= 0) return p;
    const precio = d.precio != null && d.precio > 0 ? d.precio : p.precio;
    return {
      ...p,
      precio,
      disponible: d.disponible,
      precioAntes:
        d.precioAntes ?? (p.precioAntes && precio != null && precio < p.precioAntes ? p.precioAntes : undefined),
    };
  };

  // «saca la cebolla» con cebolla en la lista: se pregunta, nunca se quita sola.
  // «No, que siga» marca la orden como «no era una compra» y la tarjeta se va.
  const ordenesDeSacar = noSeBusca
    .filter(({ linea }) => linea.esCompra === undefined)
    .map(({ linea }) => ({ linea, nombra: lineasQueSaca(libreta, linea.id) }))
    .filter(({ nombra }) => nombra.length > 0);

  // Lo que hay en la lista para comprar, en el orden en que se escribió.
  const lineasCompra = libreta.lineas.filter((l) => lecturaDe(l).naturaleza === "compra");
  const vivos = (items ?? []).filter((i) => !i.fuera && i.elegido?.encontrado);
  // Lo que espera una decisión de la familia: cuánto lleva, o qué lleva en vez
  // de lo que hoy no hay. Ni una cosa más: la marca ya la propusimos nosotros.
  // En el orden de la lista, no en el que contestó la tienda (QA-16).
  const ordenLinea = new Map(libreta.lineas.map((l, i) => [l.id, i]));
  const porDecidir = vivos
    .filter((it) => {
      const e = estadoDe(it, subtotalDe(it, perfil));
      return e === "pendiente" || e === "agotado";
    })
    .sort((a, b) => (ordenLinea.get(a.lineaId ?? "") ?? 1e9) - (ordenLinea.get(b.lineaId ?? "") ?? 1e9));
  const siguiente = porDecidir[0];
  useEffect(() => {
    if (!irAPedirAlTerminar.current || ruta !== "lista" || buscandoIds.size > 0 || esperandoTienda) return;
    const todas = libreta.lineas.filter((l) => lecturaDe(l).naturaleza === "compra");
    if (todas.some((l) => !(items ?? []).some((i) => i.lineaId === l.id))) return;
    irAPedirAlTerminar.current = false;
    if (porDecidir.length === 0 && (items ?? []).some((i) => i.elegido?.encontrado)) ir("pedir");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, buscandoIds, ruta, esperandoTienda, libreta]);

  // Antes de pedir: cuatro condiciones que se pueden comprobar
  // con lo que ya sabemos; ninguna promete ahorro. Mientras Wong esté contestando
  // no se opina: un veredicto que cambia solo un segundo después enseña a no creerle.
  const nombrar = (lista: ItemResuelto[]) =>
    lista.length === 1 ? lista[0].ingrediente : `${lista.length} cosas`;
  const activos = (items ?? []).filter((i) => !i.fuera);
  // Lo repetido no falta en ninguna tienda: ya está en la lista.
  // Lo que la tienda no contestó va aparte: no es que no exista (A-07).
  const caidas = activos.filter((i) => !i.elegido?.encontrado && i.elegido?.degradado);
  const sinEncontrar = activos.filter((i) => !i.elegido?.encontrado && !i.elegido?.degradado && i.elegido?.motivo !== "ya está en tu lista");
  const agotados = vivos.filter((i) => !i.porElegir && i.elegido?.disponible === false);
  const sinCantidad = vivos.filter((i) => estadoDe(i, subtotalDe(i, perfil)) === "pendiente");
  const sinElegir = sinCantidad.filter((i) => i.porElegir);

  // Lo que no está en tu tienda, ¿está en otra? Se pregunta antes de pedirle a
  // la familia que lo escriba distinto: quizá no le conviene esta tienda (mapa
  // del viaje, W1, 2026-12-04). Solo un aviso; la cuenta es de Revisar y pedir.
  const [enOtras, setEnOtras] = useState<Record<string, { cadena: string; nombre: string; precio?: number } | null>>({});
  const faltantes = [...sinEncontrar, ...agotados].map((i) => i.ingrediente).slice(0, 6);
  const firmaFaltantes = `${perfil.tienda?.cadena ?? ""}|${faltantes.join("|")}`;
  useEffect(() => {
    if (ruta !== "lista" || !perfil.tienda || faltantes.length === 0) return;
    const propia = cadenaDe(perfil.tienda.cadena).id;
    const otras = cadenasDisponibles()
      .filter((c) => c.id !== propia && ["wong", "metro", "plazavea"].includes(c.id))
      .map((c) => c.id);
    const nuevos = faltantes.filter((f) => !(`${propia}|${f}` in enOtras));
    if (nuevos.length === 0 || otras.length === 0) return;
    let vivo = true;
    const reloj = setTimeout(() => {
      for (const f of nuevos) {
        void (async () => {
          let hallado: { cadena: string; nombre: string; precio?: number } | null = null;
          for (const c of otras) {
            try {
              const d = await (
                await fetch("/api/chat", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ mensaje: f, cadena: c }),
                })
              ).json();
              const it = (d.items ?? []).find((x: ProductoWong) => x.encontrado && x.disponible !== false);
              if (it) {
                hallado = { cadena: c, nombre: it.nombre ?? f, precio: it.precio };
                break;
              }
            } catch {
              // Sin respuesta no se dice nada: ni «sí hay» ni «no hay».
            }
          }
          if (vivo) setEnOtras((m) => ({ ...m, [`${propia}|${f}`]: hallado }));
        })();
      }
    }, 1500);
    return () => {
      vivo = false;
      clearTimeout(reloj);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruta, firmaFaltantes]);
  // Lo que hay en otro supermercado también respeta lo que la familia necesita
  // evitar: no se ofrece una leche con lactosa a quien no puede tomarla.
  const enOtraDe = (ingrediente: string) => {
    const o = perfil.tienda ? enOtras[`${cadenaDe(perfil.tienda.cadena).id}|${ingrediente}`] ?? null : null;
    return o && !motivoFuera(o, misPrefs) ? o : null;
  };
  const preciosSuyos = preciosDeTienda === true && !esperandoTienda;
  const pepas: Pepa[] = [
    {
      ok: sinCantidad.length === 0,
      texto: "Todo elegido y con cantidad",
      falta:
        sinCantidad.length > 1
          ? `elegir ${sinCantidad.length} productos`
          : sinElegir.length === 1
            ? `elegir tu ${sinElegir[0].ingrediente}`
            : `decir cuánto ${sinCantidad[0]?.ingrediente ?? ""}`,
    },
    {
      ok: sinEncontrar.length === 0,
      texto: `Todo encontrado en ${tuCadena}`,
      falta: `no encontré ${nombrar(sinEncontrar)}`,
    },
    {
      ok: agotados.length === 0,
      texto: "Nada agotado en tu tienda",
      falta: agotados.length === 1 ? `${agotados[0].ingrediente} está agotado` : `${agotados.length} cosas agotadas`,
    },
    {
      ok: preciosSuyos,
      texto: `Precios de hoy de ${perfil.tienda?.nombre ?? `tu ${tuCadena}`}`,
      falta: `tu ${tuCadena} no contestó: son precios aproximados`,
    },
  ];
  const opinaPapaya = vivos.length > 0 && buscandoIds.size === 0 && !esperandoTienda && preciosDeTienda !== null;

  useEffect(() => {
    if (!cola || hoja) return;
    if (!siguiente) {
      setCola(null);
      // Solo se festeja lo que es verdad (revisión de diseño, 2026-12-03).
      const faltan = sinEncontrar.length + agotados.length;
      setAviso({
        texto:
          faltan === 0
            ? "Listo. Ya tienes el precio de todo."
            : `Listo. No encontré ${faltan === 1 ? "1 cosa" : `${faltan} cosas`} en ${tuCadena}, así que el total es solo de ${
                activos.length - faltan === 1 ? "la otra" : `las otras ${activos.length - faltan}`
              }.`,
      });
      return;
    }
    setHoja({
      tipo:
        siguiente.porElegir || estadoDe(siguiente, subtotalDe(siguiente, perfil)) === "agotado"
          ? "opciones"
          : "cantidad",
      ingrediente: siguiente.ingrediente,
    });
  }, [cola, hoja, siguiente, perfil]);

  // Lo que se acaba de escribir en Mi lista y no dice cuál («agua»): sus
  // opciones se abren solas apenas llegan, sin tocar «Elegir» (pedido de la
  // PO, 2026-12-05: «ya me deberían salir las opciones»). Solo para lo
  // escrito o dictado a mano; una lista pegada sigue con «Elegir los N».
  useEffect(() => {
    const desde = recienEscrito.current;
    if (desde == null || buscandoIds.size > 0 || hoja || cola) return;
    const nuevas = libreta.lineas.filter((l) => l.ts >= desde).map((l) => l.id);
    if (nuevas.length === 0) return;
    if (!nuevas.every((id) => (items ?? []).some((it) => it.lineaId === id))) return;
    recienEscrito.current = null;
    const nuevo = vivos.find((it) => it.lineaId && nuevas.includes(it.lineaId) && it.porElegir);
    if (nuevo) setHoja({ tipo: "opciones", ingrediente: nuevo.ingrediente });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, buscandoIds, libreta, hoja, cola]);

  const pasoCola = cola
    ? `${Math.min(cola.total, Math.max(1, cola.total - porDecidir.length + 1))} de ${cola.total}`
    : undefined;
  const cerrarHoja = () => {
    setHoja(null);
    setCola(null);
  };

  async function copiarEnlace() {
    if (entrega.url) await copiarTexto(entrega.url);
  }

  async function copiarTexto(url: string) {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Sin permiso de portapapeles: el truco de toda la vida.
      const t = document.createElement("textarea");
      t.value = url;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      document.body.removeChild(t);
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 4000);
  }

  // Una línea de producto dentro de la lista. Las acciones son las tres
  // decisiones que la familia sigue teniendo en la mano: cuánto, cuál, y si va.
  function renderItem(it: ItemResuelto, l: Linea, deLaLinea: number, i: number) {
    const subtotal = subtotalDe(it, perfil);
    const estado = estadoDe(it, subtotal);
    const key = `${l.id}:${it.ingrediente}`;
    const quitarLinea = () => setLibreta((lb) => quitar(lb, l.id));

    if (estado === "sin-resultado") {
      const repetida = it.elegido?.motivo === "ya está en tu lista";
      // El que ya estaba, si se puede sumar uno más desde aquí.
      const delQueYaEsta = repetida && it.otroDe ? items?.find((x) => x.ingrediente === it.otroDe) : undefined;
      const sumable =
        delQueYaEsta && !delQueYaEsta.fuera && estadoDe(delQueYaEsta, subtotalDe(delQueYaEsta, perfil)) === "confirmado"
          ? delQueYaEsta
          : undefined;
      const nota = it.elegido?.degradado
        ? `${tuCadena} no contestó · sigue en tu lista`
        : repetida
          ? sumable
            ? `ya lo tienes: ${sumable.elegido?.nombre ?? sumable.ingrediente}`
            : "ya está en tu lista"
          : it.elegido?.motivo === "no lo entendí"
          ? "no entendí qué buscar"
          : `no lo encontré tal cual en ${tuCadena}`;
      // La Yuca solo cuando de verdad no está; la Piña cuando Wong no contestó.
      // Una repetida o una línea que no entendimos no es un problema de nadie.
      const personaje: "yuca" | "pina" | undefined = it.elegido?.degradado
        ? "pina"
        : repetida || it.elegido?.motivo === "no lo entendí"
          ? undefined
          : "yuca";
      const acciones = [
        ...(it.elegido?.degradado
          ? [{ texto: "Intentar de nuevo", onClick: () => reintentar(l.id) }]
          : repetida
            ? sumable
              ? [
                  {
                    texto: "Sumar 1",
                    onClick: () => {
                      moverCantidad(sumable, 1);
                      quitarLinea();
                    },
                  },
                ]
              : []
            : [
              {
                texto: "Escribirlo distinto",
                onClick: () => {
                  setBorrador(l.texto);
                  quitarLinea();
                  compRef.current?.focus();
                },
              },
            ]),
        { texto: "Quitar", onClick: quitarLinea },
      ];
      return (
        <LineaCarrito
          key={key}
          cadena={tuCadena}
          ingrediente={deLaLinea > 1 ? it.ingrediente : l.texto}
          estado="sin-resultado"
          nota={nota}
          personaje={personaje}
          acciones={acciones}
          orden={i}
        />
      );
    }

    // Escrito sin marca y sin memoria: la línea queda compacta con su botón
    // «Elegir», y las opciones se ven de a una en la hoja (auditoría, 2026-12-03:
    // con todas las rejillas abiertas en la lista, la lista desaparecía).
    const otras = it.candidatos.filter((c) => c.sku !== it.elegido?.sku && c.encontrado && !motivoFuera(c, misPrefs));
    const acciones: { texto: string; onClick: () => void }[] = [];
    const propuesta = estado === "pendiente" && !it.fuera ? propuestaDe(it) : undefined;
    // Toda pregunta cerrada tiene salida abierta: la propuesta no obliga.
    if (propuesta)
      acciones.push({ texto: "Otra cantidad", onClick: () => setHoja({ tipo: "cantidad", ingrediente: it.ingrediente }) });
    // La única decisión que la línea espera, en su cartelito amarillo.
    const decision =
      it.fuera
        ? undefined
        : estado === "pendiente" && it.porElegir
          ? { texto: "Elegir", onClick: () => setHoja({ tipo: "opciones" as const, ingrediente: it.ingrediente }) }
        : estado === "pendiente" && propuesta
          ? { texto: propuesta.boton, onClick: () => responderCantidad(it.ingrediente, propuesta.cantidad) }
        : estado === "pendiente"
          ? { texto: "¿Cuánto?", onClick: () => setHoja({ tipo: "cantidad" as const, ingrediente: it.ingrediente }) }
          : estado === "agotado"
            ? { texto: "Elige otro", onClick: () => setHoja({ tipo: "opciones" as const, ingrediente: it.ingrediente }) }
            : undefined;
    // «Si hay uno parecido y más barato, ¿te lo digo?» (Mis preferencias). Solo
    // si dijo que sí, con lo puesto ya confirmado, y diciendo cuánto menos sale
    // el kilo o el litro: el monto se explica solo.
    const parecido = estado === "confirmado" && !it.fuera ? parecidoMasBarato(it.elegido, it.candidatos, misPrefs) : undefined;
    if (parecido)
      acciones.unshift({
        texto: `Parecido y más barato: ${parecido.producto.marca ?? parecido.producto.nombre}, ${
          parecido.porEnvase
            ? `${soles(parecido.porEnvase)} menos`
            : `${soles(parecido.ahorro)} menos ${parecido.medida === "kg" ? "el kilo" : parecido.medida === "L" ? "el litro" : "la unidad"}`
        }`,
        onClick: () => corregir(it.ingrediente, parecido.producto),
      });
    if (estado !== "agotado" && otras.length > 0)
      acciones.push({
        texto: `Ver otras (${otras.length})`,
        onClick: () => setHoja({ tipo: "opciones", ingrediente: it.ingrediente }),
      });
    // Este y además otro: otro sabor, otro tamaño (Alejandra, 2026-12-08).
    if (estado === "confirmado" && !it.fuera && otras.length > 0)
      acciones.push({ texto: "Otro sabor o tamaño", onClick: () => llevarOtro(it) });
    if (deLaLinea === 1) acciones.push({ texto: "Quitar", onClick: quitarLinea });
    else
      acciones.push({
        texto: it.fuera ? "Volver a ponerlo" : "No llevar",
        onClick: () =>
          setItems((xs) =>
            (xs ?? []).map((x) =>
              x.lineaId === l.id && x.ingrediente === it.ingrediente ? { ...x, fuera: !x.fuera } : x
            )
          ),
      });

    return (
      <LineaCarrito
        key={key}
        cadena={tuCadena}
        ingrediente={deLaLinea > 1 ? it.ingrediente : l.texto}
        producto={it.porElegir ? undefined : it.elegido}
        estado={estado}
        faltaElegir={!!it.porElegir}
        cantidad={cantidadDe(it, perfil)}
        subtotal={it.fuera || it.porElegir ? undefined : subtotal}
        confianza={it.fuera ? undefined : confianzaDe(it, perfil, estado)}
        acciones={acciones}
        atenuada={it.fuera}
        decision={decision}
        orden={i}
        mostrarPara={!nombreDice(it.elegido?.nombre, deLaLinea > 1 ? it.ingrediente : l.texto)}
        vt={hoja?.ingrediente === it.ingrediente ? undefined : nombreVt(it.ingrediente)}
        conTarjeta={it.fuera ? undefined : tarjetaDeLaFamilia(it.elegido, perfil)}
        noVi={it.fuera || it.porElegir ? undefined : it.elegido?.noVi}
        onCantidad={
          estado === "confirmado" && !it.fuera
            ? {
                menos: () => moverCantidad(it, -1),
                mas: () => moverCantidad(it, 1),
                abrir: () => setHoja({ tipo: "cantidad", ingrediente: it.ingrediente }),
              }
            : undefined
        }
      />
    );
  }

  const marco: React.CSSProperties = {
    maxWidth: 460,
    margin: "0 auto",
    minHeight: "100dvh",
    padding: "0 22px",
    boxSizing: "border-box",
    background: color.fondo,
  };

  // Antes de saber quién entra no se pinta nada. El papel ya está, así que no
  // hay parpadeo ni spinner: simplemente todavía no hay contenido.
  // Tu cuenta, en la esquina del toldo de toda pantalla (PO, 2026-11-29).
  const cerrarMiCuenta = () => {
    setHojaMiCuenta(false);
    setBorrandoCuenta("no");
    setErrorBorrar(null);
  };
  const avatar = sesion ? avatarDe(sesion.id) : null;
  const contenidoMiCuenta = sesion && (borrandoCuenta !== "no" ? (
    <div style={{ display: "grid", gap: 10, padding: 12 }}>
      <b style={{ fontSize: 16 }}>¿Borrar tu cuenta?</b>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.4 }}>
        Se borran para siempre tu correo y lo guardado en la cuenta: tus listas, tus recetas y tu semana.
      </p>
      <p style={{ margin: 0, color: color.lapiz, fontSize: 13.5, lineHeight: 1.4 }}>
        En este celular todo sigue igual. La Lista de la casa no se borra: es de toda la casa.
      </p>
      {errorBorrar && (
        <p role="alert" style={{ margin: 0, color: color.ladrillo, fontSize: 14 }}>
          {errorBorrar}
        </p>
      )}
      <Boton
        variante="lleno"
        chico
        disabled={borrandoCuenta === "borrando"}
        style={{ width: "100%" }}
        onClick={async () => {
          setBorrandoCuenta("borrando");
          setErrorBorrar(null);
          const e = await borrarMiCuenta();
          if (e) {
            setErrorBorrar(e);
            setBorrandoCuenta("confirmar");
            return;
          }
          cerrarMiCuenta();
          setAviso({ texto: "Borré tu cuenta. Tus listas siguen en este celular." });
        }}
      >
        {borrandoCuenta === "borrando" ? "Borrando…" : "Sí, borrar mi cuenta"}
      </Boton>
      <Boton variante="suave" chico style={{ width: "100%" }} onClick={() => setBorrandoCuenta("no")}>
        No, volver
      </Boton>
    </div>
  ) : (
    <>
      <div className="sc-cuenta-cab">
        <svg width="36" height="36" viewBox="0 0 32 32" aria-hidden style={{ flex: "0 0 auto" }}>
          {avatar?.dibujo}
        </svg>
        <span style={{ minWidth: 0 }}>
          <b>Tu cuenta</b>
          <small>{sesion.correo ?? "Entraste con Google"}</small>
        </span>
      </div>
      <div className="sc-cuenta-linea" />
      <Renglon onClick={abrirPreferencias}>Mis preferencias</Renglon>
      <Renglon href="/privacidad">Cómo cuidamos tus datos</Renglon>
      <Renglon
        onClick={() => {
          cerrarMiCuenta();
          void salir();
          setAviso({ texto: "Saliste de tu cuenta. Tus listas siguen en este celular." });
        }}
      >
        Salir de mi cuenta
      </Renglon>
      <div className="sc-cuenta-linea" />
      <Renglon peligro onClick={() => setBorrandoCuenta("confirmar")}>
        Borrar mi cuenta
      </Renglon>
    </>
  ));
  const botonCuenta = cuentaDisponible ? (
    <MenuCuenta
      abierto={hojaMiCuenta}
      onCerrar={cerrarMiCuenta}
      etiqueta="Tu cuenta"
      boton={<BotonCuenta sesion={sesion} onTocar={() => (hojaMiCuenta ? cerrarMiCuenta() : setHojaMiCuenta(true))} />}
    >
      {sesion ? (
        contenidoMiCuenta
      ) : (
        // Sin cuenta también se llega a Mis preferencias: no hace falta
        // cuenta para nada (regla de la PO); entrar solo sirve para verlo
        // en otro celular.
        <>
          <Renglon
            onClick={() => {
              cerrarMiCuenta();
              setHojaCuenta(true);
            }}
          >
            Entrar a tu cuenta
          </Renglon>
          <div className="sc-cuenta-linea" />
          <Renglon onClick={abrirPreferencias}>Mis preferencias</Renglon>
          <Renglon href="/privacidad">Cómo cuidamos tus datos</Renglon>
        </>
      )}
    </MenuCuenta>
  ) : undefined;

  // Mis preferencias se abre encima de cualquier pantalla, también del inicio.
  const pantallaPrefs = prefsAbiertas && (
        <MisPreferenciasPantalla
          prefs={misPrefs}
          onCambiar={actualizarMisPrefs}
          onCerrar={() => setPrefsAbiertas(false)}
          marcasTuyas={marcasTuyas}
          tienda={perfil.tienda?.nombre}
          onCambiarTienda={() => {
            setPrefsAbiertas(false);
            abrirTienda();
          }}
          sugerencia={sugerencia}
          onSugerencia={responderSugerencia}
          onBorrar={async () => {
            const ok = await repositorioMisPreferencias.borrar();
            setMisPrefs(preferenciasVacias());
            return ok;
          }}
        />
  );

  const hojasDeCasa = (
    <>
      {invitacionFallida && (
        <Hoja titulo="No pude abrir la Lista de la casa" sub={invitacionFallida} onCerrar={() => setInvitacionFallida(null)}>
          <Boton variante="lleno" style={{ width: "100%", margin: "6px 0 10px" }} onClick={() => setInvitacionFallida(null)}>
            Entendido
          </Boton>
        </Hoja>
      )}
      {invitacion && (
        <HojaUnirse
          lista={invitacion.lista}
          dejaOtra={!!casaMia && casaMia.clave !== invitacion.clave}
          onEntrar={unirseALaCasa}
          onCerrar={() => setInvitacion(null)}
        />
      )}
      {hojaInvitar && (
        <HojaInvitar
          mia={casaMia}
          onCrear={crearListaDeCasa}
          onCerrar={() => {
            casaDesdeCarrito.current = false;
            setHojaInvitar(false);
          }}
          avisar={(texto) => setAviso({ texto })}
        />
      )}
    </>
  );

  // --- «Atrás» (lib/atras.ts) ---------------------------------------------
  // Tres capas sobre el inicio, en este orden: salir del inicio; un lugar o
  // paso encima de Mi lista (Semana, Recetas, Compras, Revisar y pedir); y lo
  // que se abre desde Compras (una compra, una lista). Las hojas son su propia
  // capa (app/ui/Hoja.tsx). La regla de adónde se vuelve está en
  // lib/navegacion.ts (volver), y los evals J la prueban.
  const enInicio = vistaDe({ conCasa: tieneCasa(casa), abriendo, conTienda: !!perfil.tienda, lugar: lugarActual }) === "inicio";
  useCapa(listo && !enInicio, () => {
    setSemanaAbierta(false);
    ir("lista");
    setAbriendo(true);
  });
  useCapa(listo && !enInicio && (semanaAbierta || ruta !== "lista"), () => {
    const esPaso = !semanaAbierta && (ruta === "pedir" || ruta === "entregado");
    setSemanaAbierta(false);
    ir("lista");
    if (esPaso) return;
    const r = volver({ conCasa: true, conTienda: !!perfil.tienda, sinTiendaPorAhora, lugar: lugarActual });
    if (r !== "fuera" && r.abriendo) setAbriendo(true);
  });
  useCapa(listo && !enInicio && (ruta === "boleta" || ruta === "milista" || ruta === "listacasa"), () => ir("casa"));

  // El logo lleva al inicio (revisión de navegación, PO 2026-12-11): lo mismo
  // que «atrás» hasta el fondo, en un toque. Tu lista no se borra; la portada
  // es «Hola de nuevo» si ya compraste o «Pásame tu lista» si no.
  const irAlInicio = () => {
    contar("toco_logo");
    setSemanaAbierta(false);
    ir("lista");
    setAbriendo(true);
    window.scrollTo(0, 0);
  };

  if (!listo) return <main className="sc-papel sc-marco" style={marco} />;

  // La puerta. Solo la ve quien nunca ha entrado aquí.
  // Entrar desde el inicio: la primera vez crea la casa; después solo pasa.
  const entrar = () => {
    setAbriendo(false);
    if (tieneCasa(casa)) return;
    const nueva = crearCasa("");
    setCasa(nueva);
    void repositorioCasa.guardar(nueva);
    void cargarTiendas();
  };

  // La portada de quien vuelve (mapa del viaje, W3, 2026-12-04): con una lista
  // o una compra, al abrir se ve su semana, no el inicio que explica Listaza.
  const ultima = compras[0];
  const preguntarLlego =
    !!ultima &&
    !cierres[String(ultima.ts)] &&
    Date.now() - ultima.ts > 3 * 3_600_000 &&
    Date.now() - ultima.ts < 21 * 86_400_000;
  if (enInicio && !recibida && (lineasCompra.length > 0 || compras.length > 0))
    return (
      <main className="sc-papel sc-marco" style={marco}>
        <Regreso
          botonCuenta={botonCuenta}
          lista={lineasCompra.map((l) => l.texto)}
          tienda={perfil.tienda?.nombre}
          ultima={ultima}
          confirmada={!!ultima && esCompraConfirmada(cierres[String(ultima.ts)])}
          cuandoUltima={ultima ? cuando(ultima.ts).toLowerCase() : undefined}
          preguntar={preguntarLlego}
          onSeguir={() => {
            irA("lista");
            entrar();
          }}
          onRepetir={(c, directo) => {
            entrar();
            repetir(c);
            irAPedirAlTerminar.current = !!directo;
          }}
          onCierre={(c, cierre) => {
            setCierres((m) => ({ ...m, [String(c.ts)]: cierre }));
            const pasoCierre = PASO_POR_CIERRE[cierre.llego];
            if (pasoCierre) contar(pasoCierre);
            void repositorioCierres.guardar(c.ts, cierre);
            if (cierre.llego === "falto" && cierre.faltaron?.length) {
              entrar();
              repetir({ lineas: c.lineas.filter((l) => cierre.faltaron!.includes(l.nombre)) });
            }
          }}
          // «Empezar una lista nueva» te deja en Mi lista, lista para escribir,
          // no en el inicio que explica Listaza (PO, 2026-12-11).
          onNueva={() => {
            irA("lista");
            entrar();
          }}
        />
        {hojasDeCasa}
        {!invitacion && !invitacionFallida && (
        <Navegacion
          fija
          cuantos={lineasCompra.length || undefined}
          onIr={(l) => {
            irA(l);
            entrar();
          }}
        />
        )}
      </main>
    );

  if (enInicio)
    return (
      <main className="sc-papel sc-marco" style={marco}>
        <Bienvenida
          onEntrar={(entrada) => {
            // Planificar no necesita tienda: se abre ya.
            if (entrada.tipo === "menu") {
              setPestanaSemana("semana");
              setSemanaAbierta(true);
            } else {
              setPendiente(entrada);
              if (entrada.tipo === "texto") guardarPendiente(entrada);
              irA("lista");
            }
            entrar();
            // Sin foco automático: al entrar por primera vez, las cuatro formas
            // de empezar tienen que verse antes que un teclado abierto.
          }}
          onCuenta={cuentaDisponible && !sesion ? () => setHojaCuenta(true) : undefined}
          botonCuenta={botonCuenta}
        />
        {hojaCuenta && (
          <HojaCuenta onCerrar={() => setHojaCuenta(false)} onEntrar={() => setHojaCuenta(false)} />
        )}
        {hojasDeCasa}
        {pantallaPrefs}
        {!hojaCuenta && !invitacion && !invitacionFallida && !prefsAbiertas && (
        <Navegacion
          fija
          cuantos={(vivos.length || lineasCompra.length) || undefined}
          onIr={(l) => {
            // Desde el inicio, la barra también entra: crea la casa como
            // «Empezar» y va directo al lugar. Solo Mi lista pide tienda.
            irA(l);
            entrar();
          }}
        />
        )}
      </main>
    );

  if (pideTienda)
    return (
      <main className="sc-papel sc-marco" style={marco}>
        <EligeTienda
          recibida={recibida ?? undefined}
          tiendas={tiendas}
          onElegir={(t) => tomarTienda(t)}
          onDistrito={(d, extra) => {
            contar("direccion");
            actualizarPerfil((p) => elegirDistrito(p, d, extra));
          }}
          onReintentar={() => {
            setTiendas(null);
            void (async () => {
              try {
                const data = await (await fetch("/api/tiendas")).json();
                setTiendas(data.tiendas ?? []);
              } catch {
                setTiendas([]);
              }
            })();
          }}
          onSeguirSin={() => setSinTiendaPorAhora(true)}
          onInicio={irAlInicio}
        />
        {/* La tienda solo la pide Mi lista: desde aquí se puede ir a
            Semana, Recetas o Compras sin contestarla. */}
        <Navegacion fija activo="lista" onIr={irA} />
        {hojasDeCasa}
      </main>
    );

  // «Dónde te conviene»: el paso «Revisar y pedir» en el celular y la columna
  // de al lado de Mi lista en la computadora. Una sola pieza para los dos.
  // «Dónde te conviene» y las boletas lado a lado comparten estas cuentas.
  // Con el envío de los dos lados, como lo muestra la tarjeta (ahorro
  // realista): Makro salía «Dónde te conviene» con «+S/ 4.67» porque era
  // más barato en productos y más caro con su envío (2026-12-06).
  const conEnvioReal = !!perfil.envio?.distrito && perfil.envio.distrito !== OTRO_DISTRITO;
  const ahorro = (e: EstadoComparar) =>
    e.tipo === "listo" && comparable(e)
      ? cuentaConOtra(e.origen, e.destino, conEnvioReal, perfil.pago?.tarjetas).diferencia
      : ahorroDe(e);
  const ordenadas = [...comparaciones].sort((x, y) => ahorro(y.estado) - ahorro(x.estado));
  const conCuenta = ordenadas.filter((c) => comparable(c.estado));
  // Solo con la lista completa y un ahorro de verdad (A-01, 2026-12-11).
  const mejor = conCuenta.find((c) => convieneOtra(c.estado, conEnvioReal, perfil.pago?.tarjetas));
  const filas = conCuenta.filter((c) => c !== mejor);
  const comparando = comparaciones.filter((c) => c.estado.tipo === "cargando").length;
  // Tottus va en la misma línea cuando no hay nada que mostrar de él.
  const tottusSinCuenta =
    tottus.tipo === "sin-respuesta" ||
    (tottus.tipo === "listo" && (tottus.comparados === 0 || tottus.origen.total == null));
  const sinComparar = [
    ...comparaciones
      .filter((c) => c.estado.tipo === "sin-respuesta" || (c.estado.tipo === "listo" && !comparable(c.estado)))
      .map((c) => cadenaDe(c.id).nombre),
    ...(tottusSinCuenta ? ["Tottus"] : []),
  ];
  // Las boletas lado a lado (2026-12-14): tu carrito entero y, por cada
  // supermercado comparado, cada producto como iría allá.
  const columnasBoletas: ColumnaBoleta[] = (() => {
    const conLlega = (d?: string, h?: string) => franja(d, h);
    const enviosDe = (precio: number | undefined, hay: boolean, primeAplica?: boolean) =>
      conEnvioReal && hay && precio != null ? (precio === 0 || primeAplica ? (primeAplica && precio > 0 ? "gratis con Prime" : "gratis") : soles(precio)) : undefined;
    const primeTuya = primeEnEnvio(perfil.tienda?.cadena, perfil.pago?.tarjetas, montoEntrega);
    const envioTuyo = envio.tipo === "listo" ? envio.precio : undefined;
    const cobroTuyo = conEnvioReal && envioTuyo != null && !primeTuya?.aplica ? envioTuyo : 0;
    const tuyaCol: ColumnaBoleta = {
      id: cadenaDe(perfil.tienda?.cadena).id,
      cadena: tuCadena,
      tienda: perfil.tienda?.nombre ?? tuCadena,
      tuya: true,
      celdas: Object.fromEntries(
        entrega.viajan
          .filter((v) => v.sku)
          .map((v) => [
            v.sku!,
            {
              corto: v.nombre,
              cuenta: `${formatearCantidad(v.cantidadQueCruza, v.unidad)}${v.precio != null ? ` × ${soles(v.precio)}${etiquetaUnitaria(v.unidad).replace(" c/u", "")}` : ""}`,
              paga: v.subtotalQueCruza,
              cambiable: true,
            },
          ])
      ),
      productos: montoEntrega ?? undefined,
      envio: enviosDe(envioTuyo, envio.tipo === "listo", primeTuya?.aplica),
      llega: envio.tipo === "listo" ? conLlega(envio.desde, envio.hasta) : null,
      total: montoEntrega != null ? Math.round((montoEntrega + cobroTuyo) * 100) / 100 : undefined,
      conEnvio: conEnvioReal && envio.tipo === "listo",
      faltan: 0,
      cambios: 0,
    };
    const otrasCols: ColumnaBoleta[] = comparaciones.flatMap((c) => {
      const e = c.estado;
      if (e.tipo !== "listo" || !e.porLinea || e.destino.total == null) return [];
      const { prime } = cuentaConOtra(e.origen, e.destino, conEnvioReal, perfil.pago?.tarjetas);
      const d = e.destino;
      const hay = !!d.envio?.hay && d.envio.precio != null;
      const primeAplica = !!prime(d)?.aplica;
      const cobro = conEnvioReal && hay && !primeAplica ? d.envio!.precio! : 0;
      const celdas: Record<string, CeldaBoleta> = Object.fromEntries(
        entrega.viajan
          .filter((v) => v.sku)
          .map((v): [string, CeldaBoleta] => {
            const x = e.porLinea![v.sku!];
            const om = e.otrasMarcas?.find((o) => o.sku === v.sku);
            const opciones = om?.opciones.map((o) => ({ sku: o.sku, nombre: o.nombre, precio: o.precio }));
            if (!x || x.falta)
              return [
                v.sku!,
                {
                  corto: v.nombre,
                  falta: x?.falta ?? "sin comparar",
                  opciones: x?.sugerencia?.sku ? [{ sku: x.sugerencia.sku, nombre: x.sugerencia.nombre, precio: x.sugerencia.precio }] : undefined,
                },
              ];
            const n = Number(x.cuantos);
            const cuenta =
              x.cuantos && Number.isFinite(n) && n > 0 && x.paga != null
                ? `${n} × ${soles(Math.round((x.paga / n) * 100) / 100)}`
                : x.cuantos;
            return [v.sku!, { corto: x.corto ?? v.nombre, cuenta, paga: x.paga, nota: x.cambio, opciones, elegida: om?.sku_alla, noComparable: x.noComparable }];
          })
      );
      const faltan = Object.values(celdas).filter((x) => x.falta).length;
      return [
        {
          id: c.id,
          cadena: cadenaDe(c.id).nombre,
          tienda: d.tienda.nombre,
          celdas,
          productos: d.total,
          envio: enviosDe(d.envio?.precio, hay, primeAplica),
          llega: conLlega(d.envio?.desde, d.envio?.hasta),
          total: Math.round((d.total! + cobro) * 100) / 100,
          conEnvio: conEnvioReal && hay,
          faltan,
          cambios: Object.values(celdas).filter((x) => x.nota).length,
          onPedir: () => pedirAlla(d.tienda, e.equivalentes, e.unidadesAlla),
        },
      ];
    });
    otrasCols.sort((a, b) => a.faltan - b.faltan || (a.total ?? 0) - (b.total ?? 0));
    return [tuyaCol, ...otrasCols];
  })();
  if (comparando === 0 && columnasBoletas.length > 1) boletasPrevias.current = columnasBoletas;
  const abrirBoletas = () => {
    contar("vio_boletas");
    // En la computadora ya están en la página, debajo de tu lista.
    const aqui = alLado ? document.getElementById("boletas") : null;
    if (aqui) aqui.scrollIntoView({ behavior: "smooth", block: "start" });
    else setVerBoletas(true);
  };
  // El botón para pedir, con la copia del enlace al lado: en Android la
  // app se come el enlace y la copia tiene que estar ANTES del salto.
  const pedir = (variante: "lleno" | "fantasma") =>
    entrega.url ? (
      <>
        <a
          href={entrega.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            entregar();
            const web = enlaceSoloWeb(entrega.url!, navigator.userAgent);
            if (web !== entrega.url) {
              e.preventDefault();
              window.location.href = web;
            }
          }}
          style={{ textDecoration: "none", display: "block" }}
        >
          <Boton variante={variante} style={{ width: "100%" }}>
            Abrir mi carrito en {tuCadena}
          </Boton>
        </a>
        {/* En Android la app de Wong se come el enlace: la copia es el
            único camino, y tiene que estar ANTES del salto. */}
        <p style={{ ...lapiz, margin: "8px 0 0", textAlign: "center" }}>
          {/* El horario, el pago y la tienda a elegir van en «Ver el detalle»
              (crítica 2026-12-07). En Android la app se come el enlace: la
              copia tiene que estar ANTES del salto. */}
          <button onClick={copiarEnlace} style={{ ...enlaceTexto, minHeight: 32 }}>
            {copiado ? "✓ Enlace copiado" : "¿Se abrió la app vacía? Copia el enlace"}
          </button>
        </p>
      </>
    ) : null;
  // Las boletas: encima de la pantalla en el celular, debajo de tu lista en la computadora.
  const boletas = (enLinea: boolean) => (
    <Boletas
                actualizando={comparando > 0}
                renglones={entrega.viajan.filter((v) => v.sku).map((v) => ({ clave: v.sku!, nombre: v.nombre }))}
                columnas={(comparando > 0 && boletasPrevias.current.length > 1 ? boletasPrevias.current : columnasBoletas).map((c) =>
                  c.tuya ? { ...c, accion: (lleno: boolean) => pedir(lleno ? "lleno" : "fantasma") } : c
                )}
                recomendada={mejor?.id ?? columnasBoletas[0].id}
                onCambiarTuyo={(sku) => {
                  const it = (items ?? []).find((i) => i.elegido?.sku === sku);
                  if (it) setHoja({ tipo: "opciones", ingrediente: it.ingrediente });
                }}
                onOtraMarca={(cadena, skuAca, eleccion) => actualizarMisPrefs((p) => elegirOtraMarca(p, cadena, skuAca, eleccion))}
                hora={horaPrecios ? hora(horaPrecios) : undefined}
                enLinea={enLinea}
                onCerrar={enLinea ? undefined : () => volverAtras(() => setVerBoletas(false))}
              />
  );
  const conviene = (
    <>
      {/* «Dónde te conviene» (PO, 2026-12-04): la respuesta arriba, con su
          botón dentro; las demás, una fila cada una. Lo que no se pudo
          comparar se nombra una sola vez. */}
      <h2 style={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em", margin: "14px 0 10px", color: color.tinta }}>
        Dónde te conviene
      </h2>
      {(() => {
        const otra = (id: string, estado: EstadoComparar, modo: "destacada" | "fila") => (
          <OtraTienda
            key={id}
            modo={modo}
            estado={estado}
              conDistrito={!!perfil.envio?.distrito && perfil.envio.distrito !== OTRO_DISTRITO}
              nombreCadena={(t) => cadenaDe(t.cadena).nombre}
              tarjetas={perfil.pago?.tarjetas}
              onPedirAlla={(sinEstos) => {
                if (estado.tipo === "listo") pedirAlla(estado.destino.tienda, estado.equivalentes, estado.unidadesAlla, sinEstos);
              }}
              onOtraMarca={(sku, eleccion) => {
                if (estado.tipo === "listo")
                  actualizarMisPrefs((p) => elegirOtraMarca(p, cadenaDe(estado.destino.tienda.cadena).id, sku, eleccion));
              }}
              onLadoALado={columnasBoletas.length > 1 ? abrirBoletas : undefined}
          />
        );
        const tuya = (
          <TuTienda
            tienda={perfil.tienda}
            cadena={tuCadena}
            actualizado={horaPrecios ? hora(horaPrecios) : undefined}
            productos={entrega.viajan.length}
            monto={montoEntrega}
            precioDeTienda={!!perfil.tienda && montoDeTienda != null}
            distrito={perfil.envio?.distrito}
            onDistrito={(d) => {
              contar("direccion");
              actualizarPerfil((p) => elegirDistrito(p, d));
            }}
            envio={envio}
            conTarjeta={conTuTarjeta}
            prime={primeEnEnvio(perfil.tienda?.cadena, perfil.pago?.tarjetas, montoEntrega)}
            onCambiarTienda={abrirTienda}
          >
            {pedir(mejor ? "fantasma" : "lleno")}
          </TuTienda>
        );
        return (
          <div style={{ display: "grid", gap: 10 }}>
            {mejor ? otra(mejor.id, mejor.estado, "destacada") : tuya}
            {mejor && (
              <>
                <Seccion>Tu tienda</Seccion>
                {tuya}
              </>
            )}
            {(filas.length > 0 || comparando > 0 || sinComparar.length > 0) && (
              <div style={{ marginTop: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <Seccion>Comparado con</Seccion>
                  {columnasBoletas.length > 1 && (
                    <button type="button" onClick={abrirBoletas} style={{ ...estiloEnlace, fontSize: 13, padding: "6px 0", minHeight: 36 }}>
                      {alLado ? "Ver las boletas ↓" : "Ver lado a lado"}
                    </button>
                  )}
                </div>
                <div style={{ background: color.papel, borderRadius: 16, border: `1px solid ${color.renglon}`, padding: "0 16px", overflow: "hidden" }}>
                  {alLado && columnasBoletas.length > 1 ? (
                    // En la computadora la comparación son las boletas, debajo de tu lista.
                    <p style={{ margin: 0, padding: "12px 0", fontSize: 14, color: color.tinta }}>
                      {(() => {
                        const ns = columnasBoletas.filter((c) => !c.tuya).map((c) => c.cadena);
                        return ns.length > 1 ? `${ns.slice(0, -1).join(", ")} y ${ns[ns.length - 1]}` : ns[0];
                      })()}
                      : sus boletas están debajo de tu lista, producto por producto.
                    </p>
                  ) : (
                  <div style={{ marginTop: -1 }}>{filas.map((c) => otra(c.id, c.estado, "fila"))}</div>
                  )}
                  {comparando > 0 && (
                    <p className="sc-pulso" style={{ ...lapiz, margin: 0, padding: "12px 0", borderTop: filas.length || (alLado && columnasBoletas.length > 1) ? `1px solid ${color.renglon}` : 0 }}>
                      Comparando con {comparando === 1 ? "otro supermercado" : `${comparando} supermercados`}…
                    </p>
                  )}
                  {sinComparar.length > 0 && (
                    <p style={{ ...lapiz, margin: 0, padding: "12px 0", borderTop: filas.length || comparando ? `1px solid ${color.renglon}` : 0 }}>
                      No pude comparar {listaConNi(sinComparar)}. No contestaron o no tienen lo de tu lista.
                    </p>
                  )}
                </div>
              </div>
            )}
            {verBoletas && !alLado && (columnasBoletas.length > 1 || boletasPrevias.current.length > 1) && boletas(false)}
            {!tottusSinCuenta && (
            <TottusCard
              estado={tottus}
              nombreOrigen={tuCadena}
              conCmr={
                (perfil.pago?.tarjetas ?? []).some((t) => /cmr/i.test(t)) || /cmr/i.test(perfil.pago?.otra ?? "")
              }
              onPasoAPaso={() => {
                try {
                  setMarcadosTottus(JSON.parse(localStorage.getItem("sc-tottus-marcados") ?? "[]"));
                } catch {
                  setMarcadosTottus([]);
                }
                setHojaTottus(true);
              }}
            />
            )}
          </div>
        );
      })()}

      <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
        <Desplegable
          titulo="Va a tu carrito"
          resumen={[
            // «4 van · 4 se quedan», no «4 · 4 se quedan» (crítica 2026-12-07).
            `${entrega.viajan.length} ${entrega.viajan.length === 1 ? "va" : "van"}`,
            ajustes.length > 0 && `${ajustes.length} con otra cantidad`,
            entrega.sequedan.length > 0 && `${entrega.sequedan.length} se ${entrega.sequedan.length === 1 ? "queda" : "quedan"} en tu lista`,
          ]
            .filter(Boolean)
            .join(" · ")}
        >
          {entrega.viajan.map((v) => (
            <div
              key={v.ingrediente + v.nombre}
              style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0", fontSize: 13.5, color: color.tinta, fontVariantNumeric: "tabular-nums" }}
            >
              <span style={{ minWidth: 0 }}>
                {v.nombre}
                <span style={{ ...lapiz, display: "block" }}>
                  {formatearCantidad(v.cantidadQueCruza, v.unidad)}
                  {v.precio != null ? ` × ${soles(v.precio)}` : ""}
                  {v.cantidadQueCruza !== v.cantidad
                    ? ` · pediste ${formatearCantidad(v.cantidad, v.unidad)}, ${tuCadena} lo vende así`
                    : ""}
                </span>
              </span>
              <span style={{ whiteSpace: "nowrap" }}>
                {v.subtotalQueCruza != null ? soles(v.subtotalQueCruza) : ""}
              </span>
            </div>
          ))}
          {entrega.sequedan.map((q) => (
            <p key={q.nombre} style={{ ...lapiz, margin: "6px 0 0" }}>
              Se queda en tu lista: {q.nombre} · {q.motivo}.
            </p>
          ))}
        </Desplegable>
        <FilaPago pago={perfil.pago} onAbrir={() => setHojaPago(true)} />
        {opinaPapaya && (
          <div style={{ background: color.papel, borderRadius: 16, border: `1px solid ${color.renglon}`, padding: "12px 16px 2px" }}>
            <Chequeo pepas={pepas} nadaSuma={cuentan === 0 && sinCantidad.length === 0} />
          </div>
        )}
      </div>
    </>
  );

  return (
    <main className="sc-papel sc-marco" style={marco}>
      {ruta === "lista" && (
        <Pantalla
          sentido={sentido}
          accion={botonCuenta}
          encabezado={
            <Cabecera
              monograma={monograma(casa)}
              botonCuenta={botonCuenta}
              nombre={casa.nombre}
              titulo={vacia ? "Arma tu lista." : saludo(casa) ? `Tu lista, ${saludo(casa)}.` : "Tu lista."}
              cuenta={vivos.length || undefined}
              tienda={perfil.tienda?.nombre}
              horaPrecios={horaPrecios ? hora(horaPrecios) : undefined}
              tarjeta={
                [...(perfil.pago?.tarjetas ?? []).filter((t) => t !== "Ninguna"), ...(perfil.pago?.otra ? [perfil.pago.otra] : [])]
                  .join(" · ") || undefined
              }
              cadena={tuCadena}
              onTienda={abrirTienda}
              onInicio={irAlInicio}
              guardada={listas.find((x) => x.id === listaActualId)?.nombre}
              // «Guardar lista» bajó al pie de la lista: el toldo queda con la
              // tienda y «Tú» (crítica de diseño, 2026-12-07).
              onCasa={() => ir("casa")}
              onMarchaBlanca={() =>
                setAviso({
                  texto:
                    `Listaza recién empieza. Los precios los confirma tu ${tuCadena} antes de pagar; si algo sale raro, cuéntanos y lo arreglamos.`,
                })
              }
            />
          }
          navegacion={
            <Navegacion
              activo="lista"
              cuantos={vivos.length || undefined}
              onIr={irA}
            />
          }
          cuerpo={
            <>
<div style={{ height: 16 }} />

              {/* La caja es la puerta principal: una línea o un WhatsApp
                  entero, como salga. */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 6px 6px 14px",
                  borderRadius: 999,
                  border: `2px solid ${color.tinta}`,
                  background: color.blanco,
                }}
              >
                <Compositor
                  ref={compRef}
                  valor={borrador}
                  marcador={vacia ? "leche, pan, 2 kg de papa…" : "agrega algo más…"}
                  onEscribir={setBorrador}
                  onEnter={() => {
                    if (anotarEscrito(borrador)) setBorrador("");
                  }}
                  onPegar={alPegar}
                />
                {borrador.trim() ? (
                  <Boton
                    variante="lleno"
                    chico
                    onClick={() => {
                      if (anotarEscrito(borrador)) setBorrador("");
                      compRef.current?.focus();
                    }}
                  >
                    Buscar
                  </Boton>
                ) : (
                  <>
                  <BotonMicrofono onClick={() => setDictando(true)} etiqueta="Dictar tu lista" />
                  {/* Lista limpia (PO, 2026-11-29): pegar, foto y menú van detrás
                      de un solo «+», no en una fila siempre a la vista. */}
                  <button
                    type="button"
                    aria-label="Más formas de agregar"
                    aria-expanded={verAtajos}
                    onClick={() => setVerAtajos((v) => !v)}
                    className="sc-boton"
                    style={{
                      flex: "0 0 auto",
                      width: 40,
                      height: 40,
                      borderRadius: 999,
                      border: 0,
                      background: verAtajos ? color.tinta : color.papel2,
                      color: verAtajos ? "#fff" : color.tinta,
                      fontSize: 24,
                      lineHeight: 1,
                      cursor: "pointer",
                      transform: verAtajos ? "rotate(45deg)" : "none",
                      transition: "transform 180ms",
                    }}
                  >
                    +
                  </button>
                  </>
                )}
              </div>

              {(verAtajos || vacia) && <Atajos
                atajos={[
                  {
                    clave: "pegar",
                    texto: "Pegar WhatsApp",
                    onClick: () => void pegarDelPortapapeles(),
                  },
                  { clave: "captura", texto: "Foto o captura", onClick: () => archivoRef.current?.click() },
                  { clave: "menu", texto: "Planificar la semana", onClick: () => irA("semana") },
                  // Todas las formas de agregar detrás del mismo «+» (W5, 2026-12-04).
                  { clave: "receta", texto: "De una receta", onClick: () => irA("recetas") },
                  ...(casaMia ? [{ clave: "casa", texto: "Lista de la casa", onClick: () => ir("listacasa") }] : []),
                  ...listas.slice(0, 4).map((x) => ({
                    clave: `lista-${x.id}`,
                    texto: x.nombre,
                    onClick: () => {
                      setListaActualId(x.id);
                      repetir({ lineas: x.lineas.filter((y) => y.activa) });
                    },
                  })),
                  ...(compras[0]
                    ? [
                        {
                          clave: "repetir",
                          texto: `Repetir compra de ${cuando(compras[0].ts).toLowerCase()}`,
                          onClick: () => repetir(compras[0]),
                        },
                      ]
                    : []),
                ]}
              />}

              {vacia && (
                <p style={{ ...lapiz, margin: "18px 0 0", maxWidth: "34ch" }}>
                  Cada cosa que anotes se convierte al momento en su producto de
                  {` ${tuCadena}`}, con foto y precio. Tú decides marca, tamaño y cantidad.
                </p>
              )}

              {ordenesDeSacar.map(({ linea, nombra }) => {
                const que = nombra.map((l) => `«${l.texto}»`).join(" y ");
                return (
                  <div
                    key={`sacar-${linea.id}`}
                    role="group"
                    aria-label={`Escribiste ${linea.texto}`}
                    style={{
                      marginTop: 14,
                      padding: "12px 14px",
                      borderRadius: 14,
                      border: `1.5px solid ${color.tinta}`,
                      background: color.papel,
                    }}
                  >
                    <div style={{ ...lapiz, fontSize: 12.5 }}>«{linea.texto}»</div>
                    <div style={{ fontWeight: 700, color: color.tinta, margin: "4px 0 10px" }}>
                      ¿Quito {que} de tu lista?
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Boton variante="lleno" chico onClick={() => setLibreta((lb) => sacar(lb, linea.id))}>
                        Sí, quitar
                      </Boton>
                      <Boton chico onClick={() => setLibreta((lb) => marcarCompra(lb, linea.id, false))}>
                        No, que siga
                      </Boton>
                    </div>
                  </div>
                );
              })}

              {/* Una sola lista (mapa del viaje, W5, 2026-12-04): lo que la casa
                  anotó en la Lista de la casa se ve aquí y se trae con un toque,
                  sin ir a buscarlo a Compras. Solo lo que aún no está en Mi lista. */}
              {casaMia && (() => {
                const ya = new Set(libreta.lineas.map((l) => clave(quitarCantidadInicial(l.texto))));
                const nuevas = porComprar(casaMia.copia).filter((x) => !ya.has(clave(x.nombre)));
                if (nuevas.length === 0) return null;
                return (
                  <div
                    style={{
                      marginTop: 14,
                      padding: "10px 12px 10px 14px",
                      borderRadius: 14,
                      background: color.papel,
                      border: `1.5px solid ${color.renglon}`,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => ir("listacasa")}
                      style={{ flex: 1, minWidth: 0, textAlign: "left", border: 0, background: "none", padding: 0, font: "inherit", cursor: "pointer", minHeight: 44 }}
                    >
                      <b style={{ display: "block", fontSize: 15, color: color.tinta }}>
                        La casa anotó {nuevas.length === 1 ? "1 cosa" : `${nuevas.length} cosas`}
                      </b>
                      <span style={{ ...lapiz, fontSize: 13, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {nuevas.map((x) => x.nombre).join(", ")}
                      </span>
                    </button>
                    <Boton
                      variante="fantasma"
                      chico
                      onClick={() => repetir({ lineas: nuevas.map((x) => ({ nombre: x.nombre, cantidad: x.cantidad, unidad: x.unidad })) })}
                    >
                      Traer
                    </Boton>
                  </div>
                );
              })()}

              {/* Lo que no está en la tienda se dice arriba, en UNA línea
                  (revisión de tendencias, 2026-12-05): antes era un párrafo con
                  borde rojo que empujaba la lista bajo el pliegue y repetía lo que
                  cada renglón ya dice. Si otro supermercado sí lo tiene, la línea
                  entera lleva a cambiar de supermercado. */}
              {/* Mientras busca, se dice cuánto falta (auditoría 2026-12-11, C-02):
                  antes eran 20 s de «?» sin decir que estaba buscando. */}
              {!vacia && buscandoIds.size > 0 && (
                <p className="sc-pulso" role="status" style={{ ...lapiz, margin: "4px 0 6px", fontSize: 13.5 }}>
                  Buscando en {tuCadena}… {Math.max(0, lineasCompra.length - buscandoIds.size)} de {lineasCompra.length} listos
                </p>
              )}
              {/* Si la tienda no contestó, no es que «no esté» (A-07, QA-11). */}
              {!vacia && buscandoIds.size === 0 && caidas.length > 0 && (
                <button
                  type="button"
                  onClick={reintentarCaidas}
                  style={{ marginTop: 14, minHeight: 44, width: "100%", display: "flex", alignItems: "center", gap: 6, padding: "0 2px", border: 0, background: "none", font: "inherit", fontSize: 15, textAlign: "left", color: color.tinta, cursor: "pointer" }}
                >
                  <b>{tuCadena} no contestó {caidas.length === 1 ? "por 1" : `por ${caidas.length}`}</b>
                  <span style={{ ...lapiz, fontSize: 15 }}>·</span>
                  <span style={{ color: color.rojo, fontWeight: 700 }}>Reintentar ›</span>
                </button>
              )}
              {!vacia && buscandoIds.size === 0 && sinEncontrar.length + agotados.length > 0 && (() => {
                const faltan = [...sinEncontrar, ...agotados];
                const otras = faltan.map((i) => enOtraDe(i.ingrediente)).filter(Boolean);
                const porCadena = new Map<string, number>();
                for (const o of otras) porCadena.set(o!.cadena, (porCadena.get(o!.cadena) ?? 0) + 1);
                const mejor = [...porCadena.entries()].sort((x, y) => y[1] - x[1])[0];
                const texto =
                  faltan.length === 1 ? `1 no está en ${tuCadena}` : `${faltan.length} no están en ${tuCadena}`;
                const estilo = {
                  marginTop: 14,
                  minHeight: 44,
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "0 2px",
                  border: 0,
                  background: "none",
                  font: "inherit",
                  fontSize: 15,
                  textAlign: "left" as const,
                  color: color.tinta,
                };
                return mejor ? (
                  <button type="button" onClick={abrirTienda} style={{ ...estilo, cursor: "pointer" }}>
                    <b>{texto}</b>
                    <span style={{ ...lapiz, fontSize: 15 }}>·</span>
                    <span style={{ color: color.rojo, fontWeight: 700 }}>
                      En {cadenaDe(mejor[0]).nombre} {mejor[1] === 1 ? "hay 1" : `hay ${mejor[1]}`} ›
                    </span>
                  </button>
                ) : (
                  <p role="note" style={{ ...estilo, margin: "14px 0 0" }}>
                    <b>{texto}</b>
                    <span style={{ ...lapiz, fontSize: 15 }}>· no suman al total</span>
                  </p>
                );
              })()}

              {/* Aprender sin preguntar (Mis preferencias): eligió la misma
                  marca 3 veces. Se pregunta una vez, con salida. */}
              {!vacia && sugerencia && !hoja && !cola && (
                <SugerenciaMarca enLista marca={sugerencia.marca} veces={sugerencia.veces} onResponder={responderSugerencia} />
              )}

              {/* La lista ES el carrito. Cada línea, en el orden en que la
                  familia la escribió, con sus productos debajo. */}
              {/* Mi lista es una boleta (revisión «de plantilla», 2026-12-05): una
                  hoja blanca con renglones punteados y borde dentado, como lo que
                  imprime Listaza en el inicio; no tarjetas sueltas. */}
              <div className={lineasCompra.length > 0 ? "sc-boleta-lista" : undefined} style={{ marginTop: vacia ? 0 : 14 }}>
                {lineasCompra.map((l, n) => {
                  const suyos = (items ?? []).filter((i) => i.lineaId === l.id);
                  // Las líneas recién llegadas entran una detrás de otra (orden), y
                  // al llegar su producto NO vuelven a entrar: buscando y resuelta
                  // son la misma tarjeta (misma clave), solo cambia lo de adentro.
                  if (buscandoIds.has(l.id) || suyos.length === 0)
                    return (
                      <LineaCarrito key={l.id} ingrediente={l.texto} estado="buscando" cadena={tuCadena} orden={n} />
                    );
                  if (suyos.length === 1) return cloneElement(renderItem(suyos[0], l, 1, n), { key: l.id });
                  // Un menú o una receta: una línea que se abrió en varios
                  // productos. Se ve de dónde salieron y se quita de una vez.
                  return (
                    <div key={l.id} style={{ marginTop: 10 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "baseline",
                          gap: 10,
                        }}
                      >
                        <span style={{ ...rotulo }}>{l.texto}</span>
                        <button
                          onClick={() => setLibreta((lb) => quitar(lb, l.id))}
                          style={{ ...enlaceTexto, fontSize: 13, minHeight: 44 }}
                        >
                          Quitar todo
                        </button>
                      </div>
                      {suyos.map((it, i) => renderItem(it, l, suyos.length, i))}
                    </div>
                  );
                })}
              </div>
              {!vacia && (
                <p style={{ margin: "10px 0 0" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setNombreLista(listas.find((x) => x.id === listaActualId)?.nombre ?? "");
                      setHojaGuardar(true);
                    }}
                    style={{ ...enlaceTexto, minHeight: 44 }}
                  >
                    {listas.find((x) => x.id === listaActualId)?.nombre
                      ? `Guardada como «${listas.find((x) => x.id === listaActualId)?.nombre}» · cambiar el nombre`
                      : "Guardar esta lista con nombre"}
                  </button>
                </p>
              )}

              {/* Lo que no se busca no desaparece: se pliega, con su motivo, y
                  una salida para decir «sí es compra». */}
              {noSeBusca.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <button
                    onClick={() => setVerRuido((v) => !v)}
                    className="sc-boton"
                    style={{
                      background: "none",
                      border: "none",
                      padding: "8px 0",
                      font: "inherit",
                      color: color.lapiz,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    {verRuido ? "▾" : "▸"} {noSeBusca.length}{" "}
                    {noSeBusca.length === 1 ? "línea no parecía compra" : "líneas no parecían compra"}
                  </button>
                  {verRuido &&
                    noSeBusca.map(({ linea, lectura }) => (
                      <Fila
                        key={linea.id}
                        titulo={linea.texto}
                        nota={lectura.motivo}
                        derecha={
                          <span style={{ display: "flex", gap: 6 }}>
                            <Boton
                              variante="fantasma"
                              chico
                              onClick={() => setLibreta((lb) => marcarCompra(lb, linea.id, true))}
                            >
                              Sí es compra
                            </Boton>
                            <Boton
                              variante="fantasma"
                              chico
                              onClick={() => setLibreta((lb) => quitar(lb, linea.id))}
                            >
                              Quitar
                            </Boton>
                          </span>
                        }
                      />
                    ))}
                </div>
              )}
            </>
          }
          pie={
            vivos.length > 0 ? (
              <>
                {perfil.tienda && preciosDeTienda === false && (
                  <div style={{ ...lapiz, marginBottom: 8 }}>
                    {perfil.tienda.nombre} no me contestó: estos precios son
                    aproximados, no los de tu tienda.
                  </div>
                )}
                {/* Al costado, la cuenta ya está dentro de «Dónde te conviene». */}
                {!(alLado && porDecidir.length === 0) && (
                // Con flexWrap el botón baja si no hay sitio: nunca parte el monto en dos (2026-12-05).
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
                  <span style={{ whiteSpace: "nowrap" }}>
                    <span style={{ ...rotulo, display: "block" }}>
                      {esperandoTienda
                        ? `Preguntando a ${perfil.tienda?.nombre ?? `tu ${tuCadena}`}…`
                        : cuentan === 0
                          ? porDecidir.length > 0
                            ? "Falta elegir"
                            : "Aún no suma"
                          : pendientes > 0
                            ? `${cuentan} de ${vivos.length} con precio`
                            : `${cuentan} ${cuentan === 1 ? "producto" : "productos"}`}
                    </span>
                    <span
                      key={esperandoTienda ? "esperando" : cuentan === 0 ? "vacio" : total}
                      className="sc-monto"
                      style={{ ...plata, fontSize: 25, letterSpacing: "-0.02em", display: "block" }}
                    >
                      {esperandoTienda || cuentan === 0 ? "S/ —" : soles(total)}
                    </span>
                  </span>
                  {porDecidir.length > 0 ? (
                    <Boton variante="lleno" style={{ whiteSpace: "nowrap" }} onClick={() => setCola({ total: porDecidir.length })}>
                      {porDecidir.length === 1 ? "Elegir el que falta" : `Elegir los ${porDecidir.length} que faltan`}
                    </Boton>
                  ) : (
                    <Boton
                      variante="lleno"
                      onClick={() => ir("pedir")}
                      disabled={buscandoIds.size > 0 && cuentan === 0}
                    >
                      Revisar y pedir
                    </Boton>
                  )}
                </div>
                )}
                {/* La salida abierta: decidir es una ayuda, no un peaje. */}
                {porDecidir.length > 0 && (
                  <button
                    onClick={() => ir("pedir")}
                    style={{ ...enlaceTexto, fontSize: 13, minHeight: 44, marginTop: 0 }}
                  >
                    Elegir después
                  </button>
                )}
                {/* En el celular, la comparación se asoma en la barra antes de
                    arreglar nada (mapa del viaje, W1, 2026-12-04): si otro
                    supermercado sale menos, se dice cuánto y se va a verlo. */}
                {/* «Siempre en el mismo» (Mis preferencias): aquí no se ofrece
                    otro supermercado; «Revisar y pedir» sigue comparando. */}
                {enListaCelular && porDecidir.length === 0 && misPrefs.donde?.modo !== "uno" && (() => {
                  // Quien recoge en tienda no paga envío: se compara en productos.
                  const conDistrito =
                    !!perfil.envio?.distrito && perfil.envio.distrito !== OTRO_DISTRITO && misPrefs.donde?.entrega !== "recojo";
                  const mejor = comparaciones
                    .filter((c) => convieneOtra(c.estado, conDistrito, perfil.pago?.tarjetas))
                    .map((c) => {
                      const e = c.estado as Extract<EstadoComparar, { tipo: "listo" }>;
                      return { id: c.id, ...cuentaConOtra(e.origen, e.destino, conDistrito, perfil.pago?.tarjetas) };
                    })
                    .filter((c) => c.diferencia > 0)
                    .sort((a, b) => b.diferencia - a.diferencia)[0];
                  if (!mejor) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => ir("pedir")}
                      style={{ ...enlaceTexto, fontSize: 13.5, minHeight: 36, marginTop: 6, textAlign: "left" }}
                    >
                      En {cadenaDe(mejor.id).nombre} te sale {soles(mejor.diferencia)} menos
                      {mejor.conEnvio ? ", con envío" : " en productos"} ›
                    </button>
                  );
                })()}
                {/* En la computadora, «Dónde te conviene» vive aquí al lado: no
                    hay paso aparte. Se compara cuando ya no queda nada por elegir. */}
                {alLado &&
                  (porDecidir.length > 0 ? (
                    <p style={{ ...lapiz, margin: "12px 0 0" }}>
                      {porDecidir.length === 1
                        ? "Elige el que falta y aquí te digo dónde te sale más barato."
                        : `Elige los ${porDecidir.length} que faltan y aquí te digo dónde te sale más barato.`}
                    </p>
                  ) : (
                    <div className="sc-conviene-lado">{conviene}</div>
                  ))}
              </>
            ) : undefined
          }
        />
      )}

      {/* En la computadora, la comparación son las boletas lado a lado, debajo
          de tu lista (Fiore, 2026-12-14). */}
      {ruta === "lista" && alLado && porDecidir.length === 0 && (
        <section id="boletas" style={{ scrollMarginTop: 16 }}>
          {columnasBoletas.length > 1 || boletasPrevias.current.length > 1 ? (
            boletas(true)
          ) : comparando > 0 ? (
            <p className="sc-pulso" style={{ ...lapiz, padding: "32px 0" }}>
              Armando las boletas de {comparando === 1 ? "otro supermercado" : `${comparando} supermercados`}…
            </p>
          ) : null}
        </section>
      )}

      {/* Paso 3. NO es un checkout: es el traspaso. Aquí se enseña qué cruza y
          qué no ANTES de saltar, porque descubrirlo del otro lado —en Wong, con
          la compra ya empezada— es donde se pierde la confianza. */}
      {ruta === "pedir" && (
        <Pantalla
          sentido={sentido}
          accion={botonCuenta}
          titulo="Revisar y pedir"
          onVolver={() => volverAtras(() => ir("lista"))}
          cuerpo={
            <>
              {conviene}
            </>
          }
          pie={
            entrega.url ? undefined : (
              <p style={{ ...lapiz, textAlign: "center" }}>
                Todavía no hay nada que llevar: dime cuánto llevas de algo en tu lista.
              </p>
            )
          }
        />
      )}

      {/* Ya no decimos "compraste": no compró nada aquí. Decimos dónde está su
          compra ahora y qué le falta hacer. El final del recorrido está en Wong,
          no en esta pantalla. */}
      {ruta === "entregado" && entregado && (
        <Pantalla
          sentido={sentido}
          accion={botonCuenta}
          titulo="Tu carrito"
          // Es el final del viaje, no un paso (PO, 2026-12-11): sin flecha, con
          // el logo y la barra. «Atrás» del celular sigue llevando a Mi lista.
          onInicio={irAlInicio}
          navegacion={<Navegacion cuantos={vivos.length || undefined} onIr={irA} />}
          cuerpo={
            <CarritoListo
              e={entregado}
              copiado={copiado}
              onCopiar={() => copiarTexto(entregado.url)}
              onLista={() => ir("lista")}
              onGastos={() => ir("casa")}
              guardada={listas.find((l) => l.desdeCompra === entregado.compra.ts)?.nombre}
              nombreSugerido={listas.find((x) => x.id === listaActualId)?.nombre}
              onGuardar={(nombre) => guardarCarrito(entregado.compra, nombre)}
              invitarCasa={
                invitoCasa && !casaMia
                  ? {
                      onCrear: () => {
                        casaDesdeCarrito.current = true;
                        setInvitoCasa(false);
                        setHojaInvitar(true);
                      },
                      onAhoraNo: () => setInvitoCasa(false),
                    }
                  : undefined
              }
            />
          }
        />
      )}

      {ruta === "casa" && (
        <Pantalla
          sentido={sentido}
          accion={botonCuenta}
          titulo={casa.nombre.trim() ? `Tus compras · ${casa.nombre}` : "Tus compras."}
          onInicio={irAlInicio}
          // Sin flecha: Compras es una pestaña de la barra, no un paso (2026-12-05).
          // «Atrás» del navegador sigue volviendo como antes.
          navegacion={
            <Navegacion
              activo="casa"
              cuantos={vivos.length || undefined}
              onIr={irA}
            />
          }
          cuerpo={
            <>
            {tiendaCasa.listaDeCasaDisponible && (
              <TarjetaCasa
                mia={casaMia}
                onAbrir={() => ir("listacasa")}
                onCrear={() => setHojaInvitar(true)}
              />
            )}
            {nPrefs === 0 && compras.length === 0 && !perfil.tienda ? (
              <ComprasEjemplo onArmar={() => irA("lista")} />
            ) : (
              <>
                {compras.length === 0 && <ComprasEjemplo onArmar={() => irA("lista")} />}
                {/* «Repetir» arriba (PO, 2026-12-04): volver cada semana empieza
                    por la última compra, no por los gastos. */}
                {compras[0] && (() => {
                  const c = compras[0];
                  return (
                    <div style={{ background: color.papel, border: `2px solid ${color.tinta}`, borderRadius: 18, padding: "14px 16px 16px", marginTop: 6 }}>
                      {/* «Carrito» hasta que la familia diga que le llegó (B-01). */}
                      <div style={{ ...lapiz, fontWeight: 700 }}>{comoSeLlama(cierres[String(c.ts)]) === "compra" ? "Tu última compra" : "Tu último carrito"}</div>
                      <button
                        type="button"
                        onClick={() => {
                          setVerCompra(c);
                          ir("boleta");
                        }}
                        style={{ all: "unset", display: "block", width: "100%", cursor: "pointer", margin: "4px 0 12px" }}
                      >
                        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                          <span style={{ fontSize: 19, fontWeight: 700, letterSpacing: "-0.025em", color: color.tinta }}>{cuando(c.ts)}</span>
                          <span style={{ ...plata, fontSize: 17 }}>{soles(c.total)}</span>
                        </span>
                        <span style={{ ...lapiz, display: "block", marginTop: 2 }}>
                          {c.lineas.length} {c.lineas.length === 1 ? "cosa" : "cosas"} · {c.tienda ?? "Wong"} · ver la boleta
                        </span>
                      </button>
                      <Boton variante="lleno" style={{ width: "100%" }} onClick={() => repetir(c)}>
                        {comoSeLlama(cierres[String(c.ts)]) === "compra" ? "Repetir esta compra" : "Repetir este carrito"}
                      </Boton>
                    </div>
                  );
                })()}

                {compras.length > 1 && (
                  <>
                    <Seccion>Anteriores</Seccion>
                    {/* La fila (ver la compra) y «Repetir» van lado a lado: un
                        botón dentro de otro es HTML inválido y un lector de
                        pantalla los anuncia como uno solo. */}
                    {compras.slice(1).map((c) => (
                      <div key={c.ts} style={{ display: "flex", alignItems: "center", gap: 10, borderBottom: `1px solid ${color.renglon}` }}>
                        <Fila
                          style={{ flex: 1, minWidth: 0, borderBottom: 0 }}
                          titulo={cuando(c.ts)}
                          nota={`${c.lineas.length} ${c.lineas.length === 1 ? "cosa" : "cosas"} · ${c.tienda ?? "Wong"}`}
                          derecha={<span style={{ ...plata, fontSize: 14 }}>{soles(c.total)}</span>}
                          onTocar={() => {
                            setVerCompra(c);
                            ir("boleta");
                          }}
                        />
                        <Boton variante="fantasma" chico onClick={() => repetir(c)}>
                          Repetir
                        </Boton>
                      </div>
                    ))}
                  </>
                )}

                {listas.length > 0 && (
                  <>
                    {/* Una lista guardada es una compra para repetir, no otra lista (W5). */}
                    <Seccion>Listas para repetir</Seccion>
                    {listas.map((l) => {
                      const activas = l.lineas.filter((x) => x.activa).length;
                      return (
                        <Fila
                          key={l.id}
                          titulo={l.nombre}
                          nota={`${activas} ${activas === 1 ? "cosa" : "cosas"}${
                            activas < l.lineas.length ? ` de ${l.lineas.length}` : ""
                          }`}
                          derecha={<span style={{ ...lapiz, fontSize: 18 }}>›</span>}
                          onTocar={() => {
                            setVerListaId(l.id);
                            setRenombrando(false);
                            ir("milista");
                          }}
                        />
                      );
                    })}
                  </>
                )}

                {compras.length > 0 && (
                  <>
                    <Seccion>Mis gastos</Seccion>
                    {/* «No la compré» no es un gasto (W4, 2026-12-04). */}
                    <Gastos compras={compras.filter((c) => cierres[String(c.ts)]?.llego !== "no-compre")} />
                  </>
                )}

                {perfil.tienda && (
                  <>
                    <Seccion>Dónde compras</Seccion>
                    <Fila
                      titulo={perfil.tienda.nombre}
                      nota={`${perfil.tienda.distrito ? perfil.tienda.distrito + " · " : ""}precios y productos de esta tienda`}
                      derecha={
                        <Boton onClick={abrirTienda}>Cambiar</Boton>
                      }
                    />
                  </>
                )}

                <Seccion>Lo que ya sé de tu casa</Seccion>
                <Fila
                  titulo="Mis preferencias"
                  nota={
                    estadoResumenPrefs === 0
                      ? "Cuéntame tus marcas, cómo comen en casa y qué te importa"
                      : `Me contaste ${estadoResumenPrefs} de 5`
                  }
                  derecha={<span style={{ ...lapiz, fontSize: 18 }}>›</span>}
                  onTocar={abrirPreferencias}
                />
                {/* Lo que elegiste, plegado en un renglón: la lista entera repetía
                    «lo elegiste así» y empujaba la cuenta (crítica, 2026-12-07). */}
                {nPrefs > 0 && (
                  <>
                    <Fila
                      titulo={`${nPrefs} ${nPrefs === 1 ? "producto que ya conozco" : "productos que ya conozco"}`}
                      nota="Los que elegiste: la próxima vez salen solos"
                      derecha={<span aria-hidden style={{ ...lapiz, fontSize: 18, display: "inline-block", transform: verConocidos ? "rotate(90deg)" : undefined }}>›</span>}
                      onTocar={() => setVerConocidos((v) => !v)}
                    />
                    {verConocidos &&
                      Object.entries(perfil.preferencias).map(([clave, pref]) => (
                        <Fila key={clave} titulo={fraseDe(clave, pref, nombreDelSku(compras, pref.skuElegido))} nota={motivoDe(pref)} />
                      ))}
                  </>
                )}

                {cuentaDisponible && (
                  <>
                    <Seccion>Tu cuenta</Seccion>
                    {sesion ? (
                      <Fila
                        titulo={sesion.correo ?? "Entraste con tu cuenta"}
                        nota="Tus listas y recetas se ven en todos tus aparatos"
                        derecha={
                          <Boton
                            variante="fantasma"
                            chico
                            onClick={() => {
                              void salir();
                              setAviso({ texto: "Saliste de tu cuenta. Tus listas siguen en este celular." });
                            }}
                          >
                            Salir
                          </Boton>
                        }
                      />
                    ) : (
                      <Fila
                        titulo="Tus listas y recetas en cualquier celular"
                        derecha={
                          <Boton variante="fantasma" chico onClick={() => setHojaCuenta(true)}>
                            Entrar
                          </Boton>
                        }
                      />
                    )}
                  </>
                )}

              </>
            )}
            </>
          }
        />
      )}

      {ruta === "listacasa" && casaMia && (
        <Pantalla
          sentido={sentido}
          accion={<CabeceraListaDeLaCasa mia={casaMia} onInvitar={() => setHojaInvitar(true)} />}
          titulo="Lista de la casa"
          onVolver={() => volverAtras(() => ir("casa"))}
          cuerpo={
            <CuerpoListaDeLaCasa
              mia={casaMia}
              sinRed={casaSinRed}
              onCambiar={cambiarCasa}
              onCambiarEnlace={async () => {
                const m = await tiendaCasa.cambiarClave(casaMia, claveNueva());
                if (!m) return setAviso({ texto: "No pude cambiar el enlace ahora. Inténtalo con conexión." });
                setCasaMia(m);
                setAviso({ texto: "Cambié el enlace: el anterior ya no sirve. Vuelve a invitar a los tuyos." });
                setHojaInvitar(true);
              }}
              onSalir={() => {
                const antes = casaMia;
                tiendaCasa.guardarMia(null);
                setCasaMia(null);
                ir("casa");
                setAviso({
                  texto: "Saliste de la Lista de la casa. Los demás la siguen viendo.",
                  recuperar: () => {
                    tiendaCasa.guardarMia(antes);
                    setCasaMia(antes);
                  },
                });
              }}
            />
          }
          pie={(() => {
            const faltan = porComprar(casaMia.copia);
            return (
              <Boton
                variante="lleno"
                disabled={faltan.length === 0}
                style={{ width: "100%" }}
                onClick={() => repetir({ lineas: faltan.map((x) => ({ nombre: x.nombre, cantidad: x.cantidad, unidad: x.unidad })) })}
              >
                {faltan.length === 0 ? "No falta nada" : `Armar el carrito con esto (${faltan.length})`}
              </Boton>
            );
          })()}
        />
      )}

      {ruta === "milista" && verLista && (
        <Pantalla
          sentido={sentido}
          accion={botonCuenta}
          titulo={verLista.nombre}
          onVolver={() => volverAtras(() => ir("casa"))}
          cuerpo={
            <>
              {renombrando ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const n = nombreLista.trim();
                    if (!n) return;
                    cambiarListas((ls) => ls.map((l) => (l.id === verLista.id ? { ...l, nombre: n } : l)));
                    setRenombrando(false);
                  }}
                  style={{ display: "flex", gap: 8, margin: "4px 0 12px" }}
                >
                  <input
                    id="renombrar-lista"
                    aria-label="Nombre de la lista"
                    value={nombreLista}
                    onChange={(e) => setNombreLista(e.target.value)}
                    maxLength={40}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      font: "inherit",
                      fontSize: 16,
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: `1.5px solid ${color.renglon}`,
                      background: color.papel,
                      color: color.tinta,
                    }}
                  />
                  <Boton variante="lleno" chico disabled={!nombreLista.trim()}>
                    Listo
                  </Boton>
                </form>
              ) : (
                <p style={{ ...lapiz, margin: "0 0 10px" }}>
                  Marca lo que llevas esta vez. Lo que desmarques queda así para la próxima.{" "}
                  <button
                    onClick={() => {
                      setNombreLista(verLista.nombre);
                      setRenombrando(true);
                    }}
                    style={{ ...enlaceTexto, fontSize: 12.5 }}
                  >
                    Renombrar
                  </button>
                </p>
              )}
              {verLista.lineas.map((x, i) => (
                <label
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "11px 2px",
                    borderBottom: `1px solid ${color.renglon}`,
                    cursor: "pointer",
                    opacity: x.activa ? 1 : 0.5,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={x.activa}
                    onChange={() =>
                      cambiarListas((ls) =>
                        ls.map((l) =>
                          l.id === verLista.id
                            ? { ...l, lineas: l.lineas.map((y, j) => (j === i ? { ...y, activa: !y.activa } : y)) }
                            : l
                        )
                      )
                    }
                    style={{ width: 20, height: 20, accentColor: color.pino, flex: "0 0 auto" }}
                  />
                  <span style={{ flex: 1, minWidth: 0, fontSize: 15, color: color.tinta }}>{x.nombre}</span>
                  <span style={{ ...lapiz, fontSize: 13, fontVariantNumeric: "tabular-nums" }}>
                    {x.cantidad != null ? `× ${formatearCantidad(x.cantidad, x.unidad ?? "un")}` : "sin cantidad"}
                  </span>
                </label>
              ))}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0 8px" }}>
                <Boton
                  chico
                  onClick={() => {
                    const url = enlaceDeLista(verLista, window.location.origin);
                    const texto = `Te paso mi lista «${verLista.nombre}» de Listaza: ${url}`;
                    if (navigator.share) void navigator.share({ title: verLista.nombre, text: texto }).catch(() => {});
                    else window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
                  }}
                >
                  Compartir por WhatsApp
                </Boton>
                <Boton
                  chico
                  onClick={async () => {
                    const url = enlaceDeLista(verLista, window.location.origin);
                    try {
                      await navigator.clipboard.writeText(url);
                      setAviso({ texto: "Copié el enlace. Ábrelo en otro celular o en la compu y la lista aparece allá." });
                    } catch {
                      setAviso({ texto: "No pude copiar el enlace. Usa «Compartir por WhatsApp»." });
                    }
                  }}
                >
                  Copiar enlace
                </Boton>
              </div>
              <button
                onClick={() => {
                  const borrada = verLista;
                  cambiarListas((ls) => ls.filter((l) => l.id !== borrada.id));
                  setAviso({
                    texto: `Borré «${borrada.nombre}». Tus compras siguen guardadas.`,
                    recuperar: () => cambiarListas((ls) => [borrada, ...ls]),
                  });
                  ir("casa");
                }}
                style={{ ...enlaceTexto, fontSize: 12.5, color: color.ladrillo, marginTop: 4 }}
              >
                Borrar esta lista
              </button>
            </>
          }
          pie={(() => {
            const activas = verLista.lineas.filter((x) => x.activa);
            return (
              <Boton
                variante="lleno"
                disabled={activas.length === 0}
                onClick={() => {
                  setListaActualId(verLista.id);
                  repetir({ lineas: activas });
                }}
                style={{ width: "100%" }}
              >
                {activas.length === 0
                  ? "Marca algo para llevar"
                  : `Poner ${activas.length} en mi lista`}
              </Boton>
            );
          })()}
        />
      )}

      {ruta === "boleta" && verCompra && (
        <Pantalla
          sentido={sentido}
          accion={botonCuenta}
          titulo={cuando(verCompra.ts)}
          onVolver={() => volverAtras(() => ir("casa"))}
          cuerpo={
            <>
              {/* Sin fotos: aquí ya no se está eligiendo, y la foto sirve para
                  decidir, no para archivar. Cada línea conserva su cuenta. */}
              {verCompra.lineas.map((l, i) => (
                <Fila
                  key={i}
                  titulo={l.nombre}
                  nota={<span style={{ fontVariantNumeric: "tabular-nums" }}>{l.cuenta}</span>}
                  derecha={<span style={{ ...plata, fontSize: 13.5 }}>{soles(l.monto)}</span>}
                />
              ))}
            </>
          }
          pie={
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={rotulo}>Total</span>
                <span style={{ ...plata, fontSize: 25, letterSpacing: "-0.02em" }}>
                  {soles(verCompra.total)}
                </span>
              </div>
              {cierres[String(verCompra.ts)]?.pagado != null && (
                <p style={{ ...lapiz, margin: "4px 0 0", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                  Dijiste que pagaste {soles(cierres[String(verCompra.ts)]!.pagado!)}
                </p>
              )}
              {/* Viendo la compra es justo cuando dan ganas de repetirla. */}
              <Boton variante="lleno" style={{ width: "100%", marginTop: 12 }} onClick={() => repetir(verCompra)}>
                {comoSeLlama(cierres[String(verCompra.ts)]) === "compra" ? "Repetir esta compra" : "Repetir este carrito"}
              </Boton>
            </>
          }
        />
      )}

      {/* El selector de archivo vive fuera de las rutas: lo dispara cualquier
          puerta y no debe desmontarse al navegar. */}
      <input
        ref={archivoRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void subirCaptura(f);
        }}
      />

      {/* --- superpuestos --- */}

      {leyendo && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 35,
            background: color.papel,
            display: "grid",
            placeItems: "center",
          }}
        >
          <PantallaCalma
            estado="esperando"
            titulo="Leyendo tu captura"
            texto="Sin prisa. Tu captura se queda aquí pase lo que pase."
          />
        </div>
      )}

      {dictando && (
        <HojaDictado
          libreta={libreta}
          onCerrar={() => setDictando(false)}
          onConfirmar={(nueva) => {
            const antes = libreta;
            const nuevas = nueva.lineas.length - antes.lineas.length;
            const sumadas = nueva.lineas.filter((l, i) => antes.lineas[i] && antes.lineas[i].texto !== l.texto).length;
            setLibreta(nueva);
            setDictando(false);
            setAviso({
              texto:
                [nuevas ? `agregué ${nuevas}` : "", sumadas ? `sumé ${sumadas}` : ""]
                  .filter(Boolean)
                  .join(" y ")
                  .replace(/^./, (c) => c.toUpperCase()) + " a tu lista.",
              recuperar: () => setLibreta(antes),
            });
          }}
        />
      )}

      {hojaGuardar && (
        <Hoja titulo="¿Cómo la llamamos?" sub="Para pedirla otra vez, igual o cambiándola." onCerrar={() => setHojaGuardar(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (nombreLista.trim()) guardarListaActual(nombreLista);
            }}
            style={{ display: "grid", gap: 12, paddingBottom: 8 }}
          >
            <input
              autoFocus
              aria-label="Nombre de la lista"
              value={nombreLista}
              onChange={(e) => setNombreLista(e.target.value)}
              placeholder="Compra semanal"
              maxLength={40}
              className="sc-campo"
              style={{ font: "inherit", fontSize: 17, padding: "13px 14px", borderRadius: 14, border: `2px solid ${color.tinta}`, background: color.blanco }}
            />
            <Boton variante="lleno" disabled={!nombreLista.trim()} style={{ width: "100%" }}>
              Guardar
            </Boton>
          </form>
        </Hoja>
      )}

      {hojasDeCasa}
      {hojaCuenta && (
        <HojaCuenta
          onCerrar={() => setHojaCuenta(false)}
          onEntrar={() => {
            setHojaCuenta(false);
            setAviso({ texto: "Listo, entraste. Tus listas ya están en tu cuenta." });
          }}
        />
      )}

      {hojaPago && (
        <HojaPago
          pago={perfil.pago}
          cadena={tuCadena}
          onPago={(t, otra) => actualizarPerfil((p) => responderPago(p, t, otra))}
          onCerrar={() => setHojaPago(false)}
        />
      )}

      {hojaTottus && tottus.tipo === "listo" && (
        <HojaTottus
          lineas={tottus.lineas}
          marcados={marcadosTottus}
          onMarcar={(sku) =>
            setMarcadosTottus((xs) => {
              const nuevos = xs.includes(sku) ? xs.filter((x) => x !== sku) : [...xs, sku];
              try {
                localStorage.setItem("sc-tottus-marcados", JSON.stringify(nuevos));
              } catch {
                // sin almacenamiento, la casilla vale mientras la hoja esté abierta
              }
              return nuevos;
            })
          }
          onCerrar={() => setHojaTottus(false)}
        />
      )}

      {hojaTienda && (
        <Hoja
          titulo="¿Dónde compras?"
          sub="Cada tienda tiene sus precios y sus productos. Con la tuya, ves los precios de hoy de tu tienda."
          onCerrar={() => {
            setHojaTienda(false);
          }}
        >
          {tiendas === null ? (
            <p style={lapiz}>Buscando las tiendas…</p>
          ) : tiendas.length === 0 ? (
            <p style={lapiz}>
              No pude traer la lista de tiendas. Puedes seguir sin elegir: los
              precios serán aproximados.
            </p>
          ) : (
<ListaTiendas tiendas={tiendas} elegidaId={perfil.tienda?.id} onElegir={tomarTienda} />
          )}
          <p style={{ ...lapiz, marginTop: 12 }}>
            No me conecto a tu cuenta ni veo tus datos. Es solo saber dónde compras.
          </p>
        </Hoja>
      )}

      {semanaAbierta && (
        <Semana
          onInicio={irAlInicio}
          lugar={pestanaSemana}
          onLugar={setPestanaSemana}
          conCuenta={!!sesion}
          hogar={misPrefs.hogar}
          onEntrar={cuentaDisponible ? () => setHojaCuenta(true) : undefined}
          onPasar={(lineas) => {
            // Cada producto entra como su propia línea, con la cantidad de la
            // cuenta: el supermercado decide el envase en Mi lista.
            setLibreta((l) =>
              lineas.reduce(
                (acc, x) => anotar(acc, x.texto, "menu", x.cantidad != null ? { cantidad: x.cantidad, unidad: x.unidad } : undefined),
                l
              )
            );
            setSemanaAbierta(false);
            setAviso({ texto: `${lineas.length} ${lineas.length === 1 ? "producto" : "productos"} de tu semana en la lista.` });
          }}
        />
      )}
      {semanaAbierta && <Navegacion fija activo={lugarSemana} cuantos={vivos.length || undefined} onIr={irA} />}

      {pantallaPrefs}

      {hojaMenus && (
        <Hoja
          titulo="Los menús de la semana"
          sub="Se anota como una línea más. Lo abro en ingredientes al comprar."
          onCerrar={() => setHojaMenus(false)}
        >
          {menus.map((m) => (
            <button
              key={m.numero}
              onClick={() => {
                anotarTexto(`menú ${m.numero}`, "menu");
                setHojaMenus(false);
              }}
              className="sc-boton"
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                padding: "12px 14px",
                marginBottom: 9,
                minHeight: 44,
                borderRadius: 15,
                border: `1px solid ${color.renglon}`,
                background: color.blanco,
                cursor: "pointer",
                font: "inherit",
              }}
            >
              <span style={{ display: "block", fontSize: 14.5, fontWeight: 500, color: color.tinta }}>
                {m.nombre}
              </span>
              <span style={{ ...lapiz, display: "block", fontSize: 11.5, marginTop: 2 }}>
                {m.platos.join(" · ")}
              </span>
            </button>
          ))}
          {menus.length === 0 && <p style={lapiz}>Todavía no hay menús guardados.</p>}
        </Hoja>
      )}

      {hoja?.tipo === "cantidad" && itemHoja && (
        <HojaCantidad
          ingrediente={itemHoja.ingrediente}
          producto={itemHoja.elegido}
          onResponder={(c) => responderCantidad(itemHoja.ingrediente, c)}
          onCerrar={cerrarHoja}
          paso={pasoCola}
          nota={propuestaDe(itemHoja)?.explicacion ?? (itemHoja.envasePedido ? `pediste ${itemHoja.envasePedido}` : undefined)}
          recomendada={propuestaDe(itemHoja)?.cantidad}
          tienda={tuCadena}
        />
      )}

      {hoja?.tipo === "opciones" && itemHoja && (
        <HojaOpciones
          ingrediente={nombreDeLinea(itemHoja.ingrediente)}
          yaEnLista={itemHoja.otroDe ? queYaEsta?.elegido : undefined}
          onSumarUno={
            queYaEsta && estadoDe(queYaEsta, subtotalDe(queYaEsta, perfil)) === "confirmado"
              ? () => {
                  const linea = itemHoja.lineaId;
                  moverCantidad(queYaEsta, 1);
                  cerrarHoja();
                  if (linea) setLibreta((lb) => quitar(lb, linea));
                }
              : undefined
          }
          // Desde «cambiar»: llevar este y además otro. Se anota otra vez lo
          // mismo y entra por el mismo camino que escribirlo a mano.
          onOtroMas={
            !itemHoja.porElegir && !itemHoja.otroDe && itemHoja.elegido?.encontrado
              ? () => {
                  cerrarHoja();
                  llevarOtro(itemHoja);
                }
              : undefined
          }
          opciones={opcionesHoja.map(conPrecioDeTienda)}
          notaDe={(o) => notaDeOpcion(o, misPrefs)}
          aviso={avisoHoja}
          elegidaSku={itemHoja.porElegir ? undefined : itemHoja.elegido?.sku}
          primeraVez={!!itemHoja.porElegir}
          agotado={
            !itemHoja.porElegir && itemHoja.elegido?.disponible === false
              ? { nombre: itemHoja.elegido.nombre ?? itemHoja.ingrediente, tienda: perfil.tienda?.nombre }
              : undefined
          }
          onElegir={(p) => corregir(itemHoja.ingrediente, p)}
          // Cantidad en el mismo paso (PO, 2026-12-05): si con ese producto no
          // sabríamos cuánto —al peso, sin costumbre, sin cantidad escrita—, el
          // peso se pide en esta misma hoja. Lo pedido que no calza sigue con
          // su propuesta en la lista («Llevar 800 g»), que explica el porqué.
          pideCantidad={(p) =>
            itemHoja.cantidadPedida == null &&
            cantidadDe({ ...itemHoja, elegido: p, porElegir: false, cantidadElegida: undefined }, perfil) == null
          }
          onElegirConCantidad={(p, c) => {
            const ing = itemHoja.ingrediente;
            corregir(ing, p);
            setItems((xs) => (xs ?? []).map((it) => (it.ingrediente === ing ? { ...it, cantidadElegida: c } : it)));
            actualizarPerfil((pf) => aprenderCantidad(pf, ing, c, p.unidadVenta));
          }}
          onCerrar={cerrarHoja}
          onNinguno={() => {
            const ing = itemHoja.ingrediente;
            cerrarHoja();
            setBorrador(`${ing} `);
            compRef.current?.focus();
            setAviso({ texto: `Escribe la marca junto a «${ing}» y lo busco así.` });
          }}
          paso={pasoCola}
        />
      )}

      {aviso && (
        <Aviso
          texto={aviso.texto}
          onDeshacer={
            aviso.recuperar
              ? () => {
                  aviso.recuperar!();
                  setAviso(null);
                }
              : aviso.deshacer
              ? () => {
                  setLibreta((l) => deshacerUltimoBloque(l, aviso.deshacer!));
                  setAviso(null);
                }
              : undefined
          }
        />
      )}
    </main>
  );
}

// --- texto -------------------------------------------------------------------
// El perfil es opinión derivada, y una opinión se escribe en frases de casa.
// Si esto pareciera una base de datos, la familia dejaría de sentirlo suyo.

// El nombre del producto que eligió, tal como lo vio en su compra. La clave es
// el texto guardado por dentro («arroz costeno 5 kg», sin tildes): mostrarla
// enseñaba cómo guardamos, no lo que la familia sabe (mapa del viaje, 2026-12-04).
function nombreDelSku(compras: CompraCerrada[], sku?: string): string | undefined {
  if (!sku) return undefined;
  for (const c of compras) for (const l of c.lineas) if (l.sku === sku && l.nombre) return l.nombre;
  return undefined;
}

function fraseDe(clave: string, pref: Preferencia, producto?: string): string {
  if (producto) {
    const conMarca = pref.marca && !producto.toLowerCase().includes(pref.marca.toLowerCase()) ? `${producto} ${pref.marca}` : producto;
    return pref.formato ? `${conMarca}, ${pref.formato}` : conMarca;
  }
  const limpia = quitarCantidadInicial(clave).trim() || clave;
  const cosa = limpia.charAt(0).toUpperCase() + limpia.slice(1);
  if (pref.marca && pref.formato) return `${cosa} es ${pref.marca}, ${pref.formato}`;
  if (pref.marca) return `${cosa} es ${pref.marca}`;
  if (pref.sensibilidadPrecio === "mas_barato") return `${cosa}, siempre lo más barato`;
  if (pref.cantidadHabitual != null)
    return `${cosa}, ${formatearCantidad(
      pref.cantidadHabitual,
      pref.unidadHabitual ?? "un"
    )} de siempre`;
  return cosa;
}

function motivoDe(pref: Preferencia): string {
  if (pref.vecesConfirmada >= 3) return `${pref.vecesConfirmada} compras seguidas`;
  if (pref.vecesConfirmada > 1) return `${pref.vecesConfirmada} veces seguidas`;
  return "lo elegiste así";
}

// El tiempo, en el idioma de la casa. Nunca una fecha dentro de su texto.
function cuando(ts: number): string {
  const dias = Math.floor((Date.now() - ts) / 86_400_000);
  if (dias <= 0) return "Hoy";
  if (dias === 1) return "Ayer";
  if (dias < 7) return `Hace ${dias} días`;
  if (dias < 14) return "La semana pasada";
  return `Hace ${Math.floor(dias / 7)} semanas`;
}

function hora(ts: number): string {
  return new Date(ts).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" });
}

// ¿El nombre del producto ya dice lo que pidió la familia? Si sí, «para leche»
// debajo de «Leche Gloria» es ruido; si no, es la señal de que pudimos fallar.
function nombreDice(nombre: string | undefined, pedido: string): boolean {
  if (!nombre) return true;
  const plano = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const n = plano(nombre);
  const palabras = plano(pedido)
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["kilo", "kilos", "para", "con", "del", "las", "los", "una", "uno"].includes(w));
  if (palabras.length === 0) return true;
  return palabras.some((w) => n.includes(w.replace(/s$/, "")));
}



const enlaceTexto: React.CSSProperties = {
  background: "none",
  border: "none",
  padding: 0,
  font: "inherit",
  color: color.tinta,
  textDecoration: "underline",
  cursor: "pointer",
};

// «Makro, Metro ni Flora y Fauna»: una lista de nombres dicha como se habla.
function listaConNi(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} ni ${xs[xs.length - 1]}`;
}

// Formas de empezar, en pequeño y debajo de la caja: la caja es la puerta
// principal, estas son atajos.
function Atajos({ atajos }: { atajos: { clave: string; texto: string; onClick: () => void }[] }) {
  return (
    <div
      className="sc-scroll"
      style={{ display: "flex", gap: 7, margin: "10px -22px 0", padding: "0 22px", overflowX: "auto" }}
    >
      {atajos.map((a) => (
        <button
          key={a.clave}
          type="button"
          onClick={a.onClick}
          className="sc-boton"
          style={{
            flex: "0 0 auto",
            whiteSpace: "nowrap",
            minHeight: 36,
            padding: "0 13px",
            borderRadius: 999,
            border: 0,
            background: color.papel2,
            color: color.tinta,
            fontFamily: fuente,
            fontSize: 13.5,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          {a.texto}
        </button>
      ))}
    </div>
  );
}

// La Lista de la casa en Compras: arriba de todo, porque es lo que se toca
// cada semana. Sin lista, una invitación a crearla; con lista, lo que falta.
function TarjetaCasa({ mia, onAbrir, onCrear }: { mia: MiListaDeCasa | null; onAbrir: () => void; onCrear: () => void }) {
  if (!mia)
    return (
      <div style={{ border: `2px solid ${color.tinta}`, borderRadius: 18, padding: "14px 16px", margin: "6px 0 18px", display: "grid", gap: 10 }}>
        <div>
          <p style={{ margin: 0, fontWeight: 800, fontSize: 16.5, color: color.tinta }}>Lista de la casa</p>
          <p style={{ ...lapiz, margin: "2px 0 0", fontSize: 13.5 }}>Que todos anoten lo que falta, cada uno desde su celular.</p>
        </div>
        <Boton onClick={onCrear} style={{ justifySelf: "start" }}>
          Crear la de mi casa
        </Boton>
      </div>
    );
  const faltan = porComprar(mia.copia).length;
  const quienes = mia.copia.personas.map((p) => (p.id === mia.yo.id ? "tú" : p.nombre)).filter(Boolean);
  return (
    <button
      onClick={onAbrir}
      style={{
        width: "100%",
        textAlign: "left",
        font: "inherit",
        cursor: "pointer",
        background: color.blanco,
        border: `2px solid ${color.tinta}`,
        borderRadius: 18,
        padding: "14px 16px",
        margin: "6px 0 18px",
        display: "flex",
        alignItems: "center",
        gap: 12,
        boxShadow: `0 4px 0 ${color.papaya}`,
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 16.5, color: color.tinta }}>Lista de la casa</span>
        <span style={{ ...lapiz, display: "block", fontSize: 13.5 }}>
          {faltan === 0 ? "No falta nada" : `${faltan} por comprar`}
          {quienes.length > 1 ? ` · ${quienes.join(", ")}` : " · invita a los tuyos"}
        </span>
      </span>
      <span aria-hidden style={{ fontSize: 22, color: color.tinta }}>›</span>
    </button>
  );
}
