"use client";

// Site looks for the commemorative dates (user 2026-12-15, picked from the sketches
// artifact): Carnaval C "Noite de Carnaval", Mães C "Laço de presente", Namorados B
// "Par de cadeiras" with A's rising hearts, Pais C "Gravata trançada" (the B scoreboard
// was swapped for a "Lugar reservado para o pai" plaque), Crianças A "Balões na faixa"
// plus C's sand band "Dia de praia é dia de brincar", and the 1-year look (seal on the
// logo, thread-spools band with the leather coupon tag). The photo carousel stays
// clean: only the greeting line changes and a light, slow animation drifts over it.
// Windows in lib/temas-datas.ts; pages are cached, so the date is checked in the
// browser. `?tema=<id>` previews a look on any day (kept for the tab; `?tema=0` ends).

import Link from "next/link";
import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { hojeBR } from "@/lib/black-friday";
import { naEpocaDeNatal } from "@/lib/natal";
import { naEpocaDeAnoNovo } from "@/lib/ano-novo";
import { proximaJanela, temaDoDia, TEMAS, type JanelaTema, type TemaId } from "@/lib/temas-datas";
import { anosDeSentarte, CODIGO_ANIVERSARIO, PERCENTUAL_ANIVERSARIO } from "@/lib/aniversario-sentarte";
import { formatBRL, TIPOS_CADEIRA } from "@/lib/offer";
import { EVENTO_CUPOM } from "@/lib/use-cupons";

export const PREVIA_TEMA = "sentarte-tema-previa";

function temaAgora(): string {
  const hoje = hojeBR();
  try {
    const busca = new URLSearchParams(window.location.search);
    const q = busca.get("tema");
    if (q && (TEMAS as string[]).includes(q)) {
      sessionStorage.setItem(PREVIA_TEMA, q);
      sessionStorage.removeItem("sentarte-natal-previa");
      sessionStorage.removeItem("sentarte-anonovo-previa");
    }
    if (q === "0" || busca.get("natal") === "1" || busca.get("anonovo") === "1") sessionStorage.removeItem(PREVIA_TEMA);
    const previa = sessionStorage.getItem(PREVIA_TEMA);
    if (previa) return previa;
    if (sessionStorage.getItem("sentarte-natal-previa") === "1" || sessionStorage.getItem("sentarte-anonovo-previa") === "1") return "";
  } catch {}
  if (naEpocaDeNatal(hoje) || naEpocaDeAnoNovo(hoje)) return "";
  return temaDoDia(hoje)?.id ?? "";
}

/** The look on screen now (window + years of SentArte), or null for the normal site. */
export function useTema(): (JanelaTema & { anos: number }) | null {
  const id = useSyncExternalStore(
    () => () => {},
    temaAgora,
    () => "",
  );
  if (!id) return null;
  const hoje = hojeBR();
  const j = temaDoDia(hoje)?.id === id ? temaDoDia(hoje)! : proximaJanela(id as TemaId, hoje);
  return { ...j, anos: Math.max(1, anosDeSentarte(Number(j.inicio.slice(0, 4)))) };
}

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const anosTxt = (n: number) => (n === 1 ? "1 ano" : `${n} anos`);

type Estilo = {
  saudacao: (t: { anos: number }) => string;
  faixa: { bg: string; fg: string; classe?: string; texto: (t: JanelaTema & { anos: number }) => string };
  fita: { texto: (t: { anos: number }) => string; classe: string };
};

