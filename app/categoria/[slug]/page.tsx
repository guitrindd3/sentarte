import { AvisoImagem } from "@/components/aviso-imagem";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BOHO_NOME } from "@/lib/boho-model";
import { grupoDoModelo } from "@/lib/grupos";
import type { Modelo } from "@/lib/content-schema";
import { BackLink } from "@/components/back-link";
import { NatalNoCabecalho } from "@/components/natal-atelie";
import { AnoNovoNoCabecalho } from "@/components/ano-novo-praia";
import { CoverLinkCard, VIDEO_MONTE_SUA_CADEIRA } from "@/components/cover-link-card";
import { DESENHO_NOME } from "@/lib/desenho-model";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";
import { ModeloCard } from "@/components/modelo-card";
import { WeavePattern } from "@/components/weave-pattern";
import { getContent } from "@/lib/content-store";
import { MedidasCadeiras } from "@/components/medidas-cadeiras";
import { pageMetadata } from "@/lib/seo";
import { OfferStrip } from "@/components/offer-strip";
import { CATEGORIA_COM_PRECO } from "@/lib/offer";
import { pairPersonalizados } from "@/lib/modelo-pairs";
import { TIME_DO_CORACAO_NOME } from "@/lib/team-models";
import { instagramUrl, whatsappUrl } from "@/lib/urls";

// On "Cadeiras de praia", the individual team models (Flamengo, Corinthians,
// ...) live at /times and the homepage showcase, not in this general grid —
// "Time do coração" is the single link into that dedicated list instead.
// Same idea for the six boho patterns (-> /boho) and the desenho/anime/frase
// examples (-> /desenhos), linked from their own cover cards.
// (lib/grupos.ts: by name for the original chairs, Modelo.grupo for published
// ones; a "<Nome> personalizado" follows its base model)
const naColecao = (m: Modelo, todos: Modelo[]) =>
  grupoDoModelo(m) !== null || grupoDoModelo(todos.find((x) => `${x.nome} personalizado` === m.nome) ?? { nome: "" }) !== null;

const MONTE_A_SUA_TRAMA_NOME = "Monte a sua trama";

// Fixed display order for the cover-link cards, independent of where they
// sit in the admin-edited `modelos` array — the user asked for this exact
// order (2026-09-25). Regular models (not one of these four) keep their
// original relative order and render after them.
const ORDEM_CARTOES_ESPECIAIS: Record<string, number> = {
  [TIME_DO_CORACAO_NOME]: 0,
  [BOHO_NOME]: 1,
  [DESENHO_NOME]: 2,
  [MONTE_A_SUA_TRAMA_NOME]: 3,
};

// Pre-rendered and cached (2026-10-06, the site felt slow): rebuilt every 10 min
// at most, and right away when the admin saves (revalidatePath("/", "layout")).
export const revalidate = 600;

export async function generateStaticParams() {
  const { categorias } = await getContent();
  return categorias.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/categoria/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { categorias } = await getContent();
  const categoria = categorias.find((c) => c.slug === slug);
  if (!categoria) return {};
  return pageMetadata({
    title: slug === "cadeiras" ? "Cadeiras de praia personalizadas" : categoria.titulo,
    description: categoria.intro,
    path: `/categoria/${slug}`,
  });
}

export default async function CategoriaPage({ params }: PageProps<"/categoria/[slug]">) {
  const { slug } = await params;
  const content = await getContent();
  const categoria = content.categorias.find((c) => c.slug === slug);
  if (!categoria) notFound();

  return (
    <>
      <section className="natal-cabecalho relative overflow-hidden border-b border-line bg-canvas-deep pb-10 pt-4 md:pb-14 md:pt-6">
        <NatalNoCabecalho />
        <AnoNovoNoCabecalho />
        <div className="mx-auto max-w-6xl px-6">
          <BackLink />
          <h1 className="font-serif text-3xl font-medium tracking-tight text-ink md:text-4xl">{categoria.titulo}</h1>
          <p className="mt-4 max-w-[60ch] text-sm leading-relaxed text-ink-soft">
            {categoria.intro}
          </p>
        </div>
      </section>

      {categoria.slug === CATEGORIA_COM_PRECO ? <OfferStrip compact /> : null}
      <section className="mx-auto max-w-6xl px-6 py-14">
        {categoria.modelos.length > 0 ? <AvisoImagem varias className="mb-6" /> : null}
        {categoria.modelos.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[...pairPersonalizados(categoria.modelos.filter((m) => !naColecao(m, categoria.modelos)))]
              .sort((a, b) => {
                const pa = ORDEM_CARTOES_ESPECIAIS[a.base.nome] ?? 100;
                const pb = ORDEM_CARTOES_ESPECIAIS[b.base.nome] ?? 100;
                return pa - pb;
              })
              .map(({ base, personalizado }) => {
                if (base.nome === MONTE_A_SUA_TRAMA_NOME) {
                  return (
                    <CoverLinkCard
                      key={base.id}
                      modelo={base}
                      href="/personalizar"
                      linkLabel="Montar minha trama"
                      shape="espiral"
                      videoUrl={VIDEO_MONTE_SUA_CADEIRA}
                    />
                  );
                }
                if (base.nome === TIME_DO_CORACAO_NOME) {
                  return <CoverLinkCard key={base.id} modelo={base} href="/times" linkLabel="Ver todos os times" />;
                }
                if (base.nome === BOHO_NOME) {
                  return (
                    <CoverLinkCard
                      key={base.id}
                      modelo={base}
                      href="/boho"
                      linkLabel="Ver todas as estampas"
                    />
                  );
                }
                if (base.nome === DESENHO_NOME) {
                  return (
                    <CoverLinkCard
                      key={base.id}
                      modelo={base}
                      href="/desenhos"
                      linkLabel="Ver todos os desenhos"
                    />
                  );
                }
                return (
                  <ModeloCard
                    key={base.id}
                    modelo={base}
                    personalizado={personalizado}
                    categoria={categoria.titulo}
                    categoriaSlug={categoria.slug}
                    whatsappNumero={content.site.whatsappNumero}
                  />
                );
              })}
          </div>
        ) : (
          <p className="text-sm text-ink-soft">Nenhum modelo cadastrado nessa categoria ainda.</p>
        )}
      </section>

      {categoria.slug === CATEGORIA_COM_PRECO ? <MedidasCadeiras whatsappNumero={content.site.whatsappNumero} /> : null}

      <section className="relative overflow-hidden border-t border-line bg-canvas-deep py-14 text-ink">
        <WeavePattern
          colorA={categoria.corA}
          colorB={categoria.corB}
          cell={48}
          band={32}
          className="pointer-events-none absolute -right-24 -top-24 hidden h-72 w-72 opacity-20 sm:block"
        />
        <div className="relative mx-auto max-w-6xl px-6">
          <p className="max-w-[50ch] font-serif text-xl">
            Não encontrou a sua? Entre em contato e vamos produzir.
          </p>
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <a
              href={whatsappUrl(
                content.site.whatsappNumero,
                "Oi! Não encontrei a peça que eu queria no site e queria fazer uma sob encomenda."
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 py-2 transition-colors hover:text-ink-soft"
            >
              <WhatsAppIcon className="h-4 w-4" />
              WhatsApp
            </a>
            <a
              href={instagramUrl(content.site.instagramHandle)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 py-2 transition-colors hover:text-ink-soft"
            >
              <InstagramIcon className="h-4 w-4" />
              Instagram
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
