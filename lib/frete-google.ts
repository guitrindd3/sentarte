import "server-only";
import { calcularFrete } from "./frete-servidor";
import { PRAZO_PRODUCAO_DIAS_UTEIS, type TipoCadeira } from "./offer";
import { redis, redisAtivo } from "./redis";

// Shipping for the Google Shopping feed (user 2026-12-05: "não tem como deixar
// um frete único para todo Brasil, a SentArte calcula pelo Melhor Envio").
// Brazil accepts per-postal-code shipping in the feed, so each state gets the
// real Melhor Envio/SuperFrete price of ONE chair of each size (each size has its
// own box; since 2026-12-10 the feed lists infantil/normal/reclinável as variants): quoted to the capital
// and to a big inland city, keeping the higher one (rounded up to whole reais),
// so the ad never promises less than the checkout charges. ES is quoted like any
// other state: its free shipping is never announced (the customer only finds
// out after typing an ES CEP on the site). Quotes are kept in Redis for a day; if a refresh fails the last good
// table is used, so a carrier hiccup never removes shipping from the feed.

type Estado = { uf: string; faixas: string[]; ceps: string[] };

// Correios CEP ranges per state (first 5 digits) + a real street CEP in the capital
// and in a big inland city (checked on ViaCEP: generic city CEPs ending in 000
// don't exist in cities with street CEPs, and Melhor Envio answers 422 for them).
const ESTADOS: Estado[] = [
  { uf: "SP", faixas: ["01000-19999"], ceps: ["01001000", "19010000"] },
  { uf: "RJ", faixas: ["20000-28999"], ceps: ["20040002", "28010000"] },
  { uf: "ES", faixas: ["29000-29999"], ceps: ["29047285", "29312505"] },
  { uf: "MG", faixas: ["30000-39999"], ceps: ["30130000", "38400263"] },
  { uf: "BA", faixas: ["40000-48999"], ceps: ["40140095", "47810222"] },
  { uf: "SE", faixas: ["49000-49999"], ceps: ["49010000", "49500648"] },
  { uf: "PE", faixas: ["50000-56999"], ceps: ["50010000", "56308426"] },
  { uf: "AL", faixas: ["57000-57999"], ceps: ["57020000", "57309065"] },
  { uf: "PB", faixas: ["58000-58999"], ceps: ["58010000", "58705833"] },
  { uf: "RN", faixas: ["59000-59999"], ceps: ["59010000", "59640248"] },
  { uf: "CE", faixas: ["60000-63999"], ceps: ["60010000", "63010000"] },
  { uf: "PI", faixas: ["64000-64999"], ceps: ["64006142", "64603065"] },
  { uf: "MA", faixas: ["65000-65999"], ceps: ["65010000", "65911818"] },
  { uf: "PA", faixas: ["66000-68899"], ceps: ["66010000", "68504210"] },
  { uf: "AP", faixas: ["68900-68999"], ceps: ["68903117"] },
  { uf: "AM", faixas: ["69000-69299", "69400-69899"], ceps: ["69005000"] },
  { uf: "RR", faixas: ["69300-69399"], ceps: ["69301000"] },
  { uf: "AC", faixas: ["69900-69999"], ceps: ["69912473"] },
  { uf: "DF", faixas: ["70000-72799", "73000-73699"], ceps: ["70803060"] },
  { uf: "GO", faixas: ["72800-72999", "73700-76799"], ceps: ["74003010", "75803215"] },
  { uf: "RO", faixas: ["76800-76999"], ceps: ["76801000", "76913050"] },
  { uf: "TO", faixas: ["77000-77999"], ceps: ["77064318", "77822510"] },
  { uf: "MT", faixas: ["78000-78899"], ceps: ["78005000", "78730500"] },
  { uf: "MS", faixas: ["79000-79999"], ceps: ["79002000", "79839170"] },
  { uf: "PR", faixas: ["80000-87999"], ceps: ["80010000", "86010000"] },
  { uf: "SC", faixas: ["88000-89999"], ceps: ["88010000", "89803609"] },
  { uf: "RS", faixas: ["90000-99999"], ceps: ["90010000", "97010000"] },
];

