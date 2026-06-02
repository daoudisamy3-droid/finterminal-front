import { SEMANTIC_COLORS, pnlTextHex } from '../markets/colors';
import { formatMacroValue, formatObservationDate } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function SatelliteRow({ label, value, format }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        {label}
      </span>
      <span
        className="text-[13px] font-medium"
        style={{ color: SEMANTIC_COLORS.textPrimary }}
      >
        {formatMacroValue(value, format)}
      </span>
    </div>
  );
}

export default function PolicyCard({
  bankLabel,
  rateLabel,
  mainRate,
  satellites,
}) {
  const value = mainRate?.value;
  const change1yAbs = mainRate?.change_1y_abs;
  // For policy rates, a CUT (negative) is loosening = blue-leaning. Color shown is sign-based info.
  const change1yColor =
    change1yAbs === null || change1yAbs === undefined
      ? SEMANTIC_COLORS.textTertiary
      : change1yAbs > 0
      ? SEMANTIC_COLORS.redMid
      : change1yAbs < 0
      ? SEMANTIC_COLORS.greenMid
      : SEMANTIC_COLORS.textSecondary;

  return (
    <div
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '12px',
        padding: '16px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
      >
        {bankLabel}
      </div>
      <div
        className="text-[14px] font-medium mt-0.5"
        style={{ color: SEMANTIC_COLORS.textPrimary }}
      >
        {rateLabel}
      </div>

      <div
        className="text-[26px] font-semibold leading-tight mt-2"
        style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
      >
        {formatMacroValue(value, 'percent')}
      </div>

      <div className="mt-1 flex items-baseline gap-2 flex-wrap">
        <span className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {formatObservationDate(mainRate?.date)}
        </span>
        {change1yAbs !== null && change1yAbs !== undefined && (
          <span className="text-[11px]" style={{ color: change1yColor }}>
            {formatMacroValue(change1yAbs, 'percent_pts')} vs 1 an
          </span>
        )}
      </div>

      <div
        className="mt-4 pt-3"
        style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}
      >
        {satellites.map((s) => (
          <SatelliteRow
            key={s.key}
            label={s.label}
            value={s.entry?.value}
            format={s.format}
          />
        ))}
      </div>
    </div>
  );
}
