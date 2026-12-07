"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { viradaMs } from "@/lib/ano-novo";
import { useAnoNovo } from "./ano-novo";
import { Desenho } from "./natal-atelie";
import { Confetes, useConfete } from "./natal";

// "Réveillon na praia" on the store's inner pages (user 2026-12-07 picked sketch 2 of
// https://claude.ai/artifact/PVt7HJ8iQFom5mLjZd5wSj: "pode deixar o 2 para subir quando for
// subir o do réveillon"). Night-blue sky, fireworks over the sea with their reflection, a
// gold-and-white rope with gold stars and white flowers swinging; a star and a flower on the
// chair photos; a band where the visitor jumps the 7 little waves (one wish each, confetti on
// the 7th) with the countdown; a sea-and-sand footer band. Client-only and only while
// `useAnoNovo()` is on (26/12–15/01, or ?anonovo=1). The homepage keeps its own New Year.

export const CORES_PRAIA = ["#ffffff", "#e8c06a", "#cfe3ff", "#f6d27f", "#ffd1e0"];

const DEFS = `<defs>
<radialGradient id="pr-esfera" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
<radialGradient id="pr-halo"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".9"/><stop offset=".4" stop-color="#f6c869" stop-opacity=".35"/><stop offset="1" stop-color="#f6c869" stop-opacity="0"/></radialGradient>
<linearGradient id="pr-ouro" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff0c2"/><stop offset=".45" stop-color="#e8c06a"/><stop offset="1" stop-color="#a8741f"/></linearGradient>
<linearGradient id="pr-prata" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#cfd6dc"/><stop offset="1" stop-color="#8a959e"/></linearGradient>
<linearGradient id="pr-mar" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#16305a"/><stop offset="1" stop-color="#091428"/></linearGradient>
</defs>`;

/** Gold-and-white braided rope along path `d`. */
function corda(d: string, w = 8) {
  return `<g><path d="${d}" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="${w + 2}" stroke-linecap="round" transform="translate(0 2.5)"/><path d="${d}" fill="none" stroke="#c99a3a" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f2d488" stroke-width="${w}" stroke-dasharray="${w * 0.9} ${w * 1.8}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-dasharray="${w * 0.9} ${w * 1.8}" stroke-dashoffset="${w * 0.9}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w * 0.22}" opacity=".5" transform="translate(0 -${w * 0.22})"/></g>`;
}

/** Five-point star with a stitched inner line, origin = centre. */
function estrela(r = 12, cor = "url(#pr-ouro)", halo = true) {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      rr = i % 2 ? r * 0.45 : r;
    d += `${i ? "L" : "M"}${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`;
  }
  return `<g>${halo ? `<circle r="${r * 2.6}" fill="url(#pr-halo)" opacity=".7"/>` : ""}<path d="${d}Z" fill="${cor}" stroke="#a8741f" stroke-width="1.2" stroke-linejoin="round"/><path d="${d}Z" fill="none" stroke="#fff6dc" stroke-width=".9" stroke-dasharray="2 3" transform="scale(.75)" opacity=".8"/></g>`;
}

/** White six-petal flower (Iemanjá's), origin = centre. */
function flor(r = 9) {
  let o = "";
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = (Math.cos(a) * r * 0.55).toFixed(1),
      y = (Math.sin(a) * r * 0.55).toFixed(1);
    o += `<ellipse cx="${x}" cy="${y}" rx="${r * 0.5}" ry="${r * 0.3}" transform="rotate(${i * 60} ${x} ${y})" fill="#fff" stroke="#e6e0d2" stroke-width=".6"/>`;
  }
  return `<g>${o}<circle r="${r * 0.28}" fill="#e8c06a"/></g>`;
}

/** Item hanging on a twine from (x, y), dropping in and then swinging. */
function pendurado(x: number, y: number, fio: number, j: number, dentro: string) {
  return `<g class="atelie-cai" style="animation-delay:${(0.5 + j * 0.1).toFixed(2)}s"><g class="atelie-balanca" style="transform-origin:${x}px ${y}px;animation-delay:-${(j * 0.7).toFixed(1)}s"><line x1="${x}" y1="${y}" x2="${x}" y2="${y + fio}" stroke="#b08a52" stroke-width="1.2"/><g transform="translate(${x} ${y + fio})">${dentro}</g></g></g>`;
}

