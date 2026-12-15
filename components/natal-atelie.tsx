"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Azevinho, Confetes, LacoNatal, useConfete, useNatal } from "./natal";
import { useAnoNovo } from "./ano-novo";
import { CORES_CONFETE_ANIVERSARIO, useAniversario } from "@/components/aniversario-site";

// "Ateliê de Natal" on the store's inner pages (user 2026-12-05 picked sketch 3 of
// https://claude.ai/artifact/H7NG5CeJtG7rsWGUshfzff): inside the atelier at night, under the
// lamp — a wooden beam with fairy lights, real tassels (the ones the atelier sells) and thread
// spools swinging; a tree of stacked spools on the workbench; kraft paper with a tassel garland
// in the footer. Client-only like the rest of Christmas (pages are cached); nothing renders
// outside 1–25 December (or ?natal=1). The homepage keeps its own approved Christmas.

const FIOS: [string, string][] = [
  ["#c23a2c", "#7c1f19"],
  ["#e4b453", "#9c6b22"],
  ["#2f7048", "#173f28"],
  ["#efe3cf", "#a58c6a"],
];

const DEFS = `<defs>
<radialGradient id="at-esfera" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<radialGradient id="at-luz"><stop offset="0" stop-color="#fff8dc"/><stop offset=".5" stop-color="#ffd06a"/><stop offset="1" stop-color="#ffb43a" stop-opacity="0"/></radialGradient>
<radialGradient id="at-halo"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset=".4" stop-color="#ffc35a" stop-opacity=".35"/><stop offset="1" stop-color="#ffc35a" stop-opacity="0"/></radialGradient>
<radialGradient id="at-lampada" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffcf86" stop-opacity=".5"/><stop offset=".5" stop-color="#ffb35a" stop-opacity=".14"/><stop offset="1" stop-color="#ffb35a" stop-opacity="0"/></radialGradient>
<linearGradient id="at-viga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#a77446"/><stop offset=".5" stop-color="#8a5a33"/><stop offset="1" stop-color="#5e3a20"/></linearGradient>
<linearGradient id="at-bancada" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#a77446"/><stop offset=".15" stop-color="#8a5a33"/><stop offset="1" stop-color="#4f301c"/></linearGradient>
<pattern id="at-tabua" width="74" height="10" patternUnits="userSpaceOnUse"><rect width="74" height="10" fill="#4f301c"/><rect width="72" height="10" fill="#5a3822"/><path d="M8 0v10M40 0v10" stroke="#4a2c19" stroke-width=".6" opacity=".6"/></pattern>
</defs>`;

/** A tassel like the atelier's: rope loop, wooden bead, wrapped neck, twisted fringe. Origin = top of the loop. */
function tassel(cor: string, escuro: string, k = 1) {
  let franja = "";
  for (let i = -5; i <= 5; i++) franja += `<path d="M${i * 1.1} 30 Q${i * 1.6} 46 ${i * 2.3} 64" stroke="${escuro}" stroke-width=".9" fill="none" opacity=".55"/>`;
  return `<g transform="scale(${k})"><ellipse cx="0" cy="7" rx="6" ry="8" fill="none" stroke="${cor}" stroke-width="3"/><ellipse cx="0" cy="7" rx="6" ry="8" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="2 3" opacity=".35"/><circle cy="17.5" r="5.2" fill="#b07a45"/><circle cy="17.5" r="5.2" fill="url(#at-esfera)"/><rect x="-5.5" y="22" width="11" height="8" rx="1.5" fill="${cor}"/><path d="M-5.5 24.5h11M-5.5 27.5h11" stroke="${escuro}" stroke-width=".9"/><path d="M-5.5 30 L-12 64 Q0 68 12 64 L5.5 30Z" fill="${cor}"/><path d="M-5.5 30 L-12 64 Q0 68 12 64 L5.5 30Z" fill="url(#at-esfera)" opacity=".5"/>${franja}</g>`;
}

