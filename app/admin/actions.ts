"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { headers } from "next/headers";
import {
  apagarPreSessao,
  createSession,
  criarPreSessao,
  destroySession,
  preSessaoValida,
  revogarTodasAsSessoes,
  verifyPassword,
  verifySession,
} from "@/lib/auth";
import { editarInteressado, excluirInteressado, excluirPedido, marcarPedido, normalizarWhatsapp, gravarPedido, lerPedido, registrarVendaDoPainel, type EtapaPedido } from "@/lib/clientes";
import { excluirOrcamento, gravarOrcamento, lerOrcamento, type StatusOrcamento } from "@/lib/orcamentos";
import { desligarGmail, desligarNtfy, estadoAvisos, ligarNtfy, mandarEmailAoCliente, salvarGmail, testarAvisos } from "@/lib/avisos";
import { after } from "next/server";
import { avisarEtapaAgora, exemploDeLembrete, reenviarEmailDaEtapa, salvarConfigLembretes } from "@/lib/lembretes";
import { criarCampanha, emailDaCampanha, LIMITE_DIA, processarCampanhas } from "@/lib/campanhas";
import { removerEmail, salvarConfigBoasVindas } from "@/lib/lista-email";
import { exemploSemanal, nomesDosDias, salvarConfigSemanal } from "@/lib/cadeira-semana";
import { apagarColecao, idColecaoValido, lerColecao, listaDeEspera, listarColecoes, numerosDasColecoes, salvarColecao, type Colecao, type EstadoColecao } from "@/lib/colecoes";
import { gerarPassaportes, gravarPassaporte, lerPassaporte, numeroBonito, salvarConfigPassaporte } from "@/lib/passaporte";
import { CATEGORIA_COM_PRECO, formatBRL, TIPOS_CADEIRA, type TipoCadeira } from "@/lib/offer";
import {
  atualizarEnvios,
  colocarNoCarrinho,
  cotarEnvio,
  ErroEnvio,
  pagarEImprimir,
  remetenteCompleto,
  salvarRemetente,
  tirarDoCarrinho,
  type OpcaoEnvio,
  type Remetente,
} from "@/lib/melhor-envio";
import { codigoDoPedido, cpfValido, type FormaPagamento } from "@/lib/pedido";
import { avaliacoesPendentes, fotoDaAvaliacao, fotoValida, tirarAvaliacao } from "@/lib/avaliacoes";
import { adicionarFotoProducao, editarLegendaFoto, MAX_FOTOS_PRODUCAO, MAX_LEGENDA, tirarFotoProducao } from "@/lib/fotos-producao";
import { normalizarCodigo } from "@/lib/cupom";
import { paginaEditavel, type Bloco, type ValorCampo } from "@/lib/textos-paginas";
import { excluirCupom, listarCupons, salvarConfigBlackFriday, salvarCupom } from "@/lib/cupons-store";
import { redisAtivo } from "@/lib/redis";
import { gravarCartoes, lerCartoes, MAX_CARTOES } from "@/lib/cartoes";
import { normalizarCartao } from "@/lib/cartoes-modelo";
import { salvarVagas } from "@/lib/vagas";
import { slugDoModelo } from "@/lib/produtos";
import { colecaoDoForm } from "@/lib/admin-grupos";
import {
  confirmarDoisFatores,
  conferirSegundoFator,
  contarFalha,
  desativarDoisFatores,
  doisFatoresAtivo,
  iniciarDoisFatores,
  ipDe,
  limparFalhas,
  minutosBloqueado,
  novosCodigosReserva,
  registrarEntrada,
} from "@/lib/seguranca";
import { getAdminContent, getContent, getContentForWrite, prepararFoto, saveContent } from "@/lib/content-store";
import type { ArquivoNovo } from "@/lib/github-store";
import { commitDaAcao } from "@/lib/github-store";
import { normalizarTramas } from "@/lib/tramas-painel";
import type { Categoria, Depoimento, Modelo } from "@/lib/content-schema";

export type LoginState = { error?: string; etapa?: "senha" | "codigo" } | undefined;

// Brute-force brake: every wrong attempt waits a second, and an IP is locked
// out for 15 minutes after 5 wrong ones (password or code). Kept in Redis
// since 2026-10-05 so every server instance shares it; in-memory fallback
// when Redis isn't configured.
const MAX_TENTATIVAS = 5;
const JANELA_MS = 15 * 60 * 1000;
const tentativas = new Map<string, { n: number; desde: number }>();

async function bloqueadoPorMin(ip: string) {
  if (redisAtivo()) return minutosBloqueado(ip);
  const agora = Date.now();
  const reg = tentativas.get(ip);
  if (reg && agora - reg.desde > JANELA_MS) tentativas.delete(ip);
  const atual = tentativas.get(ip);
  return atual && atual.n >= MAX_TENTATIVAS ? Math.ceil((JANELA_MS - (agora - atual.desde)) / 60000) : 0;
}
async function falhou(ip: string) {
  if (redisAtivo()) return contarFalha(ip);
  const atual = tentativas.get(ip);
  tentativas.set(ip, { n: (atual?.n ?? 0) + 1, desde: atual?.desde ?? Date.now() });
  if (tentativas.size > 5000) tentativas.clear();
}
async function acertou(ip: string) {
  if (redisAtivo()) return limparFalhas(ip);
  tentativas.delete(ip);
}
const espera = () => new Promise((r) => setTimeout(r, 1000));

export async function loginAction(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const h = await headers();
  const ip = ipDe(h);
  const log = (evento: string, ok: boolean) => (redisAtivo() ? registrarEntrada(evento, ok, h) : Promise.resolve());
  const etapaCodigo = formData.get("etapa") === "codigo";

  try {
    const min = await bloqueadoPorMin(ip);
    if (min > 0) {
      await log("Bloqueado: muitas tentativas erradas", false);
      return { error: `Muitas tentativas erradas. Tente de novo em ${min} min.`, etapa: etapaCodigo ? "codigo" : "senha" };
    }

    if (etapaCodigo) {
      if (!(await preSessaoValida())) {
        return { error: "O tempo para digitar o código acabou. Entre com a senha de novo.", etapa: "senha" };
      }
      const codigo = String(formData.get("codigo") ?? "").slice(0, 20);
      const como = await conferirSegundoFator(codigo);
      if (!como) {
        await falhou(ip);
        await log("Código do celular errado", false);
        await espera();
        return { error: "Código errado ou vencido. Confira o app e digite o código que está aparecendo agora.", etapa: "codigo" };
      }
      await acertou(ip);
      await apagarPreSessao();
      await createSession({ mfa: true });
      await log(como === "reserva" ? "Entrou com um código reserva" : "Entrou (senha + código)", true);
    } else {
      const password = String(formData.get("password") ?? "");
      if (!password || password.length > 200 || !verifyPassword(password)) {
        await falhou(ip);
        await log("Senha errada", false);
        await espera();
        return { error: "Senha incorreta.", etapa: "senha" };
      }
      if (redisAtivo() && (await doisFatoresAtivo())) {
        await criarPreSessao();
        return { etapa: "codigo" };
      }
      await acertou(ip);
      await createSession();
      await log("Entrou (só senha)", true);
    }
  } catch (err) {
    unstable_rethrow(err);
    console.error("login", err);
    return { error: "Não deu para entrar agora. Tente de novo em instantes.", etapa: etapaCodigo ? "codigo" : "senha" };
  }
  redirect("/admin");
}

/** Signs out every device (the current one included). */
export async function logoutTodosAction() {
  await requireAdmin();
  await revogarTodasAsSessoes();
  if (redisAtivo()) await registrarEntrada("Saiu de todos os aparelhos", true, await headers());
  await destroySession();
  redirect("/admin/login");
}

// Only real images get committed to the repo: checked by declared type,
// size, and the file's first bytes (so a renamed .html/.svg is refused).
const TIPOS_OK = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;
async function imagemValida(f: FormDataEntryValue | null): Promise<File | null> {
  if (!(f instanceof File) || f.size === 0 || f.size > MAX_BYTES || !TIPOS_OK.includes(f.type)) return null;
  const b = new Uint8Array(await f.slice(0, 12).arrayBuffer());
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const webp = b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
  return jpg || png || webp ? f : null;
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}

async function requireAdmin() {
  if (!(await verifySession())) redirect("/admin/login");
}

