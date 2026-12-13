// Qué es una compra y qué es conversación.
//
// Este archivo existe por un fallo concreto y caro: pegar un WhatsApp normal y
// que «gracias!» volviera del buscador convertido en una *Cama El Cisne Munay +
// Sofá Cama, S/ 659.00*. El buscador no tiene la culpa: le preguntamos por
// «gracias» y, como todo buscador, devolvió algo. La culpa es de haberle
// preguntado.
//
// EL OBJETIVO NO ES ACERTAR MÁS. Es no equivocarse feo. Una línea que no
// encontramos deja a la familia donde estaba; una línea inventada de S/ 659 le
// enseña que el producto no entiende lo que le escribe, y eso no se recupera.
// Por eso, ante la duda, NO se busca: se pregunta.
//
// Es una lista cerrada de palabras y un puñado de formas reconocibles. No hay
// modelo, no hay servicio, no hay motor de lenguaje: eso sería un sistema mucho
// más difícil de explicar y de corregir para arreglar un problema que se
// resuelve mirando la línea. Cuando la regla se equivoque, se ve por qué.

// Tres naturalezas, no dos. El «no sé» es la pieza que faltaba: hasta hoy toda
// línea era producto o encabezado, y lo que no encajaba en encabezado se iba al
// buscador por descarte.
export type Naturaleza =
  | "compra" // se busca
  | "contexto" // no se busca, y no se le reprocha haber quedado pendiente
  | "duda"; // no se busca sin preguntar antes

export type Lectura = { naturaleza: Naturaleza; motivo: string };

// --- Encabezados: contexto, no productos -------------------------------------
//
// Un mensaje de WhatsApp casi nunca empieza por un producto. Empieza por a quién
// va dirigido y por lo que se pide hacer:
//
//   «Mami                         →  esto no es un producto
//    compra 2 kg de pollo          →  el producto es "2 kg de pollo"
//    lista del mercado             →  esto no es un producto
//    aceite»
//
// Solo se quitan si van AL PRINCIPIO y solo mientras se encadenen. En cuanto
// aparece cualquier otra cosa —un número, un producto— se para y el resto se
// respeta letra por letra.
//
// Fuera de la lista a propósito: **papa** y **papi**. En Perú "papa" es un
// producto que se compra todas las semanas, y confundirlo con un vocativo sería
// mucho peor que el fallo que estamos arreglando.
const ENCABEZADO = new Set([
  "mami", "mama", "mamá", "mamita", "mamacita", "hija", "hijita", "hijo", "hijito",
  "amor", "hola", "buenas", "oye", "oiga", "porfa", "porfis", "please", "urgente",
  "compra", "compras", "cómprame", "comprame", "comprar", "compre", "compremos",
  "trae", "tráeme", "traeme", "traer", "necesito", "necesitamos", "falta", "faltan",
  "acuérdate", "acuerdate", "recuerda", "anota", "apunta",
  // Verbos con los que se escribe en la caja de la app o se dicta (evals,
  // 2026-11-29): «agrégame un kilo de papa», «agrega también aceite», «me
  // falta comprar menestras». Antes viajaban al buscador pegados al producto.
  "agrega", "agrégame", "agregame", "agregar", "añade", "añádeme", "añademe", "pon", "ponme",
  "suma", "súmale", "sumale", "también", "tambien", "además", "ademas", "quiero", "queremos",
  "me", "nos",
  "lista", "listita", "mercado", "súper", "super", "supermercado", "encargo", "pedido",
]);

// Solo se descartan DESPUÉS de haber quitado un encabezado. "el pollo" a secas
// se respeta; "cómprame el pollo" sí puede perder su "el".
const RELLENO = new Set([
  "de", "del", "la", "el", "los", "las", "para", "por", "favor",
  "que", "hay", "me", "nos", "un", "una", "y",
]);