/** A thread spool, origin = top centre. */
function carretel(w: number, h: number, cor: string, escuro: string) {
  let linhas = "";
  for (let y = 6; y < h - 4; y += 3) linhas += `<path d="M${-w / 2 + 1} ${y}h${w - 2}" stroke="${escuro}" stroke-width=".8" opacity=".45"/>`;
  return `<g><rect x="${-w / 2 - 4}" y="0" width="${w + 8}" height="5" rx="1.5" fill="#b5844e"/><rect x="${-w / 2}" y="5" width="${w}" height="${h - 10}" fill="${cor}"/>${linhas}<rect x="${-w / 2}" y="5" width="${w}" height="${h - 10}" fill="url(#at-esfera)" opacity=".45"/><rect x="${-w / 2 - 4}" y="${h - 5}" width="${w + 8}" height="5" rx="1.5" fill="#9c6c3a"/></g>`;
}

/** Five-point star with a stitched inner line (a rope knot), origin = centre. */
function estrelaDeNo(r: number) {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      rr = i % 2 ? r * 0.45 : r;
    d += `${i ? "L" : "M"}${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`;
  }
  d += "Z";
  return `<g><circle r="${r * 3}" fill="url(#at-halo)" class="natal-fada"/><path d="${d}" fill="#f2c46d" stroke="#a8741f" stroke-width="1.4" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff3cf" stroke-width="1" stroke-dasharray="2 3" opacity=".8" transform="scale(.78)"/><circle r="${r * 0.18}" fill="#fff5d6"/></g>`;
}

/** SVG strings in `k % n` buckets, each bucket one twinkle animation (one animation per bulb was too slow). */
function grupos(itens: string[], n = 4, ciclo = 2.8) {
  const b: string[][] = Array.from({ length: n }, () => []);
  itens.forEach((it, k) => b[k % n].push(it));
  return b.map((g, i) => `<g class="natal-fada" style="animation-delay:-${((i * ciclo) / n).toFixed(2)}s">${g.join("")}</g>`).join("");
}

/** Item hanging on a twine from (x, y), dropping in and then swinging. */
function pendurado(x: number, y: number, fio: number, j: number, dentro: string) {
  return `<g class="atelie-cai" style="animation-delay:${(0.5 + j * 0.1).toFixed(2)}s"><g class="atelie-balanca" style="transform-origin:${x}px ${y}px;animation-delay:-${(j * 0.7).toFixed(1)}s"><line x1="${x}" y1="${y}" x2="${x}" y2="${y + fio}" stroke="#a5814f" stroke-width="1.2"/><g transform="translate(${x} ${y + fio})">${dentro}</g></g></g>`;
}

function cenaCabecalho(W: number, H: number) {
  const estreito = W < 560;
  let o = `${DEFS}<rect width="${W}" height="${H}" fill="url(#at-tabua)" opacity=".55"/><ellipse cx="${W * 0.72}" cy="0" rx="${W * 0.55}" ry="${H * 1.1}" fill="url(#at-lampada)"/>`;
  o += `<rect x="-5" y="4" width="${W + 10}" height="22" fill="url(#at-viga)"/><rect x="-5" y="26" width="${W + 10}" height="4" fill="#000" opacity=".25"/>`;
  for (let i = 0; i < W; i += 90) o += `<path d="M${i} 10 q30 3 60 0" stroke="#6f4627" stroke-width=".8" fill="none" opacity=".7"/>`;
  const luzes: string[] = [];
  for (let x = 14; x < W; x += estreito ? 28 : 34) {
    o += `<path d="M${x} 28 v6" stroke="#3d3a2e"/>`;
    luzes.push(`<circle cx="${x}" cy="38" r="12" fill="url(#at-luz)"/>`);
  }
  o += grupos(luzes);
  const passo = estreito ? 64 : 92;
  let j = 0;
  for (let x = passo * 0.55; x < W - 10; x += passo, j++) {
    const fio = 24 + (j % 3) * 20,
      [cor, escuro] = FIOS[(j >> 1) % 3];
    const dentro = j % 2 ? `<g transform="translate(0 2)">${carretel(estreito ? 22 : 28, estreito ? 30 : 38, cor, escuro)}</g>` : tassel(cor, escuro, estreito ? 0.9 : 1.15);
    o += pendurado(x, 30, fio, j, dentro);
  }
  return o;
}

