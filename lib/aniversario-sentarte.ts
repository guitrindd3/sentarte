import type { CupomPublico } from "./cupom";

// SentArte's birthday (user 2026-12-15: "pode ser então 15 de outubro" — the day the
// site opened at sentarte.com.br in 2026). Every year from 1 to 31 October (user 2026-12-15: the
// 1-year look takes the whole month, lib/temas-datas.ts) (Brasília,
// both inclusive) coupon ANIVERSARIO15 gives 15% on any chair — virtual like
// NATALNASENTARTE10 (lib/cupons-store.ts buscarCupom), the offer of the Cadeira da vez in
// that window (lib/cadeira-semana.ts), announced by the "aniversário" sale-date e-mail
// (lib/automacoes.ts DATAS_VENDA). Pure date math, shared by server and browser.

export const ANO_DE_ABERTURA = 2026;
export const CODIGO_ANIVERSARIO = "ANIVERSARIO15";
export const PERCENTUAL_ANIVERSARIO = 15;
export const ANIVERSARIO_DE = "10-01";
export const ANIVERSARIO_ATE = "10-31";

export const cupomAniversario = (): CupomPublico => ({ codigo: CODIGO_ANIVERSARIO, tipo: "percentual", valor: PERCENTUAL_ANIVERSARIO, minCadeiras: 1, automatico: false });

/** `hoje` = YYYY-MM-DD in Brasília. From the first birthday (2027) on. */
export const naEpocaDeAniversario = (hoje: string) => {
  const md = hoje.slice(5);
  return Number(hoje.slice(0, 4)) > ANO_DE_ABERTURA && md >= ANIVERSARIO_DE && md <= ANIVERSARIO_ATE;
};

/** 1 in 2027, 2 in 2028… */
export const anosDeSentarte = (ano: number) => ano - ANO_DE_ABERTURA;
