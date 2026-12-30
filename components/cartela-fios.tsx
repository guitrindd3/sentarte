import { FIOS } from "@/lib/palette";

/** Every color the nautical rope comes in, drawn as wound thread (2026-12-30). */
export function CartelaDeFios({ comCodigo = false, className = "" }: { /** admin: also the maker's number, to order the thread */ comCodigo?: boolean; className?: string }) {
  return (
    <section className={className} aria-labelledby="titulo-cartela">
      <h2 id="titulo-cartela" className="font-serif text-2xl font-medium tracking-tight text-ink md:text-3xl">
        As cores do nosso fio náutico
      </h2>
      <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-ink-soft">
        São estas {FIOS.length} cores, e com elas a sua cadeira é trançada. Na tela o tom pode mudar um pouco.
      </p>
      <ul className="mt-6 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-6 md:gap-x-5">
        {FIOS.map((f) => (
          <li key={f.codigo} className="min-w-0 text-center">
            <span
              aria-hidden
              className="block h-12 rounded-md ring-1 ring-ink/10 md:h-14"
              style={{
                backgroundColor: f.cor,
                backgroundImage:
                  "linear-gradient(180deg, rgb(255 255 255 / 0.16), transparent 35%, rgb(0 0 0 / 0.16)), repeating-linear-gradient(92deg, rgb(0 0 0 / 0.2) 0 1px, transparent 1px 3px, rgb(255 255 255 / 0.12) 3px 4px, transparent 4px 6px)",
              }}
            />
            <span className="mt-2 block text-xs font-medium leading-snug text-ink [overflow-wrap:anywhere] sm:text-sm">{f.nome}</span>
            {comCodigo ? <span className="block text-xs text-ink-soft">{f.codigo}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