function slugify(text: string) {
  const base = text
    .toLowerCase()
    .normalize("NFD")
    // Strips combining accent marks left behind by NFD normalization
    // (all non-ASCII at this point), e.g. "ç" -> "c", "ã" -> "a".
    .replace(/[^\x00-\x7f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return base || "categoria";
}

function revalidateSite() {
  revalidatePath("/", "layout");
}

/** A problem the admin user can fix — its message is shown as is. */
class Aviso extends Error {}

/** What every admin form gets back: shown as a toast, never a crash page. */
export type Resultado =
  /** `commit`: the action committed to GitHub (that sha), so the site redeploys (1-2 min). */
  | { ok: true; msg: string; ir?: string; em: number; commit?: string }
  | { ok: false; erro: string; em: number }
  | undefined;

async function executar(fn: () => Promise<{ msg: string; ir?: string } | string>): Promise<Resultado> {
  await requireAdmin();
  try {
    const registro: { sha?: string } = {};
    const r = await commitDaAcao.run(registro, fn);
    revalidateSite();
    const commit = registro.sha;
    return typeof r === "string" ? { ok: true, msg: r, em: Date.now(), commit } : { ok: true, ...r, em: Date.now(), commit };
  } catch (err) {
    unstable_rethrow(err);
    console.error("admin action failed", err);
    const legivel = err instanceof Aviso || (err instanceof Error && /GitHub|conteúdo mudou|GITHUB_TOKEN/.test(err.message));
    const erro = legivel ? (err as Error).message : "Não deu para salvar. Confira a internet e tente de novo.";
    return { ok: false, erro, em: Date.now() };
  }
}

const PRONTO = "Salvo! O site atualiza em 1 a 2 minutos.";
const SUMIU = "Isso não existe mais (alguém pode ter excluído). Recarregue o painel.";
const txt = (fd: FormData, k: string, atual: string) => (fd.has(k) ? String(fd.get(k) ?? "") : atual);

export async function updateHeroAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const content = await getContentForWrite();
    content.hero.titulo = txt(formData, "titulo", content.hero.titulo);
    content.hero.subtitulo = txt(formData, "subtitulo", content.hero.subtitulo);
    const tags: string[] = [];
    for (let i = 0; formData.has(`tag${i}`); i++) {
      const value = String(formData.get(`tag${i}`) ?? "").trim();
      if (value) tags.push(value);
    }
    content.hero.tags = tags;
    await saveContent(content, "edita as boas-vindas");
    return PRONTO;
  });
}

export async function updateSiteAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const content = await getContentForWrite();
    content.site.nome = txt(formData, "nome", content.site.nome);
    content.site.descricao = txt(formData, "descricao", content.site.descricao);
    content.site.whatsappNumero = txt(formData, "whatsappNumero", content.site.whatsappNumero).replace(/\D/g, "");
    content.site.instagramHandle = txt(formData, "instagramHandle", content.site.instagramHandle)
      .replace(/^@/, "")
      .trim();
    const google = txt(formData, "googleUrl", content.site.googleUrl).trim();
    if (google && !/^https:\/\/[^\s]+$/.test(google)) throw new Aviso("O link do Google precisa começar com https://");
    content.site.googleUrl = google;
    const pinterest = txt(formData, "pinterestUrl", content.site.pinterestUrl ?? "").trim();
    if (pinterest && !/^https:\/\/[^\s]+$/.test(pinterest)) throw new Aviso("O link do Pinterest precisa começar com https://");
    content.site.pinterestUrl = pinterest;
    if (content.site.whatsappNumero.length < 12) throw new Aviso("O WhatsApp precisa ter o 55 + DDD + número (ex.: 5527999999999).");
    await saveContent(content, "edita as configurações do site");
    return PRONTO;
  });
}

export async function addCategoriaAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const content = await getContentForWrite();
    const titulo = String(formData.get("titulo") ?? "").trim() || "Nova categoria";
    let slug = slugify(titulo);
    let n = 2;
    while (content.categorias.some((c) => c.slug === slug)) slug = `${slugify(titulo)}-${n++}`;
    const nova: Categoria = {
      id: crypto.randomUUID(),
      slug,
      titulo,
      resumo: "",
      intro: "",
      corA: "#15564C",
      corB: "#BD502E",
      modelos: [],
    };
    content.categorias.push(nova);
    await saveContent(content, `cria a categoria "${titulo}"`);
    return { msg: `Categoria "${titulo}" criada.`, ir: `/admin/catalogo?cat=${nova.id}` };
  });
}

export async function updateCategoriaAction(categoriaId: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const content = await getContentForWrite();
    const cat = content.categorias.find((c) => c.id === categoriaId);
    if (!cat) throw new Aviso(SUMIU);
    cat.titulo = txt(formData, "titulo", cat.titulo).trim() || cat.titulo;
    cat.resumo = txt(formData, "resumo", cat.resumo);
    cat.intro = txt(formData, "intro", cat.intro);
    cat.corA = txt(formData, "corA", cat.corA);
    cat.corB = txt(formData, "corB", cat.corB);
    await saveContent(content, `edita a categoria "${cat.titulo}"`);
    return PRONTO;
  });
}

export async function deleteCategoriaAction(categoriaId: string) {
  return executar(async () => {
    const content = await getContentForWrite();
    const cat = content.categorias.find((c) => c.id === categoriaId);
    content.categorias = content.categorias.filter((c) => c.id !== categoriaId);
    await saveContent(content, `exclui a categoria "${cat?.titulo ?? ""}"`);
    return { msg: "Categoria excluída.", ir: "/admin/catalogo" };
  });
}

export async function addModeloAction(categoriaId: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const content = await getContentForWrite();
    const cat = content.categorias.find((c) => c.id === categoriaId);
    if (!cat) throw new Aviso(SUMIU);
    const novo: Modelo = {
      id: crypto.randomUUID(),
      nome: String(formData.get("nome") ?? "").trim() || "Novo modelo",
      descricao: "",
      corA: "#15564C",
      corB: "#BD502E",
      criadoEm: new Date().toISOString(),
    };
    const colecao = colecaoDoForm(formData);
    if (colecao) novo.grupo = colecao;
    cat.modelos.push(novo);
    await saveContent(content, `cria o modelo "${novo.nome}"`);
    return {
      msg: `Modelo "${novo.nome}" criado. Agora coloque a foto e a descrição.`,
      ir: `/admin/catalogo/${cat.id}/${novo.id}`,
    };
  });
}

const MAX_FOTOS_EXTRAS = 8;

export async function updateModeloAction(categoriaId: string, modeloId: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const content = await getContentForWrite();
    const cat = content.categorias.find((c) => c.id === categoriaId);
    const modelo = cat?.modelos.find((m) => m.id === modeloId);
    if (!cat || !modelo) throw new Aviso(SUMIU);
    // Photos are staged and go into the same commit as the content.
    const fotos: ArquivoNovo[] = [];
    const guardar = async (f: File) => {
      const p = await prepararFoto(f);
      fotos.push(p.arquivo);
      return p.url;
    };

    modelo.nome = txt(formData, "nome", modelo.nome).trim() || modelo.nome;
    modelo.descricao = txt(formData, "descricao", modelo.descricao);
    modelo.corA = txt(formData, "corA", modelo.corA);
    modelo.corB = txt(formData, "corB", modelo.corB);
    const colecao = colecaoDoForm(formData);
    if (colecao !== null) {
      if (colecao) modelo.grupo = colecao;
      else delete modelo.grupo;
    }

    if (formData.has("incluiCampos")) {
      // "O que vem nesta cadeira" (2026-11-03): extras always in the price
      const t = Number(formData.get("incluiTasseis"));
      const tasseis = t === 1 || t === 2 ? (t as 1 | 2) : undefined;
      const cor = txt(formData, "incluiTasselCor", "").trim().slice(0, 30);
      const inclui = {
        ...(formData.get("incluiNome") === "on" ? { nome: true } : {}),
        ...(tasseis ? { tasseis } : {}),
        ...(tasseis && cor ? { tasselCor: cor } : {}),
        ...(tasseis === 1 ? { tasselLado: formData.get("incluiTasselLado") === "esq" ? ("esq" as const) : ("dir" as const) } : {}),
        ...(formData.get("incluiMadeira") === "on" ? { bracoMadeira: true } : {}),
        ...(formData.get("incluiReclinavel") === "on" ? { reclinavel: true } : {}),
      };
      if (Object.keys(inclui).length) modelo.inclui = inclui;
      else delete modelo.inclui;
    }

    const foto = await imagemValida(formData.get("foto"));
    if (foto) modelo.imagemUrl = await guardar(foto);
    else if (formData.get("removerFoto") === "on") modelo.imagemUrl = undefined;

    const variantes: (string | undefined)[] = [...(modelo.variantes ?? [])];
    for (const [i, n] of [2, 3, 4, 5, 6].entries()) {
      const fv = await imagemValida(formData.get(`fotoVariante${n}`));
      if (fv) variantes[i] = await guardar(fv);
      else if (formData.get(`removerVariante${n}`) === "on") variantes[i] = undefined;
    }
    const variantesOk = variantes.filter((v): v is string => Boolean(v));
    modelo.variantes = variantesOk.length > 0 ? variantesOk : undefined;

    const remover = new Set(formData.getAll("removerExtra").map(String));
    const extras = (modelo.fotosExtras ?? []).filter((url) => !remover.has(url));
    for (const entrada of formData.getAll("fotosExtrasNovas")) {
      const nova = extras.length < MAX_FOTOS_EXTRAS ? await imagemValida(entrada) : null;
      if (nova) extras.push(await guardar(nova));
    }
    modelo.fotosExtras = extras.length > 0 ? extras : undefined;

    await saveContent(content, `edita o modelo "${modelo.nome}"`, fotos);
    return PRONTO;
  });
}

export async function moverModeloAction(categoriaId: string, modeloId: string, direcao: number) {
  return executar(async () => {
    const content = await getContentForWrite();
    const cat = content.categorias.find((c) => c.id === categoriaId);
    if (!cat) throw new Aviso(SUMIU);
    const i = cat.modelos.findIndex((m) => m.id === modeloId);
    const j = i + (direcao < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= cat.modelos.length) return "Já está na ponta.";
    [cat.modelos[i], cat.modelos[j]] = [cat.modelos[j], cat.modelos[i]];
    await saveContent(content, `muda a ordem de "${cat.modelos[j].nome}"`);
    return "Ordem salva. O site atualiza em 1 a 2 minutos.";
  });
}

