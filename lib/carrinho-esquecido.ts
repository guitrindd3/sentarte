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

// --- "Ainda pensando nela?" (2026-12-14): product pages a list member keeps coming back to ---

export type Visto = { n: number; primeiro: number; ultimo: number };
const kVisto = (email: string) => `visto:${email}`;
const VISTO_S = 10 * 24 * 3600;

/** A list member opened /cadeira/<slug>: a new visit counts after 1 h; a week-old count starts over. */
export async function anotarVisita(email: string, slug: string) {
  const agora = Date.now();
  const [bruto] = (await redis([["HGET", kVisto(email), slug]])) as (string | null)[];
  let v: Visto = { n: 1, primeiro: agora, ultimo: agora };
  try {
    const a = bruto ? (JSON.parse(bruto) as Visto) : null;
    if (a && agora - a.primeiro < 7 * 86_400_000) v = agora - a.ultimo >= 3600_000 ? { ...a, n: a.n + 1, ultimo: agora } : a;
  } catch {}
  if (v.ultimo !== agora) return; // same visit (< 1 h): nothing changes
  await redis([
    ["HSET", kVisto(email), slug, JSON.stringify(v)],
    ["EXPIRE", kVisto(email), VISTO_S],
    ["ZADD", "vistos", agora, email],
  ]);
}

/** E-mails whose last product visit was between `de` and `ate` (ms), with each chair's count. */
export async function visitasParadas(de: number, ate: number) {
  const r = (await redis([
    ["ZREMRANGEBYSCORE", "vistos", 0, Date.now() - VISTO_S * 1000],
    ["ZRANGEBYSCORE", "vistos", de, ate],
  ])) as unknown[];
  const emails = (r[1] as string[]) ?? [];
  if (!emails.length) return [];
  const hashes = (await redis(emails.map((e) => ["HGETALL", kVisto(e)]))) as (string[] | Record<string, string> | null)[];
  return emails.map((email, i) => {
    const h = hashes[i];
    const pares: [string, string][] = Array.isArray(h) ? h.flatMap((x, k) => (k % 2 ? [] : [[x, h[k + 1]] as [string, string]])) : Object.entries(h ?? {});
    const vistos = pares.flatMap(([slug, j]) => {
      try {
        return [{ slug, ...(JSON.parse(j) as Visto) }];
      } catch {
        return [];
      }
    });
    return { email, vistos };
  });
}
