"use client";

// Después de «Abrir mi carrito en Wong» (propuesta 2026-12-05, PO: «está muy
// vacío; le falta UX y personalidad para retener y resolver dudas»).
//
//   ┌ toldo ───────────────────────────┐
//   │ ✓  Tu carrito ya está en Wong     │  ← el check de la marca se dibuja
//   │    8 productos. Te falta elegir   │
//   │    el horario y pagar.            │
//   │ [ Ir a mi carrito en Wong ]       │  ← no vuelve a sumar nada
//   │ ¿Te falta algo? Vuelve a llenarlo │  ← el enlace que lo llena (no duplica)
//   │ [ Compartir carrito ][Guardar lista]│  ← PO 2026-12-10: «no hay opción para
//   │                                   │    guardar ni para compartir»
//   ├───────────────────────────────────┤
//   │ BOLETA (borde dentado)            │  ← lo que cruzó, con su cuenta
//   │ Wong Aurora        5 dic, 9:32    │
//   │ Leche Gloria  6 un × 4.20  25.20  │
//   │ …  Ver los 8                      │
//   │ Productos                 128.40  │
//   │   En Wong verás 135.10 − 6.70 de  │  ← solo si la tienda resta rebajas aparte
//   │   descuentos: es lo mismo.        │
//   │ Envío a Miraflores          9.90  │
//   │ Total aprox.              138.30  │
//   │ ▓ Frente a Metro ahorras   12.40 ▓│  ← solo si lo es, con la misma cuenta de Revisar
//   ├───────────────────────────────────┤
//   │ Se quedaron en tu lista (2)       │  ← solo si algo no cruzó
//   ├───────────────────────────────────┤
//   │ En Wong te falta  1 · 2 · 3       │  ← es una secuencia de verdad
//   ├───────────────────────────────────┤
//   │ [Lady Yapa] Cuando vuelvas…       │  ← lo que pasa la próxima vez
//   │ Diciembre  S/ 138.30 · Mis gastos │
//   └───────────────────────────────────┘
//
// Nada de lo de aquí es inventado: la boleta es la compra que se acaba de
// guardar (el hecho), el envío y el ahorro son los que se vieron en Revisar,
// y el total dice «aprox.» porque el que cobra es el supermercado.

import { useState } from "react";
import type { CompraCerrada } from "@/lib/perfil-store";
import { LadyYapa } from "@/app/ui/Elenco";
import Boton from "@/app/ui/Boton";
import Hoja from "@/app/ui/Hoja";
import { color, soles } from "@/app/ui/sistema";
import { enlaceDeCarrito } from "@/lib/compartir";

