import { useMarketColors } from '../markets/colors';
import { formatMacroValue, formatObservationDate } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

// F88 : aucune teinte de verdict. L'écart à la cible n'a pas de borne publiée, et
// une hausse de l'inflation n'est ni un gain ni une perte : la valeur et la
// variation sur un an gardent la couleur du texte, la cible reste écrite.
export default function InflationCard({
  label,
  entry,
  format,
  targetNote,
}) {
  const C = useMarketColors();
  const value = entry?.value;

  const change1y = entry?.change_1y_pct ?? entry?.change_1y_abs;
  const trendIsPercent = entry?.change_1y_pct !== null && entry?.change_1y_pct !== undefined;

  return (
    <div
      className="flex flex-col gap-2"
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '10px',
        padding: '14px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: C.textSecondary }}
      >
        {label}
      </div>
      <div
        className="text-[22px] font-semibold leading-none"
        style={{ color: C.textPrimary, letterSpacing: '-0.02em' }}
      >
        {formatMacroValue(value, format)}
      </div>
      <div className="text-[11px]" style={{ color: C.textTertiary }}>
        {formatObservationDate(entry?.date)}
      </div>
      <div
        className="pt-2 mt-1 space-y-1"
        style={{ borderTop: `0.5px solid ${C.cardBorder}` }}
      >
        {change1y !== null && change1y !== undefined && !Number.isNaN(change1y) ? (
          <div
            className="text-[11px]"
            style={{ color: C.textSecondary }}
          >
            {trendIsPercent
              ? `${formatMacroValue(change1y, 'percent_signed')} vs an dernier`
              : `${formatMacroValue(change1y, 'percent_pts')} vs an dernier`}
          </div>
        ) : (
          <div className="text-[11px]" style={{ color: C.textTertiary }}>
            Historique indisponible
          </div>
        )}
        {targetNote && (
          <div className="text-[11px]" style={{ color: C.textTertiary }}>
            {targetNote}
          </div>
        )}
      </div>
    </div>
  );
}
