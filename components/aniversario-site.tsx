"use client";

// The SentArte birthday look across the site (user 2026-12-15: "olha o do ano novo,
// olha o do natal… o do aniversário tem que ser parecido, ter um design onde antes
// teve"). Same spots as Christmas / New Year, in the brand's own materials: a gold
// stitched thread with little woven pennants (where Christmas hangs its lights and
// New Year its stars), a small woven-gold "1" seal (where Christmas puts holly and
// New Year a sparkle), falling gold/terracotta confetti, a swinging leather tag on
// the collection cards, the coupon line in Novidades / cart / prices, a band on inner
// page headers and a "Obrigado por 1 ano" band at the end of every page. Everything
// renders only while `useTema()` is the anniversary (October, or `?tema=aniversario`).
// The photo carousel stays clean (components/temas-datas.tsx only changes its greeting).
//
// Carnaval (user 2026-12-15: "vamos uma por uma") uses the SAME pieces in its own colours:
// a purple/gold thread with sequin-coloured pennants, a gold mask seal, carnival confetti,
// a "Carnaval" tag on the cards, a note in Novidades / cart and a purple final band —
// no coupon (none was given for Carnaval). `useVisual()` picks the theme's look.
// Dia das Mães = sketch A "Laço de presente" (user 2026-12-15): a pink satin ribbon draped across
// sections with bows at the hooks, falling rose petals, a "Para a mãe" gift tag on the cards and a
// satin-pink "Feliz Dia das Mães" final band with a big white bow. No coupon.
// Dia dos Namorados = sketch A "Corações em par" (user 2026-12-15): woven hearts hanging two by two
// on the gold-stitched thread, pairs of hearts rising, "Leve o par" on the cards, a wine final band
// "Uma para você, outra para mim" with two chairs side by side. No coupon.
// Dia dos Pais = sketch B "Porto seguro" (user 2026-12-15): a thick rope garland with anchors, life
// buoys and rope rings, seagulls flying across, "Pai, meu porto seguro" buoy on the cards, sailor-stripe
// top strip, sea-blue final band with a gold anchor and waves. No coupon.

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useTema } from "@/components/temas-datas";
import { CODIGO_ANIVERSARIO, PERCENTUAL_ANIVERSARIO } from "@/lib/aniversario-sentarte";
import { formatBRL } from "@/lib/offer";
import { EVENTO_CUPOM } from "@/lib/use-cupons";

const OURO = "#c9973f",
  OURO_CLARO = "#e8c77a",
  TERRACOTA = "#c1622f",
  AREIA = "#f4ead8",
  ESPRESSO = "#241c14",
  COURO = "#8a5636";

const MARINHO = "#1f3a5f";

const VERMELHO = "#d62839",
  VERMELHO_CLARO = "#f7a1a8";

const ROSA = "#d6336c",
  ROSA_ESCURO = "#a8325e",
  ROSA_CLARO = "#f7b6c8";

const ROXO = "#2a1140",
  DOURADO = "#e6b84a",
  MAGENTA = "#d6337f",
  TURQUESA = "#1fa6a0",
  LARANJA = "#f08a24",
  CREME = "#fff3c4";

type Visual = {
  id: "aniversario" | "carnaval" | "maes" | "namorados" | "pais";
  dia: string;
  laco?: [string, string];
  anos: number;
  ano: number;
  fio: [string, string];
  tramas: [string, string][];
  confete: string[];
};

/** Which site-wide look is on (birthday or Carnaval), else null. */
function useVisual(): Visual | null {
  const t = useTema();
  if (t?.id === "aniversario")
    return { id: "aniversario", dia: t.dia, anos: t.anos, ano: Number(t.dia.slice(0, 4)), fio: [COURO, OURO_CLARO], tramas: [[OURO, "#a87a2a"], [TERRACOTA, "#96491f"], [AREIA, "#e3d3b4"]], confete: [OURO, OURO_CLARO, TERRACOTA, AREIA, COURO] };
  if (t?.id === "carnaval")
    return { id: "carnaval", dia: t.dia, anos: t.anos, ano: Number(t.dia.slice(0, 4)), fio: [ROXO, DOURADO], tramas: [[MAGENTA, "#a8215f"], [TURQUESA, "#137a76"], [DOURADO, "#b88a24"], [LARANJA, "#c2661a"]], confete: [DOURADO, MAGENTA, TURQUESA, LARANJA, CREME, "#8e4bd6"] };
  if (t?.id === "pais")
    return { id: "pais", dia: t.dia, anos: t.anos, ano: Number(t.dia.slice(0, 4)), fio: ["#c49a6c", "#8a6a44"], tramas: [], confete: [MARINHO, "#2a5b8a", "#d6402f", "#ffffff"] };
  if (t?.id === "namorados")
    return { id: "namorados", dia: t.dia, anos: t.anos, ano: Number(t.dia.slice(0, 4)), fio: [COURO, OURO_CLARO], tramas: [], confete: [VERMELHO, VERMELHO_CLARO, "#ffd6dc", "#ffffff", "#9e1b2a"] };
  if (t?.id === "maes")
    return { id: "maes", dia: t.dia, anos: t.anos, ano: Number(t.dia.slice(0, 4)), fio: [ROSA_ESCURO, ROSA_CLARO], tramas: [], confete: [ROSA, ROSA_ESCURO, ROSA_CLARO, "#ffffff", "#c2185b"] };
  return null;
}

const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Satin bow (Dia das Mães). viewBox -26 -14 52 40, knot at 0,0. */
function LacoDesenho({ cor = ROSA, escuro = ROSA_ESCURO }: { cor?: string; escuro?: string }) {
  return (
    <g>
      <path d="M0 0 C-10 -12 -26 -10 -24 0 C-26 10 -10 12 0 0Z" fill={cor} />
      <path d="M0 0 C10 -12 26 -10 24 0 C26 10 10 12 0 0Z" fill={cor} />
      <path d="M-8 -4 C-14 -6 -18 -4 -18 0 M8 -4 C14 -6 18 -4 18 0" stroke="#ffffff77" strokeWidth={1.4} fill="none" />
      <path d="M0 0 L-8 20 L-4 19 L-2 23Z M0 0 L8 20 L4 19 L2 23Z" fill={escuro} />
      <circle r={4.2} fill={escuro} />
    </g>
  );
}

export function Laco({ className = "", cor, escuro }: { className?: string; cor?: string; escuro?: string }) {
  return (
    <svg viewBox="-26 -14 52 40" aria-hidden className={`overflow-visible ${className}`} preserveAspectRatio="xMidYMid meet">
      <LacoDesenho cor={cor} escuro={escuro} />
    </svg>
  );
}

