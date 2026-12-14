import "server-only";
import { linhaPresente, noPagamento } from "./pedido";
import { randomBytes } from "crypto";
import nodemailer from "nodemailer";
import type { PedidoCliente } from "./clientes";
import { SITE_URL } from "./nav";
import { formatBRL } from "./offer";
import { redis, redisAtivo } from "./redis";
import { motivoParaOAtelie } from "./recusa-cartao";
import { whatsappUrl } from "./urls";
import { cifrar, decifrar } from "./seguranca";

// Sale alerts (2026-10-06, user: "você receber um aviso na hora de cada
// venda"). Two free channels, both set up by the admin in /admin/avisos (no
// env vars, no domain needed):
// - phone push through ntfy.sh (free app, no account): a random secret topic
//   kept in Redis. The push carries no address/phone/CPF — only value, chairs
//   and city — since anyone who learned the topic could read it.
// - e-mail from the atelier's own Gmail to itself, with a Google "senha de
//   app" (stored AES-GCM encrypted, like the 2FA secret). Full order details.

const K = { ntfy: "avisos:ntfy", gmail: "avisos:gmail" };

type ConfigGmail = { email: string; senha: string };

export type EstadoAvisos = { ntfy: string | null; email: string | null };

export async function estadoAvisos(): Promise<EstadoAvisos> {
  if (!redisAtivo()) return { ntfy: null, email: null };
  const [ntfy, gmail] = (await redis([["GET", K.ntfy], ["GET", K.gmail]])) as (string | null)[];
  let email: string | null = null;
  try {
    email = gmail ? (JSON.parse(decifrar(gmail)) as ConfigGmail).email : null;
  } catch {}
  return { ntfy, email };
}

export async function ligarNtfy() {
  const topico = `sentarte-${randomBytes(12).toString("hex")}`;
  await redis([["SET", K.ntfy, topico]]);
  return topico;
}

export async function desligarNtfy() {
  await redis([["DEL", K.ntfy]]);
}

export async function salvarGmail(email: string, senha: string) {
  await redis([["SET", K.gmail, cifrar(JSON.stringify({ email, senha } satisfies ConfigGmail))]]);
}

export async function desligarGmail() {
  await redis([["DEL", K.gmail]]);
}

async function lerGmail(): Promise<ConfigGmail | null> {
  const [g] = (await redis([["GET", K.gmail]])) as (string | null)[];
  if (!g) return null;
  try {
    return JSON.parse(decifrar(g)) as ConfigGmail;
  } catch {
    return null;
  }
}

async function mandarNtfy(topico: string, titulo: string, texto: string, link: string, tags = "moneybag") {
  const res = await fetch(`https://ntfy.sh/${topico}`, {
    method: "POST",
    // ntfy reads non-ASCII titles only when RFC 2047 encoded
    headers: { Title: `=?UTF-8?B?${Buffer.from(titulo).toString("base64")}?=`, Tags: tags, Priority: "high", Click: link },
    body: texto,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`ntfy ${res.status}`);
}

async function mandarEmail(cfg: ConfigGmail, assunto: string, texto: string) {
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: cfg.email, pass: cfg.senha } });
  await t.sendMail({ from: `Site SentArte <${cfg.email}>`, to: cfg.email, subject: assunto, text: texto });
}

/**
 * An e-mail from the atelier's Gmail to a CUSTOMER (lib/lembretes.ts). Replies
 * go to the atelier. Returns false when the Gmail isn't set up.
 */
export async function mandarEmailAoCliente(para: string, assunto: string, texto: string, html: string): Promise<boolean> {
  const cfg = await lerGmail();
  if (!cfg) return false;
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: cfg.email, pass: cfg.senha } });
  await t.sendMail({ from: `Ateliê SentArte <${cfg.email}>`, to: para, replyTo: cfg.email, subject: assunto, text: texto, html });
  return true;
}

export type CorreioAberto = {
  email: string;
  enviar: (para: string, assunto: string, texto: string, html: string, cabecalhos?: Record<string, string>) => Promise<void>;
  fechar: () => void;
};

