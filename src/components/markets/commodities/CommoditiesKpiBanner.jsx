import { KPICard, TrendBadge } from '../../ui';
import { formatNumber, formatPercent } from '../../../utils/format';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

export default function CommoditiesKpiBanner({ data }) {
  const gold = data?.GOLD;
  const wti = data?.WTI;
  const copper = data?.COPPER;

  const entries = Object.entries(data || {}).filter(
    ([, v]) => v && typeof v.percent_change === 'number'
  );
  const total = entries.length;
  const upCount = entries.filter(([, v]) => v.percent_change >= 0).length;
  const ratio = total > 0 ? upCount / total : 0;
  let sentimentLabel = 'Mitigé';
  let sentimentClass = 'text-text-secondary';
  if (ratio > 0.6) {
    sentimentLabel = 'Demande forte';
    sentimentClass = 'text-semantic-positive';
  } else if (ratio < 0.4) {
    sentimentLabel = 'Demande faible';
    sentimentClass = 'text-semantic-negative';
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <KPICard
        label="Or"
        value={gold?.price !== undefined ? `$ ${formatNumber(gold.price, 2)}` : '—'}
        footer={<TrendBadge value={gold?.percent_change} alreadyPercent />}
      />
      <KPICard
        label="Pétrole WTI"
        value={wti?.price !== undefined ? `$ ${formatNumber(wti.price, 2)}` : '—'}
        footer={<TrendBadge value={wti?.percent_change} alreadyPercent />}
      />
      <KPICard
        label="Cuivre"
        value={copper?.price !== undefined ? `$ ${formatNumber(copper.price, 2)}` : '—'}
        footer={<TrendBadge value={copper?.percent_change} alreadyPercent />}
      />
      <KPICard
        label="Sentiment"
        value={<span className={sentimentClass}>{sentimentLabel}</span>}
        footer={<span>{`${upCount}/${total} en hausse`}</span>}
      />
    </div>
  );
}