const CORACAO = "M0 -4 C -3 -10 -13 -8 -12.5 0 C -12 7 -3 11 0 15 C 3 11 12 7 12.5 0 C 13 -8 3 -10 0 -4Z";

/** Two woven hearts leaning on each other (Dia dos Namorados). viewBox -20 -12 40 30. */
function ParDesenho() {
  const id = useId().replace(/:/g, "");
  return (
    <g>
      <defs>
        <Trama id={`${id}a`} a={VERMELHO} b="#9e1b2a" />
        <Trama id={`${id}b`} a={VERMELHO_CLARO} b="#d9707a" />
      </defs>
      <path d={CORACAO} fill={`url(#${id}a)`} stroke="#ffffff66" strokeWidth={0.8} transform="translate(-6 0) rotate(-12)" />
      <path d={CORACAO} fill={`url(#${id}b)`} stroke="#ffffff66" strokeWidth={0.8} transform="translate(7 3) rotate(12)" />
    </g>
  );
}

export function ParDeCoracoes({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-20 -12 40 30" aria-hidden className={`overflow-visible ${className}`} preserveAspectRatio="xMidYMid meet">
      <ParDesenho />
    </svg>
  );
}

/** Nautical pieces (Dia dos Pais). Each drawn around 0,0, about 24-30 units tall. */
function AncoraDesenho({ cor = MARINHO }: { cor?: string }) {
  return (
    <g fill="none" stroke={cor} strokeWidth={2.6} strokeLinecap="round">
      <circle cy={-11} r={3} />
      <path d="M0 -8 V14 M-7 -3 H7 M-12 6 C-11 13 -5 15 0 14 C5 15 11 13 12 6" />
    </g>
  );
}

function BoiaDesenho() {
  return (
    <g>
      <circle r={11} fill="#ffffff" stroke="#d9d0c3" strokeWidth={0.6} />
      <g fill="#d6402f">
        <path d="M0 -11 A11 11 0 0 1 7.8 -7.8 L4.2 -4.2 A6 6 0 0 0 0 -6Z" />
        <path d="M11 0 A11 11 0 0 1 7.8 7.8 L4.2 4.2 A6 6 0 0 0 6 0Z" />
        <path d="M0 11 A11 11 0 0 1 -7.8 7.8 L-4.2 4.2 A6 6 0 0 0 0 6Z" />
        <path d="M-11 0 A11 11 0 0 1 -7.8 -7.8 L-4.2 -4.2 A6 6 0 0 0 -6 0Z" />
      </g>
      <circle r={5.6} fill="none" stroke="#c9b9a2" strokeWidth={0.8} />
    </g>
  );
}

function ArgolaDesenho() {
  return (
    <g>
      <circle r={7} fill="none" stroke="#c49a6c" strokeWidth={3} />
      <circle r={7} fill="none" stroke="#8a6a44" strokeWidth={3} strokeDasharray="2 3" />
    </g>
  );
}

export function Ancora({ className = "", cor }: { className?: string; cor?: string }) {
  return (
    <svg viewBox="-14 -15 28 32" aria-hidden className={`overflow-visible ${className}`}>
      <AncoraDesenho cor={cor} />
    </svg>
  );
}

function Gaivota({ className = "", cor = "#5b6b80" }: { className?: string; cor?: string }) {
  return (
    <svg viewBox="-12 -6 24 10" aria-hidden className={className}>
      <path d="M-10 0 C-6 -5 -2 -4 0 0 C2 -4 6 -5 10 0" fill="none" stroke={cor} strokeWidth={1.8} strokeLinecap="round" />
    </svg>
  );
}

/** Two beach chairs side by side with a heart above (Valentine's final band). */
function DuasCadeiras({ className = "", cor = "#ffd6dc" }: { className?: string; cor?: string }) {
  const cadeira = (x: number) => (
    <g transform={`translate(${x} 0)`} fill="none" stroke={cor} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M0 0 L9 0 L15 24 L6 24Z" fill={`${cor}33`} />
      <path d="M3 8 L12 8 M4.5 14 L13.5 14 M6 20 L14 20" strokeWidth={1} />
      <path d="M6 24 L30 22" />
      <path d="M8 24 L2 36 M28 22 L34 36 M8 24 L32 34" />
    </g>
  );
  return (
    <svg viewBox="-4 -14 84 52" aria-hidden className={`overflow-visible ${className}`}>
      {cadeira(0)}
      {cadeira(40)}
      <path d={CORACAO} fill={VERMELHO} transform="translate(38 -4) scale(0.55)" className="carn-brilha" />
    </svg>
  );
}

/** Confetti colours for the add-to-cart burst while a site-wide look is on, else null. */
export function useCoresConfeteDoTema() {
  return useVisual()?.confete ?? null;
}

/** Years of SentArte while the birthday look is on, else 0. */
export function useAniversario() {
  const t = useTema();
  return t?.id === "aniversario" ? t.anos : 0;
}

const anosTxt = (n: number) => (n === 1 ? "1 ano" : `${n} anos`);
const r1 = (n: number) => Math.round(n * 10) / 10;

function usarCupom() {
  window.dispatchEvent(new CustomEvent(EVENTO_CUPOM, { detail: CODIGO_ANIVERSARIO }));
  navigator.clipboard?.writeText(CODIGO_ANIVERSARIO).catch(() => {});
}

