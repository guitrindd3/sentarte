import { LuzesTitulo } from "@/components/natal";
import { AutoScrollRow } from "@/components/auto-scroll-row";
import { ModeloCard } from "@/components/modelo-card";
import type { Categoria, Modelo } from "@/lib/content-schema";
import { modelosDoGrupo } from "@/lib/grupos";
import { getTeamPairs } from "@/lib/team-models";
import { VaralAniversario } from "@/components/aniversario-site";

// Homepage showcase of every chair on the site — teams, boho patterns and
// desenhos (user 2026-10-02: "todas as cadeiras do site, não só a de time").
// One row that drifts by itself and loops, on phones and desktop alike.
export function TeamShowcase({
  categorias,
  whatsappNumero,
  titulo = "Nossas cadeiras",
  texto,
}: {
  categorias: Categoria[];
  whatsappNumero: string;
  titulo?: string;
  texto?: string;
}) {
  const cadeiras = categorias.find((c) => c.slug === "cadeiras");
  if (!cadeiras) return null;
  type Item = { base: Modelo; personalizado?: Modelo };
  const times: Item[] = getTeamPairs(categorias);
  const boho: Item[] = modelosDoGrupo(cadeiras, "boho").map((base) => ({ base }));
  const desenhos: Item[] = modelosDoGrupo(cadeiras, "desenhos").map((base) => ({ base }));
  // Mixed rotation (user 2026-10-02): 2 team, 2 desenho, 2 boho, repeat,
  // until every chair has shown — a shorter group starts over from its first
  // chair so the mix never turns into a long run of one kind.
  const grupos = [times, desenhos, boho].filter((g) => g.length > 0);
  const maior = Math.max(0, ...grupos.map((g) => g.length));
  const rodadas = Math.ceil(maior / 2);
  const itens: (Item & { chave: string })[] = [];
  for (let r = 0; r < rodadas; r++) {
    for (const g of grupos) {
      for (const k of [0, 1]) {
        const idx = r * 2 + k;
        // the longest group never wraps (each of its chairs shows once)
        if (g.length === maior && idx >= g.length) continue;
        if (g.length === 1 && k === 1) continue;
        const it = g[idx % g.length];
        itens.push({ ...it, chave: `${r}-${it.base.id}` });
      }
    }
  }
  if (itens.length === 0) return null;

  const cartao = ({ base, personalizado }: (typeof itens)[number]) => (
    <ModeloCard
      modelo={base}
      personalizado={personalizado}
      categoria={cadeiras.titulo}
      categoriaSlug={cadeiras.slug}
      whatsappNumero={whatsappNumero}
      fotoSizes="(min-width: 1024px) 260px, (min-width: 640px) 34vw, 76vw"
    />
  );

  return (
    <section className="relative border-t border-line py-12 md:py-16">
      {/* December: warm fairy lights edge to edge along the top */}
      <LuzesTitulo />
      <VaralAniversario />
      {/* Title and text spread across the column (user 2026-11-12: "mais distribuído"):
          side by side from md, stacked on phones. */}
      <div className="px-6 md:px-[2cm]">
        <div className="grid max-w-6xl gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-end md:gap-12">
          <h2 className="font-serif text-3xl font-medium tracking-tight text-ink md:text-4xl">{titulo}</h2>
          <p className="text-sm leading-relaxed text-ink-soft md:border-l md:border-line md:pl-8 md:text-base">
            {texto ?? "De time, boho ou com o seu desenho preferido — todas trançadas à mão, e qualquer uma pode levar um nome no encosto."}
          </p>
        </div>
      </div>
      {/* Full screen width (user 2026-10-05: chairs should slide in and out at the
          screen edges, not vanish at the content edge). The first card still lines
          up with the text column. Cards made smaller 2026-10-05 ("muito grande").
          2026-11-23 ("deixa as cadeiras rodando desde a margem"): title and row start
          at the same 2 cm margin as the Novidades showcase, not the centred column. */}
      <AutoScrollRow
        copiaNoNavegador
        className="mt-8 flex gap-4 overflow-x-auto px-6 pb-2 [scrollbar-width:none] md:gap-6 md:px-[2cm] [&::-webkit-scrollbar]:hidden [&>*]:flex [&>*>*]:w-full [&>*]:w-[calc((100vw-3rem)*0.76)] [&>*]:shrink-0 sm:[&>*]:w-[calc((100vw-3rem)*0.34)] lg:[&>*]:w-[calc((min(100vw,72rem)-3rem)*0.235)]"
      >
        {/* The second copy for the seamless loop is added by AutoScrollRow in
              the browser (speed pass 2026-10-31: 35 full cards twice made the
              homepage HTML ~765 KB). */}
        {itens.map((it) => (
          <div key={it.chave}>{cartao(it)}</div>
        ))}
      </AutoScrollRow>
    </section>
  );
}
