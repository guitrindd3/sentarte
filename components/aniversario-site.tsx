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
  return useAniversario() ? <Varal /> : null;
}

function Varal() {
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
            <path d={`M${-lado / 2} 0 L${lado / 2} 0 L0 ${r1(lado * 1.25)} Z`} fill={`url(#${id}-${k % 3})`} stroke={k % 3 === 2 ? "#d9c9ac" : "none"} strokeWidth={0.6} />
          </g>
        </g>,
      );
    }
    conteudo = (
      <>
        <defs>
          <Trama id={`${id}-0`} a={OURO} b="#a87a2a" />
          <Trama id={`${id}-1`} a={TERRACOTA} b="#96491f" />
          <Trama id={`${id}-2`} a={AREIA} b="#e3d3b4" />
        </defs>
        <path d={fio} fill="none" stroke={COURO} strokeWidth={1.4} />
        <path d={fio} fill="none" stroke={OURO_CLARO} strokeWidth={0.8} strokeDasharray="3 3" />
        {bandeiras}
      </>
    );
  }
  return (
    <svg ref={ref} aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-16 w-full overflow-visible md:h-20">
      {conteudo}
    </svg>
  );
}

/** Small woven-gold "1" seal (birthday version of the holly / sparkle accents). */
export function SeloMiniAniversario({ className = "" }: { className?: string }) {
  const anos = useAniversario();
  return anos ? <SeloMini anos={anos} className={className} /> : null;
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
  const anos = useAniversario();
  return anos ? <SeloMini anos={anos} className="h-7 w-7" /> : <>{senao}</>;
}

const CONFETE = [OURO, OURO_CLARO, TERRACOTA, AREIA, COURO];

/** Gold / terracotta confetti drifting down behind a section. Parent must be `relative`. */
/** Small woven balloons rising slowly and swaying on a gold thread (user 2026-12-15 picked option B
 * of the animation sketches, "pode ser menores"). Replaces the falling confetti; the name is kept
 * so every spot that used it (Escolha a sua cadeira, inner page headers, final band) switches at once.
 * Each balloon rides a column as tall as the section (top:100%, translateY -100%→) so it crosses any height. */
export function ConfeteAniversario() {
  const id = useId().replace(/:/g, "");
  if (!useAniversario()) return null;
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
  const anos = useAniversario();
  if (!anos) return null;
  return (
    <p className="mt-1 flex items-center gap-2 font-serif text-base italic text-[#8a5636]">
      <SeloMini anos={anos} className="h-5 w-5 shrink-0" />
      Uma cadeira para comemorar {anosTxt(anos)} de SentArte
    </p>
  );
}

/** A small leather "1 ano" tag swinging from a collection card (birthday version of the hanging ornaments). */
export function EnfeiteAniversarioCartao({ i }: { i: number }) {
  const anos = useAniversario();
  if (!anos) return null;
  const fio = 14 + (i % 2) * 12;
  return (
    <svg
      aria-hidden
      viewBox={`-20 0 40 ${fio + 22}`}
      className={`pointer-events-none absolute -top-1 z-10 w-10 sm:w-14 ${i % 2 ? "left-3 sm:left-5" : "right-3 sm:right-5"}`}
    >
      <g className="natal-pend" style={{ transformOrigin: "0 0", animationDelay: `-${(i * 0.9).toFixed(1)}s` }}>
        <line x1={0} y1={0} x2={0} y2={fio} stroke={OURO} strokeWidth={0.9} />
        <g transform={`translate(0 ${fio})`}>
          <rect x={-17} y={0} width={34} height={18} rx={3} fill={COURO} />
          <rect x={-15} y={2} width={30} height={14} rx={2} fill="none" stroke="#f4e3c3" strokeWidth={0.6} strokeDasharray="1.6 1.3" />
          <text x={0} y={12.4} textAnchor="middle" fontFamily="var(--font-body), sans-serif" fontWeight="700" fontSize="8" fill="#f4e3c3">
            {anosTxt(anos)}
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
  const anos = useAniversario();
  const [copiado, setCopiado] = useState(false);
  if (!anos) return null;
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
  const anos = useAniversario();
  if (!anos) return null;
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
  const anos = useAniversario();
  if (!anos) return null;
  return (
    <>
      <Varal />
      <ConfeteAniversario />
      <div aria-hidden className="h-8 md:h-10" />
    </>
  );
}

/** "Obrigado por 1 ano" band at the end of every page (birthday version of the Christmas / New Year final bands). */
export function FinalDeAniversario() {
  const anos = useAniversario();
  const caminho = usePathname();
  if (!anos || caminho?.startsWith("/admin")) return null;
  return (
    <section aria-label={`${anosTxt(anos)} de SentArte`} className="relative overflow-hidden bg-[#241c14] text-[#f4ead8]">
      <Varal />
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

export const CORES_CONFETE_ANIVERSARIO = CONFETE;
