"use client";

import { color } from "@/app/ui/sistema";

// El lápiz sobre la boleta (revisión de tendencias, 2026-12-05). Lo hecho a
// mano contra lo pulido de plantilla: en vez de un tachado de imprenta o una
// pastilla, un trazo que parece de lápiz. Son dos trazos dibujados una vez, no
// íconos, y no se animan.

// Un trazo que cruza el texto, con un poco de pulso.
export function Tachado({ activo = true, children }: { activo?: boolean; children: React.ReactNode }) {
  if (!activo) return <>{children}</>;
  return (
    <span style={{ position: "relative", display: "inline" }}>
      {children}
      <svg
        aria-hidden
        viewBox="0 0 200 16"
        preserveAspectRatio="none"
        style={{ position: "absolute", left: -2, right: -2, top: "50%", width: "calc(100% + 4px)", height: 10, transform: "translateY(-45%)", overflow: "visible", pointerEvents: "none" }}
      >
        <path
          d="M2 9 C 30 5, 62 12, 100 8 S 168 5, 198 10"
          fill="none"
          stroke={color.tinta}
          strokeWidth={1.8}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}

// Un círculo a mano alrededor de lo que conviene, como se marca una boleta.
// Se pasa un poco y no cierra perfecto: así se ve de persona.
export function Circulo({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ position: "relative", display: "inline-block", padding: "2px 8px" }}>
      {children}
      <svg
        aria-hidden
        viewBox="0 0 200 60"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: "-5px -6px -4px -7px", width: "calc(100% + 13px)", height: "calc(100% + 9px)", overflow: "visible", pointerEvents: "none" }}
      >
        <path
          d="M12 34 C 4 16, 46 3, 104 4 C 160 5, 198 14, 195 31 C 192 48, 148 57, 94 56 C 38 55, 3 46, 7 29 C 9 19, 26 11, 46 8"
          fill="none"
          stroke={color.papaya}
          strokeWidth={2}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}
