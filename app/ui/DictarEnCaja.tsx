"use client";

import { BotonMicrofono, Escucha, useDictado } from "@/app/ui/Microfono";
import { textoParaLaCaja } from "@/lib/voz";

// El micrófono para una caja de texto que ya se puede corregir (el inicio):
// lo dictado se escribe en la caja y la familia sigue como si lo hubiera
// tecleado. No hace falta otra vista previa: la caja ES la vista previa.
//
// Devuelve dos piezas para que quien lo use las ponga donde quepan: el botón
// (dentro de la caja) y el aviso de «Te escucho…» (debajo).
export function useDictarEnCaja(onTexto: (texto: string) => void, enfocar: () => void) {
  const voz = useDictado();
  const escuchando = voz.estado === "escuchando" || voz.estado === "procesando";
  const boton = (
    <BotonMicrofono
      escuchando={voz.estado === "escuchando"}
      etiqueta="Dictar tu lista"
      onClick={() => (escuchando ? voz.terminar() : voz.empezar((t) => onTexto(textoParaLaCaja(t))))}
    />
  );
  const aviso = (
    <Escucha
      estado={voz.estado}
      texto={voz.texto}
      mensaje={voz.mensaje}
      ejemplo="«Dos kilos de papa, leche y detergente»"
      onListo={voz.terminar}
      onCancelar={voz.cancelar}
      onOtraVez={() => voz.empezar((t) => onTexto(textoParaLaCaja(t)))}
      onEscribir={() => {
        voz.reiniciar();
        enfocar();
      }}
    />
  );
  return { boton, aviso };
}