function useLargura() {
  const ref = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.round(el.getBoundingClientRect().width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function Trama({ id, a, b }: { id: string; a: string; b: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill={a} />
      <rect width="3" height="6" fill={b} />
    </pattern>
  );
}

/**
 * Gold stitched thread draped edge to edge across the top of a section with little
 * woven pennants swaying on it (birthday version of `LuzesTitulo`). Parent must be `relative`.
 */
export function VaralAniversario() {
  const v = useVisual();
  return v ? <Varal v={v} /> : null;
}

function Varal({ v }: { v: Visual }) {
  const [ref, w] = useLargura();
  const id = useId().replace(/:/g, "");
  let conteudo: ReactNode = null;
  if (w) {
    const n = Math.max(2, Math.round(w / (w > 700 ? 300 : 180)));
    const passo = w / n,
      y0 = 5,
      flecha = w > 700 ? 20 : 14;
    const yEm = (x: number) => {
      const t = (x % passo) / passo;
      return y0 + 4 * flecha * t * (1 - t);
    };
    let fio = `M0 ${y0}`;
    for (let i = 0; i < n; i++) fio += ` Q${r1(passo * i + passo / 2)} ${y0 + flecha * 2} ${r1(passo * (i + 1))} ${y0}`;
    const espaco = w > 700 ? 30 : 24,
      lado = w > 700 ? 18 : 14;
    const bandeiras: ReactNode[] = [];
    let k = 0;
    for (let x = espaco / 2; x < w; x += espaco, k++) {
      const t = (x % passo) / passo;
      if (t < 0.07 || t > 0.93) continue;
      const y = yEm(x);
      bandeiras.push(
        <g key={k} transform={`translate(${r1(x)} ${r1(y)})`}>
          <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${((k * 0.37) % 3.4).toFixed(2)}s` }}>
            <path d={`M${-lado / 2} 0 L${lado / 2} 0 L0 ${r1(lado * 1.25)} Z`} fill={`url(#${id}-${k % v.tramas.length})`} stroke={v.id === "aniversario" && k % 3 === 2 ? "#d9c9ac" : "none"} strokeWidth={0.6} />
          </g>
        </g>,
      );
    }
    conteudo = (
      <>
        <defs>
          {v.tramas.map(([a, b], i) => (
            <Trama key={i} id={`${id}-${i}`} a={a} b={b} />
          ))}
        </defs>
        {v.id === "pais" ? (
          <>
            <path d={fio} fill="none" stroke={v.fio[0]} strokeWidth={3} />
            <path d={fio} fill="none" stroke={v.fio[1]} strokeWidth={3} strokeDasharray="2 4" />
            {Array.from({ length: Math.floor(w / (w > 700 ? 85 : 64)) }, (_, i) => {
              const x = (i + 0.5) * (w > 700 ? 85 : 64);
              const t = (x % passo) / passo;
              if (t < 0.06 || t > 0.94) return null;
              const peca = i % 3 === 0 ? <BoiaDesenho /> : i % 3 === 1 ? <AncoraDesenho cor={v.laco?.[0]} /> : <ArgolaDesenho />;
              return (
                <g key={i} transform={`translate(${r1(x)} ${r1(yEm(x))})`}>
                  <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${((i * 0.43) % 3.4).toFixed(2)}s` }}>
                    <line y2={6} stroke={v.fio[1]} strokeWidth={1} />
                    <g transform={`translate(0 ${i % 3 === 1 ? 20 : 18}) scale(${w > 700 ? 0.85 : 0.7})`}>{peca}</g>
                  </g>
                </g>
              );
            })}
          </>
        ) : v.id === "namorados" ? (
          <>
            <path d={fio} fill="none" stroke={v.fio[0]} strokeWidth={1.4} />
            <path d={fio} fill="none" stroke={v.fio[1]} strokeWidth={0.8} strokeDasharray="3 3" />
            {Array.from({ length: Math.floor(w / (w > 700 ? 60 : 46)) }, (_, i) => {
              const x = (i + 0.5) * (w > 700 ? 60 : 46);
              const t = (x % passo) / passo;
              if (t < 0.06 || t > 0.94) return null;
              const queda = 6 + (i % 2) * 8;
              return (
                <g key={i} transform={`translate(${r1(x)} ${r1(yEm(x))})`}>
                  <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${((i * 0.43) % 3.4).toFixed(2)}s` }}>
                    <line y2={queda} stroke={v.fio[0]} strokeWidth={0.8} />
                    <g transform={`translate(0 ${queda + 10}) scale(${w > 700 ? 0.8 : 0.65})`}>
                      <ParDesenho />
                    </g>
                  </g>
                </g>
              );
            })}
          </>
        ) : v.id === "maes" ? (
          <>
            <path d={fio} fill="none" stroke={v.fio[0]} strokeWidth={6} strokeLinecap="round" />
            <path d={fio} fill="none" stroke={v.fio[1]} strokeWidth={1.6} transform="translate(0 -1.3)" />
            {Array.from({ length: n + 1 }, (_, i) => (
              <g key={i} transform={`translate(${r1(passo * i)} ${y0 + 2}) scale(${w > 700 ? 0.85 : 0.65})`}>
                <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${(i * 0.7).toFixed(1)}s` }}>
                  <LacoDesenho cor={v.laco?.[0]} escuro={v.laco?.[1]} />
                </g>
              </g>
            ))}
          </>
        ) : (
          <>
            <path d={fio} fill="none" stroke={v.fio[0]} strokeWidth={1.4} />
            <path d={fio} fill="none" stroke={v.fio[1]} strokeWidth={0.8} strokeDasharray="3 3" />
            {v.id === "carnaval" ? <Lantejoulas w={w} passo={passo} yEm={yEm} /> : bandeiras}
          </>
        )}
      </>
    );
  }
  return (
    <svg ref={ref} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-16 w-full overflow-visible md:h-20">
      {conteudo}
    </svg>
  );
}

/** Carnaval: a cord of twinkling sequins along the thread, with a gold sequin drop hanging every ~100px
 * (user 2026-12-15 picked sketch A "Paetê e lantejoula"). */
function Lantejoulas({ w, passo, yEm }: { w: number; passo: number; yEm: (x: number) => number }) {
  const cores = [DOURADO, MAGENTA, TURQUESA, LARANJA];
  const espaco = w > 700 ? 15 : 12;
  const pecas: ReactNode[] = [];
  let k = 0;
  for (let x = espaco / 2; x < w; x += espaco, k++) {
    const t = (x % passo) / passo;
    if (t < 0.03 || t > 0.97) continue;
    const y = yEm(x) + 4;
    const grande = k % 5 === 0;
    pecas.push(
      <circle key={k} className="carn-brilha" style={{ animationDelay: `-${((k * 0.17) % 1.8).toFixed(2)}s` }} cx={r1(x)} cy={r1(y)} r={grande ? 5 : 3.6} fill={grande ? DOURADO : cores[k % 4]} stroke="#ffffff66" strokeWidth={0.7} />,
    );
    if (k % 7 === 3) {
      const queda = 12 + (k % 3) * 5;
      pecas.push(
        <g key={`g${k}`} transform={`translate(${r1(x)} ${r1(y)})`}>
          <line y2={queda} stroke={DOURADO} strokeWidth={0.8} />
          <circle className="carn-brilha" style={{ animationDelay: `-${((k * 0.31) % 1.8).toFixed(2)}s` }} cy={queda + 5} r={5.5} fill={DOURADO} stroke={CREME} strokeWidth={0.6} />
          <circle cx={-1.8} cy={queda + 3.2} r={1.6} fill="#fff8" />
        </g>,
      );
    }
  }
  return <>{pecas}</>;
}

/** Small woven-gold "1" seal (birthday version of the holly / sparkle accents). */
export function SeloMiniAniversario({ className = "" }: { className?: string }) {
  const v = useVisual();
  return v ? <Selo v={v} className={className} /> : null;
}

function Selo({ v, className = "" }: { v: Visual; className?: string }) {
  if (v.id === "maes") return <Laco className={className} />;
  if (v.id === "namorados") return <ParDeCoracoes className={className} />;
  if (v.id === "pais") return <Ancora className={className} />;
  return v.id === "carnaval" ? <SeloMascara className={className} /> : <SeloMini anos={v.anos} className={className} />;
}

/**
 * Costume mask (user 2026-12-15: "uma máscara como se fosse de fantasia"): gold Venetian mask with
 * a sequin edge, purple filigree, a magenta jewel and a plume of magenta / turquoise / gold feathers.
 */
export function MascaraFantasia({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 84 62" aria-hidden className={`overflow-visible ${className}`} preserveAspectRatio="xMidYMid meet">
      <MascaraDesenho />
    </svg>
  );
}

function MascaraDesenho() {
  const id = useId().replace(/:/g, "");
  const corpo = "M8 34 C8 22 22 20 40 28 C58 20 72 22 72 34 C72 49 59 55 48 51 C44 49 41.2 45 40 42.5 C38.8 45 36 49 32 51 C21 55 8 49 8 34Z";
  return (
    <>
      <defs>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#fff1b8" />
          <stop offset="0.45" stopColor={DOURADO} />
          <stop offset="1" stopColor="#9c7419" />
        </linearGradient>
        <radialGradient id={`${id}j`} cx="0.35" cy="0.3">
          <stop offset="0" stopColor="#ffd1e6" />
          <stop offset="0.5" stopColor={MAGENTA} />
          <stop offset="1" stopColor="#7d1645" />
        </radialGradient>
      </defs>
      {/* feathers */}
      <g className="carn-pluma" style={{ transformOrigin: "62px 26px" }}>
        {[
          [MAGENTA, "M62 27 C58 14 62 3 70 -2 C69 8 68 18 64 27Z", "M63 26 C63 16 65 7 69 1"],
          [TURQUESA, "M64 27 C66 14 74 7 82 6 C77 13 72 21 66 28Z", "M65 27 C69 19 74 13 80 8"],
          [DOURADO, "M60 27 C52 17 51 7 55 0 C58 9 60 18 62 27Z", "M61 26 C57 18 55 10 56 3"],
        ].map(([cor, p, nervura], i) => (
          <g key={i}>
            <path d={p} fill={cor} stroke="#00000022" strokeWidth={0.5} />
            <path d={nervura} fill="none" stroke="#ffffff99" strokeWidth={0.7} />
          </g>
        ))}
      </g>
      {/* ribbons */}
      <path d="M9 33 C3 34 0 40 2 46 C4 41 6 38 10 37Z" fill={MAGENTA} />
      <path d="M71 33 C77 34 80 40 78 46 C76 41 74 38 70 37Z" fill={MAGENTA} />
      {/* body */}
      <path d={corpo} fill={`url(#${id}o)`} stroke="#7a5a12" strokeWidth={0.8} />
      {/* filigree */}
      <path d="M14 40 C18 44 23 45 27 43 M66 40 C62 44 57 45 53 43 M20 27 C24 26 28 27 31 29 M60 27 C56 26 52 27 49 29" fill="none" stroke={ROXO} strokeWidth={0.9} strokeLinecap="round" opacity={0.75} />
      {/* eyes */}
      <path d="M17 35 C20 30 30 29 34 34 C30 38 21 39 17 35Z" fill={ROXO} stroke="#7a5a12" strokeWidth={0.6} />
      <path d="M63 35 C60 30 50 29 46 34 C50 38 59 39 63 35Z" fill={ROXO} stroke="#7a5a12" strokeWidth={0.6} />
      {/* sequin edge */}
      <path d={corpo} fill="none" stroke={CREME} strokeWidth={2.4} strokeLinecap="round" strokeDasharray="0 4.2" className="carn-brilha" />
      {/* jewel */}
      <path d="M40 22 L44 27 L40 32 L36 27Z" fill={`url(#${id}j)`} stroke={CREME} strokeWidth={0.6} />
      <circle cx="26" cy="44" r="1.4" fill={TURQUESA} />
      <circle cx="54" cy="44" r="1.4" fill={TURQUESA} />
    </>
  );
}

/** Costume mask hanging off the header logo during Carnaval (where the birthday puts "1 ano"). */
export function MascaraNoLogo() {
  const v = useVisual();
  if (v?.id === "pais")
    return (
      <span aria-hidden className="carn-logo pointer-events-none absolute -bottom-2.5 -right-3 block w-5">
        <Ancora className="w-full drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]" />
      </span>
    );
  if (v?.id === "namorados")
    return (
      <span aria-hidden className="tema-bate pointer-events-none absolute -bottom-2.5 -right-3.5 block w-7">
        <ParDeCoracoes className="w-full drop-shadow-[0_1px_1px_rgba(92,15,29,0.3)]" />
      </span>
    );
  if (v?.id === "maes")
    return (
      <span aria-hidden className="carn-logo pointer-events-none absolute -left-3.5 -top-3 block w-8">
        <Laco className="w-full drop-shadow-[0_1px_1px_rgba(120,20,60,0.3)]" />
      </span>
    );
  if (v?.id !== "carnaval") return null;
  return (
    <span aria-hidden className="carn-logo pointer-events-none absolute -left-3.5 -top-3.5 block w-11">
      <MascaraFantasia className="w-full drop-shadow-[0_2px_2px_rgba(42,17,64,0.3)]" />
    </span>
  );
}

/** The costume mask on a purple sequin disc (Carnaval version of the "1" seal). */
function SeloMascara({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={`overflow-visible ${className}`} preserveAspectRatio="xMidYMid meet">
      <circle cx="20" cy="20" r="18.5" fill={ROXO} />
      <circle cx="20" cy="20" r="16.4" fill="none" stroke={DOURADO} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="0 3.4" className="carn-brilha" />
      <svg x="3" y="7" width="34" height="26" viewBox="0 0 84 62" overflow="visible">
        <MascaraDesenho />
      </svg>
    </svg>
  );
}

function SeloMini({ anos, className = "" }: { anos: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={`overflow-visible ${className}`} preserveAspectRatio="xMidYMid meet">
      <defs>
        <Trama id={id} a={OURO} b={COURO} />
      </defs>
      <circle cx="20" cy="20" r="18.5" fill={ESPRESSO} />
      <circle cx="20" cy="20" r="16" fill="none" stroke={OURO} strokeWidth="0.9" strokeDasharray="2 1.6" />
      <text x="20" y="27.5" textAnchor="middle" fontFamily="var(--font-display), serif" fontWeight="700" fontSize={anos > 9 ? 15 : 22} fill={`url(#${id})`} stroke={OURO_CLARO} strokeWidth="0.5">
        {anos}
      </text>
    </svg>
  );
}

/** Middle of the material block's divider: the seal on the birthday, else `senao`. */
export function MeioDoDivisorAniversario({ senao }: { senao: ReactNode }) {
  const v = useVisual();
  return v ? <Selo v={v} className="h-7 w-7" /> : <>{senao}</>;
}

/** Gold / terracotta confetti drifting down behind a section. Parent must be `relative`. */
/** Small woven balloons rising slowly and swaying on a gold thread (user 2026-12-15 picked option B
 * of the animation sketches, "pode ser menores"). Replaces the falling confetti; the name is kept
 * so every spot that used it (Escolha a sua cadeira, inner page headers, final band) switches at once.
 * Each balloon rides a column as tall as the section (top:100%, translateY -100%→) so it crosses any height. */
export function ConfeteAniversario({ v: proprio }: { v?: Visual } = {}) {
  const id = useId().replace(/:/g, "");
  const doTema = useVisual();
  const v = proprio ?? doTema;
  if (!v) return null;
  if (v.id === "pais")
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 6 }, (_, k) => (
          <span
            key={k}
            className="pais-gaivota"
            style={{ top: `${12 + ((k * 13) % 62)}%`, animationDuration: `${20 + (k % 3) * 6}s`, animationDelay: `-${((k * 4.3) % 22).toFixed(1)}s` }}
          >
            <Gaivota cor={v.laco?.[1] ?? "#5b6b80"} className={`pais-asa ${k % 2 ? "w-6" : "w-8"}`} />
          </span>
        ))}
      </div>
    );
  if (v.id === "namorados")
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 9 }, (_, k) => (
          <span
            key={k}
            className="aniv-balao-sobe"
            style={{ left: `${(k * 10.9 + 4) % 94}%`, animationDuration: `${15 + (k % 4) * 3}s`, animationDelay: `-${((k * 2.1) % 18).toFixed(1)}s` }}
          >
            <ParDeCoracoes className={`aniv-balao ${k % 3 === 0 ? "w-9" : k % 3 === 1 ? "w-7" : "w-6"}`} />
          </span>
        ))}
      </div>
    );
  if (v.id === "maes")
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 16 }, (_, k) => {
          const t = 12 + (k % 3) * 4;
          return (
            <span
              key={k}
              className="maes-petala"
              style={{ left: `${(k * 6.3 + 2) % 98}%`, animationDuration: `${10 + (k % 4) * 3}s`, animationDelay: `-${((k * 1.3) % 12).toFixed(1)}s` }}
            >
              <svg viewBox="-10 -10 20 20" width={t} height={t}>
                <path d="M0 -9 C7 -7 9 2 0 9 C-9 2 -7 -7 0 -9Z" fill={v.confete[k % 4]} opacity={0.9} />
              </svg>
            </span>
          );
        })}
      </div>
    );
  if (v.id === "carnaval")
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 18 }, (_, k) => (
          <span
            key={k}
            className="carn-lant"
            style={{
              left: `${(k * 5.9 + 2) % 100}%`,
              width: 7 + (k % 3) * 3,
              height: 7 + (k % 3) * 3,
              animationDelay: `-${((k * 1.1) % 10).toFixed(1)}s`,
              animationDuration: `${8 + (k % 4) * 2}s`,
              background: v.confete[k % v.confete.length],
            }}
          />
        ))}
      </div>
    );
  const cores = [OURO, TERRACOTA, OURO_CLARO, COURO, AREIA];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 10 }, (_, k) => {
        const cor = cores[k % cores.length];
        const w = 14 + (k % 3) * 4;
        return (
          <span
            key={k}
            className="aniv-balao-sobe"
            style={{ left: `${(k * 9.7 + 4) % 96}%`, animationDuration: `${16 + (k % 4) * 3}s`, animationDelay: `-${((k * 2.3) % 20).toFixed(1)}s` }}
          >
            <svg viewBox="0 0 40 90" width={w} height={w * 2.25} className="aniv-balao" style={{ animationDelay: `-${k % 3}s` }}>
              <defs>
                <pattern id={`${id}t${k}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="6" height="6" fill={cor} />
                  <path d="M0 0H6M0 3H6" stroke="#0002" strokeWidth="1.2" />
                  <path d="M0 0V6" stroke="#fff3" strokeWidth="1" />
                </pattern>
              </defs>
              <path d="M20 2C34 2 39 14 38 24C37 36 27 46 20 48C13 46 3 36 2 24C1 14 6 2 20 2Z" fill={`url(#${id}t${k})`} />
              <ellipse cx="13" cy="15" rx="4" ry="7" fill="#fff4" transform="rotate(20 13 15)" />
              <path d="M17 50h6l-3-3z" fill={cor} />
              <path d="M20 50C14 60 26 70 18 88" fill="none" stroke={OURO} strokeWidth="1.4" />
            </svg>
          </span>
        );
      })}
    </div>
  );
}

