import type { Metadata } from "next";
import { metadataDaCadeira, PaginaCadeira, slugsDasCadeiras } from "@/components/pagina-cadeira";

// One page per chair (2026-10-19). Pre-rendered and cached like the catalog
// pages: rebuilt every 10 min at most, and right away when the admin saves.
export const revalidate = 600;

export async function generateStaticParams() {
  return (await slugsDasCadeiras()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/cadeira/[slug]">): Promise<Metadata> {
  return metadataDaCadeira((await params).slug);
}

export default async function CadeiraPage({ params }: PageProps<"/cadeira/[slug]">) {
  return <PaginaCadeira slug={(await params).slug} />;
}