/** A sagging garland across the width: path and span per sag. */
function guirlanda(W: number, y0: number, f: number, n: number): [string, number] {
  const p = W / n;
  let d = `M-10 ${y0}`;
  for (let i = 0; i < n; i++) d += ` Q${p * i + p / 2} ${y0 + f * 2} ${p * (i + 1) + (i === n - 1 ? 10 : 0)} ${y0}`;
  return [d, p];
}

/** Twinkling bits in 4 buckets (one animation per bucket, not per bit). */
function grupos(itens: string[], n = 4) {
  const b: string[][] = Array.from({ length: n }, () => []);
  itens.forEach((it, k) => b[k % n].push(it));
  return b.map((g, i) => `<g class="natal-fada" style="animation-delay:-${(i * 0.8).toFixed(1)}s">${g.join("")}</g>`).join("");
}

const onda = (x0: number, y: number, W: number, a = 7) => {
  let d = `M${x0} ${y}`;
  for (let x = x0; x < W + 60; x += 60) d += ` q15 -${a} 30 0 t30 0`;
  return d;
};

/** Seeded random, so a redraw on resize doesn't reshuffle the scene. */
const semente = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Where the sea starts in the header (fraction of its height). */
const MAR_CABECALHO = 0.78;
/** Where the sea starts in the big band: high up on phones (text sits below), lower on desktop. */
const marDaBanda = (w: number) => (w < 640 ? 0.24 : 0.62);

function cenaCabecalho(W: number, H: number) {
  const rnd = semente(22),
    estreito = W < 560,
    mar = H * MAR_CABECALHO;
  let o = `${DEFS}<circle cx="${W * 0.86}" cy="${H * 0.26}" r="22" fill="#fff6dc"/><circle cx="${W * 0.86}" cy="${H * 0.26}" r="70" fill="url(#pr-halo)" opacity=".35"/>`;
  o += `<rect x="0" y="${mar}" width="${W}" height="${H - mar}" fill="url(#pr-mar)"/><rect x="0" y="${mar}" width="${W}" height="1.2" fill="#cfe3ff" opacity=".4"/>`;
  const brilhos: string[] = [];
  for (let i = 0; i < 10; i++)
    brilhos.push(`<rect x="${(rnd() * W).toFixed(0)}" y="${(mar + 6 + rnd() * (H - mar - 10)).toFixed(0)}" width="${(16 + rnd() * 30).toFixed(0)}" height="1.4" rx="1" fill="#fff" opacity=".6"/>`);
  o += grupos(brilhos);
  const n = estreito ? 2 : Math.max(3, Math.round(W / 330)),
    f = estreito ? 26 : 40,
    [d, p] = guirlanda(W, 14, f, n);
  o += corda(d, estreito ? 7 : 9);
  let j = 0;
  for (let i = 0; i < n; i++)
    [0.5, 0.25, 0.75].forEach((t, q) => {
      if (estreito && q) return;
      const x = p * i + p * t,
        y = 14 + 4 * f * t * (1 - t) + 4,
        fio = (q ? 18 : 30) + (i % 2) * 14;
      o += pendurado(x, y, fio, j, j % 2 ? `<g transform="translate(0 12)">${flor(estreito ? 9 : 11)}</g>` : `<g transform="translate(0 14)">${estrela(estreito ? 10 : 13)}</g>`);
      j++;
    });
  for (let i = 0; i <= n; i++)
    o += `<g class="atelie-cai" style="animation-delay:${(0.3 + i * 0.1).toFixed(2)}s"><g transform="translate(${p * i} 14)">${estrela(estreito ? 7 : 9, "url(#pr-prata)", false)}</g></g>`;
  return o;
}

function cenaBanda(W: number, H: number) {
  const rnd = semente(32),
    estreito = W < 640,
    mar = H * marDaBanda(W),
    lx = estreito ? W * 0.82 : W * 0.18;
  let o = `${DEFS}<circle cx="${lx}" cy="${H * 0.16}" r="26" fill="#fff6dc"/><circle cx="${lx}" cy="${H * 0.16}" r="90" fill="url(#pr-halo)" opacity=".3"/>`;
  o += `<rect x="0" y="${mar}" width="${W}" height="${H - mar}" fill="#0b1830"/>`;
  for (let k = 0; k < 7; k++) {
    const y = mar + 12 + k * ((estreito ? H * 0.1 : H * 0.3) / 7);
    o += `<path class="praia-onda" d="${onda(-60, y, W)}" fill="none" stroke="#cfe3ff" stroke-width="1.5" opacity="${(0.15 + k * 0.08).toFixed(2)}" style="animation-duration:${(4 + k * 0.6).toFixed(1)}s;animation-delay:-${(k * 0.5).toFixed(1)}s"/>`;
  }
  const areia = estreito ? H * 0.37 : H * 0.92;
  o += `<path d="M0 ${areia} Q${W / 2} ${areia - 12} ${W} ${areia} V${H} H0Z" fill="#e8d7b4"/>`;
  if (estreito) o += `<rect x="0" y="${areia + 22}" width="${W}" height="${H}" fill="#0b1830"/>`;
  for (let i = 0; i < 8; i++) {
    const x = rnd() * W,
      y = mar + 16 + rnd() * (estreito ? H * 0.08 : H * 0.25);
    o += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(.6)" opacity=".85">${flor(10)}</g>`;
  }
  return o;
}