export async function deleteModeloAction(categoriaId: string, modeloId: string) {
  return executar(async () => {
    const content = await getContentForWrite();
    const cat = content.categorias.find((c) => c.id === categoriaId);
    if (!cat) throw new Aviso(SUMIU);
    const m = cat.modelos.find((x) => x.id === modeloId);
    cat.modelos = cat.modelos.filter((x) => x.id !== modeloId);
    await saveContent(content, `exclui o modelo "${m?.nome ?? ""}"`);
    return { msg: "Modelo excluído.", ir: `/admin/catalogo?cat=${cat.id}` };
  });
}

export async function addDepoimentoAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const nome = String(formData.get("nome") ?? "").trim().slice(0, 80);
    const texto = String(formData.get("texto") ?? "").trim().slice(0, 600);
    if (!nome || !texto) throw new Aviso("Preencha o nome do cliente e o que ele disse.");
    const foto = await imagemValida(formData.get("foto"));
    const preparada = foto ? await prepararFoto(foto) : undefined;
    const content = await getContentForWrite();
    const novo: Depoimento = {
      id: `dep-${crypto.randomUUID().slice(0, 8)}`,
      nome,
      cidade: String(formData.get("cidade") ?? "").trim().slice(0, 80) || undefined,
      texto,
      fotoUrl: preparada?.url,
      estrelas: estrelasDoForm(formData),
    };
    content.depoimentos = [...content.depoimentos, novo];
    await saveContent(content, `adiciona o depoimento de ${nome}`, preparada ? [preparada.arquivo] : []);
    return "Depoimento adicionado! Aparece na página inicial em 1 a 2 minutos.";
  });
}

function estrelasDoForm(fd: FormData) {
  const n = Math.round(Number(fd.get("estrelas")));
  return n >= 1 && n <= 5 ? n : undefined;
}

/** Approves a customer's review from the site (texts may be corrected first; a photo may be added). */
export async function aprovarAvaliacaoAction(id: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const pendente = (await avaliacoesPendentes()).find((a) => a.id === id);
    if (!pendente) throw new Aviso(SUMIU);
    const nome = String(formData.get("nome") ?? pendente.nome).trim().slice(0, 80) || pendente.nome;
    const texto = String(formData.get("texto") ?? pendente.texto).trim().slice(0, 600) || pendente.texto;
    // A new photo chosen by the admin wins; else the customer's own photo, unless removed.
    let foto = await imagemValida(formData.get("foto"));
    if (!foto && pendente.temFoto && formData.get("semFotoDoCliente") !== "on") {
      const dataUrl = await fotoDaAvaliacao(id);
      const b64 = dataUrl?.split(",")[1];
      if (b64) foto = new File([Buffer.from(b64, "base64")], "cliente.jpg", { type: "image/jpeg" });
    }
    const preparada = foto ? await prepararFoto(foto) : undefined;
    const content = await getContentForWrite();
    content.depoimentos = [
      ...content.depoimentos,
      {
        id: `dep-${crypto.randomUUID().slice(0, 8)}`,
        nome,
        cidade: String(formData.get("cidade") ?? pendente.cidade ?? "").trim().slice(0, 80) || undefined,
        texto,
        estrelas: estrelasDoForm(formData) ?? pendente.estrelas,
        fotoUrl: preparada?.url,
      },
    ];
    await saveContent(content, `aprova a avaliação de ${nome}`, preparada ? [preparada.arquivo] : []);
    await tirarAvaliacao(id);
    // sent from the order page with a photo that is now published: the promised coupon (lib/automacoes.ts)
    const ref = pendente.ref;
    if (ref && preparada) {
      after(() => import("@/lib/automacoes").then((m) => m.recompensarFoto(ref)).then(() => undefined));
      return "Avaliação aprovada! Aparece no site em 1 a 2 minutos, e o cliente ganhou o cupom de 10% por e-mail.";
    }
    return "Avaliação aprovada! Aparece na página inicial em 1 a 2 minutos.";
  });
}

export async function recusarAvaliacaoAction(id: string) {
  return executar(async () => {
    await tirarAvaliacao(id);
    return "Avaliação recusada. Ela não vai aparecer no site.";
  });
}

export async function deleteDepoimentoAction(id: string) {
  return executar(async () => {
    const content = await getContentForWrite();
    const d = content.depoimentos.find((x) => x.id === id);
    content.depoimentos = content.depoimentos.filter((x) => x.id !== id);
    await saveContent(content, `exclui o depoimento de ${d?.nome ?? ""}`);
    return "Depoimento excluído.";
  });
}

// --- Segurança: phone code (2FA) setup --------------------------------------

/** Step 1 of turning the phone code on: a new secret + its QR code. */
export async function iniciarDoisFatoresAction() {
  await requireAdmin();
  const { segredo, otpauth } = await iniciarDoisFatores();
  const QRCode = (await import("qrcode")).default;
  const qrSvg = await QRCode.toString(otpauth, { type: "svg", margin: 1, color: { dark: "#241f1a", light: "#fffefb" } });
  return { segredo, otpauth, qrSvg };
}

/** Step 2: the first code from the app proves the scan worked. */
export async function confirmarDoisFatoresAction(codigo: string): Promise<{ reservas?: string[]; erro?: string }> {
  await requireAdmin();
  const reservas = await confirmarDoisFatores(String(codigo).slice(0, 12));
  if (!reservas) return { erro: "Código não confere. Confira se escaneou o QR code e digite o código que está aparecendo agora no app." };
  // Older password-only sessions stop working now; keep this device signed in.
  await createSession({ mfa: true });
  await registrarEntrada("Ativou o código no celular", true, await headers());
  revalidatePath("/admin/seguranca");
  return { reservas };
}

export async function desativarDoisFatoresAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const codigo = String(formData.get("codigo") ?? "").slice(0, 20);
    if (!(await conferirSegundoFator(codigo))) throw new Aviso("Código errado. Para desligar, digite o código que está aparecendo agora no app.");
    await desativarDoisFatores();
    await registrarEntrada("Desligou o código no celular", true, await headers());
    revalidatePath("/admin/seguranca");
    return "Código no celular desligado. O painel volta a pedir só a senha.";
  });
}

// --- Clientes ------------------------------------------------------------------

export async function excluirPedidoAction(ref: string) {
  return executar(async () => {
    await excluirPedido(ref);
    return "Pedido apagado da lista.";
  });
}

export async function editarInteressadoAction(id: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const nome = String(formData.get("nome") ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    if (!nome) throw new Aviso("Escreva o nome da pessoa.");
    const whatsapp = normalizarWhatsapp(String(formData.get("whatsapp") ?? ""));
    if (!whatsapp) throw new Aviso("WhatsApp inválido. Use o DDD + número, ex.: (27) 99999-9999.");
    const r = await editarInteressado(id, { nome, whatsapp });
    if (r === "sumiu") throw new Aviso("Esse contato não está mais na lista. Atualize a página.");
    if (r === "repetido") throw new Aviso("Esse WhatsApp já está em outro cadastro da lista.");
    return "Cadastro atualizado.";
  });
}

export async function excluirInteressadoAction(id: string) {
  return executar(async () => {
    await excluirInteressado(id);
    return "Contato tirado da lista de novidades.";
  });
}

// --- Cupons ------------------------------------------------------------------------

/** Creates or edits a coupon (`original` = the code being edited). */
export async function salvarCupomAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const original = String(formData.get("original") ?? "");
    const codigo = normalizarCodigo(String(formData.get("codigo") ?? ""));
    if (codigo.length < 3) throw new Aviso("O código precisa ter pelo menos 3 letras ou números (sem espaço).");
    const tipo = formData.get("tipo") === "valor" ? "valor" : "percentual";
    const valor = Number(String(formData.get("valor") ?? "").replace(",", "."));
    if (!(valor > 0)) throw new Aviso("Diga quanto é o desconto.");
    if (tipo === "percentual" && valor > 90) throw new Aviso("O desconto em % vai até 90%.");
    if (tipo === "valor" && valor > 5000) throw new Aviso("Esse desconto em reais está alto demais.");
    const minCadeiras = Math.min(50, Math.max(1, Math.floor(Number(formData.get("minCadeiras")) || 1)));
    const validoAte = String(formData.get("validoAte") ?? "").trim();
    if (validoAte && !/^\d{4}-\d{2}-\d{2}$/.test(validoAte)) throw new Aviso("Data de validade inválida.");
    const limite = Math.floor(Number(formData.get("limiteUsos")) || 0);

    const todos = await listarCupons();
    if (codigo !== original && todos.some((c) => c.codigo === codigo)) throw new Aviso(`Já existe um cupom ${codigo}.`);
    const antigo = todos.find((c) => c.codigo === original);
    await salvarCupom({
      codigo,
      tipo,
      valor: Math.round(valor * 100) / 100,
      minCadeiras,
      automatico: formData.get("automatico") === "on",
      ativo: antigo ? antigo.ativo : true,
      validoAte: validoAte || undefined,
      limiteUsos: limite > 0 ? limite : undefined,
      descricao: String(formData.get("descricao") ?? "").trim().slice(0, 120) || undefined,
      criadoEm: antigo?.criadoEm ?? Date.now(),
    });
    if (antigo && original !== codigo) await excluirCupom(original);
    revalidatePath("/admin/cupons");
    updateTag("cupons");
    revalidateSite();
    return antigo ? `Cupom ${codigo} salvo. Já está valendo no site.` : `Cupom ${codigo} criado. Já está valendo no site.`;
  });
}

