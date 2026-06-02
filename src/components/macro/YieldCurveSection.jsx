import { SEMANTIC_COLORS, pnlTextHex } from '../markets/colors';
import YieldCurveChart from './YieldCurveChart';
import { formatMacroValue } from './labels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function spreadColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return SEMANTIC_COLORS.textSecondary;
  }
  return value >= 0 ? SEMANTIC_COLORS.greenMid : SEMANTIC_COLORS.redMid;
}

function Metric({ label, value, valueColor }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: SEMANTIC_COLORS.textTertiary }}
      >
        {label}
      </div>
      <div
        className="text-[15px] font-semibold"
        style={{ color: valueColor || SEMANTIC_COLORS.textPrimary }}
      >
        {value}
      </div>
    </div>
  );
}

export default function YieldCurveSection({ usData }) {
  const y2 = usData?.treasury_2y?.value;
  const y10 = usData?.treasury_10y?.value;
  const y30 = usData?.treasury_30y?.value;
  const spread10y2y = usData?.spread_10y_2y?.value;
  const highYield = usData?.high_yield_spread?.value;

  const spread30y10y =
    y30 !== null && y30 !== undefined && y10 !== null && y10 !== undefined ? y30 - y10 : null;

  const reading =
    spread10y2y === null || spread10y2y === undefined
      ? { label: '—', color: SEMANTIC_COLORS.textSecondary }
      : spread10y2y >= 0
      ? { label: 'Normale', color: SEMANTIC_COLORS.greenMid }
      : { label: 'Inversée', color: SEMANTIC_COLORS.redMid };

  return (
    <section>
      <h2
        className="text-[16px] font-medium mb-3"
        style={{ color: SEMANTIC_COLORS.textPrimary, fontFamily: SANS }}
      >
        Courbe des taux US Treasury
      </h2>
      <div
        style={{
          backgroundColor: SEMANTIC_COLORS.cardBg,
          border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
          borderRadius: '12px',
          padding: '16px 20px',
          fontFamily: SANS,
        }}
      >
        <YieldCurveChart y2={y2} y10={y10} y30={y30} />

        <div
          className="mt-4 pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4"
          style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}
        >
          <Metric
            label="Spread 10Y-2Y"
            value={formatMacroValue(spread10y2y, 'percent_signed')}
            valueColor={spreadColor(spread10y2y)}
          />
          <Metric
            label="Spread 30Y-10Y"
            value={formatMacroValue(spread30y10y, 'percent_signed')}
            valueColor={spreadColor(spread30y10y)}
          />
          <Metric
            label="High Yield Spread"
            value={formatMacroValue(highYield, 'percent')}
          />
          <Metric
            label="Lecture"
            value={<span style={{ color: reading.color }}>{reading.label}</span>}
          />
        </div>
      </div>
    </section>
  );
}
