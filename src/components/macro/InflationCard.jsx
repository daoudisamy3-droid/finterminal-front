import { SEMANTIC_COLORS } from '../markets/colors';
import { formatMacroValue, formatObservationDate } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function inflationHicpColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return SEMANTIC_COLORS.textSecondary;
  }
  const distance = Math.abs(value - 2.0);
  if (distance <= 1.0) return SEMANTIC_COLORS.greenMid;
  if (distance <= 2.0) return SEMANTIC_COLORS.amber;
  return SEMANTIC_COLORS.redMid;
}

function trendColor(change, { invert = false } = {}) {
  if (change === null || change === undefined || Number.isNaN(change)) {
    return SEMANTIC_COLORS.textSecondary;
  }
  const isRising = change > 0;
  if (invert) {
    return isRising ? SEMANTIC_COLORS.redMid : SEMANTIC_COLORS.greenMid;
  }
  return isRising ? SEMANTIC_COLORS.greenMid : SEMANTIC_COLORS.redMid;
}

export default function InflationCard({
  label,
  entry,
  format,
  targetNote,
  highlightProximityTo2 = false,
}) {
  const value = entry?.value;
  const valueColor = highlightProximityTo2
    ? inflationHicpColor(value)
    : SEMANTIC_COLORS.textPrimary;

  const change1y = entry?.change_1y_pct ?? entry?.change_1y_abs;
  const trendIsPercent = entry?.change_1y_pct !== null && entry?.change_1y_pct !== undefined;

  return (
    <div
      className="flex flex-col gap-2"
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '10px',
        padding: '14px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
      >
        {label}
      </div>
      <div
        className="text-[22px] font-semibold leading-none"
        style={{ color: valueColor, letterSpacing: '-0.02em' }}
      >
        {formatMacroValue(value, format)}
      </div>
      <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        {formatObservationDate(entry?.date)}
      </div>
      <div
        className="pt-2 mt-1 space-y-1"
        style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}
      >
        {change1y !== null && change1y !== undefined && !Number.isNaN(change1y) ? (
          <div
            className="text-[11px]"
            style={{ color: trendColor(change1y, { invert: true }) }}
          >
            {trendIsPercent
              ? `${formatMacroValue(change1y, 'percent_signed')} vs an dernier`
              : `${formatMacroValue(change1y, 'percent_pts')} vs an dernier`}
          </div>
        ) : (
          <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            Historique indisponible
          </div>
        )}
        {targetNote && (
          <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {targetNote}
          </div>
        )}
      </div>
    </div>
  );
}
