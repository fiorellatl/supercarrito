// Qué lector de fotos hay en este servidor (lib/extractor.ts). Aparte y sin
// dependencias para que los evals lo prueben sin cargar el SDK.

export type ProveedorExtractor = "claude" | "muestra" | "ninguno";

export function elegirProveedor(env: Record<string, string | undefined> = process.env): ProveedorExtractor {
  const pedido = (env.EXTRACTOR_PROVIDER ?? "").toLowerCase();
  if (pedido === "claude") return "claude";
  if (pedido === "muestra") return "muestra";
  if (env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN) return "claude";
  return env.NODE_ENV === "production" ? "ninguno" : "muestra";
}