export function SubtituloEscolhaAniversario() {
  const v = useVisual();
  if (!v) return null;
  if (v.id === "pais")
    return (
      <p className="mt-1 flex items-center gap-2 font-serif text-base italic text-[#1f3a5f]">
        <Ancora className="h-5 w-5 shrink-0" />
        Para o seu porto seguro descansar na areia
      </p>
    );
  if (v.id === "namorados")
    return (
      <p className="mt-1 flex items-center gap-2 font-serif text-base italic text-[#b0202f]">
        <ParDeCoracoes className="h-5 w-7 shrink-0" />
        Uma para você, outra para quem você ama
      </p>
    );
  if (v.id === "maes")
    return (
      <p className="mt-1 flex items-center gap-2 font-serif text-base italic text-[#a8325e]">
        <Laco className="h-5 w-6 shrink-0" />
        Uma cadeira de presente para a sua mãe
      </p>
    );
  if (v.id === "carnaval")
    return (
      <p className="mt-1 flex items-center gap-2 font-serif text-base italic text-[#7a2a8c]">
        <SeloMascara className="h-5 w-5 shrink-0" />
        Leve, dobra e vai no ombro do bloco até a areia
      </p>
    );
  const anos = v.anos;
  return (
    <p className="mt-1 flex items-center gap-2 font-serif text-base italic text-[#8a5636]">
      <SeloMini anos={anos} className="h-5 w-5 shrink-0" />
      Uma cadeira para comemorar {anosTxt(anos)} de SentArte
    </p>
  );
}