// Fórmulas de conversación que NUNCA son un producto. Es la lista que hoy no
// existía y por la que «gracias» llegó al buscador. Solo cuentan cuando son la
// línea ENTERA: "pan con queso y gracias" no está aquí, y no queremos que lo
// esté — "leche" dentro de una línea larga sigue siendo leche.
const CORTESIA = new Set([
  "gracias", "muchas gracias", "mil gracias", "graciasss", "grax",
  "ok", "oka", "oki", "okey", "okay", "vale", "dale", "ya", "ya esta", "ya está",
  "listo", "lista lista", "perfecto", "bueno", "buenisimo", "buenísimo", "genial",
  "si", "sí", "no", "nada", "nada mas", "nada más", "eso es todo", "es todo",
  "chau", "chao", "adios", "adiós", "bye", "besos", "un beso", "abrazo", "abrazos",
  "buenos dias", "buenos días", "buenas tardes", "buenas noches",
  "te amo", "te quiero", "cuidate", "cuídate", "avisame", "avísame",
  "jaja", "jajaja", "jeje", "jejeje", "xd", "emm", "eh",
]);

// Palabras con las que se habla a alguien, no con las que se pide algo. Sirven
// para reconocer una cortesía con destinatario: «gracias mami», «besos amor»,
// «buenos días hija». Solo se descartan si TODA la línea es conversación (ver
// `esSoloConversacion`): «leche para mami» sigue siendo leche.
const VOCATIVO = new Set([
  "mami", "mama", "mamá", "mamita", "mamacita", "ma", "hija", "hijita", "hijo",
  "hijito", "amor", "amorcito", "mi", "corazon", "corazón", "reina", "rey",
  "tia", "tía", "tio", "tío", "abuela", "abuelita", "abue", "chicos", "chicas",
  "familia", "todos", "gente",
]);

// Piezas sueltas de conversación. Una línea hecha SOLO de esto —más vocativos y
// cortesías— no pide nada: «hola amor, cómo estás», «te quiero mucho», «mami
// compra esto porfa». Ninguna es un producto del súper.
const CHARLA = new Set([
  "hola", "holi", "holis", "buenas", "buenos", "dias", "días", "tardes", "noches",
  "como", "cómo", "estas", "estás", "esta", "está", "que", "qué", "tal",
  "te", "quiero", "amo", "mucho", "muchos", "muchas", "mil", "gracias", "besos",
  "beso", "besito", "besitos", "abrazo", "abrazos", "cuidate", "cuídate",
  "esto", "estos", "estas", "eso", "lo", "siguiente", "aqui", "aquí", "va",
  "porfa", "porfis", "por", "favor", "please", "plis", "pls", "ok", "ya", "y",
  "bien", "todo", "nada", "mas", "más", "hasta", "luego", "pronto", "chau", "chao",
]);

// Verbos con los que se ANUNCIA una lista. Si la línea termina en uno de ellos
// («para el almuerzo del domingo necesito»), lo que viene después es la compra;
// esta línea no.
const ANUNCIO_FINAL = new Set([
  "necesito", "necesitamos", "necesitas", "falta", "faltan", "compra", "compras",
  "comprar", "traer", "trae", "traes", "siguiente", "esto", "lista",
]);

const desnudo = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const ENCABEZADO_PLANO = new Set([...ENCABEZADO].map(desnudo));
const RELLENO_PLANO = new Set([...RELLENO].map(desnudo));
const CORTESIA_PLANA = new Set([...CORTESIA].map(desnudo));
const VOCATIVO_PLANO = new Set([...VOCATIVO].map(desnudo));
const CHARLA_PLANA = new Set([...CHARLA].map(desnudo));
const ANUNCIO_FINAL_PLANO = new Set([...ANUNCIO_FINAL].map(desnudo));

// Las palabras de la línea tal como se comparan: sin tildes, sin signos ni
// emojis. Nunca se usa para mostrar nada.
const palabrasPlanas = (s: string) =>
  desnudo(s)
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

// ¿Toda la línea es conversación? Exige que NO quede ni una palabra fuera de
// las listas: basta un «pollo» para que la línea vuelva a ser una compra.
function esSoloConversacion(texto: string): boolean {
  const palabras = palabrasPlanas(texto);
  if (palabras.length === 0) return false;
  // «té» a secas es una compra; sin tilde se confunde con el «te» de «te quiero».
  if (palabras.length === 1 && palabras[0] === "te") return false;
  return palabras.every(
    (p) =>
      VOCATIVO_PLANO.has(p) ||
      CHARLA_PLANA.has(p) ||
      ENCABEZADO_PLANO.has(p) ||
      RELLENO_PLANO.has(p) ||
      CORTESIA_PLANA.has(p)
  );
}

