import "server-only";
import { criarCampanha, emailDaCampanha, type Campanha } from "./campanhas";
import { getContent } from "./content-store";
import { rotuloDesconto } from "./cupom";
import { cuponsAutomaticos, listarCupons, motivoInvalido } from "./cupons-store";
import { diaBR } from "./estatisticas";
import { grupoDoModelo } from "./grupos";
import { listarAssinantes } from "./lista-email";
import { SITE_URL } from "./nav";
import { ORDEM_TIPOS, precoDoModelo, TIPOS_CADEIRA } from "./offer";
import { produtosDaLoja, type Grupo, type Produto } from "./produtos";
import { redis, redisAtivo } from "./redis";

// "Cadeira da semana" (user 2026-12-14: "deixa rodando algo que de semana a
// semana manda um email com ofertas... de uma em uma cadeira até fazer todas").
// Once a week, on the day picked in /admin/campanhas (Thursday by default, from
// 9h Brasília), one chair goes to the e-mail list as a normal campaign (same
// queue, Gmail limit and unsubscribe link as lib/campanhas.ts). The chairs take
// turns, mixing the groups, until every chair with a photo has gone; then the
// round starts again. The offer is the coupon picked in the admin, or else the
// automatic one that's already in everyone's cart. Runs from the daily cron and
// site visits (lib/lembretes.ts talvezRodarLembretes); a weekly Redis key makes
// it go only once.

const K = {
  config: "semanal:config",
  enviadas: "semanal:enviadas",
  historico: "semanal:historico",
  semana: (s: string) => `semanal:semana:${s}`,
};

export type ConfigSemanal = { ligado: boolean; /** 0 = domingo … 6 = sábado */ dia: number; cupom?: string };
const PADRAO: ConfigSemanal = { ligado: true, dia: 4 };
export const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const HORA_MIN = 9;

export async function lerConfigSemanal(): Promise<ConfigSemanal> {
  const [bruto] = (await redis([["GET", K.config]])) as (string | null)[];
  try {
    if (bruto) return { ...PADRAO, ...(JSON.parse(bruto) as Partial<ConfigSemanal>) };
  } catch {}
  return PADRAO;
}

export async function salvarConfigSemanal(c: ConfigSemanal) {
  await redis([["SET", K.config, JSON.stringify(c)]]);
}

const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();
const horaBR = () => Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" }).format(new Date()));
/** The Monday (YYYY-MM-DD) of this day's week: the "already sent" key. */
function segundaDa(dia: string) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const ORDEM_GRUPOS: Grupo[] = ["outros", "boho", "desenhos", "times", "eventos"];

/** Every chair with a photo, the groups taking turns (a plain one, a boho, a desenho, a team…). */
export function ordemDasCadeiras(produtos: Produto[]) {
  const filas = ORDEM_GRUPOS.map((g) => produtos.filter((p) => p.grupo === g && p.base.imagemUrl));
  const ordem: Produto[] = [];
  for (let i = 0; filas.some((f) => i < f.length); i++) for (const f of filas) if (f[i]) ordem.push(f[i]);
  return ordem;
}

export type EstadoSemanal = { proxima: Produto | null; feitas: number; total: number; historico: { em: number; slug: string; nome: string; campanha: string }[] };

