"use client";

// La entrada al producto. La primera pantalla que ve alguien que nunca ha oído
// hablar de SuperCarrito.
//
// Decisión de la PO (2026-08-02): el producto necesita una puerta con identidad.
// Revierte "ninguna pantalla aparece antes de la libreta", y se acepta porque el
// folio en blanco no explicaba nada a quien llega de cero.
//
// Tiene que contestar tres cosas en cinco segundos, y ni una más:
//   1. ¿Qué es esto?        → el nombre y una frase, sin jerga.
//   2. ¿Qué puedo hacer?    → las cuatro capacidades, dichas en voz alta.
//   3. ¿Cómo empiezo?       → un campo, un botón, y se acabó.
//
// Lo que NO tiene, a propósito: contraseña, correo, permisos, términos,
// carrusel, tour, ni un segundo paso. Pedir una cuenta antes de demostrar valor
// es cobrar antes de servir.
//
// 2026-08-03 — Segunda pasada, de experiencia. Lo que había contestaba las tres
// preguntas y aun así se leía como un formulario con una lista encima. Tres
// cosas cambiaron:
//
//   · **Se enseña el producto antes de pedir nada.** Una nota manuscrita se
//     convierte en un producto de Wong con su precio, delante de sus ojos, en
//     el momento en que la pantalla aparece. Es la promesa entera en dos
//     líneas, y no hay forma más corta de contarla que hacerla.
//   · **Entra en orden, no de golpe.** Cada bloque llega escalonado. La pantalla
//     se escribe sola, como se escribe una lista.
//   · **El nombre de la casa deja de ser un campo de registro.** Es la última
//     frase de una conversación, no el primer paso de un alta.

import { useEffect, useRef, useState } from "react";
import Boton from "@/app/ui/Boton";
import Logo, { Carrito, MarcaCarrito } from "@/app/ui/Logo";
import Papa from "@/app/ui/Papa";
import { DibujoPapaya } from "@/app/ui/Papaya";
import { Yuca } from "@/app/ui/Elenco";
import { color, fuente, lapiz, plata, soles } from "@/app/ui/sistema";

// Cuatro formas equivalentes de empezar. Ninguna va primera por ser mejor: van
// en el orden en que se le ocurren a una persona, y las cuatro terminan en el
// mismo sitio.
// Cards, no pasos (PO, 2026-11-27): son caminos paralelos. Cada una con un
// ejemplo real, porque se entiende antes viendo qué escribir. Informativas: en
// la bienvenida no hay lista todavía, así que no se tocan ni lo aparentan.
const CAPACIDADES = [
  { icono: "✎", texto: "Escríbelo como te salga", ejemplo: "«pan, leche, 2 kg de pollo»" },
  { icono: "⌘", texto: "Pega un WhatsApp", ejemplo: "«Mami compra huevos y…», tal cual" },
  { icono: "◫", texto: "Importa una compra", ejemplo: "foto de la boleta o captura del carrito" },
  { icono: "☰", texto: "Carga el menú de la semana", ejemplo: "«lunes: ají de gallina»" },
];

// La demostración. Es la aplicación de verdad, en pequeño: la frase de la
// familia se escribe sola, la flecha hace de verbo y los productos caen al
// carrito uno por uno, con su multiplicación y su total. Rota entre tres
// encargos típicos (pedido de la PO, 2026-11-26: «más personalidad»).
//
// Los productos y precios son de Wong real, consultados el 2026-11-26: una
// demostración con cifras inventadas es la primera mentira del producto.
const EJEMPLOS: { frase: string; productos: { n: string; c: string; m: number }[] }[] = [
  {
    frase: "mami compra 2 kg de pollo y leche",
    productos: [
      { n: "Pollo Entero Fresco x kg", c: "2 kg × S/ 11.90/kg", m: 23.8 },
      { n: "Leche Gloria Entera 400 g", c: "1 × S/ 4.50 c/u", m: 4.5 },
    ],
  },
  {
    frase: "papa 2 kg, aceite primor y huevos 🥚",
    productos: [
      { n: "Papa Negra Comcen 2 kg", c: "1 × S/ 11.00 c/u", m: 11 },
      { n: "Aceite Vegetal Primor 1.8 L", c: "1 × S/ 17.10 c/u", m: 17.1 },
      { n: "Huevos Pardos La Calera 14 un", c: "1 × S/ 18.20 c/u", m: 18.2 },
    ],
  },
  {
    frase: "medio kilo de cebolla pls",
    productos: [{ n: "Cebolla Blanca x kg", c: "0.5 kg × S/ 5.29/kg", m: 2.65 }],
  },
];