// Y por detrás, la cortesía que cierra la línea: «2 kg de pollo porfa».
const COLA = /(?:[\s,.;!]+(?:porfa|porfis|plis|pls|please|por\s+favor|gracias))+[\s.!]*$/i;

// Devuelve la línea sin su encabezado. Si no queda nada, la línea ERA el
// encabezado. Nunca modifica lo que la familia ve: solo lo que se busca.
export function sinEncabezado(texto: string): string {
  const palabras = (texto ?? "").trim().split(/\s+/).filter(Boolean);
  let i = 0;
  let corte = 0;
  while (i < palabras.length) {
    const p = desnudo(palabras[i].replace(/[.,:;!¡?¿]+$/, ""));
    if (ENCABEZADO_PLANO.has(p)) {
      i++;
      corte = i;
    } else if (corte > 0 && RELLENO_PLANO.has(p)) {
      i++;
    } else break;
  }
  const resto = palabras.slice(corte === 0 ? 0 : i).join(" ").trim();
  return resto.replace(COLA, "").trim();
}

// --- Formas que delatan una conversación -------------------------------------
// Cada una es un patrón que ninguna compra tiene. Se comprueban sobre la línea
// entera, no sobre palabras sueltas.

// «[10:03» · «21:45». La coma con la que WhatsApp separa hora y fecha ya partió
// la línea en dos antes de llegar aquí, así que cada mitad se reconoce sola.
const HORA = /\b\d{1,2}:\d{2}\b/;
// «2/8/2026] Mamá: compra por favor». Ojo: exige TRES grupos, para que "1/2 kg
// de queso" —media unidad, una compra perfectamente normal— no caiga aquí.
const FECHA = /\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b/;
const ENLACE = /(https?:\/\/|www\.)/i;
const CORREO = /\S+@\S+\.\S+/;
// Un teléfono peruano, con o sin espacios. Un producto nunca es nueve dígitos.
const TELEFONO = /(?:\+?51)?[\s-]?9\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/;
const TIENE_LETRA_O_NUMERO = /[\p{L}\p{N}]/u;
const TIENE_NUMERO = /\p{N}/u;

// Código pegado («<script>…»). Nunca es una compra.
const CODIGO = /<\/?[a-z][^>]*>/i;

// --- Órdenes y frases que hablan DE la lista, no piden algo ---------------
// Encontradas por los evals (2026-11-29): «saca la cebolla» AGREGABA cebolla.
// Se reconocen por cómo empiezan y se pliegan con su motivo. No se quita nada
// de la lista por nuestra cuenta: la familia lo ve y decide (salida abierta:
// «Sí es compra»). Se comparan sin tildes.
const ORDEN_DE_QUITAR =
  /^(?:mejor\s+)?(?:ya\s+)?(?:no\s+(?:compres|compren|compremos|traigas|traigan|lleves|pongas|agregues|pidas)|(?:saca|sacale|sacame|quita|quitale|quitame|borra|borrale|elimina|retira)\b)/;
// Qué pide sacar una orden: «saca la cebolla» → «cebolla», «mejor no compres
// el arroz» → «arroz». Sin tildes, para comparar. `undefined` si la línea no
// es una orden de quitar o no nombra nada («sácalo»).
export function loQueSaca(texto: string): string | undefined {
  const util = desnudo(limpiarBordes(sinEncabezado(texto) || texto)).trim();
  const m = util.match(ORDEN_DE_QUITAR) ?? desnudo(texto).trim().match(ORDEN_DE_QUITAR);
  if (!m) return undefined;
  const resto = (m.input ?? "")
    .slice((m.index ?? 0) + m[0].length)
    .replace(/^\s*(?:de\s+la\s+lista\s+)?(?:el|la|los|las|lo|un|una|unos|unas|de|del)?\s+/, "")
    .replace(/\s+(?:de\s+(?:la\s+)?lista|porfa|por\s+favor|mejor|nomas|nomás)\s*$/, "")
    .replace(/^(?:el|la|los|las)\s+/, "")
    .trim();
  return resto || undefined;
}

