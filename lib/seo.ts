import type { Metadata } from "next";
import { TIPOS_CADEIRA } from "./offer";

const SITE_NOME = "SentArte";

// Link preview (WhatsApp, Instagram) of every page without its own picture: the
// homepage's opening photo + logo (user 2026-12-28). WhatsApp may crop it to the
// middle square, so chairs and name sit inside it. New picture = new file name,
// because WhatsApp keeps the old one by address.
export const IMAGEM_COMPARTILHAR = {
  url: "/photos/compartilhar.jpg",
  width: 1200,
  height: 630,
  alt: "Cadeiras de praia SentArte, trançadas à mão, numa varanda",
};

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
      images: [imagem ? { url: imagem } : IMAGEM_COMPARTILHAR],
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

// schema.org ItemList of chair Products (with the fixed chair price), so
// catalog pages can show up with price info in search results.
export function chairListJsonLd(
  modelos: { nome: string; descricao: string; imagemUrl?: string; inclui?: { reclinavel?: boolean } }[],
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
          lowPrice: TIPOS_CADEIRA[m.inclui?.reclinavel ? "reclinavel" : "infantil"][soPersonalizada ? "precoComNome" : "preco"].toFixed(2),
          highPrice: TIPOS_CADEIRA.reclinavel.precoComNome.toFixed(2),
          offerCount: (soPersonalizada ? 1 : 2) * (m.inclui?.reclinavel ? 1 : 3),
          priceCurrency: "BRL",
          availability: "https://schema.org/MadeToOrder",
        },
      },
    })),
  };
}
