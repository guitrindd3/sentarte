import type { TextosSalvos } from "./textos-paginas";
import type { TramasDoPainel } from "./tramas-painel";
export type Modelo = {
  id: string;
  nome: string;
  descricao: string;
  corA: string;
  corB: string;
  imagemUrl?: string;
  /** Extra photos showing the same model in other color arrangements. */
  variantes?: string[];
  /**
   * More photos of the same product that are NOT a choice (other angles, or
   * other customers' names on a "personalizado"). Shown in the card's photo
   * gallery after `variantes`. Editable in /admin ("Mais fotos"); first added
   * 2026-09-29 by a one-off script from the user's local photo folders.
   */
  fotosExtras?: string[];
  /**
   * Collection page it shows on (2026-10-19, chairs published from the admin's
   * Monte a sua trama). The original ones are matched by name instead
   * (TIMES / BOHO_PADROES / DESENHO_TEMAS) — see lib/grupos.ts.
   */
  grupo?: "times" | "boho" | "desenhos" | "eventos";
  /** The Monte a sua trama design it was made from (chair-link query string). */
  trama?: string;
  /**
   * What the chair in the photo comes with (admin "O que vem nesta cadeira",
   * user 2026-11-03). Always included in the price on the site: `nome` = the
   * customer must type the name to weave (named price), `tasseis` = R$ 10 each,
   * `bracoMadeira` = wooden armrests. See precoDoModelo in lib/offer.ts.
   */
  inclui?: ModeloInclui;
  /**
   * When it was added (ISO date, 2026-11-23). Feeds the homepage "Novidades"
   * showcase. Older chairs were back-filled from the git history of
   * content/site-content.json; missing = an old chair.
   */
  criadoEm?: string;
};

export type ModeloInclui = {
  nome?: boolean;
  tasseis?: 1 | 2;
  /** Tassel color as shown to the customer, e.g. "vinho" (empty = like the photo). */
  tasselCor?: string;
  /** With one tassel: the side, as seen from the front. */
  tasselLado?: "esq" | "dir";
  bracoMadeira?: boolean;
  /**
   * The chair is only made as the reclinável 8 posições (user 2026-12-29, Sereia
   * arco-íris): no size choice, always at that size's price. See tiposDoModelo.
   */
  reclinavel?: boolean;
};

export type Categoria = {
  id: string;
  slug: string;
  titulo: string;
  resumo: string;
  intro: string;
  corA: string;
  corB: string;
  modelos: Modelo[];
};

/** A real customer's words (added by the admin — never invented). */
export type Depoimento = {
  id: string;
  nome: string;
  cidade?: string;
  texto: string;
  fotoUrl?: string;
  /** 1-5 stars (customer reviews sent from the site, or set by the admin). */
  estrelas?: number;
};

export type SiteContent = {
  site: {
    nome: string;
    descricao: string;
    whatsappNumero: string;
    instagramHandle: string;
    /** Google Business Profile link (reviews), editable in /admin "Textos e contato". */
    googleUrl: string;
    /** Pinterest profile link (user 2026-11-23), editable in /admin "Textos e contato"; empty = hidden. */
    pinterestUrl?: string;
  };
  hero: {
    titulo: string;
    subtitulo: string;
    tags: string[];
  };
  categorias: Categoria[];
  /** Shown on the homepage only when there is at least one. */
  depoimentos: Depoimento[];
  /** Page texts edited in /admin "Páginas" (only fields changed from the defaults in lib/textos-paginas.ts). */
  paginas: TextosSalvos;
  /** Admin "Traçados": shapes of Monte a sua trama taken out / brought back / drawn (lib/tramas-painel.ts). */
  tramas?: TramasDoPainel;
};

