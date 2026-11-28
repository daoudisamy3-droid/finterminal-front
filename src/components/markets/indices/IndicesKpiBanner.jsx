import { formatPercent, formatNumber } from '../../../utils/format';
import { INDEX_LABELS } from '../labels';
import { useMarketColors, pnlTextHex } from '../colors';
import { tintOf } from '../../../theme/useThemeColors';
import { changeReason, sessionLabel } from '../../../utils/marketSession';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function KpiCard({ label, value, footer, borderColor, accent = false }) {
  const C = useMarketColors();
  return (
    <div
      className="rounded-card p-3.5 px-4 flex flex-col gap-1 transition-colors"
      style={{
        backgroundColor: accent ? tintOf('positive', 8) : C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderLeft: `3px solid ${borderColor}`,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: C.textSecondary, fontFamily: SANS }}
      >
        {label}
      </div>
      <div
        className="text-[20px] font-semibold leading-tight"
        style={{ fontFamily: SANS, color: C.textPrimary }}
      >
        {value}
      </div>
      {footer && (
        <div className="text-[11px]" style={{ color: C.textTertiary, fontFamily: SANS }}>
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
  const C = useMarketColors();
  const entries = Object.entries(data || {}).filter(
    ([key, v]) => key !== 'VIX' && v && typeof v.percent_change === 'number'
  );

  const total = entries.length;
  const upCount = entries.filter(([, v]) => v.percent_change >= 0).length;
  const upRatio = total > 0 ? upCount / total : 0;

  let sentimentLabel = total > 0 ? 'Mitigé' : '—';
  let sentimentColor = C.textSecondary;
  if (upRatio > 0.6) {
    sentimentLabel = 'Risk-On';
    sentimentColor = C.greenMid;
  } else if (total > 0 && upRatio < 0.4) {
    sentimentLabel = 'Risk-Off';
    sentimentColor = C.redMid;
  }

  const avgPerf =
    total > 0 ? entries.reduce((s, [, v]) => s + v.percent_change, 0) / total : null;
  const avgColor = pnlTextHex(C, avgPerf);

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
          <>
            <span style={{ color: pnlTextHex(C, vix?.percent_change) }} title={changeReason(vix) ?? undefined}>
              {pctText(vix?.percent_change)}
            </span>
            {vix && <span> · {sessionLabel(vix.price_date)}</span>}
            {changeReason(vix) && <span className="block">{changeReason(vix)}</span>}
          </>
        }
        borderColor={C.amber}
      />
      <KpiCard
        label="Perf moyenne jour"
        value={<span style={{ color: avgColor }}>{pctText(avgPerf)}</span>}
        footer={`Moyenne de ${total} indices, hors VIX`}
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
            <span style={{ color: C.greenMid }}>
              {pctText(bestEntry[1].percent_change)}
            </span>
          ) : null
        }
        borderColor={C.greenMid}
      />
    </div>
  );
}
