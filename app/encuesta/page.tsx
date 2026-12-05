import type { Metadata } from "next";
import Formulario from "./Formulario";

// Sin el nombre de la web en la pestaña ni en la vista previa de WhatsApp: la
// encuesta pregunta si lo recuerdan (lib/encuesta.ts).
export const metadata: Metadata = {
  title: { absolute: "Prueba una web para hacer tu compra" },
  description: "Arma tu compra de esta semana y cuéntame cómo te fue: 6 preguntas, 2 minutos.",
  openGraph: { title: "Prueba una web para hacer tu compra", description: "Arma tu compra de esta semana y cuéntame cómo te fue: 6 preguntas, 2 minutos." },
};

export default function Encuesta() {
  return <Formulario />;
}