function cenaArvore(W: number, H: number) {
  const estreito = W < 640,
    cx = estreito ? W / 2 : W * 0.27,
    bancada = estreito ? H * 0.44 : H * 0.84;
  let o = `${DEFS}<ellipse cx="${cx}" cy="0" rx="${W * 0.45}" ry="${H}" fill="url(#at-lampada)"/><rect x="0" y="${bancada}" width="${W}" height="${H - bancada}" fill="url(#at-bancada)"/><rect x="0" y="${bancada}" width="${W}" height="3" fill="#c79560"/>`;
  if (estreito) o += `<rect x="0" y="${bancada + 60}" width="${W}" height="${H}" fill="#3a2314"/>`;
  for (let i = 0; i < W; i += 110) o += `<path d="M${i} ${bancada + 16} q40 4 80 0" stroke="#6f4627" fill="none" opacity=".6"/>`;
  const cw = estreito ? 26 : 32,
    ch = estreito ? 30 : 38,
    filas = 6;
  let k = 0;
  for (let r = filas - 1; r >= 0; r--) {
    const n = r + 1,
      y = bancada - (filas - r) * ch;
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * (cw + 10),
        [cor, escuro] = FIOS[k++ % 4];
      o += `<g class="atelie-cai" style="animation-delay:${(0.3 + (filas - r) * 0.15 + i * 0.05).toFixed(2)}s"><g transform="translate(${x} ${y})">${carretel(cw, ch, cor, escuro)}</g></g>`;
    }
  }
  const topo = bancada - filas * ch;
  o += `<g class="atelie-cai" style="animation-delay:1.4s"><g transform="translate(${cx} ${topo - 18})">${estrelaDeNo(estreito ? 16 : 20)}</g></g>`;
  let fio = `M${cx - 2 * (cw + 10)} ${topo + ch * 1.2}`;
  for (let r = 1; r < filas; r++) {
    const y = topo + ch * (r + 0.4),
      w = ((r + 1) * (cw + 10)) / 2 + 6;
    fio += ` Q${cx} ${y + 16} ${cx + (r % 2 ? w : -w)} ${y}`;
  }
  o += `<path d="${fio}" fill="none" stroke="#3d3a2e" stroke-width="1"/>`;
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const luzes: string[] = [];
  for (let i = 0; i < 26; i++) {
    const r = 1 + Math.floor(rnd() * (filas - 1)),
      y = topo + ch * (r + 0.4) + rnd() * 10,
      w = ((r + 1) * (cw + 10)) / 2;
    luzes.push(`<circle cx="${(cx + (rnd() * 2 - 1) * w).toFixed(1)}" cy="${y.toFixed(1)}" r="${estreito ? 6 : 8}" fill="url(#at-luz)"/>`);
  }
  o += grupos(luzes);
  if (!estreito) {
    o += `<g transform="translate(${cx + (filas * (cw + 10)) / 2 + 40} ${bancada - 70})">${tassel(...FIOS[0], 1.1)}</g><g transform="translate(${cx + (filas * (cw + 10)) / 2 + 80} ${bancada - 60}) rotate(-8)">${tassel(...FIOS[1])}</g>`;
    o += `<g transform="translate(${cx - (filas * (cw + 10)) / 2 - 70} ${bancada - 6})"><path d="M0 0 L38 -18 M6 0 L40 -10" stroke="#9aa3a8" stroke-width="3" stroke-linecap="round"/><circle cx="-4" cy="2" r="7" fill="none" stroke="#c23a2c" stroke-width="3"/><circle cx="6" cy="6" r="7" fill="none" stroke="#c23a2c" stroke-width="3"/></g>`;
  }
  const presente = (x: number, w: number, h: number) =>
    `<g><rect x="${x}" y="${bancada - h}" width="${w}" height="${h}" fill="#c9a06b"/><path d="M${x + w / 2} ${bancada - h} v${h} M${x} ${bancada - h * 0.55} h${w}" stroke="#7c1f19" stroke-width="2.4"/><path d="M${x + w / 2} ${bancada - h} c-10 -12 -18 -3 -8 0 Z M${x + w / 2} ${bancada - h} c10 -12 18 -3 8 0 Z" fill="none" stroke="#7c1f19" stroke-width="2"/></g>`;
  o += presente(cx - (filas / 2) * (cw + 10) - 50, 38, 30) + presente(cx + (filas / 2) * (cw + 10) + 6, 34, 40);
  return o;
}

