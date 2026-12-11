import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { metadataDaCadeira, PaginaCadeira, slugsDasCadeiras } from "@/components/pagina-cadeira";
import { tipoDaUrl } from "@/lib/offer";

// /cadeira/<slug>?tamanho=infantil|reclinavel (the Google Shopping variant links)
// is rewritten here (next.config.ts), so the pre-rendered HTML already shows
// that size and its price — Merchant Center compares it with the feed (2026-12-11).
export const revalidate = 600;

const TIPOS = ["infantil", "reclinavel"] as const;

export async function generateStaticParams() {
  return (await slugsDasCadeiras()).flatMap((slug) => TIPOS.map((tipo) => ({ slug, tipo })));
}

export async function generateMetadata({ params }: PageProps<"/cadeira/[slug]/tamanho/[tipo]">): Promise<Metadata> {
  const { slug, tipo } = await params;
  return metadataDaCadeira(slug, tipoDaUrl(tipo) ?? "normal");
}

export default async function CadeiraNoTamanhoPage({ params }: PageProps<"/cadeira/[slug]/tamanho/[tipo]">) {
  const { slug, tipo } = await params;
  const t = tipoDaUrl(tipo);
  if (!t || t === "normal") notFound();
  return <PaginaCadeira slug={slug} tipoInicial={t} />;
}