const ESTILOS: Record<TemaId, Estilo> = {
  carnaval: {
    saudacao: () => "Um Carnaval feito à mão no",
    faixa: { bg: "#2a1140", fg: "#e6b84a", classe: "tema-faixa-trama", texto: (t) => `Carnaval ${t.dia.slice(0, 4)}: cadeiras leves, que dobram e vão no ombro até a praia` },
    fita: { texto: () => "Carnaval", classe: "tema-fita-carnaval" },
  },
  maes: {
    saudacao: () => "Feliz Dia das Mães do",
    faixa: { bg: "#a8325e", fg: "#ffffff", texto: (t) => `Dia das Mães, ${ddmm(t.dia)}: a cadeira com o nome dela trançado à mão` },
    fita: { texto: () => "Para a mãe", classe: "tema-fita-maes" },
  },
  namorados: {
    saudacao: () => "Feliz Dia dos Namorados do",
    faixa: { bg: "#ff8a8a", fg: "#5c0f1d", texto: (t) => `Dia dos Namorados, ${ddmm(t.dia)}: uma para você, outra para mim` },
    fita: { texto: () => "Leve o par", classe: "tema-fita-namorados" },
  },
  pais: {
    saudacao: () => "Feliz Dia dos Pais do",
    faixa: { bg: "#1f3b5c", fg: "#f3f7fb", texto: (t) => `Dia dos Pais, ${ddmm(t.dia)}: o lugar dele na praia, com o nome trançado` },
    fita: { texto: () => "Para o pai", classe: "tema-fita-pais" },
  },
  criancas: {
    saudacao: () => "Feliz Dia das Crianças do",
    faixa: { bg: "#e07a1f", fg: "#fff1dc", classe: "tema-faixa-baloes", texto: (t) => `Dia das Crianças, ${ddmm(t.dia)}: cadeirinhas a partir de ${formatBRL(TIPOS_CADEIRA.infantil.preco)}` },
    fita: { texto: () => "Tem infantil", classe: "tema-fita-criancas" },
  },
  aniversario: {
    saudacao: (t) => `${anosTxt(t.anos)} de SentArte`,
    faixa: { bg: "#241c14", fg: "#e8c77a", classe: "tema-faixa-costura", texto: (t) => `${anosTxt(t.anos)} de SentArte · ${PERCENTUAL_ANIVERSARIO}% em qualquer cadeira com ${CODIGO_ANIVERSARIO} · até 31/10` },
    fita: { texto: (t) => `${anosTxt(t.anos)} · ${PERCENTUAL_ANIVERSARIO}%`, classe: "tema-fita-couro" },
  },
};

/** Greeting over the carousel photos ("Bem-vindo ao" on normal days). */
export function useSaudacaoTema() {
  const t = useTema();
  return t ? ESTILOS[t.id].saudacao(t) : null;
}

function usarCupom() {
  window.dispatchEvent(new CustomEvent(EVENTO_CUPOM, { detail: CODIGO_ANIVERSARIO }));
  navigator.clipboard?.writeText(CODIGO_ANIVERSARIO).catch(() => {});
}

/** Top strip during a look. The calendar's own "peça até" text wins when it is on (except on the birthday). */
export function FaixaDoTema({ calendario }: { calendario?: ReactNode }) {
  const t = useTema();
  if (!t) return null;
  const e = ESTILOS[t.id].faixa;
  // the calendar strip only matches when the look is on by its own date (not in a ?tema= preview)
  const noDia = temaDoDia(hojeBR())?.id === t.id;
  const texto = t.id !== "aniversario" && calendario && noDia ? calendario : e.texto(t);
  if (t.id === "pais")
    return (
      <div className="pais-listras relative z-50 flex flex-wrap items-center justify-center gap-x-2 px-4 py-2 text-center text-xs font-semibold text-white sm:text-sm [&_a]:font-semibold [&_a]:!text-white [&_a]:underline [&_a]:underline-offset-2">
        <AncoraFaixa />
        <span>{calendario && noDia ? calendario : `Dia dos Pais, ${ddmm(t.dia)}: pai, meu porto seguro`}</span>
        <AncoraFaixa />
      </div>
    );
  if (t.id === "namorados")
    return (
      <div className="relative z-50 flex flex-wrap items-center justify-center gap-x-2 bg-[#c0233a] px-4 py-2 text-center text-xs font-semibold text-white sm:text-sm [&_a]:font-semibold [&_a]:!text-white [&_a]:underline [&_a]:underline-offset-2">
        <ParFaixa />
        <span>{calendario && noDia ? calendario : `Dia dos Namorados, ${ddmm(t.dia)}: uma para você, outra para mim`}</span>
        <ParFaixa />
      </div>
    );
  if (t.id === "maes")
    return (
      <div className="maes-cetim relative z-50 flex flex-wrap items-center justify-center gap-x-2 px-4 py-2 text-center text-xs font-semibold text-white sm:text-sm [&_a]:font-semibold [&_a]:!text-white [&_a]:underline [&_a]:underline-offset-2">
        {calendario && noDia ? (
          <span>{calendario}</span>
        ) : (
          <>
            <span>Dia das Mães, {ddmm(t.dia)}</span>
            <LacoFaixa />
            <span>a cadeira com o nome dela trançado à mão</span>
          </>
        )}
      </div>
    );
  if (t.id === "carnaval") return <FaixaCarnaval ano={t.dia.slice(0, 4)} prazo={calendario && noDia ? calendario : null} />;
  return (
    <div
      className={`tema-faixa relative z-50 px-4 py-2 text-center text-xs font-medium sm:text-sm [&_a]:inline-block [&_a]:py-1 [&_a]:font-semibold [&_a]:!text-current [&_a]:underline [&_a]:underline-offset-2 ${e.classe ?? ""}`}
      style={{ background: e.bg, color: e.fg }}
    >
      <span className="relative">{texto}</span>
      {t.id === "aniversario" ? (
        <button type="button" onClick={usarCupom} data-rastro="Faixa: usar cupom de aniversário" className="relative ml-2 inline-block rounded-full border border-current px-2.5 py-0.5 text-xs font-semibold">
          Usar o cupom
        </button>
      ) : null}
    </div>
  );
}

