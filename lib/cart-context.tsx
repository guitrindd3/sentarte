"use client";

import { lerFicha } from "./ficha-lista";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CATEGORIA_COM_PRECO, type TipoCadeira } from "./offer";
import { rastrear } from "./rastro";

export type CartItem = {
  id: string;
  categoriaSlug: string;
  categoriaTitulo: string;
  modeloId: string;
  modeloNome: string;
  imagemUrl?: string;
  corA: string;
  corB: string;
  quantidade: number;
  /** Name/nickname the customer typed for a "personalizado" item, if any. */
  nomePersonalizado?: string;
  /** Already a personalized design (desenho/anime) — priced as personalized, no name. */
  personalizada?: boolean;
  /** Which color variant the customer picked, if the model has more than one. */
  variante?: string;
  /** Chair type chosen in Monte a sua trama (missing = normal). */
  tipoCadeira?: TipoCadeira;
  /** Wooden armrests (lib/offer.ts BRACO_MADEIRA). */
  bracoMadeira?: boolean;
  /** Tassels (lib/offer.ts TASSEL_PRECO): the thread color they are made in, by name. */
  tassel?: string;
  /** 1 or 2 tassels (missing = 2, the first version); with 1, which side as seen from the front. */
  tasselQtd?: 1 | 2;
  tasselLado?: "esq" | "dir";
};

type CartContextValue = {
  items: CartItem[];
  count: number;
  isOpen: boolean;
  addItem: (item: Omit<CartItem, "quantidade">) => void;
  removeItem: (id: string) => void;
  setQuantidade: (id: string, quantidade: number) => void;
  clear: () => void;
  openCart: () => void;
  closeCart: () => void;
  /** Cart drawer step: the item list, or the delivery/payment form. */
  etapa: "carrinho" | "entrega";
  setEtapa: (e: "carrinho" | "entrega") => void;
  /** "Comprar": puts the item in the cart (once — no duplicate) and opens the payment step. */
  comprarAgora: (item: Omit<CartItem, "quantidade">) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "sentarte-cart";

export function CartProvider({ children, soReclinaveis = [] }: { children: ReactNode; soReclinaveis?: string[] }) {
  const [guardados, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [etapa, setEtapa] = useState<"carrinho" | "entrega">("carrinho");
  const [hydrated, setHydrated] = useState(false);
  // Chairs only made as the reclinável (2026-12-29): carts saved before that show
  // the size and price the checkout will charge (lib/checkout-servidor.ts).
  const nomes = soReclinaveis.join("|");
  const items = useMemo(() => {
    const so = new Set(nomes.split("|"));
    return guardados.map((i) => (i.categoriaSlug === CATEGORIA_COM_PRECO && i.tipoCadeira !== "reclinavel" && so.has(i.modeloNome) ? { ...i, tipoCadeira: "reclinavel" as const } : i));
  }, [guardados, nomes]);

  useEffect(() => {
    // One-time sync from an external system (localStorage) on mount — SSR
    // has no access to it, so the cart must render empty first and adopt
    // the persisted value right after hydration.
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setItems(JSON.parse(raw));
    } catch {
      // ignore — start with an empty cart
    }
    // /retomar/<ref> (reminder e-mail) refills the cart and comes back with ?carrinho=aberto
    const url = new URL(window.location.href);
    if (url.searchParams.get("carrinho") === "aberto") {
      setIsOpen(true);
      url.searchParams.delete("carrinho");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore — cart just won't persist across reloads
    }
    // list members only (lib/carrinho-esquecido.ts): mirror the cart for the "ficou no carrinho" e-mail
    const ficha = lerFicha();
    if (!ficha) return;
    const t = window.setTimeout(() => {
      let cupom: string | null = null;
      try {
        cupom = window.localStorage.getItem("sentarte-cupom");
      } catch {}
      fetch("/api/lista/carrinho", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ficha, itens: items, cupom }), keepalive: true }).catch(() => {});
    }, 2500);
    return () => window.clearTimeout(t);
  }, [items, hydrated]);

  const addItem = (item: Omit<CartItem, "quantidade">) => {
    rastrear({ t: "a", m: item.categoriaSlug === "personalizar" || item.modeloNome.startsWith("Monte") ? "Cadeira montada (Monte a sua trama)" : item.modeloNome });
    setItems((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, quantidade: i.quantidade + 1 } : i));
      }
      return [...prev, { ...item, quantidade: 1 }];
    });
    setEtapa("carrinho");
    setIsOpen(true);
    window.dispatchEvent(new Event("sentarte:adicionou")); // Christmas confetti (components/natal-atelie.tsx)
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const setQuantidade = (id: string, quantidade: number) => {
    if (quantidade < 1) {
      removeItem(id);
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, quantidade } : i)));
  };

  const clear = () => setItems([]);

  const count = useMemo(() => items.reduce((sum, i) => sum + i.quantidade, 0), [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        count,
        isOpen,
        addItem,
        removeItem,
        setQuantidade,
        clear,
        openCart: () => {
          setEtapa("carrinho");
          setIsOpen(true);
        },
        closeCart: () => setIsOpen(false),
        etapa,
        setEtapa,
        comprarAgora: (item) => {
          if (!items.some((i) => i.id === item.id)) addItem(item);
          setEtapa("entrega");
          setIsOpen(true);
        },
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
