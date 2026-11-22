import { useMarketColors } from '../markets/colors';
import { formatMacroValue, formatObservationDate } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function inflationHicpColor(C, value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return C.textSecondary;
  }
  const distance = Math.abs(value - 2.0);
  if (distance <= 1.0) return C.greenMid;
  if (distance <= 2.0) return C.amber;
  return C.redMid;
}

function trendColor(C, change, { invert = false } = {}) {
  if (change === null || change === undefined || Number.isNaN(change)) {
    return C.textSecondary;
  }
  const isRising = change > 0;
  if (invert) {
    return isRising ? C.redMid : C.greenMid;
  }
  return isRising ? C.greenMid : C.redMid;
}

export default function InflationCard({
  label,
  entry,
  format,
  targetNote,
  highlightProximityTo2 = false,
}) {
  const C = useMarketColors();
  const value = entry?.value;
  const valueColor = highlightProximityTo2
    ? inflationHicpColor(C, value)
    : C.textPrimary;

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
        style={{ color: valueColor, letterSpacing: '-0.02em' }}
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
            style={{ color: trendColor(C, change1y, { invert: true }) }}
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