/** Black Friday week settings (lib/black-friday.ts). */
export async function salvarBlackFridayAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const percentual = Number(String(formData.get("percentual") ?? "").replace(",", "."));
    if (!(percentual > 0) || percentual > 50) throw new Aviso("O desconto da Black Friday vai de 1% a 50%.");
    const minCadeiras = Math.min(10, Math.max(1, Math.floor(Number(formData.get("minCadeiras")) || 1)));
    const inicio = String(formData.get("inicioAntecipado") ?? "").trim();
    if (inicio && !/^\d{4}-\d{2}-\d{2}$/.test(inicio)) throw new Aviso("Data de começo inválida.");
    await salvarConfigBlackFriday({
      ligado: formData.get("ligado") === "on",
      percentual: Math.round(percentual * 10) / 10,
      minCadeiras,
      inicioAntecipado: inicio || undefined,
    });
    revalidatePath("/admin/cupons");
    updateTag("cupons");
    revalidateSite();
    return formData.get("ligado") === "on" ? "Black Friday salva. Ela entra sozinha na semana certa." : "Black Friday desligada.";
  });
}

export async function alternarCupomAction(codigo: string) {
  return executar(async () => {
    const c = (await listarCupons()).find((x) => x.codigo === codigo);
    if (!c) throw new Aviso(SUMIU);
    const { usos: _usos, ...resto } = c;
    void _usos;
    await salvarCupom({ ...resto, ativo: !c.ativo });
    revalidatePath("/admin/cupons");
    updateTag("cupons");
    revalidateSite();
    return c.ativo ? `Cupom ${codigo} desligado.` : `Cupom ${codigo} ligado.`;
  });
}

export async function excluirCupomAction(codigo: string) {
  return executar(async () => {
    await excluirCupom(codigo);
    revalidatePath("/admin/cupons");
    updateTag("cupons");
    revalidateSite();
    return `Cupom ${codigo} apagado.`;
  });
}

// --- Traçados do Monte a sua trama (2026-11-16) -------------------------------------

/** Shapes taken out / brought back / drawn in /admin/tramas, all in one commit. */
export async function salvarTramasAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    let bruto: unknown;
    try {
      bruto = JSON.parse(String(formData.get("tramas") ?? ""));
    } catch {
      throw new Aviso("Não deu para ler as mudanças. Recarregue a página e tente de novo.");
    }
    const t = normalizarTramas(bruto);
    const content = await getContentForWrite();
    if (t.ocultas.length || t.mostrar.length || t.novas.length) content.tramas = t;
    else delete content.tramas;
    await saveContent(content, "muda os traçados do Monte a sua trama");
    return { msg: PRONTO, ir: "/admin/tramas" };
  });
}

// --- Páginas (texts of each site page) ----------------------------------------------

export async function salvarPaginaAction(paginaId: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const pg = paginaEditavel(paginaId);
    if (!pg) throw new Aviso(SUMIU);
    const content = await getContentForWrite();
    const novo: Record<string, ValorCampo> = {};
    const fotos: ArquivoNovo[] = [];
    for (const c of pg.campos) {
      let v: ValorCampo;
      if (c.tipo === "fotos") {
        // Order tokens: "u:<url>" keeps a photo already in use, "n:<k>" is the k-th new file.
        const permitidas = new Set([...((content.paginas[pg.id]?.[c.id] as string[] | undefined) ?? []), ...(pg.padrao[c.id] as string[])]);
        let ordem: string[] = [];
        try {
          ordem = JSON.parse(String(formData.get(`${c.id}.ordem`) ?? "[]"));
        } catch {}
        const novos = formData.getAll(`${c.id}.novos`);
        const lista: string[] = [];
        for (const tok of ordem.slice(0, c.max)) {
          if (tok.startsWith("u:") && permitidas.has(tok.slice(2))) lista.push(tok.slice(2));
          else if (tok.startsWith("n:")) {
            const f = await imagemValida(novos[Number(tok.slice(2))] ?? null);
            if (f) {
              const p = await prepararFoto(f);
              fotos.push(p.arquivo);
              lista.push(p.url);
            }
          }
        }
        if (!lista.length) throw new Aviso(`"${c.rotulo}" precisa de pelo menos uma foto.`);
        v = lista;
      } else if (c.tipo === "imagem") {
        const atual = content.paginas[pg.id]?.[c.id];
        const nova = await imagemValida(formData.get(c.id));
        if (nova) {
          const p = await prepararFoto(nova);
          fotos.push(p.arquivo);
          v = p.url;
        } else if (formData.get(`${c.id}.remover`) === "on") {
          v = pg.padrao[c.id];
        } else {
          v = typeof atual === "string" ? atual : pg.padrao[c.id];
        }
      } else if (c.tipo === "blocos") {
        const titulos = formData.getAll(`${c.id}.titulo`).map((x) => String(x).trim());
        const textos = formData.getAll(`${c.id}.texto`).map((x) => String(x).trim());
        v = titulos.map((titulo, i) => ({ titulo, texto: textos[i] ?? "" })).filter((b) => b.titulo || b.texto);
        if (c.fixo && v.length !== (pg.padrao[c.id] as Bloco[]).length) throw new Aviso(`"${c.rotulo}" precisa ter todos os itens preenchidos.`);
      } else {
        v = String(formData.get(c.id) ?? "").replace(/\r\n/g, "\n").trim();
        if (!v && c.tipo === "linha" && c.id === "titulo") throw new Aviso("O título não pode ficar vazio.");
      }
      // Only what differs from the original wording is stored.
      if (JSON.stringify(v) !== JSON.stringify(pg.padrao[c.id])) novo[c.id] = v;
    }
    if (Object.keys(novo).length) content.paginas = { ...content.paginas, [pg.id]: novo };
    else {
      const resto = { ...content.paginas };
      delete resto[pg.id];
      content.paginas = resto;
    }
    await saveContent(content, `edita a página "${pg.nome}"`, fotos);
    return PRONTO;
  });
}

export async function restaurarPaginaAction(paginaId: string) {
  return executar(async () => {
    const pg = paginaEditavel(paginaId);
    if (!pg) throw new Aviso(SUMIU);
    const content = await getContentForWrite();
    const resto = { ...content.paginas };
    delete resto[pg.id];
    content.paginas = resto;
    await saveContent(content, `volta a página "${pg.nome}" ao texto original`);
    return { msg: "Pronto: a página voltou ao texto original.", ir: `/admin/paginas/${pg.id}` };
  });
}

export async function estrelasDepoimentoAction(id: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const content = await getContentForWrite();
    const d = content.depoimentos.find((x) => x.id === id);
    if (!d) throw new Aviso(SUMIU);
    d.estrelas = estrelasDoForm(formData);
    await saveContent(content, `muda as estrelas do depoimento de ${d.nome}`);
    return PRONTO;
  });
}

/** New recovery codes, after confirming with the app code (or a recovery code). */
export async function novosCodigosReservaAction(codigo: string): Promise<{ reservas?: string[]; erro?: string }> {
  await requireAdmin();
  if (!(await conferirSegundoFator(String(codigo).slice(0, 20)))) {
    return { erro: "Código errado. Digite o código que está aparecendo agora no app." };
  }
  const reservas = await novosCodigosReserva();
  await registrarEntrada("Gerou novos códigos reserva", true, await headers());
  revalidatePath("/admin/seguranca");
  return { reservas };
}

// --- orders: delivery steps + Melhor Envio labels (2026-10-06) ----------------------

async function pedidoOuAviso(ref: string) {
  const p = await lerPedido(ref);
  if (!p) throw new Aviso(SUMIU);
  return p;
}

function erroDeEnvio(err: unknown): never {
  if (err instanceof ErroEnvio) throw new Aviso(err.message);
  throw err;
}

/**
 * The step chosen in "Andamento" — only when "Salvar andamento" is clicked
 * (2026-11-09: a stray click on "Enviado" mailed the customer). Going back
 * clears the later steps' dates, but an e-mail already sent is never sent
 * again by itself (user 2026-11-13) — only with "Reenviar o e-mail".
 */
export async function definirEtapaAction(ref: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const p = await pedidoOuAviso(ref);
    if (p.status !== "pago") throw new Aviso("Esse pedido ainda não foi pago.");
    const ordem: EtapaPedido[] = ["producao", "enviado", "entregue"];
    const etapa = String(formData.get("etapa") ?? "") as EtapaPedido;
    if (!ordem.includes(etapa)) throw new Aviso("Escolha a etapa.");
    const avisar = formData.get("avisar") === "1";
    const depois = ordem.slice(ordem.indexOf(etapa) + 1);
    p.etapa = etapa;
    p.etapaEm = { ...p.etapaEm, [etapa]: p.etapaEm?.[etapa] ?? Date.now() };
    for (const d of depois) delete p.etapaEm[d];
    await gravarPedido(p);
    if (avisar) after(() => avisarEtapaAgora(ref));
    revalidatePath(`/admin/clientes/${ref}`);
    const nome = etapa === "producao" ? "em produção" : etapa === "enviado" ? "enviado" : "entregue";
    return avisar && etapa !== "producao" ? `Salvo como ${nome}. A cliente recebe o aviso por e-mail.` : `Salvo como ${nome}.`;
  });
}

