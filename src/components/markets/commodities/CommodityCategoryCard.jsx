import { ChevronDown, ChevronRight } from 'lucide-react';

import { useMarketColors, pnlTextHex } from '../colors';
import { HORIZONS, HORIZON_LABELS } from '../../../utils/commodityBadges';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Badge d'une catégorie (Énergie, Céréales… — catégories de la Banque
 * mondiale) : une ligne par matière, quatre horizons. AUCUN chiffre de
 * catégorie : aucune pondération publiée n'en fait un indice. Un clic sur
 * l'en-tête déplie les badges des matières.
 *
 * `rows` : `{ key, name, tag, note, served, reasonLabel, cells }`. Une ligne
 * cotée lit les horizons de `/markets/commodities-performance` ; une ligne
 * mensuelle (Banque mondiale) n'a ni jour ni semaine (« — », raison au survol).
 */
export default function CommodityCategoryCard({ label, rows, open, onToggle, panelId }) {
  const C = useMarketColors();
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${open ? C.textTertiary : C.cardBorder}`,
        borderRadius: '10px',
        padding: '12px 14px',
        fontFamily: SANS,
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 text-left"
        title={open ? 'Replier les badges de la catégorie' : 'Afficher les badges de la catégorie'}
      >
        <span className="text-[13px] font-medium" style={{ color: C.textPrimary }}>
          {label}
        </span>
        <span className="flex items-center gap-1 text-[11px]" style={{ color: C.textSecondary }}>
          {rows.length} {rows.length > 1 ? 'matières' : 'matière'}
          <Chevron className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </button>
      <table className="w-full mt-2 text-[11px]">
        <thead>
          <tr style={{ color: C.textTertiary }}>
            <th className="text-left font-normal py-0.5">
              <span className="sr-only">Matière</span>
            </th>
            {HORIZONS.map((h) => (
              <th key={h} className="text-right font-normal py-0.5 pl-2">
                {HORIZON_LABELS[h]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            return (
              <tr key={m.key} style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                <th scope="row" className="text-left font-normal py-1 pr-2" style={{ color: C.textSecondary }}>
                  {m.name}
                  {m.tag ? (
                    <span className="ml-1 text-[10px]" style={{ color: C.textTertiary }} title={m.tagTitle ?? undefined}>
                      {m.tag}
                    </span>
                  ) : null}
                </th>
                {m.served === false ? (
                  <td colSpan={HORIZONS.length} className="text-right py-1" style={{ color: C.textTertiary }}>
                    {m.reasonLabel}
                  </td>
                ) : (
                  HORIZONS.map((h, i) => {
                    const c = m?.cells?.[i];
                    const tip = c ? (c.tip ?? (c.value === null ? c.reason : c.refDate ? `depuis la séance du ${c.refDate}` : null)) : null;
                    return (
                      <td
                        key={h}
                        className="text-right py-1 pl-2 font-mono font-tabular whitespace-nowrap"
                        style={{ color: c ? pnlTextHex(C, c.value === null ? null : c.value * 100) : C.textTertiary }}
                        title={tip ?? undefined}
                      >
                        {c?.text ?? '—'}
                      </td>
                    );
                  })
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