function cenaRodape(W: number, H: number) {
  const n = Math.max(2, Math.round(W / 300)),
    [d] = guirlanda(W, 10, W < 560 ? 20 : 26, n);
  let o = DEFS + corda(d, 6);
  // far sea first, the sand last (in front)
  (
    [
      [2, "#24426a"],
      [1, "#1c3658"],
      [0, "#e8d7b4"],
    ] as const
  ).forEach(([k, cor]) => {
    const y = H - 44 - k * 12; // the text sits above: the band has 6rem padding at the bottom
    o += `<path class="praia-onda" style="animation-duration:${6 + k}s" d="${onda(-60, y, W, 8)} V${H} H-60Z" fill="${cor}"/>`;
  });
  return o;
}

/**
 * Fireworks over the sea, with a faint reflection on the water. `mar(w)` = where the sea
 * starts (fraction of the height). ~30 frames a second, only while on screen; nothing for
 * reduced motion. Parent must be `relative`.
 */
function Fogos({ mar }: { mar: (w: number) => number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const marRef = useRef(mar);
  useEffect(() => {
    const cv = ref.current;
    const x = cv?.getContext("2d");
    if (!cv || !x || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let W = 0,
      H = 0,
      raf = 0,
      ultimo = 0,
      proximo = 0,
      visivel = true;
    type Foguete = { x: number; y: number; alvo: number; t0: number; cor: string };
    type Faisca = { x: number; y: number; vx: number; vy: number; vida: number; cor: string };
    let foguetes: Foguete[] = [],
      faiscas: Faisca[] = [];
    const medir = () => {
      const r = cv.getBoundingClientRect(),
        dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => (visivel = !!e?.isIntersecting));
    io.observe(cv);
    const passo = (t: number) => {
      raf = requestAnimationFrame(passo);
      if (!visivel || document.hidden || t - ultimo < 32) return;
      ultimo = t;
      const ceu = H * marRef.current(W);
      x.clearRect(0, 0, W, H);
      x.save();
      x.beginPath();
      x.rect(0, 0, W, ceu);
      x.clip();
      if (t > proximo) {
        proximo = t + 900 + Math.random() * 1100;
        foguetes.push({ x: W * (0.15 + Math.random() * 0.7), y: ceu, alvo: ceu * (0.15 + Math.random() * 0.35), t0: t, cor: CORES_PRAIA[Math.floor(Math.random() * CORES_PRAIA.length)] });
      }
      foguetes = foguetes.filter((f) => {
        const k = Math.min(1, (t - f.t0) / 1200),
          y = f.y + (f.alvo - f.y) * (1 - Math.pow(1 - k, 3));
        x.fillStyle = "#fff1c9";
        x.globalAlpha = 0.9;
        x.fillRect(f.x - 1, y, 2, 6);
        if (k < 1) return true;
        for (let i = 0; i < 46; i++) {
          const a = (i / 46) * 6.283,
            v = 1.6 + Math.random() * 1.6;
          faiscas.push({ x: f.x, y: f.alvo, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vida: 1, cor: f.cor });
        }
        return false;
      });
      faiscas = faiscas.filter((s) => {
        s.x += s.vx * 1.8;
        s.y += s.vy * 1.8;
        s.vy += 0.05;
        s.vx *= 0.985;
        s.vida -= 0.016;
        if (s.vida <= 0) return false;
        x.globalAlpha = s.vida;
        x.fillStyle = s.cor;
        x.beginPath();
        x.arc(s.x, s.y, 1.8, 0, 6.283);
        x.fill();
        return true;
      });
      x.restore();
      // the same sparks mirrored on the water, faint
      x.save();
      x.translate(0, ceu * 2);
      x.scale(1, -1);
      x.beginPath();
      x.rect(0, ceu - (H - ceu), W, H - ceu);
      x.clip();
      for (const s of faiscas) {
        x.fillStyle = s.cor;
        x.globalAlpha = s.vida * 0.3;
        x.fillRect(s.x, s.y, 2, 2);
      }
      x.restore();
      x.globalAlpha = 1;
    };
    raf = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}

/**
 * Inner page headers (PageHeader, /categoria, /personalizar) at New Year: night sky over the
 * sea with fireworks and the rope garland, plus a spacer so the rope doesn't sit on "Voltar".
 * Same contract as NatalNoCabecalho (header `relative overflow-hidden natal-cabecalho`; CSS
 * turns its text cream while `html.anonovo-praia` is set).
 */
export function AnoNovoNoCabecalho() {
  const ano = useAnoNovo();
  useEffect(() => {
    if (!ano) return;
    document.documentElement.classList.add("anonovo-praia");
    return () => document.documentElement.classList.remove("anonovo-praia");
  }, [ano]);
  if (!ano) return null;
  return (
    <>
      <div aria-hidden className="praia-noite pointer-events-none absolute inset-0" />
      <Fogos mar={() => MAR_CABECALHO} />
      <Desenho desenhar={cenaCabecalho} />
      <div aria-hidden className="h-24 md:h-28" />
    </>
  );
}

/** On a chair photo outside the homepage (which keeps its gold "FELIZ {ano}" ribbon): a bit of rope with a gold star and a white flower. */
export function EnfeiteAnoNovoNaFoto() {
  const ano = useAnoNovo();
  const caminho = usePathname();
  if (!ano || caminho === "/") return null;
  return (
    <svg
      aria-hidden
      viewBox="0 0 160 90"
      className="pointer-events-none absolute left-0 top-0 z-[2] w-[60%] overflow-visible"
      dangerouslySetInnerHTML={{
        __html: `${DEFS}${corda("M-4 4 Q60 34 160 -4", 4)}<g class="atelie-balanca" style="transform-origin:48px 22px"><line x1="48" y1="22" x2="48" y2="44" stroke="#b08a52"/><g transform="translate(48 58)">${estrela(12)}</g></g><g class="atelie-balanca" style="transform-origin:104px 18px;animation-delay:-1.3s"><line x1="104" y1="18" x2="104" y2="34" stroke="#b08a52"/><g transform="translate(104 46)">${flor(11)}</g></g>`,
      }}
    />
  );
}

/** Days/hours/minutes/seconds to midnight of 1 January (Brasília); nothing once the year has turned. */
function Contagem({ ano }: { ano: number }) {
  const [agora, setAgora] = useState<number | null>(null);
  const alvo = viradaMs(ano);
  useEffect(() => {
    const tique = () => setAgora(Date.now());
    tique();
    if (Date.now() >= alvo) return;
    const id = setInterval(tique, 1000);
    return () => clearInterval(id);
  }, [alvo]);
  if (agora === null || agora >= alvo) return null;
  const ms = alvo - agora;
  const partes: [number, string][] = [
    [Math.floor(ms / 86_400_000), "dias"],
    [Math.floor(ms / 3_600_000) % 24, "horas"],
    [Math.floor(ms / 60_000) % 60, "min"],
    [Math.floor(ms / 1000) % 60, "seg"],
  ];
  return (
    <div className="mt-5 flex justify-center gap-2 md:justify-start" role="timer" aria-label={`Faltam ${partes[0][0]} dias para ${ano}`}>
      {partes.map(([v, rot]) => (
        <div key={rot} className="text-center">
          <span
            key={v}
            className="atelie-virar relative grid h-16 w-14 place-items-center rounded-lg bg-gradient-to-b from-[#1b2a48] to-[#0d1626] font-serif text-3xl font-semibold tabular-nums text-[#f2c46d] shadow-[0_6px_14px_-8px_rgba(0,0,0,.6)] after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-black/50"
          >
            {String(v).padStart(2, "0")}
          </span>
          <small className="mt-1 block text-xs text-[#f6e7c8]/75">{rot}</small>
        </div>
      ))}
    </div>
  );
}

const DESEJOS = ["Saúde", "Paz", "Amor", "Muito sol", "Viagens", "Sorte", "Muitos verões"];

/** The 7 little waves: tap each one for a wish; the 7th throws confetti. */
function SeteOndinhas({ ano, soltar }: { ano: number; soltar: (el: HTMLElement) => void }) {
  const [puladas, setPuladas] = useState<boolean[]>(() => Array(7).fill(false));
  const caixa = useRef<HTMLDivElement>(null);
  const n = puladas.filter(Boolean).length;
  return (
    <>
      <div ref={caixa} className="mt-5 flex flex-wrap justify-center gap-2 md:justify-start">
        {puladas.map((on, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Pular a onda ${i + 1}`}
            aria-pressed={on}
            onClick={() => {
              if (on) return;
              setPuladas((p) => p.map((v, k) => (k === i ? true : v)));
              if (n + 1 === 7 && caixa.current) soltar(caixa.current);
            }}
            className={`grid h-[52px] w-[52px] place-items-center rounded-full border transition-[transform,background-color] duration-300 ${
              on
                ? "-translate-y-1.5 border-transparent bg-gradient-to-b from-[#f6d27f] to-[#e2ab48] text-[#3a2408]"
                : "border-white/35 bg-white/[.06] text-white hover:bg-white/15"
            }`}
          >
            <svg viewBox="0 0 30 18" className="h-[18px] w-[30px]" aria-hidden>
              <path d="M1 13 q7 -10 14 0 t14 0" fill="none" stroke="currentColor" strokeWidth="2.2" />
            </svg>
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-3 min-h-[1.6em] font-serif text-xl font-medium italic text-[#f2c46d]">
        {n === 0 ? " " : n < 7 ? `${n}ª onda: ${DESEJOS[n - 1]}` : `Feliz ${ano}! ✦ ${DESEJOS[6]}`}
      </p>
    </>
  );
}

const semAssinatura = () => () => {};

/**
 * Before the footer on every page except the homepage and the admin: the night beach band
 * (fireworks, the 7 waves, the countdown), then the sea-and-sand band with the rope.
 */
export function FinalDeAnoNovo() {
  const ano = useAnoNovo();
  const caminho = usePathname();
  const noNavegador = useSyncExternalStore(semAssinatura, () => true, () => false);
  const banda = useRef<HTMLElement>(null);
  const [lista, soltar] = useConfete(CORES_PRAIA);
  if (!ano || !noNavegador || caminho === "/" || caminho?.startsWith("/admin")) return null;
  const soltarEm = (el: HTMLElement) => {
    const b = banda.current?.getBoundingClientRect(),
      r = el.getBoundingClientRect();
    if (b) soltar(r.left - b.left + r.width / 2, r.top - b.top, 60);
  };
  return (
    <>
      <section ref={banda} aria-label={`Réveillon ${ano}`} className="praia-noite relative overflow-hidden text-[#fbf1dc]">
        <Fogos mar={marDaBanda} />
        <Desenho desenhar={cenaBanda} />
        <div className="relative mx-auto grid min-h-[900px] max-w-6xl items-end px-6 pb-10 md:min-h-[460px] md:grid-cols-2 md:items-center md:py-14">
          <div className="text-center md:col-start-2 md:text-left">
            <h2 className="font-serif text-4xl font-medium leading-tight tracking-tight md:text-5xl">
              Pule as <em className="text-[#f2c46d]">7 ondinhas</em>
            </h2>
            <p className="mx-auto mt-3 max-w-[44ch] text-[#f6e7c8] md:mx-0">Toque em cada onda e faça um pedido para {ano}.</p>
            <SeteOndinhas ano={ano} soltar={soltarEm} />
            <Contagem ano={ano} />
            {caminho === "/categoria/cadeiras" ? null : (
              <Link
                href="/categoria/cadeiras"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#f6d27f] to-[#e2ab48] px-6 py-3 text-sm font-bold text-[#3a2408] shadow-[0_10px_24px_-10px_rgba(242,196,109,.8)]"
              >
                Ver as cadeiras
              </Link>
            )}
          </div>
        </div>
        <Confetes lista={lista} />
      </section>
      <div className="praia-rodape relative overflow-hidden px-6 pb-24 pt-20 text-center text-[#f6e7c8]">
        <Desenho desenhar={cenaRodape} />
        <p className="relative font-serif text-3xl font-medium tracking-tight md:text-4xl">Feliz {ano}, com pé na areia</p>
        <p className="relative mx-auto mt-2 max-w-[44ch] text-sm">Do ateliê para a sua praia. Que o ano novo seja de sol, mar e verões longos.</p>
      </div>
    </>
  );
}
