"use client";

import { color, fuente } from "@/app/ui/sistema";

// El sello dice CUÁNTO puede fiarse la familia de una línea. Nunca dice de
// dónde salió el dato: "Basado en tu compra anterior", no "del perfil".
//
// Cuatro tonos y ni uno más. Ladrillo aparece exactamente dos veces en toda la
// aplicación —agotado y error—; si empieza a aparecer en más sitios, algo se
// está convirtiendo en una alarma.

type Tono = "confirmado" | "sabido" | "pendiente" | "problema";

const tonos: Record<Tono, { fondo: string; texto: string }> = {
  confirmado: { fondo: "rgba(20,20,20,.07)", texto: color.pino },
  sabido: { fondo: "rgba(20,20,20,.05)", texto: color.tinta2 },
  pendiente: { fondo: "rgba(224,134,75,.12)", texto: "#8A5426" },
  problema: { fondo: "rgba(168,80,60,.10)", texto: color.ladrillo },
};

export default function Sello({ tono, children }: { tono: Tono; children: React.ReactNode }) {
  const t = tonos[tono];
  return (
    <span
      style={{
        fontFamily: fuente,
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.01em",
        padding: "3px 9px",
        borderRadius: 999,
        background: t.fondo,
        color: t.texto,
        // Un sello largo («pediste 3 kg; viene de 5 kg») baja de línea en vez
        // de meterse debajo del botón de la derecha.
        display: "inline-block",
        maxWidth: "100%",
        lineHeight: 1.35,
      }}
    >
      {children}
    </span>
  );
}
