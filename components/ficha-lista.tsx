"use client";

import { useEffect } from "react";
import { guardarFicha } from "@/lib/ficha-lista";

/** A list e-mail's link carries `?l=<ficha>`: keep it (carrinho esquecido) and clean the address bar. */
export function FichaLista() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const l = url.searchParams.get("l");
    if (!l) return;
    guardarFicha(l);
    url.searchParams.delete("l");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);
  return null;
}