function Muestra() {
  const [n, setN] = useState(0);
  const [letras, setLetras] = useState(0);
  const quieto = useRef(false);
  const ej = EJEMPLOS[n];
  const escrita = letras >= ej.frase.length;

  useEffect(() => {
    quieto.current = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (quieto.current) setLetras(EJEMPLOS[0].frase.length);
  }, []);

  useEffect(() => {
    if (quieto.current) return;
    if (!escrita) {
      const t = setTimeout(() => setLetras((x) => x + 1), 38 + Math.random() * 40);
      return () => clearTimeout(t);
    }
    // Escrita: caen los productos y se queda a la vista un rato antes de
    // pasar al siguiente encargo.
    const t = setTimeout(() => {
      setN((x) => (x + 1) % EJEMPLOS.length);
      setLetras(0);
    }, 3600 + ej.productos.length * 260);
    return () => clearTimeout(t);
  }, [letras, escrita, ej.productos.length]);

  const total = ej.productos.reduce((a, p) => a + p.m, 0);

  // Cada producto que cae a la lista cae también al carrito: su número sube
  // y el carrito da un saltito, al compás de las tarjetas.
  const [caidos, setCaidos] = useState(0);
  useEffect(() => {
    setCaidos(0);
    if (!escrita) return;
    const ts = ej.productos.map((_, i) => setTimeout(() => setCaidos(i + 1), 120 + i * 260 + 320));
    return () => ts.forEach(clearTimeout);
  }, [escrita, n, ej.productos]);

  return (
    <div
      className="sc-entra"
      aria-label={`Ejemplo: «${ej.frase}» se convierte en ${ej.productos.length} productos de Wong`}
      style={{ animationDelay: "90ms", borderRadius: 20, background: color.papel2, padding: "16px 16px 14px", minHeight: 318 }}
    >
      <div style={{ fontSize: 17, fontWeight: 600, color: color.tinta, lineHeight: 1.35, minHeight: 46 }}>
        &ldquo;{ej.frase.slice(0, letras)}
        {!escrita && <span className="sc-cursor" aria-hidden />}
        {escrita && <>&rdquo;</>}
      </div>

      <div aria-hidden style={{ display: "flex", alignItems: "center", gap: 10, margin: "12px 0 12px" }}>
        <span style={{ height: 1, flex: 1, background: color.renglon }} />
<Carrito px={26} cuenta={caidos || undefined} />
        <span style={{ height: 1, flex: 1, background: color.renglon }} />
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        {escrita &&
          ej.productos.map((p, i) => (
            <div
              key={`${n}-${p.n}`}
              className="sc-cae-carrito"
              style={{
                animationDelay: `${120 + i * 260}ms`,
                display: "flex",
                alignItems: "baseline",
                gap: 10,
                background: color.blanco,
                borderRadius: 14,
                padding: "10px 12px",
              }}
            >
              <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, color: color.tinta, lineHeight: 1.3 }}>
                {p.n}
                <span style={{ ...lapiz, fontSize: 11, display: "block", marginTop: 1 }}>{p.c}</span>
              </span>
              <span style={{ ...plata, fontSize: 15, fontWeight: 800, flex: "0 0 auto" }}>{soles(p.m)}</span>
            </div>
          ))}
        {escrita && (
          <div
            className="sc-cae-carrito"
            style={{
              animationDelay: `${120 + ej.productos.length * 260}ms`,
              display: "flex",
              justifyContent: "space-between",
              padding: "2px 12px 0",
              fontSize: 13,
              fontWeight: 800,
              color: color.pino,
            }}
          >
            <span>Tu carrito de Wong</span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{soles(total)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// Con quién trabajamos (decisión de la PO, 2026-11-28: logos oficiales). Se
// muestran como referencia de dónde te dejamos el carrito, con la aclaración de
// que no somos parte de ninguna cadena. Vienen de la web de cada tienda; si una
// imagen no carga, queda el nombre en nuestra letra: nunca un hueco.
// `oscuro`: el logo que la cadena publica es claro (está hecho para su cabecera
// de color), así que sobre blanco no se ve. Va sobre fondo oscuro.
type Super = { nombre: string; logo: string; soloComparar?: boolean; oscuro?: boolean };
const SUPERS: Super[] = [
  { nombre: "Wong", logo: "https://wongio.vtexassets.com/assets/vtex/assets-builder/wongio.store-theme/7.0.474/svg/logo-cenco___99a985eecb92c4d6323d0fb548d6cfd4.svg", oscuro: true },
  { nombre: "Metro", logo: "https://metroio.vtexassets.com/assets/vtex/assets-builder/metroio.store-theme/13.0.300/svg/logo-metro___19ecf64e9f98f0564f96d3856f640d6c.svg" },
  { nombre: "Plaza Vea", logo: "https://plazavea.vteximg.com.br/arquivos/LogoPlazaVea.svg?v=638558150445000000", oscuro: true },
  { nombre: "Makro", logo: "https://plazavea.vteximg.com.br/arquivos/logo-makro-desktop.svg?v=638645396636530000" },
  { nombre: "Flora y Fauna", logo: "https://florayfauna.vtexassets.com/arquivos/logo.svg", oscuro: true },
  {
    nombre: "Tottus",
    logo: "https://images.falabella.com/v3/assets/blt422ac29cebae1d64/blt662e0623f1ca5f16/66bf846499b2ac306590ee62/tottus-standalone-logo.svg",
    soloComparar: true,
  },
];

function Letrero({ s }: { s: Super }) {
  const [sinLogo, setSinLogo] = useState(false);
  return (
    <li
      style={{
        borderRadius: 14,
        overflow: "hidden",
        background: s.oscuro ? color.noche : color.blanco,
        border: s.soloComparar ? `2px dashed ${color.lapiz2}` : `2px solid ${s.oscuro ? color.noche : color.renglon}`,
        minWidth: 0,
        display: "grid",
        gridTemplateRows: "auto 1fr auto",
      }}
    >
      <div
        aria-hidden
        style={{
          height: 7,
          background: s.soloComparar
            ? "transparent"
            : `repeating-linear-gradient(90deg, ${color.papaya} 0 10px, #fff 10px 20px)`,
        }}
      />
      <div style={{ height: 52, display: "grid", placeItems: "center", padding: "4px 10px" }}>
        {sinLogo ? (
          <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: "-0.02em", color: s.oscuro ? "#fff" : color.tinta, textAlign: "center", lineHeight: 1.1 }}>
            {s.nombre}
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={s.logo}
            alt={s.nombre}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setSinLogo(true)}
            style={{ maxWidth: "100%", maxHeight: 34, objectFit: "contain", display: "block" }}
          />
        )}
      </div>
      {s.soloComparar && (
        <div style={{ ...lapiz, fontSize: 11, textAlign: "center", padding: "0 6px 7px", lineHeight: 1.2 }}>solo para comparar</div>
      )}
    </li>
  );
}

