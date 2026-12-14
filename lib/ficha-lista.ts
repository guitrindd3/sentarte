// Browser side of the "carrinho esquecido" (lib/carrinho-esquecido.ts): the
// list member's signed ficha in localStorage. Only set for people who joined
// the e-mail list (welcome coupon) or opened a list e-mail's link (`?l=`).
export const CHAVE_FICHA = "sentarte-lista";
export const fichaValida = (f: unknown): f is string => typeof f === "string" && /^[A-Za-z0-9_-]{4,240}\.[A-Za-z0-9_-]{22}$/.test(f);

export function lerFicha(): string | null {
  try {
    const f = window.localStorage.getItem(CHAVE_FICHA);
    return fichaValida(f) ? f : null;
  } catch {
    return null;
  }
}

export function guardarFicha(f: unknown) {
  if (!fichaValida(f)) return;
  try {
    window.localStorage.setItem(CHAVE_FICHA, f);
  } catch {}
}
