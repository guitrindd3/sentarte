import type { Metadata } from "next";
import { TIPOS_CADEIRA } from "./offer";

const SITE_NOME = "SentArte";

// Per-page metadata. openGraph is rebuilt in full here because Next merges
// metadata shallowly: a page's `openGraph` replaces the layout's whole
// object, so passing only `url` would drop siteName/locale/title.
export function pageMetadata({
  title,
  description,
  path,
  noindex,
  imagem,
}: {
  title: string;
  description?: string;
  path: string;
  noindex?: boolean;
  /** og:image for link previews (WhatsApp, Instagram); the layout's default otherwise. */
  imagem?: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} | ${SITE_NOME}`,
      description,
      url: path,
      siteName: SITE_NOME,
      locale: "pt_BR",
      type: "website",
      ...(imagem ? { images: [{ url: imagem }] } : {}),
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

// schema.org ItemList of chair Products (with the fixed chair price), so
// catalog pages can show up with price info in search results.
export function chairListJsonLd(
  modelos: { nome: string; descricao: string; imagemUrl?: string }[],
  { soPersonalizada = false }: { soPersonalizada?: boolean } = {}
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: modelos.map((m, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Product",
        name: `Cadeira de praia ${m.nome}`,
        description: m.descricao,
        ...(m.imagemUrl ? { image: m.imagemUrl } : {}),
        brand: { "@type": "Brand", name: SITE_NOME },
        offers: {
          "@type": "AggregateOffer",
          // infantil to reclinável 8 posições (every chair comes in the three sizes)
          lowPrice: (soPersonalizada ? TIPOS_CADEIRA.infantil.precoComNome : TIPOS_CADEIRA.infantil.preco).toFixed(2),
          highPrice: TIPOS_CADEIRA.reclinavel.precoComNome.toFixed(2),
          offerCount: soPersonalizada ? 3 : 6,
          priceCurrency: "BRL",
          availability: "https://schema.org/MadeToOrder",
        },
      },
    })),
  };
}
