export type Fio = {
  nome: string;
  cor: string;
  /** Number on the thread maker's color chart. */
  codigo: string;
};

export type FamiliaDeCor = { nome: string; fios: Fio[] };

// The nautical rope only comes in these 36 colors (chart sent by the user,
// 2026-12-30: "só tem essas cores então não dá para inventar cores"), so they
// are the ONLY ones offered: no free color picker, on the site or in the admin.
// Tones were sampled from the chart's photos (black and white keep the values
// calibrated for the builder's base photo).
export const FAMILIAS: FamiliaDeCor[] = [
  {
    nome: "Neutros",
    fios: [
      { nome: "Preto", codigo: "8990", cor: "#1C1C1E" },
      { nome: "Branco", codigo: "8001", cor: "#F3F1EC" },
      { nome: "Creme", codigo: "1074", cor: "#ECE7CD" },
      { nome: "Porcelana", codigo: "7684", cor: "#E0CE9B" },
      { nome: "Pergaminho", codigo: "8333", cor: "#9297A3" },
      { nome: "Granizo", codigo: "8065", cor: "#707177" },
      { nome: "Alumínio", codigo: "8214", cor: "#616562" },
      { nome: "Aço", codigo: "8797", cor: "#313131" },
    ],
  },
  {
    nome: "Beges e marrons",
    fios: [
      { nome: "Amêndoa", codigo: "7679", cor: "#A08856" },
      { nome: "Castanha", codigo: "7625", cor: "#AB924E" },
      { nome: "Valência", codigo: "7831", cor: "#917553" },
      { nome: "Terracota", codigo: "7529", cor: "#BC7B50" },
      { nome: "Cobre", codigo: "7404", cor: "#90633E" },
      { nome: "Chocolate", codigo: "7382", cor: "#412B27" },
      { nome: "Raiz", codigo: "7393", cor: "#2E201F" },
      { nome: "Tabaco", codigo: "7311", cor: "#282020" },
    ],
  },
  {
    nome: "Amarelos e laranja",
    fios: [
      { nome: "Canário", codigo: "1289", cor: "#F1E44B" },
      { nome: "Gema", codigo: "1402", cor: "#DFAA02" },
      { nome: "Brasa", codigo: "4484", cor: "#D25A2B" },
    ],
  },
  {
    nome: "Vermelhos e rosas",
    fios: [
      { nome: "Vermelho-círculo", codigo: "3402", cor: "#A92222" },
      { nome: "Valentino", codigo: "3456", cor: "#7E3E42" },
      { nome: "Uva-passa", codigo: "3862", cor: "#3D1C2A" },
      { nome: "Pink", codigo: "6185", cor: "#B7294A" },
      { nome: "Tulipa", codigo: "6011", cor: "#FD6AAB" },
    ],
  },
  {
    nome: "Roxos",
    fios: [
      { nome: "Lilás", codigo: "6581", cor: "#7A68A0" },
      { nome: "Púrpura", codigo: "6290", cor: "#4B2976" },
    ],
  },
  {
    nome: "Azuis",
    fios: [
      { nome: "Royal", codigo: "2314", cor: "#2953B6" },
      { nome: "Azul-bic", codigo: "2829", cor: "#1E2567" },
      { nome: "Azul-marinho", codigo: "2856", cor: "#343446" },
    ],
  },
  {
    nome: "Verdes",
    fios: [
      { nome: "Verde-candy", codigo: "2676", cor: "#A2DFD8" },
      { nome: "Surf", codigo: "2995", cor: "#90ACA0" },
      { nome: "Verde-neon", codigo: "5247", cor: "#73B447" },
      { nome: "Bandeira", codigo: "5767", cor: "#2E803D" },
      { nome: "Esmeralda", codigo: "5363", cor: "#18544D" },
      { nome: "Militar", codigo: "5368", cor: "#373A26" },
      { nome: "Musgo", codigo: "5398", cor: "#242D2A" },
    ],
  },
];

/** Every thread color, flat. */
export const FIOS: Fio[] = FAMILIAS.flatMap((f) => f.fios);

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** The real thread closest to any "#rrggbb" (designs saved with the old, bigger palette). */
export function fioMaisProximo(cor: string): Fio {
  const [r, g, b] = rgb(cor);
  let melhor = FIOS[0];
  let menor = Infinity;
  for (const f of FIOS) {
    const [r2, g2, b2] = rgb(f.cor);
    const rm = (r + r2) / 2;
    // "redmean": a cheap distance close to how different two colors look
    const d = (2 + rm / 256) * (r - r2) ** 2 + 4 * (g - g2) ** 2 + (2 + (255 - rm) / 256) * (b - b2) ** 2;
    if (d < menor) {
      menor = d;
      melhor = f;
    }
  }
  return melhor;
}

/** Names of the palette used until 2026-12-30 — only to name the colors of chairs already made. */
const NOMES_ANTIGOS: Record<string, string> = {
  "#1c1c1e": "Preto",
  "#f3f1ec": "Branco",
  "#241c15": "Carvão",
  "#4a4d52": "Cinza-chumbo",
  "#8e9196": "Cinza",
  "#dadcd8": "Gelo",
  "#ede3d0": "Areia",
  "#d8c3a0": "Bege",
  "#c8102e": "Vermelho",
  "#9e1b32": "Vermelho-cereja",
  "#7a2e3a": "Vinho",
  "#5c1a2b": "Bordô",
  "#f2685a": "Coral",
  "#bd502e": "Terracota",
  "#f5a83c": "Laranja",
  "#e8641b": "Laranja-forte",
  "#f4b89a": "Pêssego",
  "#c99a2e": "Mostarda",
  "#f4c518": "Amarelo",
  "#f7e27a": "Amarelo-claro",
  "#009739": "Verde-bandeira",
  "#6fa83c": "Verde-folha",
  "#b5d334": "Verde-limão",
  "#6b6b2e": "Verde-oliva",
  "#3f5a36": "Verde-musgo",
  "#15564c": "Verde-marinho",
  "#6cc5b0": "Verde-água",
  "#bfe6d2": "Menta",
  "#2f6690": "Azul",
  "#1f4fb4": "Azul-royal",
  "#1b2a4a": "Azul-marinho",
  "#16222b": "Noite",
  "#7cb7e0": "Azul-celeste",
  "#bfddf2": "Azul-bebê",
  "#1fa7b5": "Turquesa",
  "#1e4e5c": "Petróleo",
  "#8b5fbf": "Roxo",
  "#4b2463": "Roxo-uva",
  "#c3a6dd": "Lilás",
  "#e85a97": "Rosa",
  "#e0218a": "Pink",
  "#f6c6d8": "Rosa-bebê",
  "#d8a0a0": "Rosê",
  "#a9835a": "Rattan",
  "#b7702f": "Caramelo",
  "#5a3a22": "Café",
  "#3b2417": "Chocolate",
};

/** Name of a thread color, today's or an old one. */
export const nomeDoFio = (cor: string): string | undefined =>
  FIOS.find((f) => f.cor.toLowerCase() === cor.toLowerCase())?.nome ?? NOMES_ANTIGOS[cor.toLowerCase()];