/** A photo of the chair being made, shown on the customer's order page (lib/fotos-producao.ts). */
export async function adicionarFotoProducaoAction(ref: string, legenda: string, dataUrl: string) {
  return executar(async () => {
    await pedidoOuAviso(ref);
    const foto = fotoValida(dataUrl);
    if (!foto) throw new Aviso("Não deu para usar essa foto. Tente outra (JPG ou PNG).");
    try {
      await adicionarFotoProducao(ref, limparLegenda(legenda) || "Sua cadeira sendo feita", foto);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("no máximo")) throw new Aviso(`Cada pedido aceita até ${MAX_FOTOS_PRODUCAO} fotos. Apague uma para pôr outra.`);
      throw err;
    }
    revalidatePath(`/admin/clientes/${ref}`);
    return "Foto adicionada. O cliente já vê na página do pedido.";
  });
}

/** Keeps line breaks (at most one blank line), trims, caps the length. */
const limparLegenda = (t: string) =>
  String(t ?? "")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_LEGENDA);

/** The text under a production photo (user 2026-11-13: write something on each one). */
export async function editarLegendaFotoAction(ref: string, id: string, legenda: string) {
  return executar(async () => {
    await pedidoOuAviso(ref);
    if (!(await editarLegendaFoto(ref, id, limparLegenda(legenda)))) throw new Aviso("Essa foto não existe mais. Atualize a página.");
    revalidatePath(`/admin/clientes/${ref}`);
    return "Texto salvo. A cliente já vê na página do pedido e no passaporte.";
  });
}

export async function tirarFotoProducaoAction(ref: string, id: string) {
  return executar(async () => {
    await tirarFotoProducao(ref, id);
    revalidatePath(`/admin/clientes/${ref}`);
    return "Foto apagada.";
  });
}

/**
 * "Ela pagou por fora" (2026-11-09): a site order whose card was refused, then
 * paid on WhatsApp (Pix direto, dinheiro…). Turns THE SAME order into paid, so
 * it keeps the items/address and gets everything a paid site order gets: the
 * order code, /acompanhar, the "pedido confirmado" message, passports, the
 * Melhor Envio label and, later, the tracking code.
 */
export async function recebiPorForaAction(ref: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const p = await pedidoOuAviso(ref);
    if (p.status === "pago") throw new Aviso("Esse pedido já está pago.");
    const forma = String(formData.get("forma") ?? "pix") as FormaPagamento;
    if (!["pix", "dinheiro", "transferencia", "cartao", "outro"].includes(forma)) throw new Aviso("Escolha como ela pagou.");
    const valor = Math.round(Number(String(formData.get("valor") ?? "").replace(/\./g, "").replace(",", ".")) * 100) / 100;
    if (!(valor > 0 && valor < 100000)) throw new Aviso("Confira o valor recebido.");
    p.forma = forma;
    p.valor = valor;
    await gravarPedido(p);
    await marcarPedido(ref, "pago");
    revalidatePath(`/admin/clientes/${ref}`);
    revalidatePath("/admin");
    return `Pronto: pedido ${codigoDoPedido(ref)} pago e em produção. A cliente recebe a confirmação com o link para acompanhar.`;
  });
}

export async function reenviarEmailAction(ref: string, _p: Resultado, _f: FormData) {
  return executar(async () => {
    await pedidoOuAviso(ref);
    return reenviarEmailDaEtapa(ref);
  });
}

export async function salvarRastreioAction(ref: string, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const p = await pedidoOuAviso(ref);
    let rastreio = String(formData.get("rastreio") ?? "").trim().toUpperCase().slice(0, 80);
    let transportadora = String(formData.get("transportadora") ?? "").trim().slice(0, 40);
    // A tracking code typed in "Transportadora" (user 2026-11-13): move it to the code box.
    if (!rastreio && /^(?=.*\d)[A-Z0-9-]{8,}$/i.test(transportadora.replace(/\s/g, ""))) {
      rastreio = transportadora.replace(/\s/g, "").toUpperCase();
      transportadora = /^[A-Z]{2}\d{9}BR$/.test(rastreio) ? "Correios" : "";
    }
    p.rastreio = rastreio || undefined;
    p.transportadora = transportadora || undefined;
    if (p.rastreio && p.status === "pago" && (p.etapa ?? "producao") === "producao") {
      p.etapa = "enviado";
      p.etapaEm = { ...p.etapaEm, enviado: Date.now() };
    }
    await gravarPedido(p);
    after(() => avisarEtapaAgora(ref));
    revalidatePath(`/admin/clientes/${ref}`);
    return p.rastreio ? "Rastreio salvo. O cliente já vê na página do pedido." : "Rastreio apagado.";
  });
}

export async function cotarEnvioAction(ref: string): Promise<{ ok: true; opcoes: OpcaoEnvio[] } | { ok: false; erro: string }> {
  await requireAdmin();
  try {
    const p = await lerPedido(ref);
    if (!p) return { ok: false, erro: SUMIU };
    const opcoes = await cotarEnvio(p);
    return opcoes.length ? { ok: true, opcoes } : { ok: false, erro: "Nenhuma transportadora atende esse endereço agora." };
  } catch (err) {
    console.error("cotarEnvio", err);
    return { ok: false, erro: err instanceof ErroEnvio ? err.message : "Não deu para falar com o Melhor Envio agora." };
  }
}

export async function criarEnvioAction(ref: string, servico: OpcaoEnvio) {
  return executar(async () => {
    const p = await pedidoOuAviso(ref);
    if (p.envios?.length) throw new Aviso("Esse pedido já tem envio no Melhor Envio.");
    p.envios = await colocarNoCarrinho(p, servico).catch(erroDeEnvio);
    p.transportadora = servico.nome;
    await gravarPedido(p);
    revalidatePath(`/admin/clientes/${ref}`);
    return "Envio colocado no carrinho do Melhor Envio.";
  });
}

export async function pagarEnvioAction(ref: string) {
  return executar(async () => {
    const p = await pedidoOuAviso(ref);
    if (!p.envios?.length) throw new Aviso("Coloque o envio no carrinho primeiro.");
    p.etiquetaUrl = await pagarEImprimir(p.envios).catch(erroDeEnvio);
    const envios = p.envios;
    p.envios = await atualizarEnvios(envios).catch(() => envios);
    const codigos = p.envios.map((e) => e.rastreio).filter(Boolean);
    if (codigos.length) p.rastreio = codigos.join(", ");
    await gravarPedido(p);
    after(() => avisarEtapaAgora(ref));
    revalidatePath(`/admin/clientes/${ref}`);
    return "Etiqueta paga e gerada! Imprima e cole no pacote.";
  });
}

export async function atualizarEnvioAction(ref: string) {
  return executar(async () => {
    const p = await pedidoOuAviso(ref);
    if (!p.envios?.length) throw new Aviso("Esse pedido não tem envio no Melhor Envio.");
    p.envios = await atualizarEnvios(p.envios).catch(erroDeEnvio);
    const codigos = p.envios.map((e) => e.rastreio).filter(Boolean);
    if (codigos.length) p.rastreio = codigos.join(", ");
    const st = p.envios.map((e) => e.status);
    if (p.status === "pago" && st.length && st.every((s) => s === "delivered") && p.etapa !== "entregue") {
      p.etapa = "entregue";
      p.etapaEm = { ...p.etapaEm, entregue: Date.now() };
    } else if (p.status === "pago" && st.some((s) => s === "posted" || s === "delivered") && (p.etapa ?? "producao") === "producao") {
      p.etapa = "enviado";
      p.etapaEm = { ...p.etapaEm, enviado: Date.now() };
    }
    await gravarPedido(p);
    after(() => avisarEtapaAgora(ref));
    revalidatePath(`/admin/clientes/${ref}`);
    return codigos.length ? "Envio atualizado." : "Atualizado. O código de rastreio ainda não saiu.";
  });
}

export async function tirarEnvioAction(ref: string) {
  return executar(async () => {
    const p = await pedidoOuAviso(ref);
    if (!p.envios?.length) throw new Aviso("Esse pedido não tem envio no carrinho.");
    if (p.etiquetaUrl) throw new Aviso("A etiqueta já foi paga. Para cancelar, use o site do Melhor Envio.");
    await tirarDoCarrinho(p.envios).catch(erroDeEnvio);
    p.envios = undefined;
    p.transportadora = undefined;
    await gravarPedido(p);
    revalidatePath(`/admin/clientes/${ref}`);
    return "Envio tirado do carrinho do Melhor Envio.";
  });
}

// --- sale alerts + shipping sender (admin "Avisos e envio") -------------------------

export async function ligarNtfyAction() {
  return executar(async () => {
    await ligarNtfy();
    revalidatePath("/admin/avisos");
    return "Aviso no celular ligado. Agora siga os passos para receber no seu celular.";
  });
}

export async function desligarNtfyAction() {
  return executar(async () => {
    await desligarNtfy();
    revalidatePath("/admin/avisos");
    return "Aviso no celular desligado.";
  });
}

export async function salvarGmailAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const senha = String(formData.get("senha") ?? "").replace(/\s+/g, "");
    if (!/^[^\s@]+@gmail\.com$/.test(email)) throw new Aviso("Use um e-mail do Gmail (termina com @gmail.com).");
    if (!/^[a-z]{16}$/i.test(senha)) throw new Aviso("A senha de app do Google tem 16 letras. Copie de novo do Google.");
    await salvarGmail(email, senha);
    revalidatePath("/admin/avisos");
    return "E-mail salvo. Clique em “Mandar aviso de teste” para conferir.";
  });
}