export async function estadoSemanal(): Promise<EstadoSemanal> {
  const ordem = ordemDasCadeiras(produtosDaLoja(await getContent()));
  const [enviadas, hist] = (await redis([["SMEMBERS", K.enviadas], ["LRANGE", K.historico, 0, 9]])) as [string[], string[]];
  const feitas = new Set(enviadas ?? []);
  const restantes = ordem.filter((p) => !feitas.has(p.slug));
  const historico = (hist ?? []).flatMap((h) => {
    try {
      return [JSON.parse(h) as EstadoSemanal["historico"][number]];
    } catch {
      return [];
    }
  });
  return { proxima: restantes[0] ?? ordem[0] ?? null, feitas: ordem.length - restantes.length, total: ordem.length, historico };
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const abs = (u: string) => (/^https?:\/\//.test(u) ? u : `${SITE_URL}${u.startsWith("/") ? "" : "/"}${u}`);

/** The offer line: the coupon picked in the admin, else the automatic one already in the cart. */
async function ofertaDaSemana(cfg: ConfigSemanal): Promise<string | null> {
  if (cfg.cupom) {
    const c = (await listarCupons()).find((x) => x.codigo === cfg.cupom && !x.vale);
    if (c && !motivoInvalido(c)) {
      const ate = c.validoAte ? `, até ${c.validoAte.split("-").reverse().join("/")}` : "";
      const cond = c.minCadeiras > 1 ? ` levando ${c.minCadeiras} cadeiras ou mais` : "";
      return c.automatico
        ? `Oferta da semana: ${rotuloDesconto(c)} de desconto${cond}, que já entra sozinho no carrinho${ate}.`
        : `Oferta da semana: use o cupom ${c.codigo} e ganhe ${rotuloDesconto(c)} de desconto${cond}${ate}.`;
    }
  }
  const auto = (await cuponsAutomaticos()).filter((c) => !c.vale).sort((a, b) => a.minCadeiras - b.minCadeiras)[0];
  if (!auto) return null;
  return auto.minCadeiras > 1
    ? `Levando ${auto.minCadeiras} cadeiras ou mais, o desconto de ${rotuloDesconto(auto)} já entra sozinho no carrinho.`
    : `Comprando pelo site, o desconto de ${rotuloDesconto(auto)} já entra sozinho no carrinho.`;
}

/** The campaign for this chair (also the admin's "mandar um teste"). */
export async function campanhaDaCadeira(p: Produto, cfg: ConfigSemanal) {
  const m = p.base;
  const desenho = grupoDoModelo(m) === "desenhos";
  const oferta = await ofertaDaSemana(cfg);
  const descricao = m.descricao?.trim().replace(/\s*\n\s*/g, " ");
  const texto = [
    `Oi, {nome}! A cadeira desta semana no Ateliê SentArte é a ${m.nome}.`,
    descricao || `Trançada à mão em corda náutica sobre estrutura de alumínio, do jeitinho que sai do nosso ateliê.`,
    desenho ? "" : "Ela também pode levar um nome trançado no encosto, para ficar só sua.",
    oferta ?? "",
    "Ela vem em três tamanhos:",
  ]
    .filter(Boolean)
    .join("\n\n");
  const itens = ORDEM_TIPOS.map((t) => `${TIPOS_CADEIRA[t].rotulo}: ${brl(precoDoModelo(m, desenho, t))}`);
  return {
    assunto: `Cadeira da semana: ${m.nome}`,
    texto,
    botaoTexto: "Ver a cadeira",
    botaoLink: `/cadeira/${p.slug}`,
    imagem: m.imagemUrl ? abs(m.imagemUrl) : undefined,
    itens,
  } satisfies Pick<Campanha, "assunto" | "texto" | "botaoTexto" | "botaoLink" | "imagem" | "itens">;
}

/** Preview of next week's e-mail for one address. */
export async function exemploSemanal(email: string) {
  const [cfg, estado] = await Promise.all([lerConfigSemanal(), estadoSemanal()]);
  if (!estado.proxima) return null;
  return emailDaCampanha(await campanhaDaCadeira(estado.proxima, cfg), { email, nome: "Maria" });
}

let ultimaTentativa = 0;

/** Called from the reminders' run: queues this week's chair when it's due. Cheap otherwise. */
export async function talvezCadeiraDaSemana(): Promise<void> {
  if (!redisAtivo() || Date.now() - ultimaTentativa < 10 * 60_000) return;
  ultimaTentativa = Date.now();
  const cfg = await lerConfigSemanal();
  if (!cfg.ligado) return;
  const hoje = diaBR();
  // from the picked day on (a missed Thursday still goes on Friday), never before 9h
  if ((diaDaSemana(hoje) + 6) % 7 < (cfg.dia + 6) % 7 || horaBR() < HORA_MIN) return;
  const semana = segundaDa(hoje);
  const [ja] = (await redis([["GET", K.semana(semana)]])) as (string | null)[];
  if (ja) return;
  if (!(await listarAssinantes()).length) return;
  const ordem = ordemDasCadeiras(produtosDaLoja(await getContent()));
  if (!ordem.length) return;
  const [vez] = await redis([["SET", K.semana(semana), "enviando", "NX", "EX", 14 * 24 * 3600]]);
  if (vez !== "OK") return;
  try {
    const [enviadas] = (await redis([["SMEMBERS", K.enviadas]])) as string[][];
    const feitas = new Set(enviadas ?? []);
    let p = ordem.find((x) => !feitas.has(x.slug));
    if (!p) {
      // every chair went once: a new round
      await redis([["DEL", K.enviadas]]);
      p = ordem[0];
    }
    const c = await criarCampanha(await campanhaDaCadeira(p, cfg));
    await redis([
      ["SADD", K.enviadas, p.slug],
      ["LPUSH", K.historico, JSON.stringify({ em: Date.now(), slug: p.slug, nome: p.base.nome, campanha: c.id })],
      ["LTRIM", K.historico, 0, 51],
      ["SET", K.semana(semana), c.id, "EX", 14 * 24 * 3600],
    ]);
  } catch (err) {
    // let a later visit try again this week
    await redis([["DEL", K.semana(semana)]]).catch(() => {});
    throw err;
  }
}