const PASOS: { titulo: string; texto: string; dibujo: React.ReactNode }[] = [
  { titulo: "Anota como te salga", texto: "Escribe, pega el WhatsApp de la familia o sube la foto de tu boleta.", dibujo: <Papa px={64} momento="reposo" /> },
  { titulo: "Elige tu súper", texto: "Busco cada cosa en tu tienda, con los precios de hoy.", dibujo: <DibujoPapaya pepas={4} px={62} /> },
  { titulo: "La 1.ª vez eliges marcas", texto: "Después me acuerdo y ya no te pregunto.", dibujo: <Yuca px={66} /> },
  { titulo: "Pagas en el súper", texto: "Te dejo el carrito armado en su web. Solo te falta pagar.", dibujo: <MarcaCarrito px={58} id="paso" /> },
];

// Las tres puertas de la lista llegan aquí antes de que exista la casa: el
// texto se guarda tal cual y se anota en Mi lista cuando ya hay tienda.
export type Entrada = { tipo: "texto"; texto: string; pegada?: boolean } | { tipo: "foto"; archivo: File } | { tipo: "menu" };

export default function Bienvenida({ onEntrar }: { onEntrar: (entrada: Entrada) => void }) {
  const [lista, setLista] = useState("");
  const [pista, setPista] = useState("");
  const [pegada, setPegada] = useState(false);
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const archivoRef = useRef<HTMLInputElement>(null);

  // «Pegar WhatsApp» pega de verdad en la libreta. Si el navegador no deja
  // leer el portapapeles, deja la caja lista para pegar a mano.
  async function pegar() {
    let texto = "";
    try {
      texto = (await navigator.clipboard?.readText?.()) ?? "";
    } catch {
      texto = "";
    }
    if (texto.trim()) {
      setLista((l) => (l.trim() ? `${l.trimEnd()}\n${texto}` : texto));
      setPista("");
      setPegada(true);
    } else setPista("Mantén presionada la caja y elige «Pegar». Yo separo lo que es compra.");
    campoRef.current?.focus();
  }

  const atajo = (texto: string, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className="sc-boton"
      style={{
        flex: "0 0 auto",
        whiteSpace: "nowrap",
        minHeight: 38,
        padding: "0 14px",
        borderRadius: 999,
        border: 0,
        background: color.papel2,
        color: color.tinta,
        fontFamily: fuente,
        fontSize: 14,
        fontWeight: 700,
        cursor: "pointer",
      }}
    >
      {texto}
    </button>
  );

  return (
    <div className="sc-bienvenida sc-inicio" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      {/* El letrero: la pregunta va arriba, porque lo primero es tu lista. */}
      <div className="sc-bv-letrero" style={{ margin: "0 -22px" }}>
        <div
          className="sc-entra"
          style={{ background: color.papaya, color: "#fff", padding: "calc(20px + env(safe-area-inset-top, 0px)) 22px 18px" }}
        >
          <div className="sc-in-letrero">
            <Logo claro animado tamano="chico" />
            <h1
              style={{
                fontFamily: fuente,
                fontSize: "clamp(34px, 6vw, 60px)",
                fontWeight: 800,
                letterSpacing: "-0.045em",
                lineHeight: 1,
                margin: "20px 0 8px",
                textWrap: "balance",
              }}
            >
              ¿Qué falta en casa?
            </h1>
            <p style={{ fontSize: 16, lineHeight: 1.45, margin: 0, maxWidth: "36ch", opacity: 0.95 }}>
              Anótalo como te salga. Yo te armo el carrito del súper con los precios de tu tienda.
            </p>
          </div>
        </div>
        <div className="sc-toldo" aria-hidden />
      </div>

      <div className="sc-in-cuerpo" style={{ display: "grid", gap: 28, padding: "18px 0 calc(28px + var(--abajo))" }}>
        {/* 1. La libreta: lo principal de la pantalla. */}
        <form
          className="sc-entra sc-in-libreta"
          style={{ animationDelay: "90ms" }}
          onSubmit={(e) => {
            e.preventDefault();
            if (lista.trim()) onEntrar({ tipo: "texto", texto: lista, pegada });
          }}
        >
          <div
            style={{
              borderRadius: 22,
              border: `2px solid ${color.tinta}`,
              background: color.blanco,
              padding: 14,
              display: "grid",
              gap: 12,
            }}
          >
            <textarea
              ref={campoRef}
              aria-label="Lo que falta en casa"
              className="sc-campo"
              value={lista}
              onChange={(e) => setLista(e.target.value)}
              onPaste={() => setPegada(true)}
              placeholder={"pan, leche, 2 kg de papa,\naceite primor, huevos…"}
              rows={4}
              style={{
                width: "100%",
                resize: "none",
                border: 0,
                outline: "none",
                fontFamily: fuente,
                fontSize: 18,
                fontWeight: 600,
                lineHeight: 1.45,
                color: color.tinta,
                background: "transparent",
                boxSizing: "border-box",
              }}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {atajo("Pegar WhatsApp", () => void pegar())}
              {atajo("Foto o boleta", () => archivoRef.current?.click())}
              {atajo("Menú de la semana", () => onEntrar({ tipo: "menu" }))}
              <input
                ref={archivoRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const archivo = e.target.files?.[0];
                  if (archivo) onEntrar({ tipo: "foto", archivo });
                }}
              />
            </div>
            <Boton variante="lleno" type="submit" disabled={!lista.trim()} style={{ width: "100%" }}>
              Armar mi carrito
            </Boton>
          </div>
          {pista && <p style={{ ...lapiz, fontSize: 13, margin: "10px 0 0", color: color.tinta }}>{pista}</p>}
          <p style={{ ...lapiz, fontSize: 12.5, margin: "10px 0 0", textAlign: "center" }}>
            Sin cuenta ni correo. Tu lista se queda en tu celular.
          </p>
        </form>

        {/* 2. Dónde te lo dejo listo. */}
        <section className="sc-entra sc-in-supers" style={{ animationDelay: "180ms" }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em", color: color.tinta, margin: "0 0 10px" }}>
            Te dejo el carrito listo en
          </h2>
          <ul className="sc-in-logos" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            {SUPERS.map((s) => (
              <Letrero key={s.nombre} s={s} />
            ))}
          </ul>
          <p style={{ ...lapiz, fontSize: 12, margin: "8px 0 0" }}>
            No somos parte de estas cadenas. Sus logos y marcas son de sus dueños.
          </p>
        </section>

        {/* 3. Así funciona, en cards. */}
        <section className="sc-entra sc-in-pasos" style={{ animationDelay: "270ms" }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em", color: color.tinta, margin: "0 0 10px" }}>
            Así funciona
          </h2>
          <ol className="sc-in-cards" style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
            {PASOS.map((p, i) => (
              <li
                key={p.titulo}
                style={{ position: "relative", display: "grid", gap: 6, alignContent: "start", padding: "12px 12px 14px", borderRadius: 18, background: color.papel2, minWidth: 0 }}
              >
                <span
                  aria-hidden
                  style={{ position: "absolute", top: 10, left: 10, width: 24, height: 24, borderRadius: 999, background: color.tinta, color: "#fff", display: "grid", placeItems: "center", fontSize: 12.5, fontWeight: 800 }}
                >
                  {i + 1}
                </span>
                <div style={{ height: 70, display: "grid", placeItems: "center" }}>{p.dibujo}</div>
                <span style={{ fontSize: 15, fontWeight: 800, color: color.tinta, lineHeight: 1.2 }}>{p.titulo}</span>
                <span style={{ ...lapiz, fontSize: 13, lineHeight: 1.35 }}>{p.texto}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* 4. La demostración, para quien todavía duda. */}
        <section className="sc-entra sc-in-muestra" style={{ animationDelay: "360ms" }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.02em", color: color.tinta, margin: "0 0 10px" }}>
            Mira cómo queda
          </h2>
          <Muestra />
        </section>

        <p className="sc-in-firma" style={{ margin: 0, textAlign: "center", fontSize: 22, fontWeight: 800, letterSpacing: "-0.04em", color: color.papaya }}>
          Más papaya.
        </p>
      </div>
    </div>
  );
}