export async function desligarGmailAction() {
  return executar(async () => {
    await desligarGmail();
    revalidatePath("/admin/avisos");
    return "Aviso por e-mail desligado.";
  });
}

export async function testarAvisosAction() {
  return executar(async () => {
    const e = await estadoAvisos();
    if (!e.ntfy && !e.email) throw new Aviso("Ligue o aviso no celular ou por e-mail primeiro.");
    const erros = await testarAvisos();
    if (erros.length) throw new Aviso(`Não deu para mandar pelo ${erros.join(" nem pelo ")}.`);
    return "Aviso de teste enviado! Confira o celular / e-mail.";
  });
}

export async function salvarLembretesAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    await salvarConfigLembretes({ pagar: formData.get("pagar") === "on", avaliar: formData.get("avaliar") === "on", etapas: formData.get("etapas") === "on" });
    revalidatePath("/admin/avisos");
    return "E-mails automáticos salvos.";
  });
}

/** Sends the customer e-mails, filled with a made-up order, to the atelier's own Gmail. */
export async function exemploLembretesAction() {
  return executar(async () => {
    const { email } = await estadoAvisos();
    if (!email) throw new Aviso("Ligue o aviso por e-mail (Gmail) primeiro: os e-mails saem dele.");
    const { site } = await getContent();
    try {
      for (const tipo of ["pagar1", "pagar2", "confirmado", "enviado", "entregue", "avaliar"] as const) {
        const m = exemploDeLembrete(tipo, site);
        await mandarEmailAoCliente(email, `[Exemplo] ${m.assunto}`, m.texto, m.html);
      }
    } catch (err) {
      console.error("exemplo lembretes", err);
      throw new Aviso("Não deu para mandar pelo Gmail. Confira a senha de app.");
    }
    return `Mandamos os 6 e-mails de exemplo para ${email}.`;
  });
}

export async function salvarRemetenteAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const t = (k: string, max = 80) => String(formData.get(k) ?? "").trim().slice(0, max);
    const r: Remetente = {
      nome: t("nome"),
      telefone: t("telefone", 20),
      email: t("email", 120),
      cpf: t("cpf", 20).replace(/\D/g, ""),
      cep: t("cep", 10).replace(/\D/g, ""),
      endereco: t("endereco", 120),
      numero: t("numero", 15),
      complemento: t("complemento", 60),
      bairro: t("bairro", 60),
      cidade: t("cidade", 60),
      uf: t("uf", 2).toUpperCase(),
    };
    if (!cpfValido(r.cpf)) throw new Aviso("Confira o CPF do remetente.");
    if (!remetenteCompleto(r)) throw new Aviso("Preencha todos os campos (só o complemento é opcional).");
    await salvarRemetente(r);
    revalidatePath("/admin/avisos");
    return "Dados do remetente salvos.";
  });
}

// --- vagas de produção (2026-10-19) ---------------------------------------------------

export async function salvarVagasAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const total = Number(formData.get("total"));
    if (!Number.isFinite(total) || total < 0) throw new Aviso("Coloque quantas cadeiras dá para fazer por semana.");
    const r = String(formData.get("restantes") ?? "").trim();
    const restantes = r === "" ? undefined : Number(r);
    if (restantes !== undefined && (!Number.isFinite(restantes) || restantes < 0)) throw new Aviso("O número de vagas que sobram não está certo.");
    await salvarVagas(formData.get("ligado") === "on", total, restantes);
    return "Vagas salvas! Já aparece no site.";
  });
}

// --- Monte a sua trama → "Publicar no site" (2026-10-19) -------------------------------

/** A chair built in /admin/montar becomes a new model in a collection, with the built picture as its photo. */
export async function publicarTramaAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const nome = String(formData.get("nome") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    const descricao = String(formData.get("descricao") ?? "").trim().slice(0, 240);
    const colecao = String(formData.get("colecao") ?? "");
    const trama = String(formData.get("trama") ?? "").slice(0, 600);
    const cor = (k: string, padrao: string) => {
      const v = String(formData.get(k) ?? "");
      return /^#[0-9a-f]{6}$/i.test(v) ? v : padrao;
    };
    if (!nome) throw new Aviso("Dê um nome para a cadeira.");
    if (!descricao) throw new Aviso("Escreva uma descrição curta.");
    if (!["times", "boho", "desenhos", "eventos", "cadeiras"].includes(colecao)) throw new Aviso("Escolha a coleção.");
    if (/ personalizado$/i.test(nome)) throw new Aviso('O nome não pode terminar com "personalizado".');
    const foto = await imagemValida(formData.get("foto"));
    if (!foto) throw new Aviso("Não deu para gerar a foto da cadeira. Volte um passo e tente de novo.");

    const content = await getContentForWrite();
    const cat = content.categorias.find((c) => c.slug === "cadeiras");
    if (!cat) throw new Aviso(SUMIU);
    const slug = slugDoModelo(nome);
    if (!slug || cat.modelos.some((m) => slugDoModelo(m.nome) === slug)) {
      throw new Aviso(`Já existe uma cadeira chamada "${nome}" (ou com nome parecido). Escolha outro nome.`);
    }
    const preparada = await prepararFoto(foto);
    const novo: Modelo = {
      id: crypto.randomUUID(),
      nome,
      descricao,
      corA: cor("corA", "#241c14"),
      corB: cor("corB", "#e8dccb"),
      imagemUrl: preparada.url,
      trama: trama || undefined,
      criadoEm: new Date().toISOString(),
      ...(colecao === "cadeiras" ? {} : { grupo: colecao as "times" | "boho" | "desenhos" | "eventos" }),
    };
    cat.modelos.push(novo);
    await saveContent(content, `publica a trama "${nome}" em ${colecao}`, [preparada.arquivo]);
    const onde = colecao === "cadeiras" ? "/categoria/cadeiras" : `/${colecao}`;
    return `Publicada! "${nome}" aparece em ${onde} e em /cadeira/${slug} em 1 a 2 minutos. Para trocar a foto ou o texto, abra Cadeiras.`;
  });
}

// --- Orçamentos de /eventos + vendas lançadas no painel (2026-10-24) -------------------

/** "1.234,56", "449,90" or "449.90" → 449.9; NaN when it isn't a price. */
function reais(v: FormDataEntryValue | unknown) {
  const s = String(v ?? "").replace(/[R$\s]/g, "");
  if (!s) return 0;
  const n = Number(/,\d{1,2}$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}

const FORMAS: FormaPagamento[] = ["pix", "cartao", "dinheiro", "transferencia", "outro"];

/**
 * A sale closed on WhatsApp (user: "no wpp ela me pagava... eu como sou adm
 * ia gerar uma venda no site"). Saved already paid — see registrarVendaDoPainel.
 */
export async function lancarVendaAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    if (!redisAtivo()) throw new Aviso("O banco do painel não está ligado.");
    const t = (k: string, max: number) => String(formData.get(k) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
    const nome = t("nome", 80);
    if (!nome) throw new Aviso("Escreva o nome do cliente.");
    const whatsapp = normalizarWhatsapp(t("whatsapp", 20));
    if (!whatsapp) throw new Aviso("WhatsApp do cliente inválido. Use o DDD + número, ex.: (27) 99999-9999.");

    let brutos: unknown;
    try {
      brutos = JSON.parse(String(formData.get("itens") ?? "[]"));
    } catch {
      brutos = [];
    }
    const itens = (Array.isArray(brutos) ? brutos : []).slice(0, 30).flatMap((b) => {
      const i = (b ?? {}) as Record<string, unknown>;
      const descricao = String(i.descricao ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
      const qtd = Math.floor(Number(i.qtd));
      const preco = reais(i.preco);
      const tipo = ["normal", "infantil", "reclinavel"].includes(String(i.tipo)) ? (String(i.tipo) as "normal" | "infantil" | "reclinavel") : null;
      if (!descricao && !preco) return [];
      if (!descricao) throw new Aviso("Escreva o que foi vendido em cada linha.");
      if (!(qtd >= 1 && qtd <= 999)) throw new Aviso(`Quantidade inválida em "${descricao}".`);
      if (Number.isNaN(preco)) throw new Aviso(`O valor de "${descricao}" não está certo. Ex.: 489,90`);
      return [{ descricao, qtd, preco, tipo }];
    });
    if (!itens.length) throw new Aviso("Coloque pelo menos um item vendido.");

    const freteValor = reais(formData.get("frete"));
    const desconto = reais(formData.get("desconto"));
    if (Number.isNaN(freteValor)) throw new Aviso("O valor do frete não está certo. Ex.: 45,00");
    if (Number.isNaN(desconto)) throw new Aviso("O valor do desconto não está certo.");
    const forma = String(formData.get("forma") ?? "") as FormaPagamento;
    if (!FORMAS.includes(forma)) throw new Aviso("Escolha como o cliente pagou.");
    const produtos = itens.reduce((s, i) => s + i.qtd * i.preco, 0);
    const valor = Math.round((produtos + freteValor - desconto) * 100) / 100;
    if (valor < 0) throw new Aviso("O desconto é maior que o valor da venda.");

    // Delivery address: optional (pickup / hand delivery), but complete if started — labels need all of it.
    const entrega = {
      nome,
      telefone: whatsapp.slice(2),
      cep: t("cep", 9).replace(/\D/g, ""),
      endereco: t("endereco", 120),
      numero: t("numero", 20),
      complemento: t("complemento", 60),
      bairro: t("bairro", 60),
      cidade: t("cidade", 60),
      uf: t("uf", 2).toUpperCase(),
      cpf: t("cpf", 14).replace(/\D/g, "") || undefined,
    };
    const temEndereco = Boolean(entrega.cep || entrega.endereco || entrega.numero);
    if (temEndereco && !(entrega.cep.length === 8 && entrega.endereco && entrega.numero && entrega.cidade && /^[A-Z]{2}$/.test(entrega.uf))) {
      throw new Aviso("Endereço incompleto: preencha CEP, rua, número, cidade e UF (ou deixe tudo em branco).");
    }
    if (entrega.cpf && !cpfValido(entrega.cpf)) throw new Aviso("CPF inválido (ou deixe em branco).");
    if (!entrega.cidade) throw new Aviso("Escreva a cidade do cliente.");

    const porTipo = { normal: 0, infantil: 0, reclinavel: 0 };
    for (const i of itens) if (i.tipo) porTipo[i.tipo] += i.qtd;
    const orcamentoId = String(formData.get("orcamento") ?? "");
    const orc = orcamentoId ? await lerOrcamento(orcamentoId) : null;

    const ref = crypto.randomUUID();
    await registrarVendaDoPainel({
      ref,
      nome,
      whatsapp,
      cidade: entrega.uf ? `${entrega.cidade}/${entrega.uf}` : entrega.cidade,
      forma,
      itens: itens.map((i) => `${i.descricao} (x${i.qtd}) — ${formatBRL(i.preco)} cada`),
      valor,
      entrega: temEndereco ? entrega : undefined,
      porTipo,
      frete: freteValor || formData.get("freteServico") ? { valor: freteValor, servico: t("freteServico", 40) || undefined } : undefined,
      obs: String(formData.get("obs") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1000) || undefined,
      orcamento: orc?.id,
    });
    if (orc) {
      orc.status = "vendido";
      orc.pedido = ref;
      await gravarOrcamento(orc);
    }
    revalidatePath("/admin/clientes");
    return { msg: `Venda lançada! Pedido ${codigoDoPedido(ref)}, ${formatBRL(valor)}.`, ir: `/admin/clientes/${ref}` };
  });
}

