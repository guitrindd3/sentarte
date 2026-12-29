import "server-only";
import { randomInt } from "crypto";
import { abrirCorreio, avisarAtelie, estadoAvisos, type CorreioAberto } from "./avisos";
import { avaliacoesPendentes } from "./avaliacoes";
import { ordemDasCadeiras } from "./cadeira-semana";
import { carrinhosParados, esquecerCarrinho, fichaDaLista, lerCarrinho, visitasParadas } from "./carrinho-esquecido";
import { criarCampanha } from "./campanhas";
import { lerPedido, pedidosRecentes, type PedidoCliente } from "./clientes";
import { cuponsAutomaticos, listarCupons, salvarCupom } from "./cupons-store";
import { diaDaBlackFriday } from "./black-friday";
import { CODIGO_NATAL, PERCENTUAL_NATAL } from "./natal";
import { CODIGO_ANO_NOVO, PERCENTUAL_ANO_NOVO } from "./ano-novo";
import { anosDeSentarte, CODIGO_ANIVERSARIO, PERCENTUAL_ANIVERSARIO } from "./aniversario-sentarte";
import { DATAS_DO_ANO } from "./faixas-calendario";
import { textosDaPagina } from "./textos-paginas";
import type { SiteContent } from "./content-schema";
import { getContent } from "./content-store";
import type { Cupom } from "./cupom";
import { diaBR, relatorio } from "./estatisticas";
import { MINIATURAS_EMAIL } from "./fotos-email";
import { grupoDoModelo } from "./grupos";
import { lerCupomDeBoasVindas, linkSair, listarAssinantes, type Assinante } from "./lista-email";
import { saldoMelhorEnvio } from "./melhor-envio";
import { listarColecoes, numerosDasColecoes, situacaoDe, type Colecao } from "./colecoes";
import { diaUtil, hojeBR } from "./prazo-entrega";
import { linkRastreio } from "./rastreio";
import { SITE_URL } from "./nav";
import { PARCELAS_MAX, PIX_DESCONTO, PRAZO_PRODUCAO_DIAS_UTEIS, precoDoModelo, TIPOS_CADEIRA, tiposDoModelo, type TipoCadeira } from "./offer";
import { produtosDaLoja, type Produto } from "./produtos";
import { redis, redisAtivo } from "./redis";

// Automatic e-mails picked by the user on 2026-12-14 ("quero do 1 ao 4"):
// 1. the welcome coupon about to expire — people on the list whose one-use OLA…
//    code is still unused get a reminder 1–3 days before it ends;
// 2. a welcome series for people who joined through the coupon window or a
//    collection waiting list: day 3 "como a sua cadeira é feita", day 7 "as
//    mais pedidas" (skipped if they already bought);
// 3. every Monday a summary of the week to the atelier's own Gmail;
// 4. "um ano com a sua cadeira": a year after a paid order whose buyer is on
//    the list, care tips + a one-use 10% coupon (VOLTA…) for the next chair.
// Later the same day ("quero 1 o 2 e o 3"):
// 8. "ainda pensando nela?" — a list member who opened the same chair's page on 2+
//    visits without buying gets that chair + customer photos + the usual answers;
// 9. vigia do site — once a day the homepage, the Google feed, every product link
//    and image in it are fetched (also as Googlebot); problems → phone push + e-mail;
// 10. convite para o Google — whoever reviews from their order page gets a thank-you
//    e-mail inviting them to post the same review on Google (every star count:
//    Google forbids asking only happy customers).
// On 2026-12-15 ("manda oque vc me sugerriu"):
// 11. pedido parado no correio — posted 10+ business days ago and not delivered → push +
//     e-mail to the atelier, and (with Melhor Envio tracking) a "estamos de olho" note to
//     the customer; also a paid label not posted in 2 business days, and "não entregue";
// 12. saldo baixo no Melhor Envio — paid chairs waiting for a label cost more than the
//     wallet holds → push + e-mail (once a day);
// 13. cliente da casa — when a numbered collection goes on waiting list / opens, list
//     members with 2+ paid orders hear first, with a one-use 10% FIEL… coupon.
// Then ("carrinho esquecido e interessante... datas comemorativas sozinhas...
// e o 5 faça"):
// 5. carrinho esquecido — a list member's cart left 20–72 h (lib/carrinho-esquecido.ts);
// 6. datas comemorativas — Carnaval, Mães, Namorados, Pais, Crianças: a themed
//    campaign to the list 10 days before the "peça até" deadline of the top strip;
// 7. pedido de foto — 20–45 days after "entregue", buyers are asked for a photo of
//    the chair; when the admin approves a review with a photo sent from that
//    order's page, `recompensarFoto` mails a one-use 10% FOTO… coupon.
// Every customer e-mail goes only to people on the list (consent) and carries
// the unsubscribe link. All run from talvezRodarLembretes (lib/lembretes.ts:
// daily cron + site visits), each once per person/step via NX keys.

const DIA = 86_400_000;
/** The welcome series starts with people who joined from this day on (launch), never the older ones. */
const SERIE_DESDE = Date.parse("2026-12-13T03:00:00Z");
const ANIVERSARIO_PCT = 10;
const ANIVERSARIO_DIAS = 30;

const K = {
  feito: (o: string) => `auto:${o}`,
  aniversarios: "aniversarios",
  aniversario: (ref: string) => `aniversario:${ref}`,
};

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const abs = (u: string) => (/^https?:\/\//.test(u) ? u : `${SITE_URL}${u.startsWith("/") ? "" : "/"}${u}`);
const dataBR = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");
const primeiroNome = (n?: string) => n?.trim().split(/\s+/)[0] ?? "";
const diasAte = (hoje: string, fim: string) => Math.round((Date.parse(`${fim}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / DIA);

/** One-shot guard: true the first time only. */
async function primeiraVez(chave: string, dias = 400) {
  const [ok] = await redis([["SET", K.feito(chave), 1, "NX", "EX", dias * 86400]]);
  return ok === "OK";
}
const desfazer = (chave: string) => redis([["DEL", K.feito(chave)]]).catch(() => {});

// --- shared look ------------------------------------------------------------------

type Email = { assunto: string; texto: string; html: string; cabecalhos?: Record<string, string> };

function envelope(o: { assunto: string; previa: string; corpo: string; sair?: string; rodape?: string; motivo?: string }) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.assunto)}</title></head>
<body style="margin:0;background:#faf7f2;font-family:Arial,Helvetica,sans-serif;color:#241f1a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.previa)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f2;padding:20px 10px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffefb;border-radius:16px;overflow:hidden;border:1px solid #d9c9ac">
<tr><td style="background:#241c14;padding:18px 28px;text-align:center;font-family:Georgia,'Times New Roman',serif;color:#f4ead8;font-size:20px;letter-spacing:1px">Ateliê SentArte</td></tr>
${o.corpo}
<tr><td style="padding:16px 28px 20px;border-top:1px solid #d9c9ac;text-align:center;font-size:12px;line-height:1.7;color:#5c584f">
${o.rodape ?? "Feita à mão no Ateliê SentArte, enviamos para todo o Brasil."}<br><a href="${SITE_URL}" style="color:#5c584f">sentarte.com.br</a>${o.sair ? `<br>${o.motivo ?? "Você recebe este e-mail porque pediu novidades e cupons do ateliê."} <a href="${esc(o.sair)}" style="color:#5c584f">Não quero mais receber</a>` : ""}
</td></tr>
</table></td></tr></table></body></html>`;
  return html;
}

const paragrafo = (t: string, estilo = "") => `<p style="margin:0 0 12px;${estilo}">${t}</p>`;
const botao = (texto: string, link: string) =>
  `<p style="margin:20px 0 6px;text-align:center"><a href="${esc(link)}" style="display:inline-block;background:#1f9d55;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:15px 34px;border-radius:999px">${esc(texto)}</a></p>`;
const caixaCupom = (codigo: string, linha: string, extra = "") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 6px"><tr><td style="border:2px dashed #c9a24a;background:#fbf3e1;border-radius:12px;padding:16px 18px;text-align:center">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#8a5a2b">${linha}</div>
<div style="margin-top:10px"><span style="display:inline-block;background:#ffffff;border:1px solid #d9c9ac;border-radius:8px;padding:8px 14px;font-family:'Courier New',monospace;font-size:17px;font-weight:bold;letter-spacing:1px">${esc(codigo)}</span></div>
<div style="margin-top:6px;font-size:12px;color:#5c584f">Digite no carrinho, em "Tem cupom de desconto?"${extra}</div></td></tr></table>`;
const corpoTexto = (html: string) => `<tr><td style="padding:24px 28px 18px;font-size:15px;line-height:1.6">${html}</td></tr>`;

function cabecalhosSair(sair: string) {
  return { "List-Unsubscribe": `<${sair.replace("/sair-da-lista?", "/api/sair?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" };
}

function grade(produtos: Produto[], tipo: TipoCadeira = "normal", sufixo = "") {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 4px"><tr>${produtos
    .map((o) => {
      const v = precoDoModelo(o.base, grupoDoModelo(o.base) === "desenhos", tipo);
      const img = MINIATURAS_EMAIL.has(o.slug) ? `${SITE_URL}/email/${o.slug}.jpg` : abs(o.base.imagemUrl!);
      return `<td width="33%" valign="top" style="padding:0 4px"><a href="${SITE_URL}/cadeira/${o.slug}${tipo === "normal" ? "" : `?tamanho=${tipo}`}${sufixo}" style="text-decoration:none;color:#241f1a"><img src="${esc(img)}" alt="${esc(o.base.nome)}" width="160" style="display:block;width:100%;height:auto;border-radius:10px;border:0"><div style="font-size:14px;font-weight:bold;margin-top:8px">${esc(o.base.nome)}</div><div style="font-size:12px;color:#5c584f">${tipo === "normal" ? "" : `${TIPOS_CADEIRA[tipo].curto}: `}${brl(v)}</div></a></td>`;
    })
    .join("")}</tr></table>`;
}

// --- 1. welcome coupon about to expire --------------------------------------------

export function emailCupomVencendo(a: Pick<Assinante, "email" | "nome">, c: Pick<Cupom, "codigo" | "valor" | "tipo" | "validoAte">, faltam: number): Email {
  const nome = primeiroNome(a.nome);
  const rotulo = c.tipo === "percentual" ? `${c.valor.toLocaleString("pt-BR")}%` : brl(c.valor);
  const quando = faltam <= 0 ? "hoje" : faltam === 1 ? "amanhã" : `em ${faltam} dias`;
  const assunto = `${nome ? `${nome}, seu` : "Seu"} cupom de ${rotulo} acaba ${quando}`;
  const sair = linkSair(a.email);
  const ate = c.validoAte ? dataBR(c.validoAte) : "";
  const corpo = corpoTexto(
    paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! Passando para lembrar: o cupom de boas-vindas que você pegou no site acaba <strong>${quando}</strong>${ate ? ` (${ate})` : ""}.`) +
      paragrafo("Ele vale na primeira cadeira, de qualquer modelo e tamanho. Cada uma é trançada à mão aqui no ateliê.") +
      caixaCupom(c.codigo, `${rotulo} de desconto`, ate ? `. Vale até ${ate}.` : "") +
      botao("Escolher a minha cadeira", SITE_URL) +
      paragrafo(`Ficou com dúvida de modelo, cor ou tamanho? É só responder este e-mail.`, "font-size:14px;color:#5c584f;margin-top:14px")
  );
  const html = envelope({ assunto, previa: `O cupom ${c.codigo} acaba ${quando}. Ainda dá tempo!`, corpo, sair });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! O cupom de boas-vindas que você pegou no site acaba ${quando}${ate ? ` (${ate})` : ""}.`,
    "",
    `Cupom ${c.codigo}: ${rotulo} de desconto na primeira cadeira.`,
    "",
    `Escolher a minha cadeira: ${SITE_URL}`,
    "",
    `Não quer mais receber estes e-mails? ${sair}`,
  ].join("\n");
  return { assunto, texto, html, cabecalhos: cabecalhosSair(sair) };
}

async function cuponsVencendo(correio: CorreioAberto, lista: Assinante[]) {
  const [bruto] = (await redis([["HGETALL", "boasvindas:por-email"]])) as string[][];
  const hoje = diaBR();
  const naLista = new Map(lista.map((a) => [a.email, a]));
  let n = 0;
  for (let i = 0; i + 1 < (bruto ?? []).length; i += 2) {
    const a = naLista.get(bruto[i]);
    const codigo = bruto[i + 1];
    if (!a || !codigo.startsWith("OLA")) continue; // the admin's shared coupons have no per-person expiry
    const c = await lerCupomDeBoasVindas(codigo);
    if (!c?.validoAte || !c.ativo) continue;
    const faltam = diasAte(hoje, c.validoAte);
    if (faltam < 0 || faltam > 3) continue;
    const [usos] = (await redis([["HGET", "cupons:usos", codigo]])) as (string | null)[];
    if (Number(usos) > 0) continue;
    const chave = `cupom-vence:${codigo}`;
    if (!(await primeiraVez(chave, 60))) continue;
    try {
      const m = emailCupomVencendo(a, c, faltam);
      await correio.enviar(a.email, m.assunto, m.texto, m.html, m.cabecalhos);
      n++;
    } catch (err) {
      await desfazer(chave);
      console.error("cupom vencendo", err);
    }
  }
  return n;
}

// --- 2. welcome series ------------------------------------------------------------

export function emailComoEFeita(a: Pick<Assinante, "email" | "nome">): Email {
  const nome = primeiroNome(a.nome);
  const assunto = `${nome ? `${nome}, veja` : "Veja"} como a sua cadeira nasce no ateliê`;
  const sair = linkSair(a.email);
  const passos = [
    ["1", "Você escolhe", "O modelo do site ou um desenho seu no Monte a sua trama: cores, tamanho, nome no encosto, braço de madeira, tassel."],
    ["2", "A gente trança à mão", "Fio por fio, em corda náutica sobre estrutura de alumínio. Cada cadeira leva horas e sai única."],
    ["3", "Chega na sua casa", "Enviamos para todo o Brasil, com rastreio. Você acompanha cada etapa, e às vezes com foto da sua cadeira sendo feita."],
  ];
  const corpo =
    `<tr><td style="padding:0"><img src="${SITE_URL}/photos/thread-spools.jpg" alt="Fios do ateliê" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0"></td></tr>` +
    corpoTexto(
      `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">Feita à mão, do primeiro ao último fio</h1>` +
        paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! Você entrou na lista do Ateliê SentArte há poucos dias. Hoje queremos te mostrar como cada cadeira é feita.`) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 6px">${passos
          .map(
            ([n, t, d]) =>
              `<tr><td width="44" valign="top" style="padding:0 0 14px"><div style="width:32px;height:32px;border-radius:50%;background:#241c14;color:#f4ead8;text-align:center;line-height:32px;font-weight:bold;font-family:Georgia,serif">${n}</div></td><td valign="top" style="padding:0 0 14px"><strong>${t}</strong><br><span style="color:#3d372f">${d}</span></td></tr>`
          )
          .join("")}</table>` +
        paragrafo("Quer criar a sua do zero? No Monte a sua trama você escolhe o desenho e vê a cadeira pronta na hora.") +
        botao("Montar a minha cadeira", `${SITE_URL}/personalizar`) +
        paragrafo(`<a href="${SITE_URL}/sobre" style="color:#177a42">Conheça a história do ateliê</a>`, "text-align:center;font-size:14px;margin-top:10px")
    );
  const html = envelope({ assunto, previa: "Fio por fio, em corda náutica: veja como a sua cadeira é feita.", corpo, sair });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! Hoje queremos te mostrar como cada cadeira é feita no Ateliê SentArte.`,
    "",
    ...passos.map(([n, t, d]) => `${n}. ${t}: ${d}`),
    "",
    `Montar a minha cadeira: ${SITE_URL}/personalizar`,
    "",
    `Não quer mais receber estes e-mails? ${sair}`,
  ].join("\n");
  return { assunto, texto, html, cabecalhos: cabecalhosSair(sair) };
}

/** The chairs that sold most in the recent paid orders, filled up with the catalog order. */
function maisPedidas(content: SiteContent, pedidos: PedidoCliente[], n = 3) {
  const ordem = ordemDasCadeiras(produtosDaLoja(content));
  const pagos = pedidos.filter((p) => p.status === "pago");
  const conta = ordem.map((p) => ({ p, n: pagos.filter((o) => o.itens.some((i) => i.includes(p.base.nome))).length }));
  return conta
    .sort((a, b) => b.n - a.n)
    .slice(0, n)
    .map((x) => x.p);
}

export async function emailMaisPedidas(a: Pick<Assinante, "email" | "nome">, content: SiteContent, pedidos: PedidoCliente[], cupom?: Cupom | null): Promise<Email> {
  const nome = primeiroNome(a.nome);
  const assunto = `As cadeiras mais pedidas do ateliê${nome ? `, ${nome}` : ""}`;
  const sair = linkSair(a.email);
  const top = maisPedidas(content, pedidos);
  const ate = cupom?.validoAte ? dataBR(cupom.validoAte) : "";
  const rotulo = cupom ? (cupom.tipo === "percentual" ? `${cupom.valor.toLocaleString("pt-BR")}%` : brl(cupom.valor)) : "";
  const corpo = corpoTexto(
    `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">As queridinhas da praia</h1>` +
      paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! Ainda escolhendo? Estas são as cadeiras que mais saem do ateliê:`) +
      grade(top) +
      (cupom ? caixaCupom(cupom.codigo, `Seu cupom de ${rotulo} ainda vale`, ate ? `. Até ${ate}.` : "") : "") +
      botao("Ver todas as cadeiras", `${SITE_URL}/categoria/cadeiras`) +
      paragrafo("Todas vêm em infantil, normal e reclinável 8 posições, e podem levar um nome trançado no encosto.", "font-size:14px;color:#5c584f;margin-top:14px")
  );
  const html = envelope({ assunto, previa: `${top.map((p) => p.base.nome).join(", ")}: as que mais saem do ateliê.`, corpo, sair });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! Estas são as cadeiras que mais saem do ateliê:`,
    "",
    ...top.map((p) => `- ${p.base.nome}: ${SITE_URL}/cadeira/${p.slug}`),
    "",
    cupom ? `Seu cupom ${cupom.codigo} (${rotulo}) ainda vale${ate ? ` até ${ate}` : ""}.` : "",
    `Ver todas as cadeiras: ${SITE_URL}/categoria/cadeiras`,
    "",
    `Não quer mais receber estes e-mails? ${sair}`,
  ]
    .filter((l, i, arr) => l !== "" || arr[i - 1] !== "")
    .join("\n");
  return { assunto, texto, html, cabecalhos: cabecalhosSair(sair) };
}

