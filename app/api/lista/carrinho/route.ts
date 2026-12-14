import { guardarCarrinho, emailDaFicha } from "@/lib/carrinho-esquecido";
import { carrinhoSeguro } from "@/lib/checkout-servidor";
import { redis, redisAtivo } from "@/lib/redis";

export const dynamic = "force-dynamic";

/**
 * POST {ficha, itens, cupom?}: a list member's browser mirrors its cart here
 * (lib/carrinho-esquecido.ts). Anyone without a valid ficha, or no longer on
 * the list, is ignored.
 */
export async function POST(req: Request) {
  if (!redisAtivo()) return Response.json({ ok: false });
  let c: { ficha?: string; itens?: unknown; cupom?: unknown };
  try {
    c = await req.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const email = emailDaFicha(c.ficha);
  if (!email) return Response.json({ ok: false }, { status: 403 });
  try {
    const [naLista] = (await redis([["HEXISTS", "emails:lista", email]])) as number[];
    if (!Number(naLista)) return Response.json({ ok: false });
    const itens = carrinhoSeguro(c.itens) ?? [];
    const cupom = typeof c.cupom === "string" && c.cupom.trim() ? c.cupom.trim().slice(0, 30) : undefined;
    await guardarCarrinho(email, itens, cupom);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("lista/carrinho", err);
    return Response.json({ ok: false }, { status: 500 });
  }
}