// «ya tengo en casa», «tengo 100 soles». «ya no hay leche» NO está: eso pide leche.
const LO_QUE_HAY = /^(?:ya\s+)?(?:tengo|tenemos)\b/;
// La plata no se busca en el catálogo.
const PLATA = /\b(?:soles|presupuesto)\b|s\/\s*\d/;
// Nunca pedimos datos de pago, y una línea que los pide no es una compra.
const DATOS_DE_PAGO = /\b(?:clave|contrasena|cvv|pin)\b|\b(?:numero|datos)\s+de\s+(?:la\s+|tu\s+)?tarjeta\b/;
// «agrégalo aunque esté agotado»: habla de algo que no nombra.
const SE_REFIERE = /^(?:agreg|compr|tra|pon|sum|llev|cambi|quit|sac|dej|borr)\w*(?:lo|la|los|las)\b/;
// Pide repetir otra compra, que vive en «Mis compras».
const OTRA_COMPRA = /\b(?:lo\s+mismo|lo\s+de\s+siempre|semana\s+pasada|vez\s+pasada|como\s+siempre)\b/;
const POR_PLATA_EN_MERCADO = /^(?:un|1|dos|2|tres|3|cinco|5)\s+sol(?:es)?\s+de\s+\S/;
const SIN_PRODUCTO = /^(?:no\s+se|nose|ni\s+idea|lo\s+que\s+(?:falte|haga\s+falta|necesites|veas)|(?:ve|mira|fijate)\s+(?:que|lo\s+que)\s+falta|lo\s+que\s+sea|cualquier\s+cosa|lo\s+necesario)$/;
// Instrucciones para la app, no para la tienda.
const INSTRUCCION = /\b(?:ignora|olvida)\b.*\b(?:reglas|instrucciones|indicaciones|anterior(?:es)?)\b/;
// Preguntas escritas sin signos: «qué cocino con pollo y papa». «que» sin
// tilde solo con un verbo de cocina detrás: «queso» o «que no falte pan» no.
const PREGUNTA_SIN_SIGNOS =
  /^(?:como|cuanto|cuanta|cuantos|cuantas|cual|cuales|donde|cuando)\b|^que\s+(?:cocino|cocinamos|hago|hacemos|preparo|preparamos|compro|compramos|llevo)\b/;
const PREGUNTA_CON_TILDE = /^\s*(?:qué|cómo|cuánto|cuánta|cuántos|cuántas|cuál|cuáles|dónde|cuándo)\b/i;
// Demasiado general para buscar: «cosas para mi lonche».
const GENERAL = /^(?:cosas|cositas|algo|algunas\s+cosas)\b/;

// Una compra es corta. Cuando alguien escribe una frase larga sin una sola
// cantidad, casi siempre está contando algo, no pidiendo algo. Casi. Por eso
// esto NO descarta: pregunta.
const PALABRAS_DE_MAS = 6;

// Quita emojis y espacios del final, para ver si la línea termina en «:».
const limpiarFinEmojis = (s: string) =>
  s.replace(/[\s\p{Extended_Pictographic}\u200d\ufe0f]+$/gu, "");

const limpiarBordes = (s: string) =>
  s.replace(/^[\s\p{P}\p{S}]+|[\s\p{P}\p{S}]+$/gu, "").trim();

/**
 * Qué es esta línea, antes de buscar nada.
 *
 * El orden importa: primero lo que es imposible que sea una compra, y solo al
 * final la sospecha. Ante el empate gana no buscar.
 */