/**
 * Carnaval top strip (user 2026-12-15 picked sketch B "Mensagens correndo"): the phrases run slowly
 * right to left, separated by twinkling sequins, like a bloco sign; hover pauses it. The list is
 * rendered twice so translateX(-50%) loops seamlessly. On the real dates the calendar's "peça até"
 * text joins the phrases.
 */
/** Small white anchor on each side of the Father's Day strip. */
function AncoraFaixa() {
  return (
    <svg viewBox="-14 -15 28 32" aria-hidden className="h-4 w-4 shrink-0 overflow-visible">
      <g fill="none" stroke="#ffffff" strokeWidth={2.6} strokeLinecap="round">
        <circle cy={-11} r={3} />
        <path d="M0 -8 V14 M-7 -3 H7 M-12 6 C-11 13 -5 15 0 14 C5 15 11 13 12 6" />
      </g>
    </svg>
  );
}

/** Two light hearts beating on each side of the Valentine's strip. */
function ParFaixa() {
  const c = "M0 -4 C -3 -10 -13 -8 -12.5 0 C -12 7 -3 11 0 15 C 3 11 12 7 12.5 0 C 13 -8 3 -10 0 -4Z";
  return (
    <svg viewBox="-20 -12 40 30" aria-hidden className="tema-bate h-4 w-6 shrink-0 overflow-visible">
      <path d={c} fill="#ffffff" transform="translate(-6 0) rotate(-12)" />
      <path d={c} fill="#ffb3bd" transform="translate(7 3) rotate(12)" />
    </svg>
  );
}

/** Small light bow in the middle of the Mother's Day strip. */
function LacoFaixa() {
  return (
    <svg viewBox="-26 -14 52 40" aria-hidden className="carn-logo h-5 w-7 shrink-0">
      <path d="M0 0 C-10 -12 -26 -10 -24 0 C-26 10 -10 12 0 0Z M0 0 C10 -12 26 -10 24 0 C26 10 10 12 0 0Z" fill="#ffd1df" />
      <path d="M0 0 L-8 20 L-4 19 L-2 23Z M0 0 L8 20 L4 19 L2 23Z" fill="#f7a8c0" />
      <circle r={4.2} fill="#f7a8c0" />
    </svg>
  );
}

function FaixaCarnaval({ ano, prazo }: { ano: string; prazo: ReactNode }) {
  const cores = ["#e6b84a", "#d6337f", "#1fa6a0", "#f08a24", "#fff3c4", "#8e4bd6"];
  const frases: ReactNode[] = [
    `Carnaval ${ano}`,
    "Cadeiras leves, que dobram e vão no ombro",
    "Do bloco para a areia",
    "Trançadas à mão no ateliê",
    "Seu nome trançado na cadeira",
    prazo ?? "Peça com antecedência para chegar antes da folia",
  ];
  const volta = (k: number) =>
    frases.map((f, i) => (
      <span key={`${k}-${i}`} className="flex items-center" aria-hidden={k === 1 || undefined}>
        <span className="whitespace-nowrap px-4 sm:px-5">{f}</span>
        <i className="carn-brilha inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cores[i % cores.length], boxShadow: `0 0 6px ${cores[i % cores.length]}` }} />
      </span>
    ));
  return (
    <div className="carn-faixa relative z-50 overflow-hidden py-2 text-xs font-semibold text-[#fff3c4] sm:text-sm [&_a]:font-semibold [&_a]:!text-[#e6b84a] [&_a]:underline [&_a]:underline-offset-2">
      <div className="carn-trilho flex w-max">
        {volta(0)}
        {volta(1)}
      </div>
    </div>
  );
}

