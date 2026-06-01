import { KPICard, TrendBadge } from '../../ui';
import { formatPercent, formatNumber } from '../../../utils/format';
import { INDEX_LABELS } from '../labels';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

export default function IndicesKpiBanner({ data }) {
  const entries = Object.entries(data || {}).filter(
    ([key, v]) => key !== 'VIX' && v && typeof v.percent_change === 'number'
  );

  const total = entries.length;
  const upCount = entries.filter(([, v]) => v.percent_change >= 0).length;
  const upRatio = total > 0 ? upCount / total : 0;

  let sentimentLabel = 'Mitigé';
  let sentimentClass = 'text-text-secondary';
  if (upRatio > 0.6) {
    sentimentLabel = 'Risk-On';
    sentimentClass = 'text-semantic-positive';
  } else if (upRatio < 0.4) {
    sentimentLabel = 'Risk-Off';
    sentimentClass = 'text-semantic-negative';
  }

  const avgPerf =
    total > 0 ? entries.reduce((s, [, v]) => s + v.percent_change, 0) / total : null;

  const bestEntry = entries.reduce(
    (best, [key, v]) => (best === null || v.percent_change > best[1].percent_change ? [key, v] : best),
    null
  );

  const vix = data?.VIX;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <KPICard
        label="Sentiment global"
        value={<span className={sentimentClass}>{sentimentLabel}</span>}
        footer={<span>{`${upCount}/${total} indices en hausse`}</span>}
      />
      <KPICard
        label="VIX (volatilité)"
        value={vix?.price !== undefined ? formatNumber(vix.price, 2) : '—'}
        footer={<TrendBadge value={vix?.percent_change} alreadyPercent />}
      />
      <KPICard
        label="Perf moyenne jour"
        value={
          <span className={pnlColor(avgPerf)}>
            {formatPercent(avgPerf, { alreadyPercent: true })}
          </span>
        }
        footer={<span>Moyenne des 12 indices</span>}
      />
      <KPICard
        label="Meilleur du jour"
        value={
          bestEntry ? (
            <span className="text-base">{INDEX_LABELS[bestEntry[0]] || bestEntry[0]}</span>
          ) : (
            '—'
          )
        }
        footer={
          bestEntry ? <TrendBadge value={bestEntry[1].percent_change} alreadyPercent /> : null
        }
      />
    </div>
  );
}
