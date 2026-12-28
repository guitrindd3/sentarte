/**
 * User 2026-12-28: every catalog picture is an illustration of how the chair will
 * look, and the site must say so. One text, used everywhere a chair is shown or sold.
 */
export const AVISO_IMAGEM =
  "Imagem ilustrativa de como a cadeira vai ficar. Cada uma é trançada à mão, sob encomenda, então as cores e o desenho podem variar um pouco.";

export const AVISO_IMAGENS =
  "As imagens das cadeiras são ilustrativas e mostram como elas vão ficar. Cada uma é trançada à mão, sob encomenda, então as cores e o desenho podem variar um pouco.";

export function AvisoImagem({ varias = false, className = "" }: { varias?: boolean; className?: string }) {
  return (
    <p data-aviso-imagem className={`text-xs leading-relaxed text-ink-soft ${className}`}>
      {varias ? AVISO_IMAGENS : AVISO_IMAGEM}
    </p>
  );
}