/** A small leather "1 ano" tag swinging from a collection card (birthday version of the hanging ornaments). */
export function EnfeiteAniversarioCartao({ i }: { i: number }) {
  const v = useVisual();
  if (!v) return null;
  const carnaval = v.id === "carnaval";
  const fio = 14 + (i % 2) * 12;
  if (v.id === "pais") {
    const c = 10 + (i % 2) * 10;
    return (
      <svg aria-hidden viewBox={`-32 0 64 ${c + 62}`} className="pointer-events-none absolute -top-1 right-3 z-10 w-14 sm:right-4 sm:w-16">
        <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${(i * 0.9).toFixed(1)}s` }}>
          <line y2={c} stroke="#8a6a44" strokeWidth={1.6} />
          <g transform={`translate(0 ${c + 15}) scale(1.35)`}>
            <BoiaDesenho />
          </g>
          <rect x={-29} y={c + 33} width={58} height={25} rx={3} fill="#fbf7ef" fillOpacity={0.92} />
          <text y={c + 43} textAnchor="middle" fontFamily="var(--font-display), serif" fontStyle="italic" fontSize={8} fill={MARINHO}>
            Pai, meu
          </text>
          <text y={c + 53} textAnchor="middle" fontFamily="var(--font-display), serif" fontStyle="italic" fontWeight={700} fontSize={8.5} fill={MARINHO}>
            porto seguro
          </text>
        </g>
      </svg>
    );
  }
  if (v.id === "namorados") {
    const c = 8 + (i % 2) * 10;
    return (
      <svg aria-hidden viewBox={`-28 0 56 ${c + 52}`} className="pointer-events-none absolute -top-1 right-3 z-10 w-12 sm:right-4 sm:w-14">
        <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${(i * 0.9).toFixed(1)}s` }}>
          <line y2={c} stroke={COURO} strokeWidth={1} />
          <g transform={`translate(0 ${c + 16}) scale(1.25)`}>
            <ParDesenho />
          </g>
          <g transform={`translate(0 ${c + 34})`}>
            <rect x={-22} y={0} width={44} height={14} rx={7} fill="#c0233a" />
            <text y={10} textAnchor="middle" fontFamily="var(--font-body), sans-serif" fontWeight={700} fontSize={7.5} fill="#fff">
              Leve o par
            </text>
          </g>
        </g>
      </svg>
    );
  }
  if (v.id === "maes") {
    const c = 6 + (i % 2) * 8;
    return (
      <svg aria-hidden viewBox={`-29 0 58 ${c + 72}`} className="pointer-events-none absolute -top-1 right-3 z-10 w-12 sm:right-4 sm:w-14">
        <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${(i * 0.9).toFixed(1)}s` }}>
          <line y2={c} stroke={ROSA_ESCURO} strokeWidth={1} />
          <g transform={`translate(0 ${c})`}>
            <path d="M-20 10 L-12 0 H20 V34 H-12 L-20 24Z" fill="#fbe3ea" stroke="#c2456b" />
            <circle cx={-13} cy={17} r={2.4} fill="#fff" stroke="#c2456b" />
            <text x={5} y={15} textAnchor="middle" fontFamily="var(--font-display), serif" fontStyle="italic" fontSize={8} fill={ROSA_ESCURO}>
              Para a
            </text>
            <text x={5} y={27} textAnchor="middle" fontFamily="var(--font-display), serif" fontStyle="italic" fontWeight={700} fontSize={10} fill={ROSA_ESCURO}>
              mãe
            </text>
          </g>
          <g transform={`translate(0 ${c + 50}) scale(0.55)`}>
            <LacoDesenho />
          </g>
        </g>
      </svg>
    );
  }
  if (carnaval)
    return (
      <div aria-hidden className="pointer-events-none absolute -top-2 right-2 z-10 w-12 sm:right-3 sm:w-14">
        <div className="natal-pend" style={{ transformOrigin: "50% 0", animationDelay: `-${(i * 0.9).toFixed(1)}s` }}>
          <div className="mx-auto w-px bg-[#e6b84a]" style={{ height: 4 + (i % 2) * 6 }} />
          <MascaraFantasia className="-mt-1 w-full drop-shadow-[0_3px_3px_rgba(42,17,64,0.35)]" />
        </div>
      </div>
    );
  return (
    <svg
      aria-hidden
      viewBox={`-20 0 40 ${fio + 22}`}
      className={`pointer-events-none absolute -top-1 z-10 w-10 sm:w-14 ${i % 2 ? "left-3 sm:left-5" : "right-3 sm:right-5"}`}
    >
      <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${(i * 0.9).toFixed(1)}s` }}>
        <line x1={0} y1={0} x2={0} y2={fio} stroke={carnaval ? DOURADO : OURO} strokeWidth={0.9} />
        <g transform={`translate(0 ${fio})`}>
          <rect x={-17} y={0} width={34} height={18} rx={3} fill={carnaval ? ROXO : COURO} />
          <rect x={-15} y={2} width={30} height={14} rx={2} fill="none" stroke={carnaval ? DOURADO : "#f4e3c3"} strokeWidth={0.6} strokeDasharray="1.6 1.3" />
          <text x={0} y={12.4} textAnchor="middle" fontFamily="var(--font-body), sans-serif" fontWeight="700" fontSize={carnaval ? 6.4 : 8} fill={carnaval ? DOURADO : "#f4e3c3"}>
            {carnaval ? "Carnaval" : anosTxt(v.anos)}
          </text>
        </g>
      </g>
    </svg>
  );
}

