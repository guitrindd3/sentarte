import { CoverLinkCard, VIDEO_MONTE_SUA_CADEIRA } from "@/components/cover-link-card";
import { BOHO_NOME } from "@/lib/boho-model";
import { DESENHO_NOME } from "@/lib/desenho-model";
import { TIME_DO_CORACAO_NOME } from "@/lib/team-models";
import type { Categoria } from "@/lib/content-schema";
import { EnfeiteDoCartao, FlocosDourados, LuzesTitulo, SubtituloEscolhaNatal } from "@/components/natal";
import { ConfeteCaindo, EnfeiteAnoNovoCartao, FogosDoCartao, GuirlandaDeEstrelas, SubtituloEscolhaAnoNovo } from "@/components/ano-novo";
import { ConfeteAniversario, EnfeiteAniversarioCartao, SubtituloEscolhaAniversario, VaralAniversario } from "@/components/aniversario-site";

// The homepage's entry points into the catalog. Since bags and lounge chairs
// were taken off the site (2026-09-29) there is only one category, so this
// shows its collections instead — reusing each collection's cover model
// (the same ones the category grid shows via CoverLinkCard).
const COLECOES = [
  { nome: TIME_DO_CORACAO_NOME, href: "/times", linkLabel: "Ver os times" },
  { nome: BOHO_NOME, href: "/boho", linkLabel: "Ver as estampas" },
  { nome: DESENHO_NOME, href: "/desenhos", linkLabel: "Ver os desenhos" },
  { nome: "Monte a sua trama", href: "/personalizar", linkLabel: "Montar a minha" },
];

export function CategoryBento({ categorias, titulo = "Escolha a sua cadeira" }: { categorias: Categoria[]; titulo?: string }) {
  const cadeiras = categorias.find((c) => c.slug === "cadeiras");
  if (!cadeiras) return null;

  const cards = COLECOES.flatMap((colecao) => {
    const modelo = cadeiras.modelos.find((m) => m.nome === colecao.nome);
    return modelo ? [{ ...colecao, modelo }] : [];
  });
  if (cards.length === 0) return null;

  return (
    <section className="relative">
      {/* December: warm lights on top, gold sparkles drifting, an ornament on each card */}
      <LuzesTitulo />
      <FlocosDourados />
      {/* New Year: gold star garland, confetti drifting, a star / mirror ball on each card */}
      <GuirlandaDeEstrelas />
      <ConfeteCaindo />
      <VaralAniversario />
      <ConfeteAniversario />
      <div className="relative mx-auto max-w-6xl px-6 py-12 md:py-16">
        <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">{titulo}</h2>
        <SubtituloEscolhaNatal />
        <SubtituloEscolhaAnoNovo />
        <SubtituloEscolhaAniversario />
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {cards.map(({ modelo, href, linkLabel }, i) => (
            <div key={modelo.id} className="group/cartao relative flex flex-col [&>a]:flex-1">
              <CoverLinkCard
                modelo={modelo}
                href={href}
                linkLabel={linkLabel}
                compacto
                shape={href === "/personalizar" ? "espiral" : undefined}
                videoUrl={href === "/personalizar" ? VIDEO_MONTE_SUA_CADEIRA : undefined}
              />
              <EnfeiteDoCartao i={i} />
              <EnfeiteAnoNovoCartao i={i} />
              <FogosDoCartao i={i} />
              <EnfeiteAniversarioCartao i={i} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