async function serieBoasVindas(correio: CorreioAberto, lista: Assinante[], content: SiteContent, pedidos: PedidoCliente[]) {
  const agora = Date.now();
  const compraram = new Set(pedidos.filter((p) => p.status === "pago").map((p) => p.entrega?.email?.toLowerCase()).filter(Boolean));
  let n = 0;
  for (const a of lista) {
    if (a.em < SERIE_DESDE || a.origem === "compra") continue;
    const dias = (agora - a.em) / DIA;
    const passo = dias >= 7 && dias < 14 ? 2 : dias >= 3 && dias < 10 ? 1 : 0;
    if (!passo) continue;
    if (passo === 2 && compraram.has(a.email)) continue;
    const chave = `serie:${passo}:${a.email}`;
    if (!(await primeiraVez(chave))) continue;
    try {
      let m: Email;
      if (passo === 1) m = emailComoEFeita(a);
      else {
        const [codigo] = (await redis([["HGET", "boasvindas:por-email", a.email]])) as (string | null)[];
        const c = codigo?.startsWith("OLA") ? await lerCupomDeBoasVindas(codigo) : null;
        const [usos] = codigo ? ((await redis([["HGET", "cupons:usos", codigo]])) as (string | null)[]) : [null];
        const valendo = c && c.ativo && (!c.validoAte || c.validoAte >= diaBR()) && !(Number(usos) > 0) ? c : null;
        m = await emailMaisPedidas(a, content, pedidos, valendo);
      }
      await correio.enviar(a.email, m.assunto, m.texto, m.html, m.cabecalhos);
      n++;
    } catch (err) {
      await desfazer(chave);
      console.error("serie boas-vindas", err);
    }
  }
  return n;
}

// --- 3. weekly summary to the atelier ---------------------------------------------