export const DEFAULT_CONTENT: SiteContent = {
  site: {
    nome: "SentArte",
    descricao:
      "Cadeiras de praia personalizadas, trançadas à mão em corda náutica e alumínio: de time, boho, com desenho ou com o seu nome. Enviamos para todo o Brasil.",
    whatsappNumero: "5527995201669",
    instagramHandle: "ateliesentarte",
    googleUrl: "https://share.google/bKZENAGHKnARnTU1y",
    pinterestUrl: "https://www.pinterest.com/ateliesentarte/",
  },
  hero: {
    titulo: "Ateliê SentArte",
    subtitulo:
      "Cadeiras de praia artesanais personalizadas, feitas para durar o verão inteiro — e os próximos.",
    tags: ["Feito à mão", "Corda náutica e alumínio", "Resistente à maresia"],
  },
  depoimentos: [],
  paginas: {},
  categorias: [
    {
      id: "cat-cadeiras",
      slug: "cadeiras",
      titulo: "Cadeiras de praia",
      resumo: "Personalizadas, de time ou em tramas exclusivas.",
      intro:
        "A peça que começou o SentArte. Estrutura em alumínio, assento e encosto trançados à mão em corda náutica, dobrável para caber no porta-malas e resistente para durar temporadas de sol e maresia.",
      corA: "#15564C",
      corB: "#EDE3D0",
      modelos: [
        {
          id: "mod-trama-lisa",
          nome: "Trama lisa",
          descricao: "Um fio, uma cor, acabamento limpo. A base de toda cadeira SentArte.",
          corA: "#15564C",
          corB: "#0E3E37",
        },
        {
          id: "mod-trama-mesclada",
          nome: "Trama mesclada",
          descricao: "Duas cores intercaladas fio a fio, para quem não abre mão de um contraste.",
          corA: "#BD502E",
          corB: "#EDE3D0",
        },
        {
          id: "mod-time-do-coracao",
          nome: "Time do coração",
          descricao: "Cores e brasão do seu time, trançados na estrutura — sem adesivo, sem estampa.",
          corA: "#16222B",
          corB: "#BD502E",
        },
        {
          id: "mod-frase-personalizada",
          nome: "Frase personalizada",
          descricao: "Um nome, uma data ou uma frase curta, trançada no encosto.",
          corA: "#A9835A",
          corB: "#241C15",
        },
      ],
    },
    {
      id: "cat-bolsas",
      slug: "bolsas",
      titulo: "Bolsas",
      resumo: "No mesmo trançado das cadeiras, para levar tudo pra praia.",
      intro:
        "Feitas com a mesma corda náutica das cadeiras, em tamanhos para o dia a dia ou para o dia de praia inteiro. Forro interno e alça reforçada para aguentar o peso da bolsa cheia.",
      corA: "#A9835A",
      corB: "#16222B",
      modelos: [
        {
          id: "mod-bolsa-dia-a-dia",
          nome: "Bolsa dia a dia",
          descricao: "Tamanho médio, alça de ombro, para o uso do dia a dia.",
          corA: "#A9835A",
          corB: "#EDE3D0",
        },
        {
          id: "mod-bolsa-de-praia",
          nome: "Bolsa de praia",
          descricao: "Grande, com espaço para canga, protetor e o que mais precisar levar.",
          corA: "#15564C",
          corB: "#BD502E",
        },
      ],
    },
    {
      id: "cat-espreguicadeiras",
      slug: "espreguicadeiras",
      titulo: "Espreguiçadeiras",
      resumo: "Para quem não abre mão do conforto.",
      intro:
        "Estrutura maior e reclinável, para quem quer passar a tarde inteira na praia ou na piscina sem sair do lugar. Mesma trama resistente à maresia, mesmo acabamento à mão.",
      corA: "#BD502E",
      corB: "#EDE3D0",
      modelos: [
        {
          id: "mod-espr-trama-lisa",
          nome: "Trama lisa",
          descricao: "Uma cor só, acabamento limpo, do jeito que combina com qualquer varanda.",
          corA: "#15564C",
          corB: "#0E3E37",
        },
        {
          id: "mod-espr-trama-mesclada",
          nome: "Trama mesclada",
          descricao: "Duas cores intercaladas, para dar mais presença à peça.",
          corA: "#BD502E",
          corB: "#EDE3D0",
        },
      ],
    },
  ],
};
