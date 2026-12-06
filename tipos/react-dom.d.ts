// El proyecto no instala @types/react-dom: solo se usan flushSync (transiciones
// del navegador, app/ui/sistema.ts) y createPortal (hojas que se abren desde
// dentro de una tarjeta animada, app/ui/Revisar.tsx).
declare module "react-dom" {
  export function flushSync<R>(fn: () => R): R;
  export function createPortal(children: import("react").ReactNode, container: Element): import("react").ReactPortal;
}