/** "R$ 382,41 com o cupom ANIVERSARIO15" under a chair price. */
export function PrecoAniversario({ preco, className = "" }: { preco: number; className?: string }) {
  if (!useAniversario()) return null;
  const valor = Math.round(preco * (1 - PERCENTUAL_ANIVERSARIO / 100) * 100) / 100;
  return (
    <span className={`block text-xs font-semibold leading-snug text-[#8a5636] ${className}`}>
      {formatBRL(valor)} no aniversário <span className="font-normal text-ink-soft">com o cupom</span>{" "}
      <span className="whitespace-nowrap text-ink">{CODIGO_ANIVERSARIO}</span>
    </span>
  );
}

/** Coupon tag under the "Novidades" title (birthday version of `EtiquetaCupomNatal`). */
export function EtiquetaCupomAniversario() {
  const v = useVisual();
  const [copiado, setCopiado] = useState(false);
  if (!v) return null;
  if (v.id === "pais")
    return (
      <div className="relative mt-4 inline-flex max-w-full items-center gap-3 border border-[#1f3a5f]/30 bg-[#eef3f8] py-2.5 pl-3 pr-4 text-sm text-ink shadow-[3px_3px_0_0_rgba(31,58,95,0.2)]">
        <Ancora className="h-8 w-8 shrink-0" />
        <span className="min-w-0">
          <em className="block font-serif text-lg italic leading-tight text-[#1f3a5f]">Dia dos Pais, {ddmm(v.dia)}</em>
          <span className="text-ink-soft">Pai, meu porto seguro: a cadeira com o nome dele trançado à mão</span>
        </span>
      </div>
    );
  if (v.id === "namorados")
    return (
      <div className="relative mt-4 inline-flex max-w-full items-center gap-3 border border-[#c0233a]/30 bg-[#fdf0f1] py-2.5 pl-3 pr-4 text-sm text-ink shadow-[3px_3px_0_0_rgba(214,40,57,0.2)]">
        <ParDeCoracoes className="h-8 w-11 shrink-0" />
        <span className="min-w-0">
          <em className="block font-serif text-lg italic leading-tight text-[#b0202f]">Dia dos Namorados, {ddmm(v.dia)}</em>
          <span className="text-ink-soft">Leve o par: uma para você, outra para quem você ama</span>
        </span>
      </div>
    );
  if (v.id === "maes")
    return (
      <div className="relative mt-4 inline-flex max-w-full items-center gap-3 border border-[#a8325e]/30 bg-[#fdf0f4] py-2.5 pl-3 pr-4 text-sm text-ink shadow-[3px_3px_0_0_rgba(214,51,108,0.22)]">
        <Laco className="h-8 w-10 shrink-0" />
        <span className="min-w-0">
          <em className="block font-serif text-lg italic leading-tight text-[#a8325e]">Dia das Mães, {ddmm(v.dia)}</em>
          <span className="text-ink-soft">A cadeira com o nome dela trançado à mão</span>
        </span>
      </div>
    );
  if (v.id === "carnaval")
    return (
      <div className="relative mt-4 inline-flex max-w-full items-center gap-3 border border-[#2a1140]/30 bg-[#f7f0fb] py-2.5 pl-3 pr-4 text-sm text-ink shadow-[3px_3px_0_0_rgba(214,51,127,0.25)]">
        <SeloMascara className="h-8 w-8 shrink-0" />
        <span className="min-w-0">
          <em className="block font-serif text-lg italic leading-tight text-[#7a2a8c]">Carnaval {v.ano}</em>
          <span className="text-ink-soft">Cadeira leve, que dobra e vai no ombro até a praia</span>
        </span>
      </div>
    );
  const anos = v.anos;
  return (
    <div className="relative mt-4 inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-2 border border-[#8a5636]/35 bg-[#fbf3e6] py-2.5 pl-3 pr-3 text-sm text-ink shadow-[3px_3px_0_0_rgba(201,151,63,0.25)]">
      <SeloMini anos={anos} className="h-8 w-8 shrink-0" />
      <span className="min-w-0">
        <em className="block font-serif text-lg italic leading-tight text-[#8a5636]">{anosTxt(anos)} de SentArte</em>
        <span className="text-ink-soft">{PERCENTUAL_ANIVERSARIO}% em qualquer cadeira com o cupom</span>
      </span>
      <span className="inline-flex items-center gap-1.5 border border-dashed border-[#8a5636] py-1 pl-2 pr-1 font-semibold tracking-wide text-[#8a5636]">
        {CODIGO_ANIVERSARIO}
        <button
          type="button"
          data-rastro="Aniversário: usar cupom (Novidades)"
          onClick={() => {
            usarCupom();
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2500);
          }}
          className="min-w-24 bg-[#8a5636] px-2 py-1 text-xs tracking-normal text-[#fbf3e6] hover:bg-[#6b4126]"
        >
          {copiado ? "No carrinho!" : "Usar o cupom"}
        </button>
      </span>
    </div>
  );
}

