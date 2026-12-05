"use client";

import { useEffect } from "react";

// Pauses every looping CSS animation whose drawing is off screen (user 2026-12-05: "o site
// ficou lento"). The Christmas/New Year pieces have hundreds of twinkling bulbs, swinging
// ornaments and shining ribbons; even scrolled away, each one made the browser recompute
// style and repaint 60 times a second (homepage at 90%+ CPU while idle). Here every element
// with an infinite CSS animation is watched — SVG parts through their <svg> — and gets
// `data-parado` while it's out of view; globals.css pauses `[data-parado]` and its children.
// New pieces (drawn after a resize, a route change, the cart…) are picked up by a debounced
// MutationObserver. Mounted once in the root layout; does nothing without IntersectionObserver.
export function PausaForaDaTela() {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || typeof document.getAnimations !== "function") return;
    const vigiados = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) e.target.toggleAttribute("data-parado", !e.isIntersecting);
      },
      { rootMargin: "150px 0px" },
    );
    const varrer = () => {
      for (const a of document.getAnimations()) {
        const efeito = a.effect;
        if (!(efeito instanceof KeyframeEffect) || !efeito.target) continue;
        if (efeito.getTiming().iterations !== Infinity) continue; // drops, confetti… finish by themselves
        const alvo = efeito.target;
        const caixa = alvo.closest("svg") ?? alvo;
        if (vigiados.has(caixa)) continue;
        vigiados.add(caixa);
        io.observe(caixa);
      }
    };
    varrer();
    let espera: number | undefined;
    const mo = new MutationObserver(() => {
      window.clearTimeout(espera);
      espera = window.setTimeout(varrer, 400);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
      window.clearTimeout(espera);
    };
  }, []);
  return null;
}