/**
 * One Gmail connection reused for many e-mails (campaigns, lib/campanhas.ts),
 * instead of logging in once per e-mail. null when the Gmail isn't set up.
 */
export async function abrirCorreio(): Promise<CorreioAberto | null> {
  const cfg = await lerGmail();
  if (!cfg) return null;
  const t = nodemailer.createTransport({ pool: true, maxConnections: 1, host: "smtp.gmail.com", port: 465, secure: true, auth: { user: cfg.email, pass: cfg.senha } });
  return {
    email: cfg.email,
    enviar: async (para, assunto, texto, html, cabecalhos) => {
      await t.sendMail({ from: `Ateliê SentArte <${cfg.email}>`, to: para, replyTo: cfg.email, subject: assunto, text: texto, html, headers: cabecalhos });
    },
    fechar: () => t.close(),
  };
}

function textoCompleto(p: PedidoCliente) {
  const e = p.entrega;
  return [
    `Venda nova no site! ${formatBRL(p.valor)} ${noPagamento(p.forma)}.`,
    "",
    "Itens:",
    ...p.itens.map((i) => `- ${i}`),
    p.frete ? `Frete: ${p.frete.valor ? formatBRL(p.frete.valor) : "grátis"}${p.frete.servico ? ` (${p.frete.servico})` : ""}` : "",
    p.cupom ? `Cupom: ${p.cupom}` : "",
    "",
    `Cliente: ${p.nome}`,
    `WhatsApp: ${p.whatsapp}`,
    e
      ? `Entrega: ${e.endereco}, ${e.numero}${e.complemento ? ` (${e.complemento})` : ""} - ${e.bairro ? `${e.bairro}, ` : ""}${e.cidade}/${e.uf}, CEP ${e.cep}`
      : `Cidade: ${p.cidade}`,
    e ? linhaPresente(e) : "",
    "",
    `Abrir o pedido no painel: ${SITE_URL}/admin/clientes/${p.ref}`,
  ]
    .filter((l, i, arr) => l !== "" || arr[i - 1] !== "")
    .join("\n");
}

/** A new /eventos quote request (lib/orcamentos.ts) — same channels as a sale. */
export async function avisarOrcamento(o: { codigo: string; tipo: string; contato: string; cidade?: string; fotos: number; total: number }) {
  if (!redisAtivo()) return;
  const [topico, gmail] = await Promise.all([redis([["GET", K.ntfy]]).then((r) => r[0] as string | null), lerGmail()]);
  const titulo = `Pedido de orçamento ${o.codigo}`;
  const texto = `${o.contato}: ${o.total} ${o.total === 1 ? "cadeira" : "cadeiras"} para ${o.tipo}${o.cidade ? `, ${o.cidade}` : ""}${o.fotos ? `, mandou ${o.fotos} ${o.fotos === 1 ? "imagem" : "imagens"}` : ""}.`;
  const link = `${SITE_URL}/admin/orcamentos`;
  await Promise.all([
    topico ? mandarNtfy(topico, titulo, texto, link).catch((e) => console.error("aviso ntfy", e)) : null,
    gmail ? mandarEmail(gmail, titulo, `${texto}\n\nVer no painel: ${link}`).catch((e) => console.error("aviso email", e)) : null,
  ]);
}

/** Sends the alert on every configured channel; errors are logged, never thrown. */
export async function avisarVenda(p: PedidoCliente) {
  if (!redisAtivo()) return;
  const [topico, gmail] = await Promise.all([redis([["GET", K.ntfy]]).then((r) => r[0] as string | null), lerGmail()]);
  const qtd = p.itens.length;
  const titulo = `Venda nova: ${formatBRL(p.valor)}`;
  const curto = `${qtd} ${qtd === 1 ? "item" : "itens"} ${noPagamento(p.forma)}, para ${p.cidade}. Toque para abrir o painel.`;
  const link = `${SITE_URL}/admin/clientes/${p.ref}`;
  await Promise.all([
    topico ? mandarNtfy(topico, titulo, curto, link).catch((e) => console.error("aviso ntfy", e)) : null,
    gmail ? mandarEmail(gmail, `${titulo} (${p.nome.split(" ")[0]})`, textoCompleto(p)).catch((e) => console.error("aviso email", e)) : null,
  ]);
}