export async function resumoDaSemana(): Promise<Email> {
  const agora = Date.now();
  const [pedidos, rel, lista, saldo, pendentes, content] = await Promise.all([
    pedidosRecentes(150),
    relatorio(7),
    listarAssinantes(),
    saldoMelhorEnvio().catch(() => null),
    avaliacoesPendentes().catch(() => []),
    getContent(),
  ]);
  const pagos = (de: number, ate: number) => pedidos.filter((p) => p.status === "pago" && (p.pagoEm ?? p.em) >= de && (p.pagoEm ?? p.em) < ate);
  const semana = pagos(agora - 7 * DIA, agora + 1);
  const anterior = pagos(agora - 14 * DIA, agora - 7 * DIA);
  const total = semana.reduce((s, p) => s + p.valor, 0);
  const totalAnt = anterior.reduce((s, p) => s + p.valor, 0);
  const variacao = totalAnt > 0 ? Math.round(((total - totalAnt) / totalAnt) * 100) : null;
  const paraFazer = pedidos.filter((p) => p.status === "pago" && (!p.etapa || p.etapa === "producao"));
  const tentaram = [
    ...new Map(
      pedidos
        .filter((p) => agora - p.em < 7 * DIA && (p.status === "recusado" || (p.status === "aguardando" && agora - p.em > 30 * 60000)))
        .filter((p) => !pedidos.some((o) => o.status === "pago" && o.whatsapp === p.whatsapp && o.em >= p.em))
        .map((p) => [p.whatsapp, p])
    ).values(),
  ];
  const novos = lista.filter((a) => agora - a.em < 7 * DIA);
  const produtos = produtosDaLoja(content);
  const vistas = rel.grupos.pag
    .filter((x) => x.nome.startsWith("/cadeira/"))
    .map((x) => ({ nome: produtos.find((p) => x.nome.split("?")[0] === `/cadeira/${p.slug}`)?.base.nome ?? x.nome, n: x.n }))
    .reduce<{ nome: string; n: number }[]>((acc, x) => {
      const j = acc.find((y) => y.nome === x.nome);
      if (j) j.n += x.n;
      else acc.push({ ...x });
      return acc;
    }, [])
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);
  const [hist] = (await redis([["LRANGE", "semanal:historico", 0, 6]])) as string[][];
  const enviadas = (hist ?? [])
    .map((h) => {
      try {
        return JSON.parse(h) as { em: number; nome: string };
      } catch {
        return null;
      }
    })
    .filter((h): h is { em: number; nome: string } => Boolean(h && agora - h.em < 7 * DIA));

  const numero = (rotulo: string, valor: string, sub = "") =>
    `<td width="33%" valign="top" style="padding:0 4px"><div style="border:1px solid #d9c9ac;border-radius:10px;padding:12px 8px;text-align:center;background:#ffffff"><div style="font-size:12px;color:#5c584f">${rotulo}</div><div style="font-size:20px;font-weight:bold;margin-top:4px">${valor}</div>${sub ? `<div style="font-size:12px;color:#5c584f;margin-top:2px">${sub}</div>` : ""}</div></td>`;
  const secao = (titulo: string, itens: string[], vazio: string) =>
    `<div style="font-family:Georgia,'Times New Roman',serif;font-size:18px;margin:22px 0 8px">${titulo}</div>${
      itens.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e6dcc8">${itens.map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e6dcc8;font-size:14px">${i}</td></tr>`).join("")}</table>` : `<div style="font-size:14px;color:#5c584f">${vazio}</div>`
    }`;
  const de = new Date(agora - 6 * DIA).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  const ate = new Date(agora).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
  const assunto = `Resumo da semana do ateliê: ${semana.length} ${semana.length === 1 ? "venda" : "vendas"}, ${brl(total)}`;

  const corpo = corpoTexto(
    `<h1 style="margin:0 0 4px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:26px">Sua semana no ateliê</h1><div style="font-size:13px;color:#5c584f;margin-bottom:16px">De ${de} a ${ate}</div>` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${numero("Vendas pagas", String(semana.length), brl(total))}${numero(
        "Visitantes",
        String(rel.visitantes),
        `${rel.views} páginas vistas`
      )}${numero("Para fazer e enviar", String(paraFazer.length), paraFazer.length ? "pedidos pagos" : "tudo em dia")}</tr></table>` +
      (variacao !== null
        ? `<div style="font-size:13px;color:#5c584f;margin-top:8px;text-align:center">${variacao >= 0 ? `${variacao}% a mais` : `${-variacao}% a menos`} que na semana anterior (${brl(totalAnt)})</div>`
        : "") +
      secao(
        "Vendas da semana",
        semana.map((p) => `<strong>${esc(primeiroNome(p.nome))}</strong>, ${esc(p.cidade || "")}: ${brl(p.valor)}<br><span style="color:#5c584f;font-size:13px">${esc(p.itens.join("; ").slice(0, 140))}</span>`),
        "Nenhuma venda paga nesta semana."
      ) +
      secao(
        "Tentaram comprar e não conseguiram",
        tentaram.map((p) => `<strong>${esc(p.nome)}</strong> (${esc(p.cidade || "")}), ${brl(p.valor)}: ${p.status === "recusado" ? "cartão recusado" : "não terminou de pagar"}`),
        "Ninguém travou no pagamento."
      ) +
      secao("Cadeiras mais vistas", vistas.map((v) => `${esc(v.nome)}: ${v.n} ${v.n === 1 ? "visita" : "visitas"}`), "Sem visitas a páginas de cadeira.") +
      secao(
        "Lista de e-mails",
        [
          `${lista.length} ${lista.length === 1 ? "pessoa" : "pessoas"} na lista${novos.length ? `, ${novos.length} ${novos.length === 1 ? "entrou" : "entraram"} nesta semana` : ""}.`,
          ...(enviadas.length ? [`Cadeira da vez enviada: ${enviadas.map((e) => esc(e.nome)).join(", ")}.`] : []),
        ],
        ""
      ) +
      secao(
        "Para ficar de olho",
        [
          `${rel.carrinho} ${rel.carrinho === 1 ? "cadeira posta" : "cadeiras postas"} no carrinho e ${rel.whatsapp} ${rel.whatsapp === 1 ? "clique" : "cliques"} no WhatsApp.`,
          ...(saldo !== null ? [`Saldo no Melhor Envio: ${brl(saldo)}${saldo < 40 && paraFazer.length ? " (pouco para as etiquetas!)" : ""}.`] : []),
          ...(pendentes.length ? [`${pendentes.length} ${pendentes.length === 1 ? "avaliação esperando" : "avaliações esperando"} a sua aprovação.`] : []),
        ],
        ""
      ) +
      botao("Abrir o painel", `${SITE_URL}/admin`)
  );
  const html = envelope({ assunto, previa: `${semana.length} vendas, ${rel.visitantes} visitantes, ${paraFazer.length} pedidos para fazer.`, corpo, rodape: "Resumo automático de toda segunda-feira, só para o ateliê." });
  const texto = [
    `Sua semana no ateliê (${de} a ${ate})`,
    "",
    `Vendas pagas: ${semana.length} (${brl(total)})${variacao !== null ? `, ${variacao >= 0 ? `${variacao}% a mais` : `${-variacao}% a menos`} que na semana anterior` : ""}`,
    `Visitantes: ${rel.visitantes} (${rel.views} páginas)`,
    `Pedidos para fazer e enviar: ${paraFazer.length}`,
    `Tentaram comprar e não conseguiram: ${tentaram.length}`,
    `Lista de e-mails: ${lista.length} (${novos.length} novos)`,
    saldo !== null ? `Saldo no Melhor Envio: ${brl(saldo)}` : "",
    "",
    `Painel: ${SITE_URL}/admin`,
  ]
    .filter((l, i, arr) => l !== "" || arr[i - 1] !== "")
    .join("\n");
  return { assunto, texto, html };
}

async function resumoSemanal(correio: CorreioAberto) {
  const hoje = diaBR();
  if (new Date(`${hoje}T12:00:00Z`).getUTCDay() !== 1) return 0; // Mondays
  const chave = `resumo:${hoje}`;
  if (!(await primeiraVez(chave, 10))) return 0;
  try {
    const m = await resumoDaSemana();
    await correio.enviar(correio.email, m.assunto, m.texto, m.html);
    return 1;
  } catch (err) {
    await desfazer(chave);
    console.error("resumo semanal", err);
    return 0;
  }
}

// --- 4. one year with the chair ---------------------------------------------------

type Aniversario = { ref: string; email: string; nome: string; pagoEm: number; cadeira?: string };

/** Called on an order's first "pago" (lib/clientes.ts marcarPedido): keeps what the yearly e-mail needs, only for buyers on the list. */
export async function guardarAniversario(p: PedidoCliente) {
  const email = p.entrega?.email?.trim().toLowerCase();
  if (!email || p.origem === "painel" || !p.porTipo) return;
  const [naLista] = (await redis([["HEXISTS", "emails:lista", email]])) as number[];
  if (!Number(naLista)) return;
  const cadeira = p.itens[0]?.replace(/^\d+x\s*/, "").split(" — ")[0];
  const a: Aniversario = { ref: p.ref, email, nome: primeiroNome(p.nome), pagoEm: p.pagoEm ?? Date.now(), cadeira };
  await redis([
    ["SET", K.aniversario(p.ref), JSON.stringify(a), "EX", 400 * 86400],
    ["ZADD", K.aniversarios, a.pagoEm, p.ref],
  ]);
}

const LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** A one-use % code kept with the welcome codes (lib/cupons-store.ts reads OLA…, VOLTA…, FOTO… and FIEL… there). */
async function novoCupomUnico(prefixo: "VOLTA" | "FOTO" | "FIEL", pct: number, dias: number, descricao: string): Promise<Cupom> {
  for (let t = 0; t < 5; t++) {
    const codigo = `${prefixo}${Array.from({ length: 5 }, () => LETRAS[randomInt(LETRAS.length)]).join("")}`;
    const c: Cupom = {
      codigo,
      tipo: "percentual",
      valor: pct,
      minCadeiras: 1,
      automatico: false,
      ativo: true,
      validoAte: diaBR(new Date(Date.now() + dias * DIA)),
      limiteUsos: 1,
      descricao,
      criadoEm: Date.now(),
    };
    const [ok] = await redis([["HSETNX", "boasvindas:cupons", codigo, JSON.stringify(c)]]);
    if (Number(ok) === 1) return c;
  }
  throw new Error("novoCupomUnico: sem código livre");
}
const cupomDeVolta = (email: string) => novoCupomUnico("VOLTA", ANIVERSARIO_PCT, ANIVERSARIO_DIAS, `Um ano com a cadeira: ${email}`);

export function emailUmAno(a: Pick<Aniversario, "email" | "nome" | "cadeira">, c: Pick<Cupom, "codigo" | "validoAte">): Email {
  const nome = a.nome;
  const assunto = `${nome ? `${nome}, faz` : "Faz"} um ano que a sua cadeira saiu do ateliê 🎉`;
  const sair = linkSair(a.email);
  const ate = c.validoAte ? dataBR(c.validoAte) : "";
  const cuidados = [
    "Depois da praia, um banho de água doce tira o sal e a areia da corda.",
    "Seque à sombra, aberta. O sol forte o tempo todo desbota as cores com os anos.",
    "Guarde fechada, em lugar seco, longe de produtos de limpeza fortes.",
  ];
  const corpo = corpoTexto(
    `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">Um ano de praia juntos</h1>` +
      paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! Faz um ano que a sua ${a.cadeira ? esc(a.cadeira) : "cadeira"} saiu do nosso ateliê. Obrigado por levar um pedaço do nosso trabalho para os seus dias de sol.`) +
      `<div style="font-family:Georgia,'Times New Roman',serif;font-size:18px;margin:18px 0 8px">Para ela durar muitos verões</div>` +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${cuidados.map((t) => `<tr><td width="26" valign="top" style="padding:0 0 10px;color:#1f9d55;font-weight:bold">✔</td><td style="padding:0 0 10px">${t}</td></tr>`).join("")}</table>` +
      paragrafo("E se for pensar na próxima (para a família, um presente, ou a reclinável para descansar de vez), este cupom é seu:", "margin-top:12px") +
      caixaCupom(c.codigo, `${ANIVERSARIO_PCT}% na próxima cadeira`, ate ? `. Vale até ${ate}, uma vez.` : "") +
      botao("Escolher a próxima", SITE_URL) +
      paragrafo(`Gostou da sua? <a href="${SITE_URL}/avaliacoes#avaliar" style="color:#177a42">Conte para a gente</a>, isso ajuda muito o ateliê.`, "text-align:center;font-size:14px;margin-top:12px")
  );
  const html = envelope({ assunto, previa: `Cuidados para a sua cadeira durar e ${ANIVERSARIO_PCT}% na próxima.`, corpo, sair });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! Faz um ano que a sua ${a.cadeira ?? "cadeira"} saiu do nosso ateliê. Obrigado!`,
    "",
    "Para ela durar muitos verões:",
    ...cuidados.map((t) => `- ${t}`),
    "",
    `Cupom ${c.codigo}: ${ANIVERSARIO_PCT}% na próxima cadeira${ate ? `, até ${ate}` : ""}.`,
    `Escolher a próxima: ${SITE_URL}`,
    "",
    `Não quer mais receber estes e-mails? ${sair}`,
  ].join("\n");
  return { assunto, texto, html, cabecalhos: cabecalhosSair(sair) };
}

async function aniversarios(correio: CorreioAberto, lista: Assinante[]) {
  const agora = Date.now();
  const [refs] = (await redis([["ZRANGEBYSCORE", K.aniversarios, agora - 380 * DIA, agora - 365 * DIA]])) as string[][];
  if (!refs?.length) return 0;
  const naLista = new Set(lista.map((a) => a.email));
  let n = 0;
  for (const ref of refs) {
    const [bruto] = (await redis([["GET", K.aniversario(ref)]])) as (string | null)[];
    let a: Aniversario | null = null;
    try {
      a = bruto ? (JSON.parse(bruto) as Aniversario) : null;
    } catch {}
    if (!a || !naLista.has(a.email)) continue;
    const chave = `um-ano:${a.email}:${new Date(a.pagoEm).getUTCFullYear()}`;
    if (!(await primeiraVez(chave, 400))) continue;
    try {
      const c = await cupomDeVolta(a.email);
      const m = emailUmAno(a, c);
      await correio.enviar(a.email, m.assunto, m.texto, m.html, m.cabecalhos);
      n++;
    } catch (err) {
      await desfazer(chave);
      console.error("um ano", err);
    }
  }
  return n;
}


// --- 5. carrinho esquecido --------------------------------------------------------

export function emailCarrinhoEsquecido(a: Pick<Assinante, "email" | "nome">, itens: { modeloNome: string; imagemUrl?: string; quantidade: number; tipoCadeira?: string; nomePersonalizado?: string }[], cupom?: Cupom | null): Email {
  const nome = primeiroNome(a.nome);
  const um = itens.length === 1 && itens[0].quantidade === 1;
  const assunto = um ? `${nome ? `${nome}, sua` : "Sua"} cadeira ficou no carrinho` : `${nome ? `${nome}, suas` : "Suas"} cadeiras ficaram no carrinho`;
  const sair = linkSair(a.email);
  const voltar = `${SITE_URL}/voltar-carrinho/${encodeURIComponent(fichaDaLista(a.email))}`;
  const rotuloCupom = cupom ? (cupom.tipo === "percentual" ? `${cupom.valor.toLocaleString("pt-BR")}%` : brl(cupom.valor)) : "";
  const linhas = itens
    .slice(0, 6)
    .map((i) => {
      const img = i.imagemUrl ? abs(i.imagemUrl) : "";
      const det = [i.tipoCadeira && i.tipoCadeira in TIPOS_CADEIRA ? TIPOS_CADEIRA[i.tipoCadeira as TipoCadeira].curto : "", i.nomePersonalizado ? `nome "${i.nomePersonalizado}"` : "", i.quantidade > 1 ? `${i.quantidade} unidades` : ""]
        .filter(Boolean)
        .join(" · ");
      return `<tr><td width="96" valign="middle" style="padding:8px 12px 8px 0">${img ? `<img src="${esc(img)}" alt="" width="84" style="display:block;width:84px;height:auto;border-radius:8px;border:0">` : ""}</td><td valign="middle" style="padding:8px 0;font-size:15px"><strong>${esc(i.modeloNome)}</strong>${det ? `<br><span style="font-size:13px;color:#5c584f">${esc(det)}</span>` : ""}</td></tr>`;
    })
    .join("");
  const corpo = corpoTexto(
    `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">${um ? "Ela ficou te esperando" : "Elas ficaram te esperando"}</h1>` +
      paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! Você deixou ${um ? "esta cadeira" : "estas cadeiras"} no carrinho do ateliê. Guardamos tudo do jeitinho que estava:`) +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 4px;border-top:1px solid #e6dcc8;border-bottom:1px solid #e6dcc8">${linhas}</table>` +
      (cupom ? caixaCupom(cupom.codigo, `Seu cupom de ${rotuloCupom} ainda vale`, cupom.validoAte ? `. Até ${dataBR(cupom.validoAte)}.` : "") : "") +
      botao("Voltar para o carrinho", voltar) +
      paragrafo("Ficou alguma dúvida de tamanho, cor, frete ou pagamento? É só responder este e-mail que a gente ajuda.", "font-size:14px;color:#5c584f;margin-top:14px;text-align:center")
  );
  const html = envelope({ assunto, previa: "Guardamos o seu carrinho do jeitinho que estava.", corpo, sair });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! Você deixou no carrinho do ateliê:`,
    ...itens.map((i) => `- ${i.modeloNome}${i.quantidade > 1 ? ` (${i.quantidade})` : ""}`),
    "",
    cupom ? `Seu cupom ${cupom.codigo} (${rotuloCupom}) ainda vale.` : "",
    `Voltar para o carrinho: ${voltar}`,
    "",
    `Não quer mais receber estes e-mails? ${sair}`,
  ]
    .filter((l, i, arr) => l !== "" || arr[i - 1] !== "")
    .join("\n");
  return { assunto, texto, html, cabecalhos: cabecalhosSair(sair) };
}

/** The welcome OLA… coupon of this e-mail, if it's still unused and valid. */
async function cupomValendo(email: string) {
  const [codigo] = (await redis([["HGET", "boasvindas:por-email", email]])) as (string | null)[];
  if (!codigo?.startsWith("OLA")) return null;
  const [c, [usos]] = await Promise.all([lerCupomDeBoasVindas(codigo), redis([["HGET", "cupons:usos", codigo]]) as Promise<(string | null)[]>]);
  return c && c.ativo && (!c.validoAte || c.validoAte >= diaBR()) && !(Number(usos) > 0) ? c : null;
}

async function carrinhosEsquecidos(correio: CorreioAberto, lista: Assinante[], pedidos: PedidoCliente[]) {
  const agora = Date.now();
  const emails = await carrinhosParados(agora - 72 * 3600_000, agora - 20 * 3600_000);
  const naLista = new Map(lista.map((a) => [a.email, a]));
  let n = 0;
  for (const email of emails) {
    const a = naLista.get(email);
    const c = await lerCarrinho(email);
    if (!a || !c?.itens.length) continue;
    // went to pay after leaving the cart: the payment reminders (lib/lembretes.ts) take it from there
    if (pedidos.some((p) => p.entrega?.email?.toLowerCase() === email && p.em >= c.em - 3600_000)) {
      await esquecerCarrinho(email);
      continue;
    }
    const chave = `esquecido:${email}`;
    if (!(await primeiraVez(chave, 14))) continue; // at most one every 14 days
    try {
      const m = emailCarrinhoEsquecido(a, c.itens, await cupomValendo(email));
      await correio.enviar(email, m.assunto, m.texto, m.html, m.cabecalhos);
      n++;
    } catch (err) {
      await desfazer(chave);
      console.error("carrinho esquecido", err);
    }
  }
  return n;
}

// --- 6. datas comemorativas ---------------------------------------------------------

type Tema = { cor: string; texto: string; emoji: string; titulo: string; assunto: string; abertura: string; dica: string; tipo: TipoCadeira; grupos?: string[] };
const TEMAS_DATAS: Record<string, Tema> = {
  carnaval: {
    cor: "#6a2c91",
    texto: "#ffe36e",
    emoji: "🎉",
    titulo: "Carnaval na praia",
    assunto: "🎉 Feriadão de Carnaval chegando: garanta a sua cadeira",
    abertura: "Feriadão de Carnaval é praia, bloquinho e sol o dia inteiro. Bora chegar com uma cadeira que é a sua cara?",
    dica: "Do time do coração ao boho colorido, tem para todo estilo.",
    tipo: "normal",
    grupos: ["times", "boho", "outros"],
  },
  maes: {
    cor: "#a8325e",
    texto: "#fde2ea",
    emoji: "💐",
    titulo: "Dia das Mães",
    assunto: "💐 Para a mãe que ama praia: uma cadeira com o nome dela",
    abertura: "Presente de Dia das Mães que ela vai usar todo verão: uma cadeira trançada à mão, com o nome dela no encosto.",
    dica: "Escolha \"Personalizado\" e escreva o nome (ou \"Mãe\", \"Vó\"…) para trançarmos.",
    tipo: "normal",
    grupos: ["boho", "outros"],
  },
  namorados: {
    cor: "#b3202b",
    texto: "#ffe4e4",
    emoji: "❤️",
    titulo: "Dia dos Namorados",
    assunto: "❤️ Dia dos Namorados: uma cadeira para cada um (com o nome!)",
    abertura: "Que tal um par de cadeiras para os dias de praia a dois? Cada uma com um nome trançado, feitas à mão para vocês.",
    dica: "Dá para pedir as duas no mesmo pedido, cada uma com o seu nome.",
    tipo: "normal",
    grupos: ["boho", "outros", "desenhos"],
  },
  pais: {
    cor: "#1f3b5c",
    texto: "#dbe8f5",
    emoji: "👔",
    titulo: "Dia dos Pais",
    assunto: "⚽ Dia dos Pais: a cadeira do time dele, com o nome no encosto",
    abertura: "Para o pai que não perde um domingo de praia (nem um jogo do time): uma cadeira trançada à mão, com o escudo e o nome dele.",
    dica: "A reclinável 8 posições é a preferida de quem quer descansar de verdade.",
    tipo: "reclinavel",
    grupos: ["times", "outros"],
  },
  criancas: {
    cor: "#e07a1f",
    texto: "#fff1dc",
    emoji: "🧸",
    titulo: "Dia das Crianças",
    assunto: "🧸 Dia das Crianças: a cadeirinha de praia do personagem favorito",
    abertura: "Cadeira de praia do tamanho delas, com o desenho favorito e o nome trançado. A criançada ama ter a sua!",
    dica: "Todas as cadeiras vêm no tamanho infantil.",
    tipo: "infantil",
    grupos: ["desenhos", "outros", "boho"],
  },
};

const ddmm = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
const isoDe = (d: Date) => d.toISOString().slice(0, 10);

/** Which date campaign is due today (10 days before its "peça até" deadline, until 3 days before it). */
export function dataDaVez(hoje: string, antecedencia: number) {
  const ano = Number(hoje.slice(0, 4));
  for (const a of [ano, ano + 1]) {
    for (const d of DATAS_DO_ANO) {
      if (!TEMAS_DATAS[d.id]) continue;
      const dia = d.dia(a);
      const prazo = d.prazoFixo ? d.prazoFixo(a) : new Date(dia.getTime() - antecedencia * DIA);
      const de = isoDe(new Date(prazo.getTime() - 10 * DIA));
      const ate = isoDe(new Date(prazo.getTime() - 3 * DIA));
      if (hoje >= de && hoje <= ate) return { d, ano: a, dia, prazo };
    }
  }
  return null;
}

export async function campanhaDaData(id: string, dia: Date, prazo: Date, content: SiteContent) {
  const tema = TEMAS_DATAS[id];
  const ordem = ordemDasCadeiras(produtosDaLoja(content));
  const escolhidas = [...(tema.grupos ?? []).flatMap((g) => ordem.filter((p) => p.grupo === g)), ...ordem].filter((p, i, arr) => arr.findIndex((x) => x.slug === p.slug) === i).slice(0, 3);
  const auto = (await cuponsAutomaticos().catch(() => [])).filter((c) => !c.vale).sort((a, b) => a.minCadeiras - b.minCadeiras)[0];
  const ficha = "?l={ficha}";
  const linkCadeiras = `${SITE_URL}/categoria/cadeiras${ficha}`;
  const corpo =
    `<tr><td style="background:${tema.cor};padding:26px 28px;text-align:center;color:${tema.texto}"><div style="font-size:40px;line-height:1">${tema.emoji}</div><div style="font-family:Georgia,'Times New Roman',serif;font-size:30px;margin-top:8px">${tema.titulo}</div><div style="font-size:14px;margin-top:6px">${ddmm(dia)} · peça até <strong>${ddmm(prazo)}</strong> para chegar a tempo</div></td></tr>` +
    corpoTexto(
      paragrafo(`Oi, {nome}! ${esc(tema.abertura)}`) +
        grade(escolhidas, tema.tipo, ficha) +
        paragrafo(esc(tema.dica), "font-size:14px;color:#5c584f;margin-top:14px") +
        (auto ? paragrafo(`<strong>${auto.tipo === "percentual" ? `${auto.valor.toLocaleString("pt-BR")}%` : brl(auto.valor)} de desconto</strong> ${auto.minCadeiras > 1 ? `levando ${auto.minCadeiras} cadeiras ou mais` : "em qualquer cadeira"}, que já entra sozinho no carrinho. E no Pix ainda tem 2% a menos.`, "text-align:center") : "") +
        botao("Escolher o presente", linkCadeiras) +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 4px"><tr><td style="background:#f6efe3;border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.5">🎁 <strong>Não sabe qual escolher?</strong> O vale-presente chega na hora, por e-mail, e a pessoa escolhe a cadeira que quiser. <a href="${SITE_URL}/vale-presente${ficha}" style="color:#177a42;font-weight:bold">Ver os vales</a></td></tr></table>`
    );
  const html = envelope({ assunto: tema.assunto, previa: `${tema.titulo}: peça até ${ddmm(prazo)} para chegar a tempo.`, corpo, sair: "{sair}" });
  const texto = [
    `Oi, {nome}! ${tema.abertura}`,
    "",
    ...escolhidas.map((p) => `- ${p.base.nome}: ${SITE_URL}/cadeira/${p.slug}`),
    "",
    `Peça até ${ddmm(prazo)} para chegar a tempo.`,
    `Escolher o presente: ${SITE_URL}/categoria/cadeiras`,
    `Vale-presente (chega na hora): ${SITE_URL}/vale-presente`,
    "",
    "Não quer mais receber estes e-mails? {sair}",
  ].join("\n");
  return { assunto: tema.assunto, texto: `${tema.titulo} (automático)`, textoPronto: texto, html, botaoLink: "/categoria/cadeiras" };
}

