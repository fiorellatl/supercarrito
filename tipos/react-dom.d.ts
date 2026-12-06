// El proyecto no instala @types/react-dom: solo se usa flushSync (transiciones
// del navegador, app/ui/sistema.ts).
declare module "react-dom" {
  export function flushSync<R>(fn: () => R): R;
}