export async function statusOrcamentoAction(id: string, status: StatusOrcamento) {
  return executar(async () => {
    const o = await lerOrcamento(id);
    if (!o) throw new Aviso(SUMIU);
    o.status = status;
    await gravarOrcamento(o);
    revalidatePath("/admin/orcamentos");
    return status === "respondido" ? "Marcado como respondido." : status === "novo" ? "Marcado como novo." : "Marcado como vendido.";
  });
}

export async function excluirOrcamentoAction(id: string) {
  return executar(async () => {
    await excluirOrcamento(id);
    revalidatePath("/admin/orcamentos");
    return "Orçamento apagado (com as imagens).";
  });
}

// --- Campanhas: welcome-coupon window + e-mails to the list (2026-11-05) ---------------

export async function salvarBoasVindasAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const percentual = Math.round(Number(String(formData.get("percentual") ?? "").replace(",", ".")) * 10) / 10;
    const dias = Math.floor(Number(formData.get("dias")));
    if (!(percentual >= 1 && percentual <= 50)) throw new Aviso("O desconto tem que ser de 1% a 50%.");
    if (!(dias >= 3 && dias <= 365)) throw new Aviso("A validade tem que ser de 3 a 365 dias.");
    const cupom = normalizarCodigo(String(formData.get("cupom") ?? "")) || undefined;
    if (cupom && !(await listarCupons()).some((c) => c.codigo === cupom && !c.vale)) throw new Aviso("Esse cupom não existe mais. Recarregue a página.");
    await salvarConfigBoasVindas({ ligado: formData.get("ligado") === "on", percentual, dias, cupom });
    revalidatePath("/admin/campanhas");
    return cupom ? `Salvo: a janela vai dar o cupom ${cupom}.` : "Salvo: a janela vai dar um código novo para cada pessoa.";
  });
}

export async function mandarCampanhaAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const assunto = String(formData.get("assunto") ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    const texto = String(formData.get("texto") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 5000);
    const botaoTexto = String(formData.get("botaoTexto") ?? "").replace(/\s+/g, " ").trim().slice(0, 40) || undefined;
    const botaoLink = String(formData.get("botaoLink") ?? "").trim().slice(0, 300) || undefined;
    if (!assunto) throw new Aviso("Escreva o assunto do e-mail.");
    if (texto.length < 10) throw new Aviso("Escreva o texto do e-mail.");
    const { email: gmail } = await estadoAvisos();
    if (!gmail) throw new Aviso("Ligue o aviso por e-mail (Gmail) em Avisos e envio primeiro: os e-mails saem dele.");
    const dados = { assunto, texto, botaoTexto, botaoLink };
    const colecaoId = String(formData.get("colecao") ?? "");
    if (formData.get("para") !== "todos") {
      const m = emailDaCampanha(dados, { email: gmail, nome: "Maria" });
      try {
        await mandarEmailAoCliente(gmail, `[Teste] ${m.assunto}`, m.texto, m.html);
      } catch (err) {
        console.error("teste campanha", err);
        throw new Aviso("Não deu para mandar pelo Gmail. Confira a senha de app.");
      }
      return `Teste enviado para ${gmail}. No teste, o {nome} vira "Maria".`;
    }
    let c;
    try {
      // a collection's waiting list (/admin/colecoes) or everyone
      const col = colecaoId ? await lerColecao(colecaoId) : null;
      if (colecaoId && !col) throw new Aviso(SUMIU);
      c = await criarCampanha(dados, col ? { emails: await listaDeEspera(col.id), publico: `Lista de espera: ${col.nome}` } : undefined);
    } catch (err) {
      if (err instanceof Error && err.message === "lista vazia") throw new Aviso(colecaoId ? "Ninguém na lista de espera ainda." : "Ainda não tem ninguém na lista.");
      throw err;
    }
    after(() => processarCampanhas().then(() => undefined));
    revalidatePath("/admin/campanhas");
    revalidatePath("/admin/colecoes");
    return c.total > LIMITE_DIA
      ? `Enviando para ${c.total} pessoas: ${LIMITE_DIA} por dia, termina em ${Math.ceil(c.total / LIMITE_DIA)} dias.`
      : `Enviando para ${c.total} ${c.total === 1 ? "pessoa" : "pessoas"}. Leva alguns minutos.`;
  });
}

// "Time campeão" (2026-12-15): one click sends that team's chair to the list.
export async function timeCampeaoAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const slug = String(formData.get("time") ?? "");
    const campeonato = String(formData.get("campeonato") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    const { produtosDaLoja } = await import("@/lib/produtos");
    const p = produtosDaLoja(await getContent()).find((x) => x.slug === slug && x.grupo === "times");
    if (!p) throw new Aviso("Escolha o time.");
    const { email: gmail } = await estadoAvisos();
    if (!gmail) throw new Aviso("Ligue o aviso por e-mail (Gmail) em Avisos e envio primeiro: os e-mails saem dele.");
    const { campanhaTimeCampeao } = await import("@/lib/automacoes");
    const dados = campanhaTimeCampeao(p, campeonato);
    if (formData.get("para") !== "todos") {
      const { SITE_URL } = await import("@/lib/nav");
      const html = dados.html.replace(/\{nome\}/g, "Maria").replace(/\{sair\}/g, SITE_URL).replace(/\{ficha\}/g, "");
      try {
        await mandarEmailAoCliente(gmail, `[Teste] ${dados.assunto}`, dados.textoPronto.replace(/\{nome\}/g, "Maria"), html);
      } catch (err) {
        console.error("teste campeao", err);
        throw new Aviso("Não deu para mandar pelo Gmail. Confira a senha de app.");
      }
      return `Teste enviado para ${gmail}.`;
    }
    const { redis } = await import("@/lib/redis");
    const [vez] = await redis([["SET", `campeao:${p.slug}`, 1, "NX", "EX", 3 * 86400]]);
    if (vez !== "OK") throw new Aviso(`O e-mail do ${p.base.nome} campeão já saiu nos últimos 3 dias.`);
    let c;
    try {
      c = await criarCampanha(dados);
    } catch (err) {
      await redis([["DEL", `campeao:${p.slug}`]]);
      if (err instanceof Error && err.message === "lista vazia") throw new Aviso("Ainda não tem ninguém na lista.");
      throw err;
    }
    after(() => processarCampanhas().then(() => undefined));
    revalidatePath("/admin/campanhas");
    return `${p.base.nome} campeão: enviando para ${c.total} ${c.total === 1 ? "pessoa" : "pessoas"}.`;
  });
}

export async function removerAssinanteAction(email: string) {
  return executar(async () => {
    await removerEmail(email);
    revalidatePath("/admin/campanhas");
    return "Tirado da lista.";
  });
}

// --- Cadeira da semana: weekly e-mail to the list (lib/cadeira-semana.ts, 2026-12-14) ---

