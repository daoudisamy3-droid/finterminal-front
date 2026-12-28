import { formatPercent, formatNumber } from '../../../utils/format';
import { INDEX_LABELS } from '../labels';
import { useMarketColors, pnlTextHex } from '../colors';
import { dayCounts, dayCountsFooter, dayCountsValue } from '../../../utils/dayCounts';
import { changeReason, sessionDays, sessionLabel, sessionsSentence } from '../../../utils/marketSession';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function KpiCard({ label, value, footer, borderColor }) {
  const C = useMarketColors();
  return (
    <div
      className="rounded-card p-3.5 px-4 flex flex-col gap-1 transition-colors"
      style={{
        backgroundColor: C.cardBg,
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
  const lines = Object.entries(data || {}).filter(([key]) => key !== 'VIX');
  const entries = lines.filter(([, v]) => v && typeof v.percent_change === 'number');
  const counts = dayCounts(lines.map(([, v]) => v));

  const total = entries.length;
  const avgPerf =
    total > 0 ? entries.reduce((s, [, v]) => s + v.percent_change, 0) / total : null;
  const avgColor = pnlTextHex(C, avgPerf);

  const bestEntry = entries.reduce(
    (best, [key, v]) =>
      best === null || v.percent_change > best[1].percent_change ? [key, v] : best,
    null
  );

  const bestColor = pnlTextHex(C, bestEntry?.[1].percent_change);
  // Z4-7 : chaque indice porte la dernière séance de SA place ; le soir du
  // 28/12, 10 au 28/12, le FTSE 100 et l'ASX 200 au 24/12. La moyenne le dit
  // au lieu de se dire « du jour ».
  const sessions = sessionsSentence(sessionDays(entries.map(([, v]) => v)));

  const vix = data?.VIX;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
      <KpiCard
        label="Indices du jour"
        value={<span data-testid="day-counts">{dayCountsValue(counts)}</span>}
        footer={dayCountsFooter(counts, `${counts.total} indices, hors VIX`, 'inchangé')}
        borderColor={C.textTertiary}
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
        label="Perf moyenne, dernière séance"
        value={<span style={{ color: avgColor }}>{pctText(avgPerf)}</span>}
        footer={
          <>
            <span>{`Moyenne de ${total} indices, hors VIX`}</span>
            {sessions && (
              <span className="block" data-testid="average-sessions">
                {sessions}
              </span>
            )}
          </>
        }
        borderColor={avgColor}
      />
      <KpiCard
        label="Plus forte variation"
        value={
          bestEntry ? (
            <span>{INDEX_LABELS[bestEntry[0]] || bestEntry[0]}</span>
          ) : (
            '—'
          )
        }
        footer={
          bestEntry ? (
            <>
              <span data-testid="best-change" style={{ color: bestColor }}>
                {pctText(bestEntry[1].percent_change)}
              </span>
              <span data-testid="best-session"> · {sessionLabel(bestEntry[1].price_date)}</span>
            </>
          ) : null
        }
        borderColor={bestColor}
      />
    </div>
  );
}