async function datasComemorativas(correio: CorreioAberto, lista: Assinante[], content: SiteContent) {
  if (!lista.length) return 0;
  const antecedencia = Math.min(60, Math.max(1, Number(textosDaPagina(content.paginas, "natal").linha("antecedencia")) || 21));
  const vez = dataDaVez(diaBR(), antecedencia);
  if (!vez) return 0;
  const chave = `data:${vez.d.id}:${vez.ano}`;
  if (!(await primeiraVez(chave, 120))) return 0;
  try {
    const dados = await campanhaDaData(vez.d.id, vez.dia, vez.prazo, content);
    await criarCampanha(dados);
    // a copy to the atelier, like the cadeira da vez
    const html = dados.html.replace(/,?\s*\{nome\}/g, "").replace(/\{sair\}/g, SITE_URL).replace(/\{ficha\}/g, "");
    await correio.enviar(correio.email, `[Cópia do que foi para a lista] ${dados.assunto}`, dados.textoPronto.replace(/,?\s*\{nome\}/g, ""), html).catch(() => {});
    return 1;
  } catch (err) {
    await desfazer(chave);
    console.error("data comemorativa", err);
    return 0;
  }
}

// --- 6b. datas de venda (2026-12-15: "quero esses emails altomaticos com temas comemorativos") ---
// Sale dates, not gift dates: Dia do Consumidor (a week with a CONSUMIDORaa code),
// férias de julho (like the gift dates: 10 days before its "peça até"), Cyber Monday
// (the Monday after Black Friday, a CYBERaa code for that day) and the first day of
// summer (21/12, with the Natal/Ano Novo coupons). Each once a year, to the whole list.

type DataVenda = {
  id: string;
  /** First day it may go, and the last (if the site didn't run on the first). */
  envio: (ano: number, antecedencia: number) => { de: Date; ate: Date };
  tema: Tema & { faixa: (ano: number, antecedencia: number) => string; botao: string };
  cupom?: (ano: number) => { codigo: string; pct: number; ate: Date; linha: string };
};

