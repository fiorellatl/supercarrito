import type { Metadata } from "next";
import Respuestas from "./Respuestas";

// Solo para la PO. La página existe para cualquiera, pero los datos no: los
// entrega la función ver_encuestas de Supabase, y solo a su cuenta.
export const metadata: Metadata = {
  title: { absolute: "Respuestas de la encuesta" },
  robots: { index: false, follow: false },
};

export default function Pagina() {
  return <Respuestas />;
}
