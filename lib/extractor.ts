// Dispatcher de extractores. El resto del sistema importa SOLO de aquí y nunca
// sabe qué proveedor está activo — exactamente igual que lib/wong.ts hace con
// el catálogo.
//
//   EXTRACTOR_PROVIDER=muestra  -> ExtractorDeMuestra (sin red, sin costo)
//   EXTRACTOR_PROVIDER=claude   -> ExtractorClaude (modelo multimodal real)
//
// Sin preferencia explícita: el real si hay credencial. Sin credencial, la
// muestra solo en desarrollo: en la web publicada una foto NUNCA devuelve la
// lista de muestra (auditoría 2026-12-11, A-03: una foto con papa, leche, arroz
// y huevos devolvía tomate, plátano y palta). Ahí el lector dice que no está.

import { ExtractorClaude } from "@/lib/extractor-claude";
import { ExtractorDeMuestra } from "@/lib/extractor-muestra";
import type { ExtractorDeEvidencia } from "@/lib/evidencia";
import { elegirProveedor } from "@/lib/lector";

// null = no hay lector en este servidor: la ruta lo dice, no inventa.
export function extractorActivo(): ExtractorDeEvidencia | null {
  const p = elegirProveedor();
  return p === "claude" ? new ExtractorClaude() : p === "muestra" ? new ExtractorDeMuestra() : null;
}