const dUTC = (a: number, m: number, d: number) => new Date(Date.UTC(a, m - 1, d));
const maisDias = (d: Date, n: number) => new Date(d.getTime() + n * DIA);
const yy = (ano: number) => String(ano).slice(2);
const feriasDia = (ano: number) => dUTC(ano, 7, 10);
const feriasPrazo = (ano: number, ant: number) => maisDias(feriasDia(ano), -ant);
const cyberDia = (ano: number) => maisDias(diaDaBlackFriday(ano), 3);

const DATAS_VENDA: DataVenda[] = [
  {
    id: "consumidor",
    envio: (a) => ({ de: dUTC(a, 3, 15), ate: dUTC(a, 3, 17) }),
    cupom: (a) => ({ codigo: `CONSUMIDOR${yy(a)}`, pct: 10, ate: dUTC(a, 3, 21), linha: "Semana do Consumidor" }),
    tema: {
      cor: "#0f5268",
      texto: "#dff3f8",
      emoji: "🛍️",
      titulo: "Semana do Consumidor",
      faixa: (a) => `15 a 21/03 · cupom CONSUMIDOR${yy(a)}`,
      assunto: "🛍️ Semana do Consumidor: 10% em qualquer cadeira, só até domingo",
      abertura: "É a Semana do Consumidor, e no ateliê ela vem com desconto em todas as cadeiras trançadas à mão. Boa hora para garantir a sua antes do próximo feriadão.",
      dica: "O cupom vale para qualquer cadeira e tamanho, inclusive com o nome trançado.",
      tipo: "normal",
      grupos: ["desenhos", "times", "boho"],
      botao: "Escolher a minha cadeira",
    },
  },
  {
    id: "ferias",
    envio: (a, ant) => ({ de: maisDias(feriasPrazo(a, ant), -10), ate: maisDias(feriasPrazo(a, ant), -3) }),
    tema: {
      cor: "#e8902a",
      texto: "#fff4e0",
      emoji: "🏖️",
      titulo: "Férias de julho",
      faixa: (a, ant) => `peça até <strong>${ddmm(feriasPrazo(a, ant))}</strong> para chegar antes da viagem`,
      assunto: "🏖️ Vai para a praia nas férias de julho? Leve a sua cadeira",
      abertura: "Julho é mês de praia no Nordeste e de casa cheia no litoral. Uma cadeira leve, que dobra e vai no porta-malas, feita à mão com a sua cara.",
      dica: "Peça até a data acima para ela chegar antes das férias. Leve também uma infantil para as crianças.",
      tipo: "normal",
      grupos: ["boho", "outros", "times"],
      botao: "Escolher para a viagem",
    },
  },
  {
    id: "aniversario",
    envio: (a) => ({ de: dUTC(a, 10, 1), ate: dUTC(a, 10, 3) }),
    cupom: (a) => ({ codigo: CODIGO_ANIVERSARIO, pct: PERCENTUAL_ANIVERSARIO, ate: dUTC(a, 10, 31), linha: `${anosDeSentarte(a)} ${anosDeSentarte(a) === 1 ? "ano" : "anos"} de SentArte` }),
    tema: {
      cor: "#241c14",
      texto: "#e8c77a",
      emoji: "🎂",
      titulo: "A SentArte faz aniversário!",
      faixa: (a) => `${anosDeSentarte(a) === 1 ? "1 ano" : `${anosDeSentarte(a)} anos`} de site · ${PERCENTUAL_ANIVERSARIO}% até 31/10`,
      assunto: `🎂 A SentArte está de aniversário, e o presente é seu: ${PERCENTUAL_ANIVERSARIO}% em qualquer cadeira`,
      abertura: "Outubro é o mês do nosso aniversário! Foi em 15 de outubro que o Ateliê SentArte abriu as portas na internet, e cada cadeira trançada desde então foi para alguém como você. Para comemorar, o presente vem para você.",
      dica: "O cupom vale o mês todo, até 31 de outubro, em qualquer cadeira e tamanho, inclusive com o nome trançado. Obrigado por fazer parte dessa história!",
      tipo: "normal",
      grupos: ["boho", "desenhos", "times"],
      botao: "Escolher o meu presente",
    },
  },
  {
    id: "cyber",
    envio: (a) => ({ de: cyberDia(a), ate: cyberDia(a) }),
    cupom: (a) => ({ codigo: `CYBER${yy(a)}`, pct: 10, ate: cyberDia(a), linha: "Cyber Monday" }),
    tema: {
      cor: "#161a3a",
      texto: "#7ff0e6",
      emoji: "⚡",
      titulo: "Cyber Monday",
      faixa: (a) => `só hoje, ${ddmm(cyberDia(a))} · cupom CYBER${yy(a)}`,
      assunto: "⚡ Cyber Monday: perdeu a Black Friday? 10% só hoje",
      abertura: "A Black Friday acabou, mas quem ficou de fora ainda tem uma chance: hoje, segunda-feira, tem cupom em qualquer cadeira do ateliê.",
      dica: "Vale só até meia-noite. Dá tempo de chegar para o Natal.",
      tipo: "normal",
      grupos: ["times", "boho", "outros"],
      botao: "Aproveitar hoje",
    },
  },
  {
    id: "verao",
    envio: (a) => ({ de: dUTC(a, 12, 21), ate: dUTC(a, 12, 23) }),
    cupom: (a) => ({ codigo: CODIGO_NATAL, pct: PERCENTUAL_NATAL, ate: dUTC(a, 12, 25), linha: "Até o Natal" }),
    tema: {
      cor: "#f2b705",
      texto: "#2a1d05",
      emoji: "☀️",
      titulo: "O verão começou",
      faixa: () => "a temporada de praia está aberta",
      assunto: "☀️ O verão começou! Sua cadeira para janeiro inteiro de praia",
      abertura: "Hoje começa o verão, e janeiro está logo ali. Que tal uma cadeira trançada à mão para aproveitar a temporada inteira?",
      dica: `Depois do Natal entra o cupom ${CODIGO_ANO_NOVO} (${PERCENTUAL_ANO_NOVO}%), até 15/01. Para presente de Natal que precisa chegar já, o vale-presente vai na hora por e-mail.`,
      tipo: "normal",
      grupos: ["boho", "outros", "desenhos"],
      botao: "Escolher a minha cadeira",
    },
  },
];

/** The sale-date e-mail due today, if any. */
export function vendaDaVez(hoje: string, antecedencia: number) {
  const ano = Number(hoje.slice(0, 4));
  for (const v of DATAS_VENDA) {
    const { de, ate } = v.envio(ano, antecedencia);
    if (hoje >= isoDe(de) && hoje <= isoDe(ate)) return { v, ano };
  }
  return null;
}

/** Every sale-date first send day of a year (for the calendar / checks). */
export const diasDasVendas = (ano: number, antecedencia: number) => DATAS_VENDA.map((v) => ({ id: v.id, ...v.envio(ano, antecedencia) }));

/** Makes sure the shared code exists (never overwrites one the atelier made). */
async function garantirCupomDaData(c: { codigo: string; pct: number; ate: Date; linha: string }, ano: number) {
  if (c.codigo === CODIGO_NATAL || c.codigo === CODIGO_ANIVERSARIO) return;
  if ((await listarCupons()).some((x) => x.codigo === c.codigo)) return;
  await salvarCupom({ codigo: c.codigo, tipo: "percentual", valor: c.pct, minCadeiras: 1, automatico: false, ativo: true, validoAte: isoDe(c.ate), descricao: `${c.linha} ${ano} (e-mail automático)`, criadoEm: Date.now() });
}

export async function campanhaDeVenda(id: string, ano: number, antecedencia: number, content: SiteContent) {
  const v = DATAS_VENDA.find((x) => x.id === id)!;
  const tema = v.tema;
  const ordem = ordemDasCadeiras(produtosDaLoja(content));
  const escolhidas = [...(tema.grupos ?? []).flatMap((g) => ordem.filter((p) => p.grupo === g)), ...ordem].filter((p, i, arr) => arr.findIndex((x) => x.slug === p.slug) === i).slice(0, 3);
  const cupom = v.cupom?.(ano);
  const auto = cupom ? undefined : (await cuponsAutomaticos().catch(() => [])).filter((c) => !c.vale).sort((a, b) => a.minCadeiras - b.minCadeiras)[0];
  const ficha = "?l={ficha}";
  const linkCadeiras = `${SITE_URL}/categoria/cadeiras${ficha}`;
  const corpo =
    `<tr><td style="background:${tema.cor};padding:26px 28px;text-align:center;color:${tema.texto}"><div style="font-size:40px;line-height:1">${tema.emoji}</div><div style="font-family:Georgia,'Times New Roman',serif;font-size:30px;margin-top:8px">${tema.titulo}</div><div style="font-size:14px;margin-top:6px">${tema.faixa(ano, antecedencia)}</div></td></tr>` +
    corpoTexto(
      paragrafo(`Oi, {nome}! ${esc(tema.abertura)}`) +
        (cupom ? caixaCupom(cupom.codigo, `${cupom.pct}% de desconto`, `. Vale até ${ddmm(cupom.ate)}.`) : "") +
        grade(escolhidas, tema.tipo, ficha) +
        paragrafo(esc(tema.dica), "font-size:14px;color:#5c584f;margin-top:14px") +
        (auto ? paragrafo(`<strong>${auto.tipo === "percentual" ? `${auto.valor.toLocaleString("pt-BR")}%` : brl(auto.valor)} de desconto</strong> ${auto.minCadeiras > 1 ? `levando ${auto.minCadeiras} cadeiras ou mais` : "em qualquer cadeira"}, que já entra sozinho no carrinho. E no Pix ainda tem 2% a menos.`, "text-align:center") : "") +
        botao(tema.botao, linkCadeiras)
    );
  const html = envelope({ assunto: tema.assunto, previa: `${tema.titulo}: ${tema.faixa(ano, antecedencia).replace(/<[^>]+>/g, "")}`, corpo, sair: "{sair}" });
  const texto = [
    `Oi, {nome}! ${tema.abertura}`,
    cupom ? `Cupom ${cupom.codigo}: ${cupom.pct}% de desconto, até ${ddmm(cupom.ate)}.` : "",
    "",
    ...escolhidas.map((p) => `- ${p.base.nome}: ${SITE_URL}/cadeira/${p.slug}`),
    "",
    `${tema.botao}: ${SITE_URL}/categoria/cadeiras`,
    "",
    "Não quer mais receber estes e-mails? {sair}",
  ].join("\n");
  return { dados: { assunto: tema.assunto, texto: `${tema.titulo} (automático)`, textoPronto: texto, html, botaoLink: "/categoria/cadeiras" }, cupom };
}

async function datasDeVenda(correio: CorreioAberto, lista: Assinante[], content: SiteContent) {
  if (!lista.length) return 0;
  const antecedencia = Math.min(60, Math.max(1, Number(textosDaPagina(content.paginas, "natal").linha("antecedencia")) || 21));
  const vez = vendaDaVez(diaBR(), antecedencia);
  if (!vez) return 0;
  const chave = `venda:${vez.v.id}:${vez.ano}`;
  if (!(await primeiraVez(chave, 120))) return 0;
  try {
    const { dados, cupom } = await campanhaDeVenda(vez.v.id, vez.ano, antecedencia, content);
    if (cupom) await garantirCupomDaData(cupom, vez.ano);
    await criarCampanha(dados);
    const html = dados.html.replace(/,?\s*\{nome\}/g, "").replace(/\{sair\}/g, SITE_URL).replace(/\{ficha\}/g, "");
    await correio.enviar(correio.email, `[Cópia do que foi para a lista] ${dados.assunto}`, dados.textoPronto.replace(/,?\s*\{nome\}/g, ""), html).catch(() => {});
    return 1;
  } catch (err) {
    await desfazer(chave);
    console.error("data de venda", err);
    return 0;
  }
}

/**
 * True when a date e-mail (gift date or sale date) still goes to the list today: the
 * Cadeira da vez skips that day so nobody gets two e-mails from the atelier at once.
 */
export async function emailDeDataHoje(content: SiteContent) {
  const hoje = diaBR();
  const antecedencia = Math.min(60, Math.max(1, Number(textosDaPagina(content.paginas, "natal").linha("antecedencia")) || 21));
  const chaves: string[] = [];
  const d = dataDaVez(hoje, antecedencia);
  if (d) chaves.push(K.feito(`data:${d.d.id}:${d.ano}`));
  const v = vendaDaVez(hoje, antecedencia);
  if (v) chaves.push(K.feito(`venda:${v.v.id}:${v.ano}`));
  if (!chaves.length) return false;
  const feitos = (await redis(chaves.map((k) => ["EXISTS", k]))) as number[];
  return feitos.some((f) => !Number(f));
}