/** One line at the top of the cart. */
export function AniversarioNoCarrinho() {
  const v = useVisual();
  if (!v) return null;
  if (v.id === "pais")
    return (
      <p className="flex items-center gap-2 border-b border-line bg-[#eef3f8] px-6 py-2 text-xs text-ink-soft">
        <Ancora className="h-5 w-5 shrink-0" />
        <span>Dia dos Pais, {ddmm(v.dia)}: escolha &quot;Personalizado&quot; e o nome dele vai trançado na cadeira.</span>
      </p>
    );
  if (v.id === "namorados")
    return (
      <p className="flex items-center gap-2 border-b border-line bg-[#fdf0f1] px-6 py-2 text-xs text-ink-soft">
        <ParDeCoracoes className="h-5 w-7 shrink-0" />
        <span>Dia dos Namorados, {ddmm(v.dia)}: leve o par, cada uma com um nome trançado.</span>
      </p>
    );
  if (v.id === "maes")
    return (
      <p className="flex items-center gap-2 border-b border-line bg-[#fdf0f4] px-6 py-2 text-xs text-ink-soft">
        <Laco className="h-5 w-6 shrink-0" />
        <span>Dia das Mães, {ddmm(v.dia)}: escolha &quot;Personalizado&quot; e o nome dela vai trançado na cadeira.</span>
      </p>
    );
  if (v.id === "carnaval")
    return (
      <p className="flex items-center gap-2 border-b border-line bg-[#f7f0fb] px-6 py-2 text-xs text-ink-soft">
        <SeloMascara className="h-5 w-5 shrink-0" />
        <span>Carnaval {v.ano}: cadeira leve, que dobra e vai no ombro do bloco até a areia.</span>
      </p>
    );
  const anos = v.anos;
  return (
    <p className="flex items-center gap-2 border-b border-line bg-[#fbf3e6] px-6 py-2 text-xs text-ink-soft">
      <SeloMini anos={anos} className="h-5 w-5 shrink-0" />
      <span>
        {anosTxt(anos)} de SentArte: {PERCENTUAL_ANIVERSARIO}% com o cupom{" "}
        <button type="button" onClick={usarCupom} className="font-semibold text-[#8a5636] underline underline-offset-2">
          {CODIGO_ANIVERSARIO}
        </button>
      </span>
    </p>
  );
}

/** Inner page headers: the pennant thread along the top + a little confetti. */
export function AniversarioNoCabecalho() {
  const v = useVisual();
  if (!v) return null;
  return (
    <>
      <Varal v={v} />
      <ConfeteAniversario />
      <div aria-hidden className="h-8 md:h-10" />
    </>
  );
}