export type FreteEstado = { uf: string; faixas: string[]; valor: number; prazoMin: number; prazoMax: number };
type Tabela = { em: number; estados: FreteEstado[] };

// the normal chair keeps the key it always had
const chave = (tipo: TipoCadeira) => (tipo === "normal" ? "feed:frete-google" : `feed:frete-google:${tipo}`);
const UM_DIA = 24 * 3600 * 1000;
const naMemoria: Partial<Record<TipoCadeira, Tabela>> = {};

async function cotarTabela(valorDeclarado: number, tipo: TipoCadeira): Promise<FreteEstado[] | null> {
  const porTipo = { normal: 0, infantil: 0, reclinavel: 0, [tipo]: 1 };
  const fila = ESTADOS.flatMap((e) => e.ceps.map((cep) => ({ uf: e.uf, cep })));
  const resp = new Map<string, { valor: number; prazo?: number }[]>();
  // a few at a time, to be gentle with the carriers' APIs
  for (let i = 0; i < fila.length; i += 6) {
    await Promise.all(
      fila.slice(i, i + 6).map(async ({ uf, cep }) => {
        const f = await calcularFrete(cep, porTipo, valorDeclarado, { cotarES: true }).catch(() => null);
        if (f) resp.set(uf, [...(resp.get(uf) ?? []), { valor: f.valor, prazo: f.prazoDias }]);
      }),
    );
  }
  const estados: FreteEstado[] = [];
  for (const e of ESTADOS) {
    const r = resp.get(e.uf);
    if (!r?.length) continue;
    const prazos = r.map((x) => x.prazo).filter((p): p is number => typeof p === "number" && p > 0);
    estados.push({
      uf: e.uf,
      faixas: e.faixas,
      valor: Math.ceil(Math.max(...r.map((x) => x.valor))),
      prazoMin: prazos.length ? Math.min(...prazos) : 3,
      prazoMax: prazos.length ? Math.max(...prazos) : 12,
    });
  }
  // only trust a table that covers (almost) the whole country
  return estados.length >= ESTADOS.length - 2 ? estados : null;
}

/** Per-state shipping of one chair of this size for the feed (null = never managed to quote). */
export async function freteDoFeed(valorDeclarado: number, tipo: TipoCadeira = "normal"): Promise<FreteEstado[] | null> {
  let guardada = naMemoria[tipo];
  if (!guardada && redisAtivo()) {
    try {
      const [v] = await redis([["GET", chave(tipo)]]);
      if (typeof v === "string") guardada = JSON.parse(v) as Tabela;
    } catch {}
  }
  if (guardada && Date.now() - guardada.em < UM_DIA) return (naMemoria[tipo] = guardada).estados;
  const nova = await cotarTabela(valorDeclarado, tipo);
  if (nova) {
    const tabela = (naMemoria[tipo] = { em: Date.now(), estados: nova });
    if (redisAtivo()) await redis([["SET", chave(tipo), JSON.stringify(tabela)]]).catch(() => {});
    return nova;
  }
  return guardada?.estados ?? null;
}

/** Business days between the order and the chair being posted (production + posting). */
export const PREPARO_FEED = { min: 2, max: PRAZO_PRODUCAO_DIAS_UTEIS + 1 };

/** <g:shipping> lines for one item. */
export function linhasDeFrete(estados: FreteEstado[]): string[] {
  return estados.flatMap((e) =>
    e.faixas.map(
      (faixa) =>
        `<g:shipping><g:country>BR</g:country><g:postal_code>${faixa}</g:postal_code><g:service>Correios e transportadoras</g:service><g:price>${e.valor.toFixed(2)} BRL</g:price><g:min_transit_time>${e.prazoMin}</g:min_transit_time><g:max_transit_time>${e.prazoMax}</g:max_transit_time></g:shipping>`,
    ),
  );
}
