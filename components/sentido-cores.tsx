// Three-color chairs in the admin builder (2026-12-30): which thread carries
// the two main colors. "vertical" = the standing thread, one color per half
// (left/right); "horizontal" = the lying thread, one color on top and the
// other below (Fluminense-style chairs). One or the other, never both.

export type SentidoCores = "vertical" | "horizontal";

/** Little chair painted in the colors being chosen. Raw hex on purpose (thread colors). */
function MiniCadeira({ sentido, a, b, c }: { sentido: SentidoCores; a: string; b: string; c: string }) {
  const deitado = sentido === "horizontal";
  const linhas = "rgba(0,0,0,0.13)";
  return (
    <svg viewBox="0 0 96 92" className="h-24 w-full" aria-hidden>
      {/* frame */}
      <path d="M22 88 L22 14 Q22 5 31 5 L65 5 Q74 5 74 14 L74 88" fill="none" stroke="#b9bcc0" strokeWidth="3" strokeLinecap="round" />
      {/* backrest */}
      {deitado ? (
        <>
          <rect x="21" y="15" width="54" height="20" fill={a} />
          <rect x="21" y="35" width="54" height="19" fill={c} />
          <rect x="30" y="7" width="36" height="8" fill={b} />
          <rect x="30" y="54" width="36" height="4" fill={b} />
        </>
      ) : (
        <>
          <rect x="21" y="15" width="54" height="39" fill={b} />
          <rect x="30" y="7" width="18" height="51" fill={a} />
          <rect x="48" y="7" width="18" height="51" fill={c} />
        </>
      )}
      <path d="M48 21 L61 35 L48 49 L35 35 Z" fill={b} />
      {/* seat */}
      <path d="M22 62 L74 62 L82 78 L14 78 Z" fill={deitado ? c : b} />
      {deitado ? (
        <path d="M14 78 L82 78 L82 82 L14 82 Z" fill={b} />
      ) : (
        <>
          <path d="M30 62 L48 62 L48 82 L24 82 Z" fill={a} />
          <path d="M48 62 L66 62 L72 82 L48 82 Z" fill={c} />
        </>
      )}
      {/* strands, in the direction of the main thread */}
      {deitado
        ? [19, 23, 27, 31, 39, 43, 47, 51].map((y) => <path key={y} d={`M21 ${y} H75`} stroke={linhas} />)
        : [34, 38, 42, 46, 50, 54, 58, 62].map((x) => <path key={x} d={`M${x} 7 V58`} stroke={linhas} />)}
    </svg>
  );
}

const OPCOES: { valor: SentidoCores; rotulo: string; texto: string }[] = [
  { valor: "vertical", rotulo: "Vertical", texto: "Fio em pé: uma cor de cada lado" },
  { valor: "horizontal", rotulo: "Horizontal", texto: "Fio deitado: uma cor em cima, outra embaixo" },
];

export function EscolhaSentidoCores({
  valor,
  onChange,
  a,
  b,
  c,
}: {
  valor: SentidoCores;
  onChange: (v: SentidoCores) => void;
  a: string;
  b: string;
  c: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">Como as duas cores principais se dividem?</legend>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {OPCOES.map((o) => {
          const on = valor === o.valor;
          return (
            <label
              key={o.valor}
              className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 px-2 pb-3 pt-3 text-center transition-all has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
                on ? "border-verde bg-verde/5 shadow-[0_0_0_3px_rgb(31_157_85/0.18)]" : "border-line bg-canvas hover:border-ink"
              }`}
            >
              <input type="radio" name="sentido-cores" value={o.valor} checked={on} onChange={() => onChange(o.valor)} className="sr-only" />
              <MiniCadeira sentido={o.valor} a={a} b={b} c={c} />
              <span className={`mt-1 text-sm font-semibold ${on ? "text-verde-escuro" : "text-ink"}`}>{o.rotulo}</span>
              <span className="text-xs leading-snug text-ink-soft">{o.texto}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
