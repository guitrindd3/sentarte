import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { emailDaFicha, lerCarrinho } from "@/lib/carrinho-esquecido";
import { redisAtivo } from "@/lib/redis";
import { Retomar } from "../../retomar/[ref]/retomar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Voltar ao carrinho",
  robots: { index: false, follow: false },
};

// The "carrinho esquecido" e-mail's button (lib/carrinho-esquecido.ts): puts
// the saved chairs back in this browser's cart. Without a saved cart (bought,
// emptied, or older than 7 days) it just opens the shop.
export default async function VoltarCarrinho({ params }: PageProps<"/voltar-carrinho/[ficha]">) {
  const { ficha } = await params;
  const email = redisAtivo() ? emailDaFicha(decodeURIComponent(ficha)) : null;
  const c = email ? await lerCarrinho(email) : null;
  if (!c?.itens.length) redirect("/");
  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <Retomar itens={c.itens} cupom={c.cupom} />
    </section>
  );
}
