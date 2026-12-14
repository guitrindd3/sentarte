import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import type { ItemGuardado } from "./clientes";
import { emailValido } from "./lista-email";
import { redis } from "./redis";

// "Carrinho esquecido" (user 2026-12-14). Only for people on the e-mail list
// (they consented to e-mails): their browser keeps a signed "ficha" (from the
// welcome-coupon signup, or from the `?l=` of a list e-mail's link, see
// components/ficha-lista.tsx), and while it has one the cart is mirrored here
// (POST /api/lista/carrinho, debounced). A cart left 20–72 h without an order
// gets ONE e-mail (lib/automacoes.ts) whose button, /voltar-carrinho/<ficha>,
// puts the same chairs back in the cart. Nobody else's cart is ever stored.

const K = {
  carrinho: (email: string) => `esquecido:${email}`,
  indice: "esquecidos",
};
const TTL_S = 7 * 24 * 3600;

const assinar = (email: string) => createHmac("sha256", `lista|${process.env.SESSION_SECRET ?? ""}`).update(email).digest("base64url").slice(0, 22);

/** "<e-mail in base64url>.<signature>": identifies a list member's browser. */
export function fichaDaLista(email: string) {
  return `${Buffer.from(email).toString("base64url")}.${assinar(email)}`;
}

export function emailDaFicha(ficha: unknown): string | null {
  if (typeof ficha !== "string" || ficha.length > 300) return null;
  const [b, t] = ficha.split(".");
  try {
    const email = emailValido(Buffer.from(b ?? "", "base64url").toString());
    if (!email || !t) return null;
    const x = Buffer.from(assinar(email));
    const y = Buffer.from(t);
    return x.length === y.length && timingSafeEqual(x, y) ? email : null;
  } catch {
    return null;
  }
}

export type CarrinhoGuardado = { em: number; itens: ItemGuardado[]; cupom?: string };

/** The browser's cart for this list member; an empty one is forgotten. A changed cart restarts the clock. */
export async function guardarCarrinho(email: string, itens: ItemGuardado[], cupom?: string) {
  if (!itens.length) {
    await redis([["DEL", K.carrinho(email)], ["ZREM", K.indice, email]]);
    return;
  }
  const [antes] = (await redis([["GET", K.carrinho(email)]])) as (string | null)[];
  let em = Date.now();
  try {
    const a = antes ? (JSON.parse(antes) as CarrinhoGuardado) : null;
    // same chairs as before (a page reload): keep the original time
    if (a && JSON.stringify(a.itens) === JSON.stringify(itens)) em = a.em;
  } catch {}
  const c: CarrinhoGuardado = { em, itens, cupom };
  await redis([
    ["SET", K.carrinho(email), JSON.stringify(c), "EX", TTL_S],
    ["ZADD", K.indice, em, email],
  ]);
}

export async function lerCarrinho(email: string): Promise<CarrinhoGuardado | null> {
  const [b] = (await redis([["GET", K.carrinho(email)]])) as (string | null)[];
  try {
    return b ? (JSON.parse(b) as CarrinhoGuardado) : null;
  } catch {
    return null;
  }
}

/** E-mails whose cart was last changed between `de` and `ate` (ms); old index entries are dropped. */
export async function carrinhosParados(de: number, ate: number) {
  const [emails] = (await redis([
    ["ZREMRANGEBYSCORE", K.indice, 0, Date.now() - TTL_S * 1000],
    ["ZRANGEBYSCORE", K.indice, de, ate],
  ]).then((r) => [r[1]])) as string[][];
  return emails ?? [];
}

export async function esquecerCarrinho(email: string) {
  await redis([["DEL", K.carrinho(email)], ["ZREM", K.indice, email]]);
}