export type CarritoEntregado = {
  compra: CompraCerrada;
  cadena: string; // «Wong»
  tienda?: string; // «Wong Aurora»: la que hay que elegir allá para que cobren lo mismo
  url: string; // el enlace que llena el carrito
  carrito: string; // el carrito del supermercado, sin sumar nada
  quedaron: string[]; // lo que sigue en Mi lista, como lo escribió la familia
  envio?: { precio: number; distrito: string; gratis?: boolean };
  ahorro?: { frente: string; monto: number; comparados: number };
  tarjeta?: { tarjeta: string; ahorro: number };
  // Plaza Vea enseña el subtotal con precios de lista y resta las rebajas
  // aparte: 57.75 − 2.88 = 54.87. Los mismos soles que la boleta, otros números.
  comoLoMuestra?: { subtotal: number; descuentos: number };
  mes?: { nombre: string; total: number; compras: number };
};

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
function cuando(ts: number) {
  const d = new Date(ts);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${d.getDate()} ${MES[d.getMonth()]}, ${h % 12 || 12}:${m} ${h < 12 ? "a. m." : "p. m."}`;
}

const VISIBLES = 5;

// Lo que llega por WhatsApp: la misma boleta de la pantalla, con su cuenta
// (cantidad × precio), y el enlace que llena ESTE carrito en el supermercado
// de quien lo recibe. Es un carrito, no una compra: todavía nadie pagó.
export function textoParaCompartir(e: CarritoEntregado, origen?: string): string {
  const { compra } = e;
  const cobroEnvio = e.envio && !e.envio.gratis ? e.envio.precio : 0;
  const total = Math.round((compra.total + cobroEnvio) * 100) / 100;
  return [
    `Mi carrito de ${e.tienda ?? e.cadena} (${cuando(compra.ts)}):`,
    "",
    ...compra.lineas.map((l) => `• ${l.nombre}: ${l.cuenta} = ${soles(l.monto)}`),
    "",
    `Productos: ${soles(compra.total)}`,
    ...(e.envio ? [`Envío a ${e.envio.distrito}: ${e.envio.gratis ? "gratis" : soles(e.envio.precio)}`] : []),
    `Total aprox.: ${soles(total)}${e.envio ? "" : ", sin envío"} (el total final lo cobra ${e.cadena})`,
    "",
    `Para tener este mismo carrito en tu ${e.cadena}: ${e.url}`,
    ...(origen
      ? ["", `Lo armé con Listaza. Para ver en qué supermercado te sale mejor: ${enlaceDeCarrito(compra, `Carrito de ${e.cadena}`, origen)}`]
      : ["", "Lo armé con Listaza."]),
  ].join("\n");
}

function compartir(e: CarritoEntregado) {
  const texto = textoParaCompartir(e, window.location.origin);
  if (navigator.share) void navigator.share({ title: `Mi carrito de ${e.cadena}`, text: texto }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
}

export default function CarritoListo({
  e,
  onCopiar,
  copiado,
  onLista,
  onGastos,
  guardada,
  nombreSugerido,
  onGuardar,
  invitarCasa,
}: {
  e: CarritoEntregado;
  onCopiar: () => void;
  copiado: boolean;
  onLista: () => void;
  onGastos: () => void;
  guardada?: string; // el nombre, si este carrito ya se guardó como lista
  nombreSugerido?: string; // el de la lista de la que salió, si tenía
  onGuardar: (nombre: string) => void;
  // Solo después del primer carrito, una vez en la vida (auditoría D-02).
  invitarCasa?: { onCrear: () => void; onAhoraNo: () => void };
}) {
  const [todas, setTodas] = useState(false);
  const [nombrando, setNombrando] = useState(false);
  const [nombre, setNombre] = useState("");
  const { compra } = e;
  const n = compra.lineas.length;
  const lineas = todas ? compra.lineas : compra.lineas.slice(0, VISIBLES);
  const cobroEnvio = e.envio && !e.envio.gratis ? e.envio.precio : 0;
  const total = Math.round((compra.total + cobroEnvio) * 100) / 100;

  return (
    <div className="sc-listo">
      <section className="sc-listo-cabeza" aria-live="polite">
        <svg className="sc-listo-check" width="64" height="54" viewBox="0 0 40 34" aria-hidden>
          <path
            d="M6 18.5 L15 27.5 L34.5 6"
            fill="none"
            stroke="#E8412C"
            strokeWidth="9.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
          />
        </svg>
        <h1>Tu carrito ya está en {e.cadena}</h1>
        <p className="sc-listo-bajada">
          {n === 1 ? "1 producto" : `${n} productos`}. Te falta elegir el horario y pagar.
        </p>
        <div className="sc-listo-ir">
          <a href={e.carrito} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
            <Boton variante="lleno" style={{ width: "100%" }}>
              Ir a mi carrito en {e.cadena}
            </Boton>
          </a>
          {/* Si un producto no entró (o se borró), el mismo enlace lo vuelve a
              poner. Lo que ya está no se duplica: VTEX se queda con la cantidad
              mayor (lib/entrega.ts). */}
          <p>
            ¿Te falta algo allá?{" "}
            <a href={e.url} target="_blank" rel="noopener noreferrer">
              Vuelve a llenarlo
            </a>
            , lo que ya está no se repite. O{" "}
            <button type="button" onClick={onCopiar}>
              {copiado ? "enlace copiado" : "copia el enlace"}
            </button>
          </p>
        </div>
        {/* Compartir y guardar: secundarios al carrito, pero a la vista. */}
        <div className="sc-listo-acciones">
          <Boton variante="fantasma" onClick={() => compartir(e)}>
            Compartir carrito
          </Boton>
          <Boton
            variante="fantasma"
            aria-label={guardada ? `Guardado como lista «${guardada}». Cambiar el nombre` : undefined}
            onClick={() => {
              setNombre(guardada ?? nombreSugerido ?? "");
              setNombrando(true);
            }}
          >
            {guardada ? "✓ Lista guardada" : "Guardar lista"}
          </Boton>
        </div>
      </section>

      <section className="sc-listo-boleta" aria-label={`Lo que va en tu carrito de ${e.cadena}`}>
        <div className="sc-listo-bcab">
          <b>{e.tienda ?? e.cadena}</b>
          <span>{cuando(compra.ts)}</span>
        </div>
        <ul>
          {lineas.map((l, i) => (
            <li key={i}>
              <span>
                {l.nombre}
                <small>{l.cuenta}</small>
              </span>
              <b>{l.monto.toFixed(2)}</b>
            </li>
          ))}
        </ul>
        {n > VISIBLES && (
          <button type="button" className="sc-listo-mas" onClick={() => setTodas((t) => !t)}>
            {todas ? "Ver menos" : `Ver los ${n}`}
          </button>
        )}
        <div className="sc-listo-suma">
          <span>Productos</span>
          <b>{compra.total.toFixed(2)}</b>
          {e.comoLoMuestra && (
            <small className="sc-listo-como">
              En {e.cadena} verás {e.comoLoMuestra.subtotal.toFixed(2)} − {Math.abs(e.comoLoMuestra.descuentos).toFixed(2)} de
              descuentos: es lo mismo.
            </small>
          )}
          {e.envio && (
            <>
              <span>Envío a {e.envio.distrito}</span>
              <b>{e.envio.gratis ? "gratis" : e.envio.precio.toFixed(2)}</b>
            </>
          )}
          <span className="sc-listo-total">{e.envio ? "Total aprox." : "Total aprox., sin envío"}</span>
          <b className="sc-listo-total">{soles(total)}</b>
        </div>
        {e.ahorro && (
          <div className="sc-listo-ahorro">
            <span>
              Frente a {e.ahorro.frente} ahorras
              {e.ahorro.comparados < n ? <small>en los {e.ahorro.comparados} que tienen los dos</small> : null}
            </span>
            <b>{soles(e.ahorro.monto)}</b>
          </div>
        )}
        <p className="sc-listo-pie">El total final te lo cobra {e.cadena}.</p>
      </section>

      <div className="sc-listo-lado">
        {e.quedaron.length > 0 && (
          <section className="sc-listo-tarjeta">
            <h2>
              {e.quedaron.length === 1 ? "1 cosa se quedó en tu lista" : `${e.quedaron.length} cosas se quedaron en tu lista`}
            </h2>
            <p className="sc-listo-chico">{e.quedaron.slice(0, 4).join(" · ")}{e.quedaron.length > 4 ? ` y ${e.quedaron.length - 4} más` : ""}</p>
            <p className="sc-listo-chico">No entraron a este carrito. Quedan para la próxima o para otro supermercado.</p>
            <Boton variante="fantasma" onClick={onLista} style={{ justifySelf: "start" }}>
              Verlas en mi lista
            </Boton>
          </section>
        )}

        <section className="sc-listo-tarjeta">
          <h2>En {e.cadena} te falta</h2>
          <ol className="sc-listo-pasos">
            {/* Al entrar, la tienda junta este carrito con el que la cuenta ya
                tenía guardado (Fiore, 2026-12-10: limpiando lo viejo borró el
                queso de hoy). No podemos vaciar ni separar su carrito desde
                aquí: se avisa con las palabras de Fiore. */}
            <li>
              <span>Entra con tu cuenta.</span>
              <small className="sc-listo-ojo">
                Puede que haya otros productos guardados en tu carrito de {e.cadena}, agregados antes. Si no los
                borras, aparecerán junto a esta nueva lista.
              </small>
            </li>
            {e.tienda && (
              <li>
                <span>
                  Elige <b>{e.tienda}</b>: así te cobran estos precios.
                </span>
              </li>
            )}
            <li>
              <span>Escoge el horario y paga.</span>
              {e.tarjeta && (
                <small>
                  Con tu {e.tarjeta.tarjeta} te descuentan <span style={{ whiteSpace: "nowrap" }}>{soles(e.tarjeta.ahorro)}</span>.
                </small>
              )}
            </li>
          </ol>
        </section>

        <section className="sc-listo-yapa">
          <LadyYapa px={34} />
          <p>
            Cuando vuelvas te pregunto si llegó todo. En Compras vas a ver qué cambió de precio desde hoy.
          </p>
        </section>

        {invitarCasa && (
          <section className="sc-listo-casa" aria-label="Lista de la casa">
            <p>
              <b>¿En tu casa compran entre varios?</b>
              <span>Con la Lista de la casa cada uno anota desde su celular lo que falta, y la próxima vez lo traes de un toque.</span>
            </p>
            <div>
              <Boton variante="fantasma" onClick={invitarCasa.onCrear}>
                Armar la Lista de la casa
              </Boton>
              <button type="button" className="sc-listo-casa-no" onClick={invitarCasa.onAhoraNo}>
                Ahora no
              </button>
            </div>
          </section>
        )}

        {e.mes && (
          <button type="button" className="sc-listo-gastos" onClick={onGastos}>
            <span>
              <small>En {e.mes.nombre} armaste</small>
              <b>{soles(e.mes.total)}</b>
              <small>{e.mes.compras === 1 ? "1 compra" : `${e.mes.compras} compras`}</small>
            </span>
            <span className="sc-listo-ver">Ver mis gastos</span>
          </button>
        )}

        <Boton variante="suave" onClick={onLista} style={{ justifySelf: "center", color: color.tinta, textDecoration: "underline", textUnderlineOffset: 3 }}>
          Volver a mi lista
        </Boton>
      </div>

      {nombrando && (
        <Hoja
          titulo="¿Cómo la llamamos?"
          sub="Queda en Compras, para pedirla otra vez igual o cambiándola."
          onCerrar={() => setNombrando(false)}
        >
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              if (!nombre.trim()) return;
              onGuardar(nombre.trim());
              setNombrando(false);
            }}
            style={{ display: "grid", gap: 12, paddingBottom: 8 }}
          >
            <input
              autoFocus
              aria-label="Nombre de la lista"
              value={nombre}
              onChange={(ev) => setNombre(ev.target.value)}
              placeholder="Compra semanal"
              maxLength={40}
              className="sc-campo"
              style={{ font: "inherit", fontSize: 17, padding: "13px 14px", borderRadius: 14, border: `2px solid ${color.tinta}`, background: color.blanco }}
            />
            <Boton variante="lleno" disabled={!nombre.trim()} style={{ width: "100%" }}>
              {guardada ? "Cambiar el nombre" : "Guardar"}
            </Boton>
          </form>
        </Hoja>
      )}
    </div>
  );
}