/** "1 ano" seal on the header logo, during the birthday month. */
export function SeloAniversarioLogo() {
  const t = useTema();
  if (t?.id !== "aniversario") return null;
  return (
    <>
      <span aria-hidden className="pointer-events-none absolute -inset-[3px] rounded-full border-2 border-[#c9973f]" />
      <span aria-hidden className="pointer-events-none absolute -bottom-2 -right-3 whitespace-nowrap rounded-full bg-[#c9973f] px-1.5 text-[10px] font-semibold leading-4 text-[#241c14]">
        {anosTxt(t.anos)}
      </span>
    </>
  );
}

/** Diagonal ribbon on chair photos (homepage only, like the New Year one). */
export function FitaTema() {
  const t = useTema();
  const caminho = usePathname();
  // homepage only, like the New Year ribbon — except the looks spread over the whole site
  // (birthday, Carnaval: components/aniversario-site.tsx), on every chair photo
  if (!t || (caminho !== "/" && t.id !== "aniversario" && t.id !== "carnaval" && t.id !== "maes" && t.id !== "namorados" && t.id !== "pais")) return null;
  const f = ESTILOS[t.id].fita;
  return (
    <div className="anonovo-fita-area" aria-hidden>
      <span className={`tema-fita ${f.classe}`}>{f.texto(t)}</span>
    </div>
  );
}

// ---------- animation over the carousel ----------

type Anim = { tipo: "cair" | "subir" | "piscar" | "voar"; motivo: (c: string) => ReactNode; cores: string[]; n: number; tam: [number, number]; dur: [number, number]; op: number; faixaY?: [number, number] };

const M = {
  confete: (c: string) => <svg viewBox="0 0 10 16"><rect width="10" height="16" rx="2" fill={c} /></svg>,
  brilho: (c: string) => <svg viewBox="-10 -10 20 20"><path d="M0 -10 C1 -2 2 -1 10 0 C2 1 1 2 0 10 C-1 2 -2 1 -10 0 C-2 -1 -1 -2 0 -10 Z" fill={c} /></svg>,
  coracao: (c: string) => <svg viewBox="-12 -10 24 24"><path d="M0 -3 C -2.5 -8 -10.5 -6 -10 .5 C -9.5 6 -2.5 9 0 12.5 C 2.5 9 9.5 6 10 .5 C 10.5 -6 2.5 -8 0 -3 Z" fill={c} /></svg>,
  flor: (c: string) => <svg viewBox="-12 -12 24 24">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy="-6" rx="4" ry="6" fill={c} transform={`rotate(${a})`} />)}<circle r="3" fill="#e8c77a" /></svg>,
  balao: (c: string) => <svg viewBox="-12 -14 24 40"><ellipse rx="10" ry="12.5" fill={c} /><ellipse cx="-3.5" cy="-5" rx="2.4" ry="4" fill="#fff" opacity=".4" /><path d="M0 12.5 q -2 6 1 12" stroke="#fff" strokeWidth=".8" fill="none" opacity=".8" /></svg>,
  petala: (c: string) => <svg viewBox="-10 -10 20 20"><path d="M0 -9 C7 -7 9 2 0 9 C-9 2 -7 -7 0 -9Z" fill={c} /><path d="M0 -6 C2 -2 2 2 0 6" stroke="#ffffff66" strokeWidth="1" fill="none" /></svg>,
  lantejoula: (c: string) => <svg viewBox="-10 -10 20 20"><circle r="9" fill={c} stroke="#ffffff88" strokeWidth="1" /><circle cx="-3" cy="-3.2" r="2.6" fill="#fff" opacity=".55" /></svg>,
  gaivotaVoando: (c: string) => (
    <svg viewBox="0 0 40 40" className="tema-asa">
      <path d="M2 21 Q10 11 18 18 L20 21 L22 18 Q30 11 38 21 Q30 16 22 22 L20 24 L18 22 Q10 16 2 21Z" fill={c} stroke="#3d4b5f" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M2 21 Q4 18 6 17 M38 21 Q36 18 34 17" stroke="#2b3644" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <circle cx="20" cy="21.5" r="1.4" fill="#e8a33a" />
    </svg>
  ),
  gaivota: (c: string) => <svg viewBox="0 0 30 12"><path d="M1 8 Q 8 0 15 7 Q 22 0 29 8" stroke={c} strokeWidth="2" fill="none" strokeLinecap="round" /></svg>,
};