export async function salvarSemanalAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const dias = formData.getAll("dias").map(Number).filter((d) => d >= 0 && d <= 6);
    if (!dias.length) throw new Aviso("Marque pelo menos um dia para o resto do ano.");
    const dia = dias[0];
    const cupom = normalizarCodigo(String(formData.get("cupom") ?? "")) || undefined;
    if (cupom && !(await listarCupons()).some((c) => c.codigo === cupom && !c.vale)) throw new Aviso("Esse cupom não existe mais. Recarregue a página.");
    const diasNatal = formData.getAll("diasNatal").map(Number).filter((d) => d >= 0 && d <= 6);
    if (!diasNatal.length) throw new Aviso("Marque pelo menos um dia para o Natal.");
    const ligado = formData.get("ligado") === "on";
    await salvarConfigSemanal({ ligado, dia, dias, diasNatal, cupom });
    revalidatePath("/admin/campanhas");
    return ligado
      ? `Ligado: ${nomesDosDias(dias)} (no Natal e Ano Novo: ${nomesDosDias(diasNatal)}), a partir das 9h.`
      : "Desligado: nenhum e-mail da cadeira sai até você ligar de novo.";
  });
}

export async function testeSemanalAction(_p: Resultado, _formData: FormData) {
  return executar(async () => {
    const { email: gmail } = await estadoAvisos();
    if (!gmail) throw new Aviso("Ligue o aviso por e-mail (Gmail) em Avisos e envio primeiro: os e-mails saem dele.");
    const m = await exemploSemanal(gmail);
    if (!m) throw new Aviso("Nenhuma cadeira com foto no catálogo.");
    try {
      await mandarEmailAoCliente(gmail, `[Teste] ${m.assunto}`, m.texto, m.html);
    } catch (err) {
      console.error("teste semanal", err);
      throw new Aviso("Não deu para mandar pelo Gmail. Confira a senha de app.");
    }
    return `Teste enviado para ${gmail}, com a próxima cadeira da fila.`;
  });
}

// --- Passaporte da cadeira (lib/passaporte.ts, 2026-11-06) ---------------------------

/** Paid orders get passports by themselves; this is for older orders (or a run that broke). */
export async function gerarPassaportesAction(ref: string) {
  return executar(async () => {
    const ns = await gerarPassaportes(ref, true);
    if (!ns.length) throw new Aviso("Não deu para gerar: o pedido precisa estar pago e ter cadeiras.");
    revalidatePath(`/admin/clientes/${ref}`);
    return ns.length === 1 ? `Passaporte nº ${numeroBonito(ns[0])} criado.` : `${ns.length} passaportes criados.`;
  });
}

const textoCurto = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").replace(/\s+/g, " ").trim().slice(0, max) || undefined;
function numeroOpcional(fd: FormData, k: string) {
  const v = String(fd.get(k) ?? "").replace(",", ".").trim();
  if (!v) return undefined;
  const x = Number(v);
  if (!(x > 0 && x < 100000)) throw new Aviso("Horas e metros: escreva só o número (ex.: 6 ou 180).");
  return Math.round(x * 10) / 10;
}

export async function editarPassaporteAction(n: number, _p: Resultado, formData: FormData) {
  return executar(async () => {
    const p = await lerPassaporte(n);
    if (!p) throw new Aviso(SUMIU);
    p.modelo = textoCurto(formData, "modelo", 80) ?? p.modelo;
    p.nome = textoCurto(formData, "nome", 40);
    p.artesa = textoCurto(formData, "artesa", 60);
    p.horas = numeroOpcional(formData, "horas");
    p.metros = numeroOpcional(formData, "metros");
    const pronta = String(formData.get("prontaEm") ?? "");
    p.prontaEm = /^\d{4}-\d{2}-\d{2}$/.test(pronta) ? pronta : undefined;
    await gravarPassaporte(p);
    revalidatePath(`/admin/clientes/${p.ref}`);
    return `Passaporte nº ${numeroBonito(n)} salvo. Já aparece no QR.`;
  });
}

export async function salvarConfigPassaporteAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const porTipo: Partial<Record<TipoCadeira, { horas?: number; metros?: number }>> = {};
    for (const t of Object.keys(TIPOS_CADEIRA) as TipoCadeira[]) {
      const horas = numeroOpcional(formData, `horas_${t}`);
      const metros = numeroOpcional(formData, `metros_${t}`);
      if (horas || metros) porTipo[t] = { horas, metros };
    }
    await salvarConfigPassaporte({ artesa: textoCurto(formData, "artesa", 60) ?? "", porTipo });
    revalidatePath("/admin/passaportes");
    return "Salvo. Vale para todos os passaportes que não têm um valor próprio.";
  });
}

// --- Coleções numeradas (lib/colecoes.ts, 2026-11-06) ---------------------------------

const ESTADOS: EstadoColecao[] = ["rascunho", "espera", "aberta", "encerrada"];

export async function salvarColecaoAction(_p: Resultado, formData: FormData) {
  return executar(async () => {
    const nome = textoCurto(formData, "nome", 60) ?? "";
    if (nome.length < 3) throw new Aviso("Dê um nome para a coleção (ex.: Coleção Verão 2027).");
    const descricao = String(formData.get("descricao") ?? "").replace(/\r\n/g, "\n").trim().slice(0, 1500);
    const total = Math.floor(Number(formData.get("total")));
    if (!(total >= 1 && total <= 1000)) throw new Aviso("Quantas cadeiras a edição tem? De 1 a 1000.");
    const estado = String(formData.get("estado")) as EstadoColecao;
    if (!ESTADOS.includes(estado)) throw new Aviso("Escolha a situação da coleção.");
    const abre = String(formData.get("abreEm") ?? "").trim();
    // the field is Brasília time (no daylight saving since 2019)
    const abreEm = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(abre) ? Date.parse(`${abre}:00-03:00`) : undefined;
    const content = await getAdminContent();
    const nomes = new Set((content.categorias.find((c) => c.slug === CATEGORIA_COM_PRECO)?.modelos ?? []).map((m) => m.nome));
    const modelos = [...new Set(formData.getAll("modelos").map(String))].filter((m) => nomes.has(m));
    if (!modelos.length) throw new Aviso("Marque pelo menos uma cadeira da coleção.");

    const todas = await listarColecoes();
    const editarId = String(formData.get("id") ?? "");
    const atual = editarId ? todas.find((c) => c.id === editarId) : undefined;
    if (editarId && !atual) throw new Aviso(SUMIU);
    let id = atual?.id ?? slugDoModelo(nome).slice(0, 36);
    if (!atual) {
      if (!idColecaoValido(id)) id = `colecao-${Date.now().toString(36)}`;
      const base = id;
      for (let k = 2; todas.some((c) => c.id === id); k++) id = `${base}-${k}`;
    }
    // a chair can only be in one running collection (its number would be ambiguous)
    if (estado !== "encerrada") {
      for (const outra of todas) {
        if (outra.id === id || outra.estado === "encerrada" || outra.estado === "rascunho") continue;
        const repetida = modelos.find((m) => outra.modelos.includes(m));
        if (repetida) throw new Aviso(`A ${repetida} já está na ${outra.nome}. Encerre aquela ou tire a cadeira de uma das duas.`);
      }
    }
    const vendidos = atual ? (await numerosDasColecoes([id])).get(id)?.vendidos ?? 0 : 0;
    if (total < vendidos) throw new Aviso(`Já foram vendidas ${vendidos}. O total não pode ser menor que isso.`);
    const c: Colecao = { id, nome, descricao, total, modelos, estado, abreEm: estado === "aberta" ? abreEm : undefined, criadaEm: atual?.criadaEm ?? Date.now() };
    await salvarColecao(c);
    revalidatePath("/admin/colecoes");
    return { msg: atual ? "Coleção salva. Já está assim no site." : "Coleção criada!", ir: `/admin/colecoes?editar=${id}` };
  });
}

export async function apagarColecaoAction(id: string) {
  return executar(async () => {
    const vendidos = (await numerosDasColecoes([id])).get(id)?.vendidos ?? 0;
    if (vendidos > 0) throw new Aviso("Essa coleção já vendeu cadeiras numeradas. Em vez de apagar, mude para Encerrada.");
    await apagarColecao(id);
    revalidatePath("/admin/colecoes");
    return { msg: "Coleção apagada.", ir: "/admin/colecoes" };
  });
}

// --- Cartões (lib/cartoes.ts, 2026-11-10) -------------------------------------------

export async function salvarCartaoAction(bruto: unknown): Promise<Resultado> {
  await requireAdmin();
  const c = normalizarCartao(bruto);
  if (!c || c.id.startsWith("pronto-")) return { ok: false, erro: "Não deu para ler o cartão. Recarregue a página.", em: Date.now() };
  try {
    const lista = await lerCartoes();
    const i = lista.findIndex((x) => x.id === c.id);
    if (i >= 0) lista[i] = c;
    else if (lista.length >= MAX_CARTOES) return { ok: false, erro: `Já tem ${MAX_CARTOES} modelos salvos. Exclua algum antes.`, em: Date.now() };
    else lista.unshift(c);
    await gravarCartoes(lista);
    revalidatePath("/admin/cartoes");
    return { ok: true, msg: i >= 0 ? "Alterações salvas no modelo." : "Modelo salvo em “Meus modelos”.", em: Date.now() };
  } catch (err) {
    console.error("salvar cartão", err);
    return { ok: false, erro: "Não deu para salvar. Confira a internet e tente de novo.", em: Date.now() };
  }
}

export async function excluirCartaoAction(id: string): Promise<Resultado> {
  await requireAdmin();
  try {
    const lista = await lerCartoes();
    await gravarCartoes(lista.filter((x) => x.id !== id));
    revalidatePath("/admin/cartoes");
    return { ok: true, msg: "Modelo excluído.", em: Date.now() };
  } catch (err) {
    console.error("excluir cartão", err);
    return { ok: false, erro: "Não deu para excluir. Tente de novo.", em: Date.now() };
  }
}
