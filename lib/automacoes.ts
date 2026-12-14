import "server-only";
import { randomInt } from "crypto";
import { abrirCorreio, estadoAvisos, type CorreioAberto } from "./avisos";
import { avaliacoesPendentes } from "./avaliacoes";
import { ordemDasCadeiras } from "./cadeira-semana";
import { pedidosRecentes, type PedidoCliente } from "./clientes";
import type { SiteContent } from "./content-schema";
import { getContent } from "./content-store";
import type { Cupom } from "./cupom";
import { diaBR, relatorio } from "./estatisticas";
import { MINIATURAS_EMAIL } from "./fotos-email";
import { grupoDoModelo } from "./grupos";
import { lerCupomDeBoasVindas, linkSair, listarAssinantes, type Assinante } from "./lista-email";
import { saldoMelhorEnvio } from "./melhor-envio";
import { SITE_URL } from "./nav";
import { precoDoModelo } from "./offer";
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

function envelope(o: { assunto: string; previa: string; corpo: string; sair?: string; rodape?: string }) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.assunto)}</title></head>
<body style="margin:0;background:#faf7f2;font-family:Arial,Helvetica,sans-serif;color:#241f1a">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.previa)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f2;padding:20px 10px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffefb;border-radius:16px;overflow:hidden;border:1px solid #d9c9ac">
<tr><td style="background:#241c14;padding:18px 28px;text-align:center;font-family:Georgia,'Times New Roman',serif;color:#f4ead8;font-size:20px;letter-spacing:1px">Ateliê SentArte</td></tr>
${o.corpo}
<tr><td style="padding:16px 28px 20px;border-top:1px solid #d9c9ac;text-align:center;font-size:12px;line-height:1.7;color:#5c584f">
${o.rodape ?? "Feita à mão no Ateliê SentArte, enviamos para todo o Brasil."}<br><a href="${SITE_URL}" style="color:#5c584f">sentarte.com.br</a>${o.sair ? `<br>Você recebe este e-mail porque pediu novidades e cupons do ateliê. <a href="${esc(o.sair)}" style="color:#5c584f">Não quero mais receber</a>` : ""}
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

function grade(produtos: Produto[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 4px"><tr>${produtos
    .map((o) => {
      const v = precoDoModelo(o.base, grupoDoModelo(o.base) === "desenhos", "normal");
      const img = MINIATURAS_EMAIL.has(o.slug) ? `${SITE_URL}/email/${o.slug}.jpg` : abs(o.base.imagemUrl!);
      return `<td width="33%" valign="top" style="padding:0 4px"><a href="${SITE_URL}/cadeira/${o.slug}" style="text-decoration:none;color:#241f1a"><img src="${esc(img)}" alt="${esc(o.base.nome)}" width="160" style="display:block;width:100%;height:auto;border-radius:10px;border:0"><div style="font-size:14px;font-weight:bold;margin-top:8px">${esc(o.base.nome)}</div><div style="font-size:12px;color:#5c584f">${brl(v)}</div></a></td>`;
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

/** A one-use 10% code kept with the welcome codes (lib/cupons-store.ts reads OLA… and VOLTA… there). */
async function cupomDeVolta(email: string): Promise<Cupom> {
  for (let t = 0; t < 5; t++) {
    const codigo = `VOLTA${Array.from({ length: 5 }, () => LETRAS[randomInt(LETRAS.length)]).join("")}`;
    const c: Cupom = {
      codigo,
      tipo: "percentual",
      valor: ANIVERSARIO_PCT,
      minCadeiras: 1,
      automatico: false,
      ativo: true,
      validoAte: diaBR(new Date(Date.now() + ANIVERSARIO_DIAS * DIA)),
      limiteUsos: 1,
      descricao: `Um ano com a cadeira: ${email}`,
      criadoEm: Date.now(),
    };
    const [ok] = await redis([["HSETNX", "boasvindas:cupons", codigo, JSON.stringify(c)]]);
    if (Number(ok) === 1) return c;
  }
  throw new Error("cupomDeVolta: sem código livre");
}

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

// --- runner -----------------------------------------------------------------------

let ultimaTentativa = 0;

/** All four, cheap when there's nothing to do. Never before 9h (Brasília) so nobody gets mail at night. */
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
  } finally {
    correio.fechar();
  }
}
