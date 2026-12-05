import { notFound } from "next/navigation";
import Editor from "./Editor";

// /editar solo existe en tu computadora (`npm run dev`). En la web publicada no
// puede guardar (Netlify no conserva archivos) y nadie de fuera debe verla:
// ahí responde «página no encontrada». El servidor también la cierra
// (`app/api/data/route.ts`), no solo esta pantalla.
export const dynamic = "force-dynamic";

export default function Editar() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Editor />;
}
