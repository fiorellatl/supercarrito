// Mis compras para quien recién empieza (revisión «Listaza por dentro»,
// 2026-12-05): en vez de una pantalla vacía, la boleta que va a aparecer aquí,
// tachada en lápiz para que no se confunda con una compra de verdad.

import Boton from "@/app/ui/Boton";
import { color, lapiz, soles } from "@/app/ui/sistema";

const RENGLONES: [string, number][] = [
  ["Leche Gloria 390 g × 6", 27.0],
  ["Pan francés × 10", 4.5],
  ["Papa amarilla 2 kg", 9.8],
  ["Huevos × 15", 9.5],
];

export default function ComprasEjemplo({ onArmar }: { onArmar: () => void }) {
  const total = RENGLONES.reduce((s, [, p]) => s + p, 0);
  return (
    <div style={{ marginTop: 10 }}>
      <div className="sc-boleta-lista sc-boleta-ejemplo" aria-hidden>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0 10px", borderBottom: `1.5px dashed ${color.renglon}` }}>
          <span style={{ fontWeight: 700, color: color.lapiz }}>Sábado</span>
          <span style={{ color: color.lapiz }}>Wong</span>
        </div>
        {RENGLONES.map(([n, p]) => (
          <div key={n} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "9px 0", borderBottom: `1.5px dashed ${color.renglon}` }}>
            <span>{n}</span>
            <span>{soles(p)}</span>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0 0", fontWeight: 700 }}>
          <span>Total</span>
          <span>{soles(total)}</span>
        </div>
      </div>
      <p style={{ fontSize: 19, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.3, color: color.tinta, margin: "18px 0 4px" }}>
        Aquí van tus compras y cuánto gastas al mes.
      </p>
      <p style={{ ...lapiz, margin: "0 0 16px" }}>Se anotan solas cada vez que pides en un supermercado.</p>
      <Boton variante="lleno" onClick={onArmar}>
        Armar mi primera lista
      </Boton>
    </div>
  );
}
