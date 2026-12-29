import "server-only";
import { ANIVERSARIO_ATE, CODIGO_ANIVERSARIO, naEpocaDeAniversario, PERCENTUAL_ANIVERSARIO } from "./aniversario-sentarte";
import { mandarEmailAoCliente, estadoAvisos } from "./avisos";
import { criarCampanha, emailDaCampanha } from "./campanhas";
import type { SiteContent } from "./content-schema";
import { getContent } from "./content-store";
import { rotuloDesconto } from "./cupom";
import { cuponsAutomaticos, listarCupons, motivoInvalido } from "./cupons-store";
import { diaBR } from "./estatisticas";
import { grupoDoModelo } from "./grupos";
import { listarAssinantes } from "./lista-email";
import { ANO_NOVO_ATE, anoQueVem, CODIGO_ANO_NOVO, naEpocaDeAnoNovo, PERCENTUAL_ANO_NOVO } from "./ano-novo";
import { CODIGO_NATAL, NATAL_ATE, naEpocaDeNatal, PERCENTUAL_NATAL } from "./natal";
import { SITE_URL } from "./nav";
import { MINIATURAS_EMAIL } from "./fotos-email";
import { PARCELAS_MAX, PIX_DESCONTO, precoCadeira, precoDoModelo, TIPOS_CADEIRA, tiposDoModelo } from "./offer";
import { produtosDaLoja, type Grupo, type Produto } from "./produtos";
import { redis, redisAtivo } from "./redis";

// "Cadeira da vez" e-mail to the list (user 2026-12-14: "deixa rodando algo
// que de semana a semana manda um email com ofertas... de uma em uma cadeira
// até fazer todas"; "tem que mudar toda vez... hoje uma de time, amanhã outra
// boho"; "como estamos em natal... 2 a 3 dias da semana, dia sim dia não").
// On the days in `semanal:config` (`dias`, Mon/Wed/Fri; from 1 to 25 December
// `diasNatal`, Mon/Wed/Fri), from 9h Brasília, ONE chair goes to the e-mail
// list as a normal campaign (same queue, Gmail limit and unsubscribe link as
// lib/campanhas.ts). Chairs take turns with the groups alternating (boho, a
// desenho, a team…) until every chair with a photo has gone; then a new round.
// From 1 to 25 December the e-mail wears Christmas colours and offers
// NATALNASENTARTE10; from 26 December to 15 January ("depois do de natal vc vai
// lançar o de ano novo") night-blue and gold New Year colours and ANONOVO10.
// Both festive windows use `diasNatal`. The rest of the year uses `dias`, also
// Mon/Wed/Fri by default (user 2026-12-15: "depois do natal mantenha os mesmo dia sim
// e dia não"); the old single `dia` is only a fallback for configs without `dias`.
// Runs from the daily cron and site visits (lib/lembretes.ts
// talvezRodarLembretes); a per-day Redis key makes it go once.

const K = {
  config: "semanal:config",
  enviadas: "semanal:enviadas",
  historico: "semanal:historico",
  dia: (d: string) => `semanal:dia:${d}`,
};

export type ConfigSemanal = {
  ligado: boolean;
  /** 0 = domingo … 6 = sábado: old single day, fallback when `dias` is empty. */
  dia: number;
  /** Days the rest of the year (Mon/Wed/Fri by default). */
  dias?: number[];
  /** Days in the festive windows, Christmas and New Year (1 Dec – 15 Jan; Mon/Wed/Fri by default). */
  diasNatal?: number[];
  cupom?: string;
};
const PADRAO: ConfigSemanal = { ligado: true, dia: 1, dias: [1, 3, 5], diasNatal: [1, 3, 5] };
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

type Epoca = "natal" | "anonovo" | null;
const epocaDe = (hoje: string): Epoca => (naEpocaDeNatal(hoje) ? "natal" : naEpocaDeAnoNovo(hoje) ? "anonovo" : null);

/** The weekdays it sends on, on this date (Christmas and New Year have their own). */
export function diasDeEnvio(cfg: ConfigSemanal, hoje = diaBR()) {
  if (epocaDe(hoje) && cfg.diasNatal?.length) return cfg.diasNatal;
  return cfg.dias?.length ? cfg.dias : [cfg.dia];
}

/** "segunda, quarta e sexta" */
export const nomesDosDias = (dias: number[]) => {
  const n = [...dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DIAS_SEMANA[d]);
  return n.length > 1 ? `${n.slice(0, -1).join(", ")} e ${n.at(-1)}` : (n[0] ?? "");
};

