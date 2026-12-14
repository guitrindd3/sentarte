import { anotarVisita, emailDaFicha } from "@/lib/carrinho-esquecido";
import { redis, redisAtivo } from "@/lib/redis";

export const dynamic = "force-dynamic";

/**
 * POST {ficha, slug}: a list member opened a chair's page ("Ainda pensando
 * nela?", lib/automacoes.ts). Anyone without a valid ficha is ignored.
 */
export async function POST(req: Request) {
  if (!redisAtivo()) return Response.json({ ok: false });
  let c: { ficha?: string; slug?: unknown };
  try {
    c = await req.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const email = emailDaFicha(c.ficha);
  const slug = typeof c.slug === "string" && /^[a-z0-9-]{1,80}$/.test(c.slug) ? c.slug : null;
  if (!email || !slug) return Response.json({ ok: false }, { status: 403 });
  try {
    const [naLista] = (await redis([["HEXISTS", "emails:lista", email]])) as number[];
    if (!Number(naLista)) return Response.json({ ok: false });
    await anotarVisita(email, slug);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("lista/visto", err);
    return Response.json({ ok: false }, { status: 500 });
  }
}
