// La foto del plato con su crédito debajo: autor y licencia siempre a la vista,
// como piden las licencias libres (Wikimedia Commons o Flickr).

import type { FotoPlato as Foto } from "@/lib/fotos-platos";
import { color } from "@/app/ui/sistema";

export function Miniatura({ foto, px }: { foto: Foto; px: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={foto.foto.replace("/platos/", "/platos/mini/")} alt="" width={px} height={px} loading="lazy" decoding="async" style={{ width: px, height: px, objectFit: "cover", borderRadius: 12, display: "block" }} />
  );
}

// El nombre del sitio de donde viene la foto, para el crédito.
const sitio = (pagina: string | null) => (pagina?.includes("flickr.com") ? "Flickr" : "Wikimedia Commons");

export default function FotoPlato({ foto, nombre }: { foto: Foto; nombre: string }) {
  return (
    <figure style={{ margin: "0 0 14px" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={foto.foto}
        alt={nombre}
        decoding="async"
        style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 16, display: "block", background: color.fondo }}
      />
      {foto.autor && foto.licencia && (
      <figcaption style={{ marginTop: 6, fontSize: 11.5, lineHeight: 1.35, color: color.lapiz }}>
        Foto: {foto.autor} ·{" "}
        {foto.licenciaUrl ? (
          <a href={foto.licenciaUrl} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>{foto.licencia}</a>
        ) : (
          foto.licencia
        )}{" "}
        ·{" "}
        {foto.pagina ? <a href={foto.pagina} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>{sitio(foto.pagina)}</a> : sitio(null)}
      </figcaption>
      )}
    </figure>
  );
}
