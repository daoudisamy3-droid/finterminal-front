import { formatPercent, formatNumber } from '../../../utils/format';
import { INDEX_LABELS } from '../labels';
import { SEMANTIC_COLORS, pnlTextHex } from '../colors';
import { tintOf } from '../../../theme/useThemeColors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function KpiCard({ label, value, footer, borderColor, accent = false }) {
  return (
    <div
      className="rounded-card p-3.5 px-4 flex flex-col gap-1 transition-colors"
      style={{
        backgroundColor: accent ? tintOf('positive', 8) : SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderLeft: `3px solid ${borderColor}`,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: SEMANTIC_COLORS.textSecondary, fontFamily: SANS }}
      >
        {label}
      </div>
      <div
        className="text-[20px] font-semibold leading-tight"
        style={{ fontFamily: SANS, color: SEMANTIC_COLORS.textPrimary }}
      >
        {value}
      </div>
      {footer && (
        <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary, fontFamily: SANS }}>
          {footer}
        </div>
      )}
    </div>
  );
}

function pctText(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 2)} %`;
}

export default function IndicesKpiBanner({ data }) {
  const entries = Object.entries(data || {}).filter(
    ([key, v]) => key !== 'VIX' && v && typeof v.percent_change === 'number'
  );

  const total = entries.length;
  const upCount = entries.filter(([, v]) => v.percent_change >= 0).length;
  const upRatio = total > 0 ? upCount / total : 0;

  let sentimentLabel = 'Mitigé';
  let sentimentColor = SEMANTIC_COLORS.textSecondary;
  if (upRatio > 0.6) {
    sentimentLabel = 'Risk-On';
    sentimentColor = SEMANTIC_COLORS.greenMid;
  } else if (upRatio < 0.4) {
    sentimentLabel = 'Risk-Off';
    sentimentColor = SEMANTIC_COLORS.redMid;
  }

  const avgPerf =
    total > 0 ? entries.reduce((s, [, v]) => s + v.percent_change, 0) / total : null;
  const avgColor = pnlTextHex(avgPerf);

  const bestEntry = entries.reduce(
    (best, [key, v]) =>
      best === null || v.percent_change > best[1].percent_change ? [key, v] : best,
    null
  );

  const vix = data?.VIX;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
      <KpiCard
        label="Sentiment global"
        value={<span style={{ color: sentimentColor }}>{sentimentLabel}</span>}
        footer={`${upCount}/${total} indices en hausse`}
        borderColor={sentimentColor}
        accent={upRatio > 0.6}
      />
      <KpiCard
        label="VIX (volatilité)"
        value={vix?.price !== undefined ? formatNumber(vix.price, 2) : '—'}
        footer={
          <span style={{ color: pnlTextHex(vix?.percent_change) }}>
            {pctText(vix?.percent_change)}
          </span>
        }
        borderColor={SEMANTIC_COLORS.amber}
      />
      <KpiCard
        label="Perf moyenne jour"
        value={<span style={{ color: avgColor }}>{pctText(avgPerf)}</span>}
        footer="Moyenne des 12 indices"
        borderColor={avgColor}
      />
      <KpiCard
        label="Meilleur du jour"
        value={
          bestEntry ? (
            <span>{INDEX_LABELS[bestEntry[0]] || bestEntry[0]}</span>
          ) : (
            '—'
          )
        }
        footer={
          bestEntry ? (
            <span style={{ color: SEMANTIC_COLORS.greenMid }}>
              {pctText(bestEntry[1].percent_change)}
            </span>
          ) : null
        }
        borderColor={SEMANTIC_COLORS.greenMid}
      />
    </div>
  );
}