const ANIM: Record<TemaId, Anim[]> = {
  // falling sequin "confetti balls" over the opening photos (user 2026-12-15: "quero a animação das bolinhas confetes caindo naquela primeira tela")
  carnaval: [
    { tipo: "cair", motivo: M.lantejoula, cores: ["#e6b84a", "#d6337f", "#1fa6a0", "#f08a24", "#fff3c4", "#8e4bd6"], n: 36, tam: [0.55, 1.05], dur: [8, 13], op: 0.95 },
    { tipo: "piscar", motivo: M.brilho, cores: ["#e6b84a", "#fff3c4"], n: 6, tam: [1.1, 2], dur: [2.5, 4.5], op: 0.9, faixaY: [38, 88] },
  ],
  maes: [{ tipo: "cair", motivo: M.petala, cores: ["#f48fb1", "#e05a86", "#ffd1df", "#ffffff"], n: 20, tam: [0.8, 1.4], dur: [10, 15], op: 0.9 }],
  namorados: [{ tipo: "subir", motivo: M.coracao, cores: ["#ff8a8a", "#ffd6d6", "#d9404b"], n: 10, tam: [1, 1.7], dur: [10, 15], op: 0.7 }],
  pais: [{ tipo: "voar", motivo: M.gaivotaVoando, cores: ["#ffffff", "#f3f7fb", "#e9eef4"], n: 10, tam: [3.6, 6.4], dur: [13, 22], op: 0.95, faixaY: [4, 52] }],
  criancas: [{ tipo: "subir", motivo: M.balao, cores: ["#ff5a5f", "#ffd23f", "#3bb3ff", "#5ad17a", "#b05cff"], n: 8, tam: [1.5, 2.3], dur: [12, 18], op: 0.85 }],
  aniversario: [
    { tipo: "cair", motivo: M.confete, cores: ["#e8c77a", "#c9973f", "#f4ead8", "#c1622f"], n: 14, tam: [0.6, 1], dur: [9, 14], op: 0.75 },
    { tipo: "piscar", motivo: M.brilho, cores: ["#ffe9a8", "#e8c77a"], n: 6, tam: [1.3, 2.1], dur: [3, 5], op: 0.9, faixaY: [45, 80] },
  ],
};

function aleatorio(semente: number) {
  let s = semente;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Light, slow particles over the carousel photos; never over the greeting/title (masked) and off with "reduce motion". */
export function AnimacaoTema() {
  const t = useTema();
  if (!t) return null;
  return (
    <div className="tema-anim" aria-hidden>
      {ANIM[t.id].flatMap((a, k) => {
        const r = aleatorio(97 * (k + 1) + a.n * 31 + t.id.length);
        return Array.from({ length: a.n }, (_, i) => {
          const tam = a.tam[0] + r() * (a.tam[1] - a.tam[0]);
          const dur = a.dur[0] + r() * (a.dur[1] - a.dur[0]);
          const estilo = {
            "--s": tam.toFixed(2),
            "--d": `${dur.toFixed(1)}s`,
            "--t": `${(-r() * dur).toFixed(1)}s`,
            "--x": `${(3 + r() * 90).toFixed(1)}%`,
            "--y": a.faixaY ? `${(a.faixaY[0] + r() * (a.faixaY[1] - a.faixaY[0])).toFixed(1)}%` : "-10%",
            "--o": a.op,
            animationName: `tema-${a.tipo}`,
          } as CSSProperties;
          return (
            <i key={`${k}-${i}`} style={estilo}>
              {a.motivo(a.cores[i % a.cores.length])}
            </i>
          );
        });
      })}
    </div>
  );
}

// ---------- band under the carousel (homepage) ----------

const trama = (id: string, a: string, b: string) => (
  <pattern id={id} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="10" height="10" fill={a} />
    <rect width="5" height="10" fill={b} />
  </pattern>
);

function Botoes({ cor, fundo, vale }: { cor: string; fundo: string; vale?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link href="/categoria/cadeiras" className="px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-85" style={{ background: cor, color: fundo }}>
        Ver as cadeiras
      </Link>
      {vale ? (
        <Link href="/vale-presente" className="py-2 text-sm font-medium underline underline-offset-4" style={{ color: cor }}>
          Ou dar um vale-presente
        </Link>
      ) : null}
    </div>
  );
}

function Banda({ bg, fg, titulo, texto, deco, botoes, topo }: { bg: string; fg: string; titulo: string; texto: string; deco?: ReactNode; botoes: ReactNode; topo?: ReactNode }) {
  return (
    <section className="relative overflow-hidden" style={{ background: bg, color: fg }} aria-label={titulo}>
      {topo}
      {deco}
      <div className="relative mx-auto flex max-w-6xl flex-col gap-4 px-6 py-7 md:flex-row md:items-center md:justify-between md:py-8">
        <div className="max-w-xl">
          <h2 className="font-serif text-2xl font-semibold tracking-tight md:text-3xl">{titulo}</h2>
          <p className="mt-1 text-sm opacity-85 md:text-base">{texto}</p>
        </div>
        <div className="md:mr-[clamp(0px,14vw,220px)]">{botoes}</div>
      </div>
    </section>
  );
}

function Lantejoulas() {
  const r = aleatorio(21);
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 1000 120">
      {Array.from({ length: 60 }, (_, i) => (
        <circle key={i} cx={(r() * 1000).toFixed(0)} cy={(r() * 120).toFixed(1)} r={(1 + r() * 1.8).toFixed(1)} fill={i % 2 ? "#e6b84a" : "#f6e7ff"} opacity={0.55} className={i % 4 ? undefined : "tema-pisca"} />
      ))}
    </svg>
  );
}

