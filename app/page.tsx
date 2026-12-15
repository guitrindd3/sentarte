import { Carousel } from "@/components/home/carousel";
import { ColecaoDestaque } from "@/components/home/colecao-destaque";
import { CategoryBento } from "@/components/home/category-bento";
import { ContactCta } from "@/components/home/contact-cta";
import { Depoimentos } from "@/components/home/depoimentos";
import { FotosClientes } from "@/components/fotos-clientes";
import { MaterialFaixa } from "@/components/home/material-faixa";
import { Novidades } from "@/components/home/novidades";
import { MedidasCadeiras } from "@/components/medidas-cadeiras";
import { PersonalizationSteps } from "@/components/home/personalization-steps";
import { TeamShowcase } from "@/components/home/team-showcase";
import type { Metadata } from "next";
import { OfferStrip } from "@/components/offer-strip";
import { PraiaDeNatal, PresenteDeNatal } from "@/components/natal";
import { BrindeDeAnoNovo, RodapeDeAnoNovo } from "@/components/ano-novo";
import { VitrineDoTema } from "@/components/temas-datas";
import { textoSimples } from "@/components/texto-rico";
import { getContent } from "@/lib/content-store";
import { textosDaPagina } from "@/lib/textos-paginas";

// Pre-rendered and cached (2026-10-06, the site felt slow): rebuilt every 10 min
// at most, and right away when the admin saves (revalidatePath("/", "layout")).
export const revalidate = 600;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function Home() {
  const content = await getContent();
  const t = textosDaPagina(content.paginas, "inicio");
  const zap = content.site.whatsappNumero;
  // material texts live in Páginas → Sobre (shared with /sobre)
  const ts = textosDaPagina(content.paginas, "sobre");

  return (
    <>
      <Carousel hero={content.hero} whatsappNumero={zap} fotos={t.fotos("carrossel")} />
      <VitrineDoTema />
      <ColecaoDestaque />
      <OfferStrip />
      <CategoryBento categorias={content.categorias} titulo={t.linha("escolhaTitulo")} />
      <TeamShowcase categorias={content.categorias} whatsappNumero={zap} titulo={t.linha("nossasTitulo")} texto={textoSimples(t.linha("nossasTexto"))} />
      <PresenteDeNatal />
      <BrindeDeAnoNovo />
      <PersonalizationSteps titulo={t.linha("passosTitulo")} passos={t.blocos("passos").map((b) => ({ titulo: b.titulo, texto: textoSimples(b.texto) }))} />
      <Novidades content={content} />
      <MaterialFaixa
        titulo={ts.linha("materialTitulo")}
        texto={textoSimples(ts.linha("materialTexto"))}
        itens={ts.blocos("materialItens").map((b) => ({ titulo: b.titulo, texto: textoSimples(b.texto) }))}
      />
      <MedidasCadeiras whatsappNumero={content.site.whatsappNumero} />
      <FotosClientes depoimentos={content.depoimentos} />
      <Depoimentos depoimentos={content.depoimentos} titulo={t.linha("depoimentosTitulo")} googleUrl={content.site.googleUrl} />
      <ContactCta
        site={content.site}
        titulo={t.linha("contatoTitulo")}
        texto={textoSimples(t.linha("contatoTexto"))}
      />
      <PraiaDeNatal />
      <RodapeDeAnoNovo />
    </>
  );
}