function varalDeTassels(W: number) {
  const n = Math.max(2, Math.round(W / 300)),
    f = W < 560 ? 20 : 26,
    p = W / n;
  let d = "M-10 10";
  for (let i = 0; i < n; i++) d += ` Q${p * i + p / 2} ${10 + f * 2} ${p * (i + 1) + (i === n - 1 ? 10 : 0)} 10`;
  let o = `${DEFS}<path d="${d}" fill="none" stroke="#7a5a36" stroke-width="2"/>`;
  let j = 0;
  for (let x = 30; x < W; x += W < 560 ? 46 : 60, j++) {
    const t = (x % p) / p,
      y = 10 + 4 * f * t * (1 - t),
      [cor, escuro] = FIOS[j % 3];
    o += `<g class="atelie-balanca" style="transform-origin:${x}px ${y}px;animation-delay:-${(j * 0.6).toFixed(1)}s"><g transform="translate(${x} ${y.toFixed(1)})">${tassel(cor, escuro, 0.6)}</g></g>`;
  }
  return o;
}

/** SVG drawn from its box size (redrawn on resize). Our own markup only, no outside data. */
export function Desenho({ desenhar, className = "" }: { desenhar: (w: number, h: number) => string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState<[number, number] | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setTam([Math.round(r.width), Math.round(r.height)]);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 ${className}`}>
      {tam && tam[0] > 0 ? (
        <svg
          width={tam[0]}
          height={tam[1]}
          viewBox={`0 0 ${tam[0]} ${tam[1]}`}
          className="absolute inset-0 overflow-visible"
          dangerouslySetInnerHTML={{ __html: desenhar(tam[0], tam[1]) }}
        />
      ) : null}
    </div>
  );
}

/** Warm dust drifting up in the lamp light. Parent must be `relative overflow-hidden`. */
function Poeira({ quantos = 14 }: { quantos?: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: quantos }, (_, k) => (
        <span
          key={k}
          className="atelie-poeira"
          style={{
            left: `${(k * 7.7 + 3) % 100}%`,
            animationDelay: `-${((k * 1.9) % 14).toFixed(1)}s`,
            animationDuration: `${12 + (k % 5) * 3}s`,
            scale: `${0.5 + (k % 4) * 0.3}`,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Inner page headers (PageHeader, /categoria, /personalizar) in December: the atelier wall
 * with the beam, lights, tassels and spools, plus a spacer so the beam doesn't sit on
 * "Voltar". The header must be `relative overflow-hidden natal-cabecalho` (CSS turns its
 * text cream while `html.natal-atelie` is set).
 */
export function NatalNoCabecalho() {
  const natal = useNatal();
  useEffect(() => {
    if (!natal) return;
    document.documentElement.classList.add("natal-atelie");
    return () => document.documentElement.classList.remove("natal-atelie");
  }, [natal]);
  if (!natal) return null;
  return (
    <>
      <div aria-hidden className="atelie-parede pointer-events-none absolute inset-0" />
      <Desenho desenhar={cenaCabecalho} />
      <Poeira />
      <div aria-hidden className="h-24 md:h-28" />
    </>
  );
}

/**
 * On a chair photo: the homepage keeps its approved gold ribbon; everywhere else a tassel
 * hangs from the top corner and a kraft tag asks "Presente para quem?" (left of the card's heart button).
 */
export function EnfeiteNatalNaFoto() {
  const natal = useNatal();
  const caminho = usePathname();
  if (!natal) return null;
  if (caminho === "/") return <LacoNatal />;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[2]">
      <svg viewBox="-20 0 40 80" className="atelie-balanca absolute left-3 top-[-4px] w-8 overflow-visible sm:w-10" style={{ transformOrigin: "top center" }}>
        <g dangerouslySetInnerHTML={{ __html: DEFS + tassel(...FIOS[0]) }} />
      </svg>
      <svg viewBox="0 0 84 120" className="atelie-balanca absolute right-12 top-0 w-14 sm:right-14 sm:w-20" style={{ transformOrigin: "top center", animationDelay: "-1.3s" }}>
        <line x1="42" y1="0" x2="42" y2="40" stroke="#8b6a44" strokeWidth="1.4" strokeDasharray="3 2" />
        <g transform="translate(42 40) rotate(4)">
          <path d="M-30 6 L-16 -6 H30 V60 H-30Z" fill="#c9a06b" stroke="#a37c4a" />
          <circle cx="-18" cy="4" r="3.5" fill="#efe3cf" stroke="#a37c4a" />
          <text x="0" y="30" textAnchor="middle" fontFamily="var(--font-serif), serif" fontStyle="italic" fontSize="10.5" fill="#4a2a14">
            Presente
          </text>
          <text x="0" y="44" textAnchor="middle" fontFamily="var(--font-serif), serif" fontStyle="italic" fontSize="10.5" fill="#4a2a14">
            para quem?
          </text>
        </g>
      </svg>
    </div>
  );
}

const semAssinatura = () => () => {};
const DIA = 86_400_000;
/** Today in Brasília as UTC midnight (same convention as lib/prazo-entrega.ts). */
function hojeUTC() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [a, m, d] = p.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}
/** Christmas Eve of this season (outside December, while previewing: the coming one). */
function vesperaDoNatal() {
  const hoje = hojeUTC(),
    ano = new Date(hoje).getUTCFullYear();
  return hoje > Date.UTC(ano, 11, 25) ? Date.UTC(ano + 1, 11, 24) : Date.UTC(ano, 11, 24);
}

/** Days/hours/minutes/seconds to Christmas (Brasília midnight), flipping every second. */
function Relogio() {
  const [agora, setAgora] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setAgora(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  if (agora === null) return null;
  const alvo = vesperaDoNatal() + DIA + 3 * 3_600_000; // 25/12 00:00 in Brasília (UTC−3)
  const ms = Math.max(0, alvo - agora);
  const partes: [number, string][] = [
    [Math.floor(ms / DIA), "dias"],
    [Math.floor(ms / 3_600_000) % 24, "horas"],
    [Math.floor(ms / 60_000) % 60, "min"],
    [Math.floor(ms / 1000) % 60, "seg"],
  ];
  return (
    <div className="mt-5 flex gap-2" role="timer" aria-label={`Faltam ${partes[0][0]} dias para o Natal`}>
      {partes.map(([v, rot]) => (
        <div key={rot} className="text-center">
          <span key={v} className="atelie-virar block w-14 rounded-md border border-[#e4b453]/40 bg-[#2a1a10]/70 py-2 font-serif text-3xl font-semibold tabular-nums text-[#f2c46d] shadow-[0_6px_14px_-8px_rgba(0,0,0,.7)]">
            {String(v).padStart(2, "0")}
          </span>
          <small className="mt-1 block text-xs text-[#ecd8b8]">{rot}</small>
        </div>
      ))}
    </div>
  );
}

/**
 * Before the footer on every page except the homepage and the admin: the spool tree on the
 * workbench with the countdown and the vale-presente, then the kraft band with the tassel garland.
 */
export function FinalDeNatal() {
  const natal = useNatal();
  const caminho = usePathname();
  const noNavegador = useSyncExternalStore(semAssinatura, () => true, () => false);
  if (!natal || !noNavegador || caminho === "/" || caminho?.startsWith("/admin")) return null;
  return (
    <>
      <section aria-label="Natal no ateliê" className="atelie-noite relative overflow-hidden text-[#fbf1dc]">
        <Desenho desenhar={cenaArvore} />
        <Poeira quantos={16} />
        <div className="relative mx-auto grid min-h-[720px] max-w-6xl items-end px-6 pb-10 md:min-h-[440px] md:grid-cols-2 md:items-center md:py-14">
          <div className="text-center md:col-start-2 md:text-left">
            <h2 className="font-serif text-4xl font-medium leading-tight tracking-tight md:text-5xl">
              Presente que <em className="text-[#f2c46d]">dura verões</em>
            </h2>
            <p className="mx-auto mt-3 max-w-[44ch] text-[#ecd8b8] md:mx-0">
              Cada cadeira é trançada à mão, fio por fio, no ateliê. Se não der tempo de chegar até o dia 25, o vale-presente sai na hora do pagamento.
            </p>
            <div className="flex justify-center md:justify-start">
              <Relogio />
            </div>
            {caminho === "/vale-presente" ? null : (
              <Link
                href="/vale-presente"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#f6d27f] to-[#e2ab48] px-6 py-3 text-sm font-bold text-[#3a2408] shadow-[0_10px_24px_-10px_rgba(242,196,109,.8)]"
              >
                Dar um vale-presente
              </Link>
            )}
          </div>
        </div>
      </section>
      <div className="atelie-kraft relative overflow-hidden px-6 pb-10 pt-20 text-center text-[#2a1d10]">
        <Desenho desenhar={(w) => varalDeTassels(w)} />
        <p className="relative font-serif text-3xl font-medium tracking-tight md:text-4xl">Boas festas do ateliê</p>
        <p className="relative mx-auto mt-2 max-w-[46ch] text-sm text-[#45301b]">
          Obrigado por fazer parte do nosso ano. Que o seu verão venha trançado com carinho.
        </p>
      </div>
    </>
  );
}

/**
 * Line under "Pedindo hoje, chega até…": does it arrive before Christmas? If not, the
 * honest way out is a vale-presente (the code arrives right after payment).
 */
export function ChegaNoNatal({ chega }: { chega?: number }) {
  const natal = useNatal();
  if (!natal || chega === undefined) return null;
  // rendered inside the delivery line's <p>, so spans only
  return chega <= vesperaDoNatal() ? (
    <span className="mt-1 flex items-center gap-2 text-sm font-medium text-[#2f6a3c]">
      <Azevinho className="h-4 w-6 shrink-0" />
      Chega antes do Natal.
    </span>
  ) : (
    <span className="mt-1 flex items-start gap-2 text-sm text-ink-soft">
      <Azevinho className="mt-0.5 h-4 w-6 shrink-0" />
      <span>
        Para esse CEP não chega até o dia 25. Para presentear no Natal,{" "}
        <Link href="/vale-presente" className="font-medium text-[#b8322b] underline underline-offset-2">
          dê um vale-presente
        </Link>
        : o código sai na hora do pagamento.
      </span>
    </span>
  );
}

/** Line at the top of the cart in December. */
export function NatalNoCarrinho() {
  if (!useNatal()) return null;
  return (
    <p className="flex items-center gap-2 border-b border-line bg-[#fbf3e6] px-6 py-2 text-xs text-ink-soft">
      <Azevinho className="h-3.5 w-5 shrink-0" />É presente? No fim do pedido dá para marcar e mandar um recado.
    </p>
  );
}

/** Same as CORES_PRAIA in ano-novo-praia.tsx (not imported: that file imports this one). */
const CORES_PRAIA = ["#ffffff", "#e8c06a", "#cfe3ff", "#f6d27f", "#ffd1e0"];
const CORES_ATELIE = ["#c23a2c", "#e4b453", "#2f7048", "#c9a06b", "#efe3cf", "#b07a45"];

/**
 * Confetti from wherever the visitor tapped when something goes into the cart
 * (`sentarte:adicionou`, fired by lib/cart-context.tsx). Mounted once in the layout.
 */
export function ConfeteAoComprar() {
  // also at New Year, in the "Réveillon na praia" colours (2026-12-07)
  const ehNatal = useNatal();
  const anoNovo = useAnoNovo();
  const aniversario = useAniversario();
  const natal = ehNatal || anoNovo > 0 || aniversario > 0;
  const [lista, soltar] = useConfete(ehNatal ? CORES_ATELIE : aniversario ? CORES_CONFETE_ANIVERSARIO : CORES_PRAIA);
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const soltarRef = useRef(soltar);
  useEffect(() => {
    soltarRef.current = soltar;
  });
  useEffect(() => {
    if (!natal) return;
    const onPonteiro = (e: PointerEvent) => (ultimo.current = { x: e.clientX, y: e.clientY });
    const onAdicionou = () => {
      const p = ultimo.current ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.6 };
      soltarRef.current(p.x, p.y);
    };
    window.addEventListener("pointerdown", onPonteiro, { capture: true, passive: true });
    window.addEventListener("sentarte:adicionou", onAdicionou);
    return () => {
      window.removeEventListener("pointerdown", onPonteiro, { capture: true });
      window.removeEventListener("sentarte:adicionou", onAdicionou);
    };
  }, [natal]);
  if (!natal || !lista.length) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      <Confetes lista={lista} />
    </div>
  );
}