/**
 * Card refused (2026-11-09, user: "não quero que ocorra mais erro na hora de
 * pagar"): an alert right away, on the same channels as a sale, so the atelier
 * can call while the customer still wants the chair. At most one per order
 * every 20 minutes (retries in a row come as one alert).
 */
export async function avisarRecusa(p: PedidoCliente, detalhe?: string) {
  if (!redisAtivo()) return;
  const [livre] = await redis([["SET", `pedido:${p.ref}:aviso-recusa`, 1, "NX", "EX", 20 * 60]]);
  if (livre !== "OK") return;
  const [topico, gmail] = await Promise.all([redis([["GET", K.ntfy]]).then((r) => r[0] as string | null), lerGmail()]);
  const { motivo, dica } = motivoParaOAtelie(detalhe);
  const nome = p.nome.trim().split(/\s+/)[0];
  const titulo = `Cartão recusado: ${formatBRL(p.valor)}`;
  const curto = `${motivo}. Para ${p.cidade}. Toque para abrir o pedido e chamar no WhatsApp.`;
  const link = `${SITE_URL}/admin/clientes/${p.ref}`;
  const zap = whatsappUrl(
    p.whatsapp,
    `Oi, ${nome}! Aqui é do Ateliê SentArte. Vi que você tentou comprar no site (${p.itens.join(", ")}) e o pagamento no cartão não passou. Posso te ajudar? Se preferir, te mando o Pix, que é na hora.`
  );
  const texto = [
    `${p.nome} tentou pagar ${formatBRL(p.valor)} no cartão e foi recusado.`,
    "",
    `Motivo: ${motivo}`,
    `O que fazer: ${dica}`,
    "",
    `Itens: ${p.itens.join("; ")}`,
    `Cidade: ${p.cidade}`,
    `WhatsApp: ${p.whatsapp}`,
    "",
    `Chamar no WhatsApp (mensagem pronta oferecendo o Pix): ${zap}`,
    `Ver o pedido no painel: ${link}`,
  ].join("\n");
  await Promise.all([
    topico ? mandarNtfy(topico, titulo, curto, link).catch((e) => console.error("aviso recusa ntfy", e)) : null,
    gmail ? mandarEmail(gmail, `${titulo} (${nome})`, texto).catch((e) => console.error("aviso recusa email", e)) : null,
  ]);
}

/** Test from /admin/avisos: says which channel failed. */
export async function testarAvisos(): Promise<string[]> {
  const [topico, gmail] = await Promise.all([redis([["GET", K.ntfy]]).then((r) => r[0] as string | null), lerGmail()]);
  const erros: string[] = [];
  if (topico) {
    await mandarNtfy(topico, "Teste de aviso do site", "Se você viu isso, o aviso de venda no celular está funcionando.", `${SITE_URL}/admin`).catch(() =>
      erros.push("celular (ntfy)")
    );
  }
  if (gmail) {
    await mandarEmail(gmail, "Teste de aviso do site SentArte", "Se você recebeu este e-mail, o aviso de venda por e-mail está funcionando.").catch((e) => {
      console.error("teste email", e);
      erros.push("e-mail (confira a senha de app)");
    });
  }
  return erros;
}

/** A heads-up for the atelier itself (site watch, lib/automacoes.ts): phone push if on + e-mail to its own Gmail. */
export async function avisarAtelie(titulo: string, texto: string, link: string, tags = "warning") {
  if (!redisAtivo()) return;
  const [topico, gmail] = await Promise.all([redis([["GET", K.ntfy]]).then((r) => r[0] as string | null), lerGmail()]);
  await Promise.all([
    topico ? mandarNtfy(topico, titulo, texto, link, tags).catch((err) => console.error("aviso ntfy", err)) : null,
    gmail ? mandarEmail(gmail, titulo, `${texto}\n\n${link}`).catch((err) => console.error("aviso e-mail", err)) : null,
  ]);
}