const ORDEM_GRUPOS: Grupo[] = ["outros", "boho", "desenhos", "times", "eventos"];

/** Every chair with a photo, the groups taking turns (a boho, a desenho, a team…). */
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

// --- the e-mail -------------------------------------------------------------------

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const abs = (u: string) => (/^https?:\/\//.test(u) ? u : `${SITE_URL}${u.startsWith("/") ? "" : "/"}${u}`);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dataBR = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");

type Oferta = {
  /** "NATALNASENTARTE10" when it has to be typed; none when it enters the cart by itself. */
  codigo?: string;
  rotulo: string;
  /** "em qualquer cadeira" / "levando 3 cadeiras ou mais" */
  condicao: string;
  validade?: string;
  /** Last day (YYYY-MM-DD), for "faltam N dias". */
  fim?: string;
  /** % off one chair, to show the price with it. */
  percentualUmaCadeira?: number;
};

/** The coupon picked in the admin, else the Christmas one in December, else the automatic one. */
async function ofertaDoDia(cfg: ConfigSemanal, epoca: Epoca, hoje: string): Promise<Oferta | null> {
  if (cfg.cupom) {
    const c = (await listarCupons()).find((x) => x.codigo === cfg.cupom && !x.vale);
    if (c && !motivoInvalido(c)) {
      return {
        codigo: c.automatico ? undefined : c.codigo,
        rotulo: rotuloDesconto(c),
        condicao: c.minCadeiras > 1 ? `levando ${c.minCadeiras} cadeiras ou mais` : "em qualquer cadeira",
        validade: c.validoAte ? `até ${dataBR(c.validoAte)}` : undefined,
        fim: c.validoAte,
        percentualUmaCadeira: c.tipo === "percentual" && c.minCadeiras <= 1 ? c.valor : undefined,
      };
    }
  }
  if (naEpocaDeAniversario(hoje)) {
    return { codigo: CODIGO_ANIVERSARIO, rotulo: `${PERCENTUAL_ANIVERSARIO}%`, condicao: "em qualquer cadeira", validade: `até ${ANIVERSARIO_ATE.split("-").reverse().join("/")}`, fim: `${hoje.slice(0, 4)}-${ANIVERSARIO_ATE}`, percentualUmaCadeira: PERCENTUAL_ANIVERSARIO };
  }
  if (epoca === "natal") {
    return { codigo: CODIGO_NATAL, rotulo: `${PERCENTUAL_NATAL}%`, condicao: "em qualquer cadeira", validade: `até ${dataBR(`${hoje.slice(0, 4)}-${NATAL_ATE}`)}`, fim: `${hoje.slice(0, 4)}-${NATAL_ATE}`, percentualUmaCadeira: PERCENTUAL_NATAL };
  }
  if (epoca === "anonovo") {
    return { codigo: CODIGO_ANO_NOVO, rotulo: `${PERCENTUAL_ANO_NOVO}%`, condicao: "em qualquer cadeira", validade: `até ${ANO_NOVO_ATE.split("-").reverse().join("/")}`, fim: `${anoQueVem(hoje)}-${ANO_NOVO_ATE}`, percentualUmaCadeira: PERCENTUAL_ANO_NOVO };
  }
  const auto = (await cuponsAutomaticos()).filter((c) => !c.vale).sort((a, b) => a.minCadeiras - b.minCadeiras)[0];
  if (!auto) return null;
  return {
    rotulo: rotuloDesconto(auto),
    condicao: auto.minCadeiras > 1 ? `levando ${auto.minCadeiras} cadeiras ou mais` : "em qualquer cadeira",
    percentualUmaCadeira: auto.tipo === "percentual" && auto.minCadeiras <= 1 ? auto.valor : undefined,
  };
}

/** Whole days from `hoje` to `fim` (both YYYY-MM-DD). */
const diasAte = (hoje: string, fim: string) => Math.round((Date.parse(`${fim}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86_400_000);

const ASSUNTOS_NATAL = [
  (n: string) => `🎄 A cadeira de Natal de hoje, {nome}: ${n}`,
  (n: string) => `🎁 Presente que dura verões: cadeira ${n}`,
  (n: string) => `🎄 ${n}, trançada à mão para o seu Natal`,
];
const ASSUNTOS_ANO_NOVO = [
  (n: string, ano: number) => `✨ Cadeira nova para ${ano}, {nome}: ${n}`,
  (n: string, ano: number) => `🥂 Comece ${ano} na praia: cadeira ${n} com 10%`,
  (n: string, ano: number) => `✨ ${n}: a primeira cadeira do seu ${ano}`,
];
const ASSUNTOS = [
  (n: string) => `A cadeira da vez, {nome}: ${n}`,
  (n: string) => `Conheça a ${n}, trançada à mão no ateliê`,
  (n: string) => `☀️ ${n}: a próxima cadeira do seu verão`,
];

type Tema = { fundo: string; faixa: string; faixaTexto: string; destaque: string; botao: string; papel: string; linha: string; suave: string };
const TEMA_NATAL: Tema = { fundo: "#f4efe6", faixa: "#1d4a36", faixaTexto: "#f6e7c1", destaque: "#a3262a", botao: "#1f9d55", papel: "#fffdf8", linha: "#e3d3b4", suave: "#5c584f" };
const TEMA_ANO_NOVO: Tema = { fundo: "#eef0f5", faixa: "#14213d", faixaTexto: "#f3d98b", destaque: "#9a7419", botao: "#1f9d55", papel: "#fffdf8", linha: "#ddd3bd", suave: "#5c584f" };
const TEMA: Tema = { fundo: "#faf7f2", faixa: "#241c14", faixaTexto: "#f4ead8", destaque: "#8a5a2b", botao: "#1f9d55", papel: "#fffefb", linha: "#d9c9ac", suave: "#5c584f" };

/** The whole e-mail for this chair, with `{nome}` and `{sair}` left to fill per person. */
export async function campanhaDaCadeira(p: Produto, cfg: ConfigSemanal, content: SiteContent, vez = 0, hoje = diaBR()) {
  const epoca = epocaDe(hoje);
  const natal = epoca === "natal";
  const anoNovo = epoca === "anonovo";
  const ano = anoQueVem(hoje);
  const t = natal ? TEMA_NATAL : anoNovo ? TEMA_ANO_NOVO : TEMA;
  const m = p.base;
  const desenho = grupoDoModelo(m) === "desenhos";
  const oferta = await ofertaDoDia(cfg, epoca, hoje);
  const link = `${SITE_URL}/cadeira/${p.slug}`;
  const descricao = m.descricao?.trim().replace(/\s*\n\s*/g, " ") || "Trançada à mão em corda náutica sobre estrutura de alumínio, do jeito que sai do nosso ateliê.";
  const assunto = (natal ? ASSUNTOS_NATAL : anoNovo ? ASSUNTOS_ANO_NOVO : ASSUNTOS)[vez % 3](m.nome, ano);
  const abertura = natal
    ? `Oi, {nome}! Natal na praia pede cadeira nova. A escolhida de hoje é a ${m.nome}.`
    : anoNovo
      ? `Oi, {nome}! Ano novo, cadeira nova: ${ano} começa com o pé na areia. A escolhida de hoje é a ${m.nome}.`
      : `Oi, {nome}! A cadeira da vez no Ateliê SentArte é a ${m.nome}.`;
  const fecho = desenho || m.inclui?.nome ? "" : `Quer o nome de alguém trançado no encosto? Escolha "Personalizado" na página dela (+ ${(Math.round((precoCadeira(true) - precoCadeira(false)) * 100) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}).`;
  const tamanhos = tiposDoModelo(m).map((tipo) => {
    const preco = precoDoModelo(m, desenho, tipo);
    const com = oferta?.percentualUmaCadeira ? Math.round(preco * (1 - oferta.percentualUmaCadeira / 100) * 100) / 100 : null;
    return { rotulo: TIPOS_CADEIRA[tipo].curto, preco, com };
  });
  const ordem = ordemDasCadeiras(produtosDaLoja(content));
  const i = ordem.findIndex((x) => x.slug === p.slug);
  const outras = [1, 2, 3].map((k) => ordem[(i + k) % ordem.length]).filter((x) => x && x.slug !== p.slug);
  const precoOferta = (v: number) => (oferta?.percentualUmaCadeira ? Math.round(v * (1 - oferta.percentualUmaCadeira / 100) * 100) / 100 : null);
  const faltam = oferta?.fim ? diasAte(hoje, oferta.fim) : null;
  const urgencia = faltam === null || faltam < 0 ? "" : faltam === 0 ? "Último dia!" : faltam === 1 ? "Acaba amanhã!" : faltam <= 20 ? `Faltam ${faltam} dias.` : "";
  // a real customer review (admin Depoimentos), a different one each time
  const avaliacoes = (content.depoimentos ?? []).filter((d) => (d.estrelas ?? 5) >= 4 && d.texto?.trim().length >= 15);
  const avaliacao = avaliacoes.length ? avaliacoes[vez % avaliacoes.length] : null;
  const insta = content.site.instagramHandle?.replace(/^@/, "");
  const zap = content.site.whatsappNumero?.replace(/\D/g, "");

  const linhaOferta = oferta
    ? oferta.codigo
      ? `Use o cupom ${oferta.codigo}: ${oferta.rotulo} de desconto ${oferta.condicao}${oferta.validade ? `, ${oferta.validade}` : ""}.`
      : `${oferta.rotulo} de desconto ${oferta.condicao}, que já entra sozinho no carrinho.`
    : "";

  const texto = [
    abertura,
    "",
    descricao,
    "",
    ...tamanhos.map((x) => `- ${x.rotulo}: ${brl(x.preco)}${x.com ? ` (${brl(x.com)} com o desconto)` : ""}`),
    "",
    linhaOferta + (urgencia ? ` ${urgencia}` : ""),
    fecho,
    "",
    `Ver a cadeira: ${link}`,
    natal ? `\nPresente de última hora? O vale-presente chega na hora, por e-mail: ${SITE_URL}/vale-presente` : "",
    anoNovo ? `\nComeçou ${ano} sem presente para alguém? O vale-presente chega na hora, por e-mail: ${SITE_URL}/vale-presente` : "",
    "",
    "Ateliê SentArte",
    SITE_URL,
    "",
    "Não quer mais receber estes e-mails? {sair}",
  ]
    .filter((l, k, a) => l !== "" || a[k - 1] !== "")
    .join("\n");

  const luzes = natal
    ? `<tr><td style="background:${t.faixa};padding:10px 0 0;text-align:center;font-size:0;line-height:0">${Array.from({ length: 13 }, (_, k) => `<span style="display:inline-block;width:9px;height:9px;margin:0 9px;border-radius:50%;background:${["#e8b64c", "#c8343a", "#f6e7c1", "#5fae6a"][k % 4]}"></span>`).join("")}</td></tr>`
    : anoNovo
      ? `<tr><td style="background:${t.faixa};padding:12px 0 0;text-align:center;font-size:0;line-height:0">${Array.from({ length: 17 }, (_, k) => `<span style="display:inline-block;width:${k % 3 === 0 ? 4 : 7}px;height:${k % 3 === 0 ? 10 : 7}px;margin:${k % 2 ? 6 : 0}px 7px 0;border-radius:${k % 3 === 0 ? "2px" : "50%"};background:${["#f3d98b", "#d4af37", "#ffffff", "#c0c6d4"][k % 4]}"></span>`).join("")}</td></tr>`
      : "";
  const cabecalho = natal
    ? `<tr><td style="background:${t.faixa};padding:14px 28px 18px;text-align:center;font-family:Georgia,'Times New Roman',serif;color:${t.faixaTexto}"><div style="font-size:13px;letter-spacing:2px">Ateliê SentArte</div><div style="font-size:26px;margin-top:4px">Feliz Natal 🎄</div></td></tr>`
    : anoNovo
      ? `<tr><td style="background:${t.faixa};padding:12px 28px 18px;text-align:center;font-family:Georgia,'Times New Roman',serif;color:${t.faixaTexto}"><div style="font-size:13px;letter-spacing:2px;color:#e8e2d0">Ateliê SentArte</div><div style="font-size:28px;margin-top:4px">Feliz ${ano} ✨</div></td></tr>`
      : `<tr><td style="background:${t.faixa};padding:18px 28px;text-align:center;font-family:Georgia,'Times New Roman',serif;color:${t.faixaTexto};font-size:20px;letter-spacing:1px">Ateliê SentArte</td></tr>`;
  const faixaOferta = oferta
    ? `<tr><td style="background:${natal ? "#a3262a" : anoNovo ? "#d4af37" : t.destaque};padding:10px 18px;text-align:center;font-size:14px;line-height:1.4;color:${anoNovo ? "#14213d" : "#ffffff"}"><strong>${esc(oferta.rotulo)} de desconto ${esc(oferta.condicao)}</strong>${oferta.codigo ? ` com o cupom <strong>${esc(oferta.codigo)}</strong>` : ""}${urgencia ? ` · ${esc(urgencia)}` : ""}</td></tr>`
    : "";
  const selos = [
    ["🧶", "Trançada à mão no ateliê"],
    ["🚚", "Enviamos para todo o Brasil"],
    ["💳", `Até ${PARCELAS_MAX}x no cartão`],
    ["⚡", `${Math.round(PIX_DESCONTO * 100)}% a menos no Pix`],
  ];
  const blocoSelos = `<tr><td style="padding:4px 22px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${selos
    .map(([i, txt]) => `<td width="25%" valign="top" style="padding:0 4px;text-align:center;font-size:12px;line-height:1.35;color:${t.suave}"><div style="font-size:22px;line-height:1.2">${i}</div>${esc(txt)}</td>`)
    .join("")}</tr></table></td></tr>`;
  const blocoAvaliacao = avaliacao
    ? `<tr><td style="padding:0 28px 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-left:3px solid ${natal ? "#c9a24a" : anoNovo ? "#d4af37" : t.linha};padding:6px 0 6px 16px">
<div style="color:#e0a526;font-size:16px;letter-spacing:2px">${"★".repeat(avaliacao.estrelas ?? 5)}</div>
<div style="font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.45;color:#241f1a;margin-top:4px">“${esc(avaliacao.texto.trim())}”</div>
<div style="font-size:13px;color:${t.suave};margin-top:6px">${esc(avaliacao.nome)}${avaliacao.cidade ? `, ${esc(avaliacao.cidade)}` : ""} · cliente do ateliê</div>
</td></tr></table></td></tr>`
    : "";
  const blocoInsta = insta
    ? `<tr><td style="padding:0 28px 24px;text-align:center"><div style="font-size:14px;color:${t.suave};margin-bottom:10px">Veja as cadeiras sendo trançadas, todo dia, no Instagram</div><a href="https://instagram.com/${esc(insta)}" style="display:inline-block;border:1.5px solid #241f1a;color:#241f1a;text-decoration:none;font-weight:bold;font-size:14px;padding:10px 22px;border-radius:999px">@${esc(insta)}</a></td></tr>`
    : "";
  const caixaOferta = oferta
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 4px"><tr><td style="border:2px dashed ${natal ? "#c9a24a" : anoNovo ? "#d4af37" : t.linha};background:${natal ? "#fbf3e1" : anoNovo ? "#fbf6e6" : "#f6efe3"};border-radius:12px;padding:16px 18px;text-align:center">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;color:${t.destaque}">${esc(oferta.rotulo)} de desconto</div>
<div style="margin-top:4px;font-size:14px;color:${t.suave}">${esc(oferta.condicao)}${oferta.validade ? `, ${esc(oferta.validade)}` : ""}${urgencia ? `. <strong style="color:${t.destaque}">${esc(urgencia)}</strong>` : ""}</div>
${oferta.codigo ? `<div style="margin-top:10px"><span style="display:inline-block;background:#ffffff;border:1px solid ${t.linha};border-radius:8px;padding:8px 14px;font-family:'Courier New',monospace;font-size:17px;font-weight:bold;letter-spacing:1px;color:#241f1a">${esc(oferta.codigo)}</span></div><div style="margin-top:6px;font-size:12px;color:${t.suave}">Digite no carrinho, em "Tem cupom de desconto?"</div>` : `<div style="margin-top:6px;font-size:12px;color:${t.suave}">Já entra sozinho no carrinho.</div>`}
</td></tr></table>`
    : "";
  const tabelaTamanhos = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0"><tr>${tamanhos
    .map(
      (x) => `<td width="33%" valign="top" style="padding:0 4px"><div style="border:1px solid ${t.linha};border-radius:10px;padding:12px 6px;text-align:center;background:#ffffff">
<div style="font-size:12px;color:${t.suave}">${esc(x.rotulo)}</div>
${x.com ? `<div style="font-size:12px;color:${t.suave};text-decoration:line-through;margin-top:4px">${brl(x.preco)}</div><div style="font-size:17px;font-weight:bold;color:${t.destaque}">${brl(x.com)}</div>` : `<div style="font-size:17px;font-weight:bold;color:#241f1a;margin-top:4px">${brl(x.preco)}</div>`}
</div></td>`
    )
    .join("")}</tr></table>`;
  const blocoOutras = outras.length
    ? `<tr><td style="padding:6px 24px 22px"><div style="font-family:Georgia,'Times New Roman',serif;font-size:18px;color:#241f1a;margin:0 4px 10px">Outras que estão saindo do ateliê</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${outras
        .map(
          (o) => `<td width="33%" valign="top" style="padding:0 4px"><a href="${SITE_URL}/cadeira/${o.slug}" style="text-decoration:none;color:#241f1a"><img src="${esc(MINIATURAS_EMAIL.has(o.slug) ? `${SITE_URL}/email/${o.slug}.jpg` : abs(o.base.imagemUrl!))}" alt="${esc(o.base.nome)}" width="160" style="display:block;width:100%;height:auto;border-radius:10px;border:0"><div style="font-size:14px;font-weight:bold;margin-top:8px">${esc(o.base.nome)}</div>${(() => {
            const v = precoDoModelo(o.base, grupoDoModelo(o.base) === "desenhos", "normal");
            const c = precoOferta(v);
            return c ? `<div style="font-size:12px;color:${t.suave}"><span style="text-decoration:line-through">${brl(v)}</span> <strong style="color:${t.destaque}">${brl(c)}</strong></div>` : `<div style="font-size:12px;color:${t.suave}">${brl(v)}</div>`;
          })()}</a></td>`
        )
        .join("")}</tr></table></td></tr>`
    : "";
  const vale = natal
    ? "🎁 <strong>Presente de última hora?</strong> O vale-presente chega na hora, por e-mail, e a pessoa escolhe a cadeira que quiser."
    : anoNovo
      ? `🥂 <strong>Começou ${ano} devendo um presente?</strong> O vale-presente chega na hora, por e-mail, e a pessoa escolhe a cadeira que quiser.`
      : "";
  const blocoVale = vale
    ? `<tr><td style="padding:0 28px 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${t.faixa};border-radius:12px;padding:16px 18px;color:${natal ? t.faixaTexto : "#e8e2d0"};font-size:14px;line-height:1.5">${vale} <a href="${SITE_URL}/vale-presente" style="color:${t.faixaTexto};font-weight:bold">Ver os vales</a></td></tr></table></td></tr>`
    : "";
  const redes = [insta ? `<a href="https://instagram.com/${esc(insta)}" style="color:${t.suave}">Instagram</a>` : "", zap ? `<a href="https://wa.me/${zap}" style="color:${t.suave}">WhatsApp</a>` : "", `<a href="${SITE_URL}" style="color:${t.suave}">sentarte.com.br</a>`]
    .filter(Boolean)
    .join(" &nbsp;·&nbsp; ");
  const previa = natal
    ? `${m.nome} com ${PERCENTUAL_NATAL}% no Natal. Trançada à mão, enviamos para todo o Brasil.`
    : anoNovo
      ? `${m.nome} com ${PERCENTUAL_ANO_NOVO}% para começar ${ano}. Trançada à mão, enviamos para todo o Brasil.`
      : `${m.nome}, trançada à mão no ateliê. Enviamos para todo o Brasil.`;

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(assunto)}</title></head>
<body style="margin:0;background:${t.fundo};font-family:Arial,Helvetica,sans-serif;color:#241f1a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(previa)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${t.fundo};padding:20px 10px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${t.papel};border-radius:16px;overflow:hidden;border:1px solid ${t.linha}">
${luzes}
${cabecalho}
${faixaOferta}
<tr><td style="padding:0"><a href="${link}?l={ficha}"><img src="${esc(abs(m.imagemUrl!))}" alt="Cadeira ${esc(m.nome)}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0"></a></td></tr>
<tr><td style="padding:24px 28px 8px;font-size:15px;line-height:1.6">
<div style="font-size:13px;color:${t.destaque};font-weight:bold">${natal ? "Cadeira de Natal do dia" : anoNovo ? `Cadeira nova para ${ano}` : "A cadeira da vez"}</div>
<h1 style="margin:4px 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:30px;line-height:1.15;color:#241f1a">${esc(m.nome)}</h1>
<p style="margin:0 0 10px">${esc(abertura)}</p>
<p style="margin:0;color:#3d372f">${esc(descricao)}</p>
${tabelaTamanhos}
${caixaOferta}
${fecho ? `<p style="margin:16px 0 0;font-size:14px;color:${t.suave}">${esc(fecho)}</p>` : ""}
<p style="margin:22px 0 24px;text-align:center"><a href="${link}?l={ficha}" style="display:inline-block;background:${t.botao};color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:15px 34px;border-radius:999px">Quero essa cadeira</a></p>
</td></tr>
${blocoSelos}
${blocoAvaliacao}
${blocoVale}
${blocoOutras}
${blocoInsta}
<tr><td style="padding:16px 28px 20px;border-top:1px solid ${t.linha};text-align:center;font-size:12px;line-height:1.7;color:${t.suave}">
Feita à mão no Ateliê SentArte, enviamos para todo o Brasil.<br>${redes}<br>
Você recebe este e-mail porque pediu novidades e cupons do ateliê. <a href="{sair}" style="color:${t.suave}">Não quero mais receber</a>
</td></tr>
</table></td></tr></table></body></html>`;

  return { assunto, texto: `Cadeira da vez: ${m.nome}`, textoPronto: texto, html, botaoLink: `/cadeira/${p.slug}` };
}

/** Preview of the next e-mail for one address (admin "mandar um teste"). */
export async function exemploSemanal(email: string) {
  const [cfg, estado, content] = await Promise.all([lerConfigSemanal(), estadoSemanal(), getContent()]);
  if (!estado.proxima) return null;
  return emailDaCampanha(await campanhaDaCadeira(estado.proxima, cfg, content, estado.feitas), { email, nome: "Maria" });
}

let ultimaTentativa = 0;

/**
 * Called from the reminders' run: queues today's chair when it's a sending day. Cheap otherwise.
 * Every time it goes, the atelier's own Gmail gets a copy too (user 2026-12-14: "sempre que mandar
 * mande para mim também"). `conteudo` only for scripts outside Next (getContent needs its cache).
 */
export async function talvezCadeiraDaSemana(conteudo?: SiteContent): Promise<void> {
  if (!redisAtivo() || Date.now() - ultimaTentativa < 10 * 60_000) return;
  ultimaTentativa = Date.now();
  const cfg = await lerConfigSemanal();
  if (!cfg.ligado) return;
  const hoje = diaBR();
  if (!diasDeEnvio(cfg, hoje).includes(diaDaSemana(hoje)) || horaBR() < HORA_MIN) return;
  const [ja] = (await redis([["GET", K.dia(hoje)]])) as (string | null)[];
  if (ja) return;
  if (!(await listarAssinantes()).length) return;
  const content = conteudo ?? (await getContent());
  // a date e-mail (Mães, Consumidor…) goes today: skip, so nobody gets two (user 2026-12-15)
  if (await import("./automacoes").then((m) => m.emailDeDataHoje(content)).catch(() => false)) return;
  const ordem = ordemDasCadeiras(produtosDaLoja(content));
  if (!ordem.length) return;
  const [vez] = await redis([["SET", K.dia(hoje), "enviando", "NX", "EX", 3 * 24 * 3600]]);
  if (vez !== "OK") return;
  try {
    const [enviadas, total] = (await redis([["SMEMBERS", K.enviadas], ["LLEN", K.historico]])) as [string[], number];
    const feitas = new Set(enviadas ?? []);
    let p = ordem.find((x) => !feitas.has(x.slug));
    if (!p) {
      // every chair went once: a new round
      await redis([["DEL", K.enviadas]]);
      p = ordem[0];
    }
    const dados = await campanhaDaCadeira(p, cfg, content, Number(total) || 0, hoje);
    const c = await criarCampanha(dados);
    await redis([
      ["SADD", K.enviadas, p.slug],
      ["LPUSH", K.historico, JSON.stringify({ em: Date.now(), slug: p.slug, nome: p.base.nome, campanha: c.id })],
      ["LTRIM", K.historico, 0, 199],
      ["SET", K.dia(hoje), c.id, "EX", 3 * 24 * 3600],
    ]);
    const { email: gmail } = await estadoAvisos().catch(() => ({ email: null as string | null }));
    if (gmail) {
      const m = emailDaCampanha(dados, { email: gmail, nome: "" });
      await mandarEmailAoCliente(gmail, `[Cópia do que foi para a lista] ${m.assunto}`, m.texto, m.html).catch((err) => console.error("cópia cadeira da vez", err));
    }
  } catch (err) {
    // let a later run try again today
    await redis([["DEL", K.dia(hoje)]]).catch(() => {});
    throw err;
  }
}