// --- 6c. time campeão (admin button) -------------------------------------------------

export function campanhaTimeCampeao(p: Produto, campeonato: string) {
  const time = p.base.nome;
  const desenho = grupoDoModelo(p.base) === "desenhos";
  const link = `${SITE_URL}/cadeira/${p.slug}?l={ficha}`;
  const foto = MINIATURAS_EMAIL.has(p.slug) ? `${SITE_URL}/email/${p.slug}.jpg` : p.base.imagemUrl ? abs(p.base.imagemUrl) : "";
  const tamanhos = tiposDoModelo(p.base)
    .map((t) => `<td width="33%" align="center" style="padding:10px 4px;border:1px solid #e6dcc8;border-radius:10px;font-size:13px"><strong>${TIPOS_CADEIRA[t].curto}</strong><br>${brl(precoDoModelo(p.base, desenho, t))}</td>`)
    .join('<td width="6"></td>');
  const assunto = `🏆 ${time} campeão${campeonato ? ` ${campeonato}` : ""}! Comemore na praia`;
  const corpo =
    `<tr><td style="background:#241c14;padding:26px 28px;text-align:center;color:#f4d77a"><div style="font-size:40px;line-height:1">🏆</div><div style="font-family:Georgia,'Times New Roman',serif;font-size:32px;margin-top:8px">É campeão!</div><div style="font-size:15px;margin-top:6px;color:#f4ead8">${esc(time)}${campeonato ? `, ${esc(campeonato)}` : ""}</div></td></tr>` +
    corpoTexto(
      paragrafo(`Oi, {nome}! Que festa! Para comemorar o título do ${esc(time)} o verão inteiro, a cadeira do time trançada à mão, com o escudo e as cores, e se quiser com o seu nome no encosto.`) +
        (foto ? `<a href="${link}"><img src="${esc(foto)}" alt="Cadeira ${esc(time)}" width="420" style="display:block;margin:6px auto 14px;width:100%;max-width:420px;height:auto;border-radius:12px;border:0"></a>` : "") +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr>${tamanhos}</tr></table>` +
        (p.base.inclui?.reclinavel ? "" : paragrafo("Tem também a infantil, para a torcida mirim, e a reclinável de 8 posições para ver o jogo deitado.", "font-size:14px;color:#5c584f")) +
        botao(`Quero a do ${time}`, link)
    );
  const html = envelope({ assunto, previa: `A cadeira do ${time}, trançada à mão, para comemorar o título.`, corpo, sair: "{sair}" });
  const texto = [`Oi, {nome}! ${time} campeão${campeonato ? ` ${campeonato}` : ""}!`, `Comemore com a cadeira do time, trançada à mão: ${SITE_URL}/cadeira/${p.slug}`, "", "Não quer mais receber estes e-mails? {sair}"].join("\n");
  return { assunto, texto: `${time} campeão (botão do painel)`, textoPronto: texto, html, botaoLink: `/cadeira/${p.slug}` };
}

// --- 7. pedido de foto --------------------------------------------------------------

const FOTO_PCT = 10;

export function emailPedidoDeFoto(p: Pick<PedidoCliente, "ref" | "nome"> & { email: string }): Email {
  const nome = primeiroNome(p.nome);
  const assunto = `${nome ? `${nome}, manda` : "Manda"} uma foto da sua cadeira na praia? 📸`;
  const link = `${SITE_URL}/acompanhar/${p.ref}#avaliar`;
  const sair = linkSair(p.email);
  const corpo = corpoTexto(
    `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">Queremos ver a sua cadeira por aí</h1>` +
      paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! A sua cadeira já está aí há algumas semanas. Já levou ela para a praia, para a piscina, para o quintal?`) +
      paragrafo(`Manda uma foto dela pra gente! Quando ela entrar na galeria de clientes do site, você ganha um <strong>cupom de ${FOTO_PCT}%</strong> para a próxima cadeira (ou para dar de presente).`) +
      botao("Mandar a minha foto", link) +
      paragrafo("É rapidinho: escolha a foto, dê as estrelas e escreva uma frase sobre ela.", "font-size:14px;color:#5c584f;text-align:center;margin-top:12px")
  );
  const html = envelope({ assunto, previa: `Mande uma foto da sua cadeira e ganhe ${FOTO_PCT}% na próxima.`, corpo, sair, motivo: "Você recebe este e-mail porque comprou no Ateliê SentArte." });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! Manda uma foto da sua cadeira pra gente?`,
    `Quando ela entrar na galeria de clientes do site, você ganha um cupom de ${FOTO_PCT}% para a próxima.`,
    "",
    `Mandar a minha foto: ${link}`,
    "",
    `Não quer mais receber estes e-mails? ${sair}`,
  ].join("\n");
  return { assunto, texto, html, cabecalhos: cabecalhosSair(sair) };
}

async function pedidosDeFoto(correio: CorreioAberto, pedidos: PedidoCliente[]) {
  const agora = Date.now();
  const [sairam] = (await redis([["SMEMBERS", "emails:sair"]])) as string[][];
  const fora = new Set(sairam ?? []);
  let n = 0;
  for (const p of pedidos) {
    const email = p.entrega?.email?.trim().toLowerCase();
    const entregue = p.etapaEm?.entregue;
    if (!email || fora.has(email) || p.status !== "pago" || p.etapa !== "entregue" || !entregue || p.origem === "painel" || !p.porTipo) continue;
    const dias = (agora - entregue) / DIA;
    if (dias < 20 || dias > 45) continue;
    const chave = `foto:${p.ref}`;
    if (!(await primeiraVez(chave, 200))) continue;
    try {
      const m = emailPedidoDeFoto({ ref: p.ref, nome: p.nome, email });
      await correio.enviar(email, m.assunto, m.texto, m.html, m.cabecalhos);
      n++;
    } catch (err) {
      await desfazer(chave);
      console.error("pedido de foto", err);
    }
  }
  return n;
}

/** A review with a photo, sent from an order's page, was approved: the customer gets the promised coupon. Once per order. */
export async function recompensarFoto(ref: string) {
  if (!redisAtivo()) return false;
  const p = await lerPedido(ref);
  const email = p?.entrega?.email?.trim().toLowerCase();
  if (!p || !email || p.status !== "pago") return false;
  const chave = `foto-premio:${ref}`;
  if (!(await primeiraVez(chave, 400))) return false;
  try {
    const c = await novoCupomUnico("FOTO", FOTO_PCT, 60, `Foto publicada: ${email}`);
    const nome = primeiroNome(p.nome);
    const sair = linkSair(email);
    const assunto = `${nome ? `${nome}, sua` : "Sua"} foto está no site! Aqui está o seu cupom 🎉`;
    const corpo = corpoTexto(
      `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">Obrigado pela foto!</h1>` +
        paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! A sua foto já está na galeria de clientes do Ateliê SentArte. Ficou linda!`) +
        paragrafo("Como prometido, este cupom é seu, para a próxima cadeira ou para presentear alguém:") +
        caixaCupom(c.codigo, `${FOTO_PCT}% de desconto`, c.validoAte ? `. Vale até ${dataBR(c.validoAte)}, uma vez.` : "") +
        botao("Ver as cadeiras", SITE_URL) +
        paragrafo(`<a href="${SITE_URL}/avaliacoes" style="color:#177a42">Ver a sua foto no site</a>`, "text-align:center;font-size:14px;margin-top:10px")
    );
    const html = envelope({ assunto, previa: `Seu cupom de ${FOTO_PCT}%: ${c.codigo}`, corpo, sair, motivo: "Você recebe este e-mail porque comprou no Ateliê SentArte." });
    const texto = [`Oi${nome ? `, ${nome}` : ""}! A sua foto já está no site. Obrigado!`, "", `Seu cupom: ${c.codigo} (${FOTO_PCT}% de desconto${c.validoAte ? `, até ${dataBR(c.validoAte)}` : ""}).`, SITE_URL].join("\n");
    const correio = await abrirCorreio();
    if (!correio) throw new Error("sem Gmail");
    try {
      await correio.enviar(email, assunto, texto, html, cabecalhosSair(sair));
    } finally {
      correio.fechar();
    }
    return true;
  } catch (err) {
    await desfazer(chave);
    console.error("recompensar foto", err);
    return false;
  }
}

// --- 8. ainda pensando nela? --------------------------------------------------------

export function emailAindaPensando(a: Pick<Assinante, "email" | "nome">, p: Produto, content: SiteContent): Email {
  const nome = primeiroNome(a.nome);
  const cadeira = p.base.nome;
  const assunto = `${nome ? `${nome}, ainda` : "Ainda"} pensando na ${cadeira}?`;
  const sair = linkSair(a.email);
  const ficha = encodeURIComponent(fichaDaLista(a.email));
  const link = `${SITE_URL}/cadeira/${p.slug}?l=${ficha}`;
  const desenho = grupoDoModelo(p.base) === "desenhos";
  const foto = MINIATURAS_EMAIL.has(p.slug) ? `${SITE_URL}/email/${p.slug}.jpg` : p.base.imagemUrl ? abs(p.base.imagemUrl) : "";
  const tamanhos = tiposDoModelo(p.base)
    .map((t) => `<td width="33%" align="center" style="padding:10px 4px;border:1px solid #e6dcc8;border-radius:10px;font-size:13px"><strong>${TIPOS_CADEIRA[t].curto}</strong><br>${brl(precoDoModelo(p.base, desenho, t))}</td>`)
    .join('<td width="6"></td>');
  const fotosClientes = content.depoimentos
    .filter((d) => d.fotoUrl)
    .slice(-3)
    .map((d) => `<td width="33%" style="padding:0 4px" valign="top"><img src="${esc(abs(d.fotoUrl!))}" alt="" width="160" style="display:block;width:100%;height:auto;border-radius:8px;border:0"><div style="font-size:12px;color:#5c584f;margin-top:4px">${esc(primeiroNome(d.nome))}${d.cidade ? `, ${esc(d.cidade)}` : ""}</div></td>`)
    .join("");
  const pergunta = (q: string, r: string) => `<p style="margin:0 0 10px"><strong>${q}</strong><br><span style="color:#5c584f">${r}</span></p>`;
  const corpo = corpoTexto(
    `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">Ainda pensando na ${esc(cadeira)}?</h1>` +
      paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! Vimos que você voltou algumas vezes para olhar essa cadeira. A gente entende, é uma escolha que vai com você para muitos verões. Separamos o que costuma ajudar a decidir:`) +
      (foto ? `<a href="${link}"><img src="${esc(foto)}" alt="${esc(cadeira)}" width="420" style="display:block;margin:6px auto 14px;width:100%;max-width:420px;height:auto;border-radius:12px;border:0"></a>` : "") +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px"><tr>${tamanhos}</tr></table>` +
      (p.base.inclui?.reclinavel ? pergunta("Qual é o tamanho?", "Ela é a reclinável, com 8 posições para deitar de verdade. As medidas estão na página.") : pergunta("Qual tamanho escolher?", "A normal serve a maioria dos adultos; a reclinável tem 8 posições para deitar de verdade; a infantil é do tamanho das crianças. As medidas estão na página.")) +
      pergunta("Quanto é o frete e quando chega?", "Coloque o seu CEP na página da cadeira: aparece na hora o valor e o dia que ela chega.") +
      pergunta("Quanto tempo para ficar pronta?", `Trançamos à mão em até ${PRAZO_PRODUCAO_DIAS_UTEIS} dias úteis, e você acompanha cada etapa pelo site.`) +
      pergunta("Como posso pagar?", `No Pix com ${Math.round(PIX_DESCONTO * 100)}% de desconto, ou em até ${PARCELAS_MAX}x no cartão.`) +
      (fotosClientes ? `<p style="margin:14px 0 8px;font-weight:bold">Cadeiras que já estão com clientes</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${fotosClientes}</tr></table>` : "") +
      botao("Ver a cadeira de novo", link) +
      paragrafo("Ficou outra dúvida? É só responder este e-mail.", "font-size:14px;color:#5c584f;text-align:center;margin-top:12px")
  );
  const html = envelope({ assunto, previa: "Tamanho, frete, prazo e fotos de clientes, tudo num lugar só.", corpo, sair });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! Ainda pensando na ${cadeira}?`,
    "",
    tiposDoModelo(p.base).map((t) => `${TIPOS_CADEIRA[t].curto} ${brl(precoDoModelo(p.base, desenho, t))}`).join(" · "),
    "Frete e data de chegada: coloque o seu CEP na página da cadeira.",
    `Feita à mão em até ${PRAZO_PRODUCAO_DIAS_UTEIS} dias úteis. Pix com ${Math.round(PIX_DESCONTO * 100)}% de desconto ou até ${PARCELAS_MAX}x no cartão.`,
    "",
    `Ver a cadeira: ${link}`,
    "",
    `Não quer mais receber estes e-mails? ${sair}`,
  ].join("\n");
  return { assunto, texto, html, cabecalhos: cabecalhosSair(sair) };
}

async function aindaPensando(correio: CorreioAberto, lista: Assinante[], content: SiteContent, pedidos: PedidoCliente[]) {
  const agora = Date.now();
  const naLista = new Map(lista.map((a) => [a.email, a]));
  const produtos = produtosDaLoja(content);
  let n = 0;
  for (const { email, vistos } of await visitasParadas(agora - 72 * 3600_000, agora - 20 * 3600_000)) {
    const a = naLista.get(email);
    if (!a) continue;
    // the chair seen most (2+ visits), last seen 20–72 h ago
    const v = vistos.filter((x) => x.n >= 2 && agora - x.ultimo >= 20 * 3600_000 && agora - x.ultimo <= 72 * 3600_000).sort((x, y) => y.n - x.n || y.ultimo - x.ultimo)[0];
    const p = v && produtos.find((x) => x.slug === v.slug);
    if (!v || !p) continue;
    if (pedidos.some((o) => o.entrega?.email?.toLowerCase() === email && o.em >= v.primeiro - 3600_000)) continue;
    // in the cart: the "ficou no carrinho" e-mail takes it from there
    const carrinho = await lerCarrinho(email);
    if (carrinho?.itens.some((i) => i.modeloNome === p.base.nome || i.modeloNome === p.personalizado?.nome)) continue;
    const porCadeira = `pensando:${email}:${p.slug}`;
    if (!(await primeiraVez(porCadeira, 90))) continue;
    if (!(await primeiraVez(`pensando:${email}`, 7))) {
      await desfazer(porCadeira);
      continue;
    }
    try {
      const m = emailAindaPensando(a, p, content);
      await correio.enviar(email, m.assunto, m.texto, m.html, m.cabecalhos);
      n++;
    } catch (err) {
      await desfazer(porCadeira);
      await desfazer(`pensando:${email}`);
      console.error("ainda pensando", err);
    }
  }
  return n;
}

// --- 9. vigia do site ---------------------------------------------------------------

const UA_GOOGLE = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const UA_VIGIA = "Mozilla/5.0 (compatible; SentArte-vigia/1.0)";

async function conferirUrl(url: string, opcoes: { ua?: string; imagem?: boolean } = {}): Promise<string | null> {
  const uma = async () => {
    try {
      const r = await fetch(url, { headers: { "User-Agent": opcoes.ua ?? UA_VIGIA }, cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(15_000) });
      if (!r.ok) return `respondeu ${r.status}`;
      const tipo = r.headers.get("content-type") ?? "";
      if (opcoes.imagem) return tipo.startsWith("image/") ? null : `não é imagem (${tipo || "sem tipo"})`;
      const corpo = await r.text();
      if (tipo.includes("html") && !/<\/html>/i.test(corpo)) return "página cortada";
      return null;
    } catch (err) {
      return err instanceof Error && err.name === "TimeoutError" ? "demorou mais de 15 s" : "não abriu";
    }
  };
  const primeira = await uma();
  if (!primeira) return null;
  await new Promise((r) => setTimeout(r, 4000)); // one retry: a single blip isn't a problem
  return uma();
}

async function emLotes<T, R>(itens: T[], n: number, f: (x: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < itens.length; i += n) out.push(...(await Promise.all(itens.slice(i, i + n).map(f))));
  return out;
}

/** Checks the homepage, the Google feed and every product link/image in it. Returns the problems found. */
export async function conferirSite() {
  const problemas: string[] = [];
  const casa = await conferirUrl(SITE_URL);
  if (casa) problemas.push(`Página inicial: ${casa}`);
  let xml = "";
  try {
    const r = await fetch(`${SITE_URL}/feed/google.xml`, { headers: { "User-Agent": UA_GOOGLE }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
    xml = r.ok ? await r.text() : "";
    if (!r.ok) problemas.push(`Catálogo do Google (feed): respondeu ${r.status}`);
  } catch {
    problemas.push("Catálogo do Google (feed): não abriu");
  }
  const itens = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
  if (xml && !itens.length) problemas.push("Catálogo do Google (feed): está vazio");
  const tag = (bloco: string, nome: string) => bloco.match(new RegExp(`<${nome}>([^<]+)</${nome}>`))?.[1]?.replace(/&amp;/g, "&").trim();
  const links = [...new Set(itens.map((i) => tag(i, "g:link") ?? tag(i, "link")).filter((x): x is string => !!x))];
  const imagens = [...new Set(itens.map((i) => tag(i, "g:image_link")).filter((x): x is string => !!x))];
  const nomeDe = (u: string) => decodeURIComponent(new URL(u).pathname.replace(/^\/cadeira\//, "")) + (new URL(u).search ? ` (${new URL(u).searchParams.get("tamanho")})` : "");
  const erroLinks = await emLotes(links, 6, async (u) => [u, await conferirUrl(u)] as const);
  for (const [u, e] of erroLinks) if (e) problemas.push(`Página ${nomeDe(u)}: ${e}`);
  const erroImgs = await emLotes(imagens, 6, async (u) => [u, await conferirUrl(u, { imagem: true })] as const);
  for (const [u, e] of erroImgs) if (e) problemas.push(`Foto ${new URL(u).pathname}: ${e}`);
  // the way Google itself asks (a block only for robots would show up here)
  for (const u of [SITE_URL, ...links.slice(0, 3)]) {
    const e = await conferirUrl(u, { ua: UA_GOOGLE });
    if (e) problemas.push(`Como o Google vê ${u === SITE_URL ? "a página inicial" : nomeDe(u)}: ${e}`);
  }
  return { problemas, paginas: links.length, fotos: imagens.length };
}

async function vigiarSite() {
  if (!(await primeiraVez(`vigia:${diaBR()}`, 3))) return;
  const r = await conferirSite();
  const [antes] = (await redis([["GET", "vigia:ultimo"]])) as (string | null)[];
  let tinhaProblema = false;
  try {
    tinhaProblema = antes ? (JSON.parse(antes) as { problemas: string[] }).problemas.length > 0 : false;
  } catch {}
  await redis([["SET", "vigia:ultimo", JSON.stringify({ em: Date.now(), ...r })]]);
  if (r.problemas.length) {
    const lista = r.problemas.slice(0, 15).join("\n");
    await avisarAtelie(
      `Vigia do site: ${r.problemas.length} ${r.problemas.length === 1 ? "problema" : "problemas"}`,
      `Conferi ${r.paginas} páginas de cadeira e ${r.fotos} fotos que o Google Shopping usa. Isso não abriu direito:\n${lista}${r.problemas.length > 15 ? `\n…e mais ${r.problemas.length - 15}.` : ""}`,
      SITE_URL
    );
  } else if (tinhaProblema) {
    await avisarAtelie("Vigia do site: tudo certo de novo", `As ${r.paginas} páginas de cadeira e as ${r.fotos} fotos do Google Shopping voltaram a abrir.`, SITE_URL, "white_check_mark");
  }
}

// --- 10. convite para avaliar no Google -------------------------------------------------

export function emailConviteGoogle(o: { nome: string; email: string; texto: string; estrelas: number; googleUrl: string }): Email {
  const nome = primeiroNome(o.nome);
  const assunto = `Obrigada pela avaliação${nome ? `, ${nome}` : ""}! 💛`;
  const estrelas = "★".repeat(o.estrelas) + "☆".repeat(5 - o.estrelas);
  const corpo = corpoTexto(
    `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">Obrigada por contar como ficou</h1>` +
      paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! Recebemos a sua avaliação e ela já está com a gente:`) +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 16px"><tr><td style="background:#f6efe3;border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.5"><div style="color:#c08a2b;font-size:18px;letter-spacing:2px">${estrelas}</div><div style="margin-top:6px;font-style:italic">“${esc(o.texto).replace(/\n/g, "<br>")}”</div></td></tr></table>` +
      paragrafo("Um pedido de um ateliê pequeno: se puder, publique essa mesma avaliação no Google também. É lá que muita gente procura antes de comprar, e cada avaliação ajuda o ateliê a ser encontrado.") +
      paragrafo("Dica: copie o texto acima e cole lá. Leva um minutinho.", "font-size:14px;color:#5c584f") +
      botao("Avaliar no Google", o.googleUrl)
  );
  const html = envelope({ assunto, previa: "Se puder, publique a mesma avaliação no Google também.", corpo, motivo: "Você recebe este e-mail porque avaliou a sua compra no Ateliê SentArte." });
  const texto = [`Oi${nome ? `, ${nome}` : ""}! Obrigada pela avaliação:`, `"${o.texto}"`, "", "Se puder, publique a mesma avaliação no Google também:", o.googleUrl].join("\n");
  return { assunto, texto, html };
}

/** A review sent from a paid order's page: thank-you + Google invite, once per order, whatever the stars. */
export async function convidarParaGoogle(ref: string, texto: string, estrelas: number) {
  if (!redisAtivo()) return false;
  const [p, content] = await Promise.all([lerPedido(ref), getContent()]);
  const email = p?.entrega?.email?.trim().toLowerCase();
  const googleUrl = content.site.googleUrl?.trim();
  if (!p || !email || p.status !== "pago" || !googleUrl) return false;
  const [sairam] = (await redis([["SISMEMBER", "emails:sair", email]])) as number[];
  if (Number(sairam)) return false;
  const chave = `google:${ref}`;
  if (!(await primeiraVez(chave, 400))) return false;
  try {
    const m = emailConviteGoogle({ nome: p.nome, email, texto, estrelas, googleUrl });
    const correio = await abrirCorreio();
    if (!correio) throw new Error("sem Gmail");
    try {
      await correio.enviar(email, m.assunto, m.texto, m.html);
    } finally {
      correio.fechar();
    }
    return true;
  } catch (err) {
    await desfazer(chave);
    console.error("convite google", err);
    return false;
  }
}

// --- 11. pedido parado no correio ----------------------------------------------------

/** Business days a posted chair may travel before the atelier is warned (PAC to the far North takes ~10). */
const VIAGEM_DIAS_UTEIS = 10;
/** Business days a paid label may wait to be posted. */
const POSTAR_DIAS_UTEIS = 2;

/** Business days from the day of `t` (Brasília) to today, not counting that day. */
function diasUteisDesde(t: number, hoje = hojeBR()) {
  let d = hojeBR(new Date(t));
  let n = 0;
  while (d < hoje) {
    d += DIA;
    if (diaUtil(d)) n++;
  }
  return n;
}

export function emailEntregaDeOlho(p: Pick<PedidoCliente, "ref" | "nome" | "rastreio">): Email {
  const nome = primeiroNome(p.nome);
  const assunto = `${nome ? `${nome}, estamos` : "Estamos"} de olho na entrega da sua cadeira`;
  const codigo = p.rastreio?.split(",")[0]?.trim();
  const link = `${SITE_URL}/acompanhar/${p.ref}`;
  const corpo = corpoTexto(
    `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">A sua cadeira ainda está a caminho</h1>` +
      paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! A sua cadeira saiu do ateliê há alguns dias e a transportadora ainda não marcou a entrega. Às vezes ela demora um pouco mais, principalmente em época de festas.`) +
      paragrafo("<strong>Pode deixar com a gente: já estamos acompanhando com a transportadora</strong> e, se precisar, resolvemos por você. Não precisa fazer nada.") +
      (codigo ? paragrafo(`Código de rastreio: <strong>${esc(codigo)}</strong> (<a href="${esc(linkRastreio(codigo))}" style="color:#177a42">ver onde está</a>)`, "font-size:14px") : "") +
      botao("Acompanhar o meu pedido", link) +
      paragrafo("Qualquer dúvida, é só responder este e-mail.", "font-size:14px;color:#5c584f;text-align:center;margin-top:12px")
  );
  const html = envelope({ assunto, previa: "Ela ainda não chegou, e nós já estamos acompanhando com a transportadora.", corpo, rodape: "Feita à mão no Ateliê SentArte. Este é um aviso sobre o seu pedido." });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! A sua cadeira ainda está a caminho e a transportadora ainda não marcou a entrega.`,
    "Nós já estamos acompanhando com a transportadora e, se precisar, resolvemos por você.",
    codigo ? `Rastreio: ${codigo} — ${linkRastreio(codigo)}` : "",
    "",
    `Acompanhar o pedido: ${link}`,
  ].join("\n");
  return { assunto, texto, html };
}

async function entregasParadas(correio: CorreioAberto, pedidos: PedidoCliente[]) {
  const hoje = hojeBR();
  for (const p of pedidos) {
    if (p.status !== "pago") continue;
    const etapa = p.etapa ?? "producao";
    const st = (p.envios ?? []).map((e) => e.status);
    const admin = `${SITE_URL}/admin/clientes/${p.ref}`;
    const quem = `${p.nome} (${p.cidade})`;
    // the carrier gave up
    if (etapa === "enviado" && st.includes("undelivered") && (await primeiraVez(`parado:naoentregue:${p.ref}`, 120))) {
      await avisarAtelie("Entrega não realizada", `A transportadora marcou "não entregue" no pedido de ${quem}. Vale falar com a cliente e com o Melhor Envio.`, admin);
    }
    // label paid but the chair wasn't posted
    if (etapa === "producao" && st.length && st.every((s) => s === "released" || s === "generated")) {
      const desde = p.etapaEm?.producao ?? p.pagoEm ?? p.em;
      if (diasUteisDesde(desde, hoje) >= POSTAR_DIAS_UTEIS && (await primeiraVez(`parado:postar:${p.ref}`, 60))) {
        await avisarAtelie("Etiqueta paga, cadeira não postada", `A etiqueta do pedido de ${quem} já está paga, mas a cadeira ainda não foi postada. Leve na agência (a etiqueta vence em alguns dias).`, admin);
      }
    }
    // posted long ago and still not delivered
    const enviado = p.etapaEm?.enviado;
    if (etapa !== "enviado" || !enviado) continue;
    const dias = diasUteisDesde(enviado, hoje);
    if (dias < VIAGEM_DIAS_UTEIS || dias > 40) continue;
    if (!(await primeiraVez(`parado:${p.ref}`, 120))) continue;
    const comRastreio = st.length > 0;
    await avisarAtelie(
      "Pedido parado no correio",
      comRastreio
        ? `A cadeira de ${quem} foi enviada há ${dias} dias úteis e ainda não foi entregue. ${p.entrega?.email ? "Mandei um e-mail para a cliente dizendo que vocês estão acompanhando." : "A cliente não tem e-mail no pedido; vale um WhatsApp."} Confira o rastreio e, se precisar, abra uma reclamação no Melhor Envio.`
        : `A cadeira de ${quem} foi enviada há ${dias} dias úteis e continua como "enviado". Não consigo ver o rastreio desse código: confira se ela já chegou e marque como entregue, ou fale com a transportadora.`,
      admin
    );
    const email = p.entrega?.email?.trim().toLowerCase();
    if (!comRastreio || !email || st.every((s) => s === "delivered")) continue;
    if (!(await primeiraVez(`parado:cliente:${p.ref}`, 120))) continue;
    try {
      const m = emailEntregaDeOlho(p);
      await correio.enviar(email, m.assunto, m.texto, m.html);
    } catch (err) {
      await desfazer(`parado:cliente:${p.ref}`);
      console.error("entrega parada", err);
    }
  }
}

// --- 12. saldo baixo no Melhor Envio ---------------------------------------------------

/** A label when the order has no shipping price to go by (free shipping in ES). */
const ETIQUETA_ESTIMADA = 45;

/** Chairs paid and waiting for a label, and what their labels should cost. */
export function etiquetasEsperando(pedidos: PedidoCliente[]) {
  let cadeiras = 0;
  let custo = 0;
  for (const p of pedidos) {
    if (p.status !== "pago" || (p.etapa ?? "producao") !== "producao" || p.envios?.some((e) => e.status !== "pending" && e.status !== "canceled")) continue;
    const n = p.porTipo ? p.porTipo.normal + p.porTipo.infantil + p.porTipo.reclinavel : 0;
    if (!n) continue;
    cadeiras += n;
    custo += p.frete?.valor ? p.frete.valor : n * ETIQUETA_ESTIMADA;
  }
  return { cadeiras, custo: Math.round(custo * 100) / 100 };
}

async function saldoBaixo(pedidos: PedidoCliente[]) {
  const { cadeiras, custo } = etiquetasEsperando(pedidos);
  if (!cadeiras) return;
  if (!(await primeiraVez(`saldo:${diaBR()}`, 3))) return;
  const saldo = await saldoMelhorEnvio();
  if (saldo === null || saldo >= custo) return;
  await avisarAtelie(
    "Saldo baixo no Melhor Envio",
    `${cadeiras === 1 ? "Tem 1 cadeira paga esperando etiqueta" : `Tem ${cadeiras} cadeiras pagas esperando etiqueta`} (cerca de ${brl(custo)} de frete), mas o saldo do Melhor Envio é ${brl(saldo)}. Coloque pelo menos ${brl(Math.ceil(custo - saldo))} antes de gerar as etiquetas.`,
    "https://melhorenvio.com.br/painel/gerenciar/carteira",
    "moneybag"
  );
}

// --- 13. cliente fiel: coleção numerada antes de todo mundo ---------------------------------

const FIEL_PCT = 10;
const FIEL_DIAS = 30;
/** Paid orders (ever) that make a customer "da casa". */
const FIEL_PEDIDOS = 2;

/** E-mails (on the list, so with consent) of customers with 2+ paid orders, with their name. */
export function clientesFieis(pedidos: PedidoCliente[], lista: Assinante[]) {
  const naLista = new Set(lista.map((a) => a.email));
  const porEmail = new Map<string, { nome: string; n: number }>();
  for (const p of pedidos) {
    const email = p.entrega?.email?.trim().toLowerCase();
    if (!email || p.status !== "pago" || p.origem === "painel" || !naLista.has(email)) continue;
    const c = porEmail.get(email) ?? { nome: p.nome, n: 0 };
    c.n++;
    porEmail.set(email, c);
  }
  return [...porEmail].filter(([, c]) => c.n >= FIEL_PEDIDOS).map(([email, c]) => ({ email, nome: c.nome }));
}

export function emailClienteFiel(a: { email: string; nome?: string }, col: Pick<Colecao, "id" | "nome" | "descricao" | "total" | "abreEm">, produtos: Produto[], c: Pick<Cupom, "codigo" | "validoAte">): Email {
  const nome = primeiroNome(a.nome);
  const link = `${SITE_URL}/colecao/${col.id}`;
  const sair = linkSair(a.email);
  const abre = col.abreEm && col.abreEm > Date.now() ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(col.abreEm).replace(", ", " às ") : null;
  const assunto = `${nome ? `${nome}, você` : "Você"} fica sabendo primeiro: ${col.nome}`;
  const corpo = corpoTexto(
    `<p style="margin:0 0 6px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8a5a2b">Só para clientes da casa</p>` +
      `<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-weight:normal;font-size:28px;line-height:1.2">${esc(col.nome)}</h1>` +
      paragrafo(`Oi${nome ? `, ${esc(nome)}` : ""}! Você já levou mais de uma cadeira do ateliê, então conta antes de todo mundo: vem aí uma coleção numerada, com só <strong>${col.total} cadeiras</strong>. Cada uma sai com o seu número (nº 01 de ${col.total}, nº 02…) e, quando acabam, não voltam.`) +
      (col.descricao ? paragrafo(esc(col.descricao), "font-style:italic;color:#5c584f") : "") +
      (produtos.length ? grade(produtos.slice(0, 3)) : "") +
      paragrafo(abre ? `Ela abre <strong>${abre}</strong>. Para garantir o seu número, separe este cupom, que é só seu:` : "Ela já está aberta. Para garantir o seu número, este cupom é só seu:") +
      caixaCupom(c.codigo, `${FIEL_PCT}% de desconto`, c.validoAte ? `. Vale até ${dataBR(c.validoAte)}, uma vez.` : "") +
      botao("Ver a coleção", link)
  );
  const html = envelope({ assunto, previa: `Coleção numerada, só ${col.total} cadeiras, e um cupom de ${FIEL_PCT}% só seu.`, corpo, sair, motivo: "Você recebe este e-mail porque é cliente do ateliê e pediu novidades." });
  const texto = [
    `Oi${nome ? `, ${nome}` : ""}! Você fica sabendo antes de todo mundo: ${col.nome}, coleção numerada com só ${col.total} cadeiras.`,
    abre ? `Abre ${abre}.` : "Já está aberta.",
    `Seu cupom: ${c.codigo} (${FIEL_PCT}% de desconto${c.validoAte ? `, até ${dataBR(c.validoAte)}` : ""}).`,
    "",
    `Ver a coleção: ${link}`,
    "",
    `Não quer mais receber estes e-mails? ${sair}`,
  ].join("\n");
  return { assunto, texto, html, cabecalhos: cabecalhosSair(sair) };
}

async function clientesDaCasa(correio: CorreioAberto, lista: Assinante[], content: SiteContent) {
  const colecoes = await listarColecoes();
  if (!colecoes.length) return 0;
  const nums = await numerosDasColecoes(colecoes.map((c) => c.id));
  const novas = colecoes.filter((c) => {
    const s = situacaoDe(c, nums.get(c.id)?.vendidos ?? 0);
    return (s === "espera" || s === "aberta") && Date.now() - c.criadaEm < 60 * DIA;
  });
  if (!novas.length) return 0;
  const fieis = clientesFieis(await pedidosRecentes(1000), lista);
  if (!fieis.length) return 0;
  const [sairam] = (await redis([["SMEMBERS", "emails:sair"]])) as string[][];
  const fora = new Set(sairam ?? []);
  const produtos = produtosDaLoja(content);
  let n = 0;
  for (const col of novas) {
    const daColecao = produtos.filter((p) => col.modelos.includes(p.base.nome));
    for (const a of fieis) {
      if (fora.has(a.email)) continue;
      const chave = `fiel:${col.id}:${a.email}`;
      if (!(await primeiraVez(chave, 400))) continue;
      try {
        const c = await novoCupomUnico("FIEL", FIEL_PCT, FIEL_DIAS, `Cliente da casa, ${col.nome}: ${a.email}`);
        const m = emailClienteFiel(a, col, daColecao, c);
        await correio.enviar(a.email, m.assunto, m.texto, m.html, m.cabecalhos);
        n++;
      } catch (err) {
        await desfazer(chave);
        console.error("cliente fiel", err);
      }
    }
  }
  return n;
}

// --- runner -----------------------------------------------------------------------

let ultimaTentativa = 0;

/** All of them, cheap when there's nothing to do. Never before 9h (Brasília) so nobody gets mail at night. */
export async function rodarAutomacoes() {
  if (!redisAtivo() || Date.now() - ultimaTentativa < 10 * 60_000) return;
  const hora = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" }).format(new Date()));
  if (hora < 9 || hora >= 21) return;
  ultimaTentativa = Date.now();
  const { email } = await estadoAvisos();
  if (!email) return;
  const correio = await abrirCorreio();
  if (!correio) return;
  try {
    const [lista, content, pedidos] = await Promise.all([listarAssinantes(), getContent(), pedidosRecentes(150)]);
    await cuponsVencendo(correio, lista).catch((err) => console.error("automacao 1", err));
    await serieBoasVindas(correio, lista, content, pedidos).catch((err) => console.error("automacao 2", err));
    await resumoSemanal(correio).catch((err) => console.error("automacao 3", err));
    await aniversarios(correio, lista).catch((err) => console.error("automacao 4", err));
    await carrinhosEsquecidos(correio, lista, pedidos).catch((err) => console.error("automacao 5", err));
    await datasComemorativas(correio, lista, content).catch((err) => console.error("automacao 6", err));
    await datasDeVenda(correio, lista, content).catch((err) => console.error("automacao 6b", err));
    await pedidosDeFoto(correio, pedidos).catch((err) => console.error("automacao 7", err));
    await aindaPensando(correio, lista, content, pedidos).catch((err) => console.error("automacao 8", err));
    await vigiarSite().catch((err) => console.error("automacao 9", err));
    await entregasParadas(correio, pedidos).catch((err) => console.error("automacao 11", err));
    await saldoBaixo(pedidos).catch((err) => console.error("automacao 12", err));
    await clientesDaCasa(correio, lista, content).catch((err) => console.error("automacao 13", err));
  } finally {
    correio.fechar();
  }
}