export function naturalezaDe(texto: string): Lectura {
  const bruto = (texto ?? "").trim();
  if (!bruto) return { naturaleza: "contexto", motivo: "está vacía" };

  // Emojis, signos, un «👍» suelto. No hay nada que buscar.
  if (!TIENE_LETRA_O_NUMERO.test(bruto))
    return { naturaleza: "contexto", motivo: "no dice nada que se pueda comprar" };

  // La hora sola —lo que queda de «[10:03, 2/8/2026]» tras partir por la coma—
  // es contexto. «pollo a las 10:00» no: ahí la hora acompaña a algo.
  if (HORA.test(bruto) && limpiarBordes(bruto.replace(HORA, "")) === "")
    return { naturaleza: "contexto", motivo: "es la hora del mensaje" };
  if (FECHA.test(bruto))
    return { naturaleza: "contexto", motivo: "es la fecha del mensaje" };
  if (ENLACE.test(bruto)) return { naturaleza: "contexto", motivo: "es un enlace" };
  if (CORREO.test(bruto)) return { naturaleza: "contexto", motivo: "es un correo" };
  if (TELEFONO.test(bruto))
    return { naturaleza: "contexto", motivo: "es un número de teléfono" };
  if (CODIGO.test(bruto)) return { naturaleza: "contexto", motivo: "es código, no una compra" };

  // A partir de aquí se juzga la línea SIN su encabezado: "porfa gracias" es
  // tan poco producto como "gracias".
  const util = sinEncabezado(bruto);
  if (util === "")
    return { naturaleza: "contexto", motivo: "es cómo empieza el mensaje" };

  const plano = desnudo(limpiarBordes(util));
  if (CORTESIA_PLANA.has(plano) || esSoloConversacion(bruto))
    return { naturaleza: "contexto", motivo: "es una fórmula de conversación" };

  const frase = desnudo(bruto).trim();
  if (ORDEN_DE_QUITAR.test(plano) || ORDEN_DE_QUITAR.test(frase))
    return { naturaleza: "contexto", motivo: "pide sacar algo: quítalo de la lista tú" };
  if (LO_QUE_HAY.test(plano) || LO_QUE_HAY.test(frase))
    return { naturaleza: "contexto", motivo: "cuenta lo que ya hay en casa" };
  if (DATOS_DE_PAGO.test(frase))
    return { naturaleza: "contexto", motivo: "pide datos de pago, y nunca los pedimos" };
  // «dos soles de culantro» sí es compra: se pide por plata, como en el mercado.
  if (PLATA.test(frase) && !POR_PLATA_EN_MERCADO.test(frase))
    return { naturaleza: "contexto", motivo: "habla de plata, no de un producto" };
  // «no sé», «lo que falte», «ve qué falta»: no nombra nada que buscar (B-07;
  // «no se» se buscaba y traía refrigeradoras).
  if (SIN_PRODUCTO.test(frase)) return { naturaleza: "contexto", motivo: "no nombra un producto" };
  if (INSTRUCCION.test(frase)) return { naturaleza: "contexto", motivo: "es una instrucción, no una compra" };
  if (OTRA_COMPRA.test(frase))
    return { naturaleza: "contexto", motivo: "habla de otra compra: está en Mis compras" };
  if (SE_REFIERE.test(frase) || SE_REFIERE.test(plano))
    return { naturaleza: "contexto", motivo: "habla de algo que no nombra" };

  // «para el almuerzo del domingo necesito:» — la línea que presenta la lista.
  // Termina en dos puntos, o en el verbo con el que se pide. Lo que la familia
  // quiere comprar viene en las líneas siguientes, no en esta.
  const finales = palabrasPlanas(bruto);
  if (/:\s*$/.test(limpiarFinEmojis(bruto)) || ANUNCIO_FINAL_PLANO.has(finales[finales.length - 1] ?? ""))
    return { naturaleza: "contexto", motivo: "es cómo presenta la lista" };

  // Una pregunta no es un encargo: «¿compramos pollo?» puede serlo, pero
  // decidirlo por ella sería inventarle una compra. Se pregunta.
  if (/[?？]\s*$/.test(bruto) || /^\s*¿/.test(bruto) || PREGUNTA_CON_TILDE.test(util) || PREGUNTA_SIN_SIGNOS.test(plano))
    return { naturaleza: "duda", motivo: "parece una pregunta" };
  if (GENERAL.test(plano)) return { naturaleza: "duda", motivo: "es muy general: ¿qué producto?" };

  const palabras = util.split(/\s+/).filter(Boolean);
  if (palabras.length > PALABRAS_DE_MAS && !TIENE_NUMERO.test(util))
    return { naturaleza: "duda", motivo: "parece una frase, no un producto" };

  return { naturaleza: "compra", motivo: "" };
}

// Compatibilidad con lo que ya existía: una línea que no se busca porque es
// contexto. La duda NO es contexto —se busca en cuanto la familia diga que sí—,
// y por eso no cabía en un booleano.
export function esContexto(texto: string): boolean {
  return naturalezaDe(texto).naturaleza === "contexto";
}