/** "Obrigado por 1 ano" band at the end of every page (birthday version of the Christmas / New Year final bands). */
export function FinalDeAniversario() {
  const v = useVisual();
  const caminho = usePathname();
  if (!v || caminho?.startsWith("/admin")) return null;
  if (v.id === "pais")
    return (
      <section aria-label="Dia dos Pais" className="pais-mar relative overflow-hidden text-white">
        <Varal v={{ ...v, laco: ["#e8c77a", "#ffffff"] }} />
        <ConfeteAniversario v={{ ...v, laco: ["#e8c77a", "#ffffff"] }} />
        <svg aria-hidden viewBox="0 0 400 30" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-8 w-full">
          <path className="pais-onda" d="M0 14 Q25 4 50 14 T100 14 T150 14 T200 14 T250 14 T300 14 T350 14 T400 14 T450 14 T500 14 V30 H0Z" fill="#ffffff14" />
        </svg>
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-5 px-6 pb-12 pt-24 text-center md:flex-row md:justify-between md:pb-14 md:pt-28 md:text-left">
          <div className="flex items-center gap-5">
            <Ancora cor="#e8c77a" className="carn-logo hidden h-20 w-16 shrink-0 md:block" />
            <div>
              <h2 className="font-serif text-3xl font-medium tracking-tight md:text-4xl">
                Pai, meu <em className="text-[#e8c77a]">porto seguro</em>
              </h2>
              <p className="mt-2 max-w-[50ch] text-sm text-[#dbe4ef] md:text-base">
                Uma cadeira trançada à mão, com o nome dele, para ancorar na areia e descansar.
              </p>
            </div>
          </div>
          {caminho === "/categoria/cadeiras" ? null : (
            <Link href="/categoria/cadeiras" className="bg-white px-5 py-2.5 text-sm font-semibold text-[#1f3a5f] hover:bg-[#eef3f8]">
              Ver as cadeiras
            </Link>
          )}
        </div>
      </section>
    );
  if (v.id === "namorados")
    return (
      <section aria-label="Dia dos Namorados" className="relative overflow-hidden bg-[#6e1423] text-white">
        <Varal v={{ ...v, fio: [OURO, OURO_CLARO] }} />
        <ConfeteAniversario />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-5 px-6 pb-10 pt-24 text-center md:flex-row md:justify-between md:pb-12 md:pt-28 md:text-left">
          <div className="flex items-center gap-5">
            <DuasCadeiras className="hidden h-20 w-32 shrink-0 md:block" />
            <div>
              <h2 className="font-serif text-3xl font-medium tracking-tight md:text-4xl">
                Uma para você, <em className="text-[#ffb3bd]">outra para mim</em>
              </h2>
              <p className="mt-2 max-w-[50ch] text-sm text-[#ffdfe3] md:text-base">
                Duas cadeiras trançadas à mão, com os nomes de vocês, para o pôr do sol a dois.
              </p>
            </div>
          </div>
          {caminho === "/categoria/cadeiras" ? null : (
            <Link href="/categoria/cadeiras" className="bg-[#ffb3bd] px-5 py-2.5 text-sm font-semibold text-[#6e1423] hover:bg-[#ffc6ce]">
              Ver as cadeiras
            </Link>
          )}
        </div>
      </section>
    );
  if (v.id === "maes")
    return (
      <section aria-label="Dia das Mães" className="maes-cetim relative overflow-hidden text-white">
        <Varal v={{ ...v, fio: ["#fff3f6", "#ffd1df"], laco: ["#ffffff", "#f7a8c0"] }} />
        <ConfeteAniversario />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-5 px-6 pb-10 pt-20 text-center md:flex-row md:justify-between md:pb-12 md:pt-24 md:text-left">
          <div className="flex items-center gap-4">
            <Laco cor="#ffffff" escuro="#ffd1df" className="carn-logo hidden h-16 w-20 shrink-0 md:block" />
            <div>
              <h2 className="font-serif text-3xl font-medium tracking-tight md:text-4xl">
                Feliz Dia das <em className="text-[#ffe1ea]">Mães</em>
              </h2>
              <p className="mt-2 max-w-[50ch] text-sm text-[#ffe6ee] md:text-base">
                Uma cadeira trançada à mão, com o nome dela, para ela descansar na praia do jeito que merece.
              </p>
            </div>
          </div>
          {caminho === "/categoria/cadeiras" ? null : (
            <Link href="/categoria/cadeiras" className="bg-white px-5 py-2.5 text-sm font-semibold text-[#a8325e] hover:bg-[#fff3f6]">
              Ver as cadeiras
            </Link>
          )}
        </div>
      </section>
    );
  if (v.id === "carnaval")
    return (
      <section aria-label={`Carnaval ${v.ano}`} className="carn-paete relative overflow-hidden text-[#fff3c4]">
        <Varal v={v} />
        <ConfeteAniversario />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-5 px-6 pb-10 pt-20 text-center md:flex-row md:justify-between md:pb-12 md:pt-24 md:text-left">
          <div className="flex items-center gap-4">
            <MascaraFantasia className="hidden h-24 w-32 shrink-0 md:block" />
            <div>
              <h2 className="font-serif text-3xl font-medium tracking-tight md:text-4xl">
                Bom <em className="text-[#e6b84a]">Carnaval!</em>
              </h2>
              <p className="mt-2 max-w-[48ch] text-sm text-[#fff3c4]/80 md:text-base">
                Do bloco para a areia: uma cadeira leve, que dobra e vai no ombro. Trançada à mão para você curtir a folia sentado.
              </p>
            </div>
          </div>
          {caminho === "/categoria/cadeiras" ? null : (
            <Link href="/categoria/cadeiras" className="bg-[#e6b84a] px-5 py-2.5 text-sm font-semibold text-[#2a1140] hover:bg-[#f0c95f]">
              Ver as cadeiras
            </Link>
          )}
        </div>
      </section>
    );
  const anos = v.anos;
  return (
    <section aria-label={`${anosTxt(anos)} de SentArte`} className="relative overflow-hidden bg-[#241c14] text-[#f4ead8]">
      <Varal v={v} />
      <ConfeteAniversario />
      <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-5 px-6 pb-10 pt-20 text-center md:flex-row md:justify-between md:pb-12 md:pt-24 md:text-left">
        <div className="flex items-center gap-4">
          <SeloMini anos={anos} className="hidden h-16 w-16 shrink-0 md:block" />
          <div>
            <h2 className="font-serif text-3xl font-medium tracking-tight md:text-4xl">
              Obrigado por <em className="text-[#e8c77a]">{anosTxt(anos)}</em>
            </h2>
            <p className="mt-2 max-w-[48ch] text-sm text-[#f4ead8]/80 md:text-base">
              Cada cadeira trançada até aqui foi para alguém como você. O presente é seu: {PERCENTUAL_ANIVERSARIO}% em qualquer cadeira até 31/10.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={usarCupom} data-rastro="Aniversário: usar cupom (final)" className="border border-dashed border-[#e8c77a] px-4 py-2 font-mono text-sm font-semibold tracking-[0.12em] text-[#e8c77a] hover:bg-[#e8c77a]/10">
            {CODIGO_ANIVERSARIO}
          </button>
          {caminho === "/categoria/cadeiras" ? null : (
            <Link href="/categoria/cadeiras" className="bg-[#e8c77a] px-5 py-2.5 text-sm font-semibold text-[#241c14] hover:bg-[#f0d48f]">
              Ver as cadeiras
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