function Flor({ x, y }: { x: string; y: string }) {
  return (
    <svg aria-hidden viewBox="-12 -12 24 24" className="pointer-events-none absolute hidden h-6 w-6 sm:block md:h-8 md:w-8" style={{ left: x, top: y }}>
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy="-6" rx="4.4" ry="6.6" fill="#f2a1b5" transform={`rotate(${a})`} />)}
      <circle r="3" fill="#c9973f" />
    </svg>
  );
}

function LacoLinha() {
  return (
    <div className="relative h-2" style={{ background: "#a8325e" }} aria-hidden>
      <svg viewBox="-46 -22 92 34" className="absolute left-1/2 top-1/2 h-7 w-[76px] -translate-x-1/2 -translate-y-1/2">
        <path d="M0 0 C -26 -20 -44 -2 -32 6 C -22 12 -8 4 0 0 Z M0 0 C 26 -20 44 -2 32 6 C 22 12 8 4 0 0 Z" fill="#f7b6c8" stroke="#a8325e" strokeWidth="1.5" />
        <circle r="4.5" fill="#fde2ea" stroke="#a8325e" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

function OndaLinha() {
  return (
    <svg aria-hidden viewBox="0 0 400 14" preserveAspectRatio="none" className="block h-3 w-full" style={{ background: "#7fd0f5" }}>
      <path d={`M0 9 ${Array.from({ length: 10 }, () => "q 10 -7 20 0 t 20 0").join(" ")} V14 H0 Z`} fill="#2f8fd8" />
    </svg>
  );
}

function Castelinho() {
  return (
    <svg aria-hidden viewBox="0 0 240 130" className="pointer-events-none absolute bottom-0 right-3 hidden h-24 sm:block md:right-8 md:h-28">
      <g transform="translate(110 18)">
        <rect x="0" y="40" width="120" height="72" fill="#d8b46a" />
        <rect x="16" y="6" width="32" height="40" fill="#d8b46a" />
        <rect x="72" y="6" width="32" height="40" fill="#d8b46a" />
        <rect x="48" y="76" width="24" height="36" rx="12" fill="#b8924a" />
        <path d="M32 6 v-30 l24 9 l-24 9" fill="#e0461f" />
      </g>
      <g transform="translate(24 56)">
        <path d="M0 0 L66 0 L56 56 L10 56 Z" fill="#e0461f" />
        <path d="M6 -2 q 27 -40 54 0" stroke="#123247" strokeWidth="4" fill="none" />
      </g>
    </svg>
  );
}

function GravataEPlaca() {
  return (
    <div aria-hidden className="pointer-events-none absolute bottom-0 right-3 top-0 hidden items-center gap-4 sm:flex md:right-8">
      <svg viewBox="0 0 150 80" className="h-16 md:h-20">
        <rect x="2" y="2" width="146" height="76" rx="10" fill="#8a5636" />
        <rect x="9" y="9" width="132" height="62" rx="7" fill="none" stroke="#f4e3c3" strokeWidth="1.6" strokeDasharray="5 4" />
        <text x="75" y="34" textAnchor="middle" fontFamily="var(--font-body), sans-serif" fontSize="13" fontWeight="600" fill="#f4e3c3">Lugar reservado</text>
        <text x="75" y="58" textAnchor="middle" fontFamily="var(--font-display), serif" fontStyle="italic" fontSize="20" fontWeight="600" fill="#fff6e6">para o pai</text>
      </svg>
      <svg viewBox="-55 -5 110 210" className="h-20 md:h-24">
        <defs>{trama("tema-gravata", "#e8b04a", "#a8722a")}</defs>
        <path d="M-30 0 L30 0 L20 40 L-20 40 Z" fill="url(#tema-gravata)" />
        <path d="M-20 40 L20 40 L50 150 L0 200 L-50 150 Z" fill="url(#tema-gravata)" />
      </svg>
    </div>
  );
}

function Coracoes() {
  return (
    <svg aria-hidden viewBox="0 0 120 80" className="pointer-events-none absolute bottom-2 right-4 hidden h-16 sm:block md:right-10 md:h-20">
      <path transform="translate(42 38) scale(2.2)" d="M0 -3 C -2.5 -8 -10.5 -6 -10 .5 C -9.5 6 -2.5 9 0 12.5 C 2.5 9 9.5 6 10 .5 C 10.5 -6 2.5 -8 0 -3 Z" fill="#ff8a8a" />
      <path transform="translate(88 50) scale(1.4)" d="M0 -3 C -2.5 -8 -10.5 -6 -10 .5 C -9.5 6 -2.5 9 0 12.5 C 2.5 9 9.5 6 10 .5 C 10.5 -6 2.5 -8 0 -3 Z" fill="#d9404b" />
    </svg>
  );
}

/** The band right under the carousel (homepage). */
export function VitrineDoTema() {
  const t = useTema();
  if (!t) return null;
  switch (t.id) {
    case "aniversario":
      // no band on the birthday (user 2026-12-15: "retira isso daqui" — the thread-spools band with the leather coupon)
      return null;
    case "carnaval":
      return <Banda bg="#2a1140" fg="#f6e7ff" titulo="Cadeiras para o Carnaval" texto="Leve, dobra e vai no ombro até a praia." deco={<Lantejoulas />} botoes={<Botoes cor="#e6b84a" fundo="#2a1140" />} />;
    case "maes":
      return (
        <Banda
          topo={<LacoLinha />}
          bg="#fbe6ec"
          fg="#7d1f45"
          titulo="Presentes para a mãe"
          texto="Cadeira com o nome dela, ou um vale-presente que chega na hora."
          deco={<><Flor x="1.5%" y="22%" /><Flor x="4.5%" y="62%" /><Flor x="95%" y="18%" /><Flor x="92%" y="60%" /></>}
          botoes={<Botoes cor="#a8325e" fundo="#ffffff" vale />}
        />
      );
    case "namorados":
      return <Banda bg="#5c0f1d" fg="#ffe9ea" titulo="Uma para você, outra para mim" texto="Peça o par, cada uma com um nome trançado." deco={<Coracoes />} botoes={<Botoes cor="#ff8a8a" fundo="#5c0f1d" vale />} />;
    case "pais":
      return <Banda bg="#f3ead8" fg="#1f3b5c" titulo="Chega de gravata" texto={`A reclinável de 8 posições, com o nome dele trançado: ${formatBRL(TIPOS_CADEIRA.reclinavel.precoComNome)}.`} deco={<GravataEPlaca />} botoes={<Botoes cor="#1f3b5c" fundo="#ffffff" vale />} />;
    case "criancas":
      return (
        <Banda
          topo={<OndaLinha />}
          bg="#f1dcaa"
          fg="#123247"
          titulo="Dia de praia é dia de brincar"
          texto={`Cadeirinhas no tamanho infantil, a partir de ${formatBRL(TIPOS_CADEIRA.infantil.preco)}, com o bicho favorito e o nome trançado.`}
          deco={<Castelinho />}
          botoes={<Botoes cor="#e0461f" fundo="#ffffff" vale />}
        />
      );
  }
}
