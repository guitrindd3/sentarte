import { DATAS_DO_ANO, pascoa } from "./faixas-calendario";
import { ANO_DE_ABERTURA } from "./aniversario-sentarte";

// Site looks for the commemorative dates (user 2026-12-15, picked from the sketches:
// Carnaval C, Mães C, Namorados B + rising hearts, Pais C, Crianças A + C's sand band,
// and the 1-year look). Rule given by the user: Carnaval starts when the New Year
// look ends (15/01) and lasts until Carnaval is over; the anniversary takes the whole
// of October. The other dates start with their "peça até" strip (45 days before the
// deadline = date − 21 days), never before the previous look ends, and last until
// the day itself; in between the site has its normal look. Pure date math (YYYY-MM-DD,
// Brasília), shared by server and browser.

export type TemaId = "carnaval" | "maes" | "namorados" | "pais" | "criancas" | "aniversario";
export const TEMAS: TemaId[] = ["carnaval", "maes", "namorados", "pais", "criancas", "aniversario"];

export type JanelaTema = { id: TemaId; inicio: string; ate: string; dia: string };

const ANTECEDENCIA = 21;
const JANELA = 45;
const utc = (a: number, m: number, d: number) => new Date(Date.UTC(a, m - 1, d));
const somar = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const diaDe = (id: string, ano: number) => DATAS_DO_ANO.find((d) => d.id === id)!.dia(ano);

export function janelasDoAno(ano: number): JanelaTema[] {
  const out: JanelaTema[] = [];
  // Carnaval: from the day after the New Year look (15/01) to Carnaval Tuesday (Easter − 47).
  const terca = somar(pascoa(ano), -47);
  out.push({ id: "carnaval", inicio: iso(utc(ano, 1, 16)), ate: iso(terca), dia: iso(somar(pascoa(ano), -50)) });
  let fim = terca;
  for (const id of ["maes", "namorados", "pais", "criancas"] as const) {
    const dia = diaDe(id, ano);
    const cedo = somar(dia, -(ANTECEDENCIA + JANELA));
    const inicio = cedo > fim ? cedo : somar(fim, 1);
    // October belongs to the anniversary (from the first one, 2027): Crianças ends on 30/09 then.
    const ate = id === "criancas" && ano > ANO_DE_ABERTURA ? utc(ano, 9, 30) : dia;
    out.push({ id, inicio: iso(inicio), ate: iso(ate), dia: iso(dia) });
    fim = ate;
  }
  if (ano > ANO_DE_ABERTURA) out.push({ id: "aniversario", inicio: iso(utc(ano, 10, 1)), ate: iso(utc(ano, 10, 31)), dia: iso(utc(ano, 10, 15)) });
  return out;
}

/** The look for `hoje` (YYYY-MM-DD), or null = normal site. */
export function temaDoDia(hoje: string): JanelaTema | null {
  return janelasDoAno(Number(hoje.slice(0, 4))).find((j) => j.inicio <= hoje && j.ate >= hoje) ?? null;
}

/** The coming window of a look (for previews on any day). */
export function proximaJanela(id: TemaId, hoje: string): JanelaTema {
  const ano = Number(hoje.slice(0, 4));
  for (const a of [ano, ano + 1, ano + 2]) {
    const j = janelasDoAno(a).find((x) => x.id === id && x.ate >= hoje);
    if (j) return j;
  }
  return janelasDoAno(ano + 1).find((x) => x.id === id)!;
}
