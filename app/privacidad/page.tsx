import type { Metadata } from "next";
import Link from "next/link";

// Política de privacidad (2026-12-03). La pide Google para mostrar «Listaza» en
// su pantalla de permiso, y en Perú aplica la Ley 29733 de Protección de Datos
// Personales. Dice en palabras de casa qué guardamos, dónde y cómo borrarlo.
// Si cambia lo que guardamos, se cambia aquí en el mismo PR.

export const metadata: Metadata = { title: "Privacidad" };

const ACTUALIZADA = "5 de diciembre de 2026";

const s = {
  main: { maxWidth: 680, margin: "0 auto", padding: "32px 22px 64px", color: "#141414", lineHeight: 1.6, fontSize: 16 },
  h1: { fontSize: 32, lineHeight: 1.15, margin: "8px 0 4px" },
  h2: { fontSize: 19, margin: "28px 0 6px" },
  nota: { color: "#4D6656", fontSize: 14 },
} as const;

export default function Privacidad() {
  return (
    <main style={s.main}>
      <Link href="/" style={{ color: "#141414" }}>
        ← Volver a Listaza
      </Link>
      <h1 style={s.h1}>Privacidad</h1>
      <p style={s.nota}>Actualizada el {ACTUALIZADA}.</p>

      <p>
        Listaza te ayuda a armar tu carrito del supermercado. Lo que anotas es tuyo: guardamos lo mínimo para que
        funcione y puedes borrarlo cuando quieras.
      </p>

      <h2 style={s.h2}>Sin cuenta</h2>
      <p>
        No necesitas cuenta. Tus listas, compras, recetas, preferencias, tu distrito y tu supermercado se guardan solo en tu
        celular (en el navegador). No los vemos. Si borras los datos del navegador, se borran.
      </p>

      <h2 style={s.h2}>Si entras con Google</h2>
      <p>
        Entrar es opcional y sirve para ver tus listas y recetas en otro celular o computadora. Guardamos tu correo,
        tus listas guardadas, tus recetas propias, tu semana planificada y lo que nos cuentas en «Mis preferencias». No guardamos tu contraseña ni tus
        contactos. Lo guardamos en Supabase (servidores en Estados Unidos) y solo tú puedes leerlo.
      </p>

      <h2 style={s.h2}>Cuántas personas llegan a cada paso</h2>
      <p>
        Para saber dónde se traba la gente, contamos los pasos del camino: abrir Listaza, anotar algo (y si lo
        escribiste, pegaste, dictaste o subiste una foto), decir dónde vives, ver precios, comparar, abrir el carrito en
        el supermercado, contarnos si llegó todo y volver otro día. Cada celular manda el nombre del paso y un número al
        azar que no dice quién eres. No mandamos tu nombre, tu dirección ni lo que compras, y no usamos cookies. Se
        guarda en Supabase.
      </p>
      <p>
        Cuando no encontramos algo que anotaste, guardamos esa palabra y el supermercado, para mejorar el buscador. Va
        sola: sin el número de tu celular, sin tu nombre y sin el resto de tu lista, así que no se puede saber quién la
        escribió.
      </p>
      <p>
        Si contestas la encuesta de prueba, guardamos tus respuestas tal como las escribes, sin tu nombre ni tu
        número. No pongas ahí datos personales.
      </p>

      <h2 style={s.h2}>La Lista de la casa</h2>
      <p>
        Lo que se anota en la Lista de la casa y los nombres que cada persona elige lo puede ver y cambiar cualquiera
        que tenga el enlace, como en un grupo de WhatsApp. No pongas ahí nada privado. Quien la creó puede cambiar
        el enlace para dejar fuera a quien tenía el anterior.
      </p>

      <h2 style={s.h2}>Qué mandamos a otros</h2>
      <ul>
        <li>
          <strong>Supermercados</strong> (Wong, Metro, Plaza Vea, Makro, Flora y Fauna, Tottus): lo que buscas y tu
          distrito o ubicación aproximada, para traer precios, stock y envío de tu tienda. Al abrir tu carrito, entras
          a su web y rigen sus propias reglas.
        </li>
        <li>
          <strong>OpenStreetMap (Photon)</strong>: la dirección que escribes, para encontrar tu distrito.
        </li>
        <li>
          <strong>Anthropic</strong>: la foto o captura que subes, para leer la lista. No la guardamos.
        </li>
        <li>
          <strong>Netlify</strong>: aloja la web y, como toda web, recibe tu dirección IP.
        </li>
      </ul>
      <p>No vendemos tus datos ni mostramos publicidad.</p>

      <h2 style={s.h2}>Borrar tus datos</h2>
      <p>
        Con cuenta: en Listaza, toca tu avatar → «Borrar mi cuenta». Se borran tu correo y todo lo guardado en la
        cuenta. Lo del celular se borra limpiando los datos del navegador. Puedes ejercer tus derechos de acceso,
        rectificación, cancelación y oposición (Ley 29733) desde ahí mismo.
      </p>

      <h2 style={s.h2}>Contacto</h2>
      <p>
        Para cualquier pregunta o pedido sobre tus datos, escríbenos a{" "}
        <a href="mailto:fiorellatl@gmail.com" style={{ color: "#141414" }}>
          fiorellatl@gmail.com
        </a>
        .
      </p>
    </main>
  );
}
