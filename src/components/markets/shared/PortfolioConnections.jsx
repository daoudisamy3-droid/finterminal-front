import { SectionHeader } from '../../ui';
import { formatNumber, formatPercent } from '../../../utils/format';
import { TICKER_INDUSTRY_LABELS } from '../labels';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

function formatPriceFR(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const decimals = Math.abs(value) >= 1000 ? 2 : value < 10 ? 4 : 2;
  return formatNumber(value, decimals);
}

function IndexCard({ position }) {
  const idx = position.index_ref;
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono font-semibold text-text-primary">{position.ticker}</span>
          <span className="text-xs text-text-secondary truncate">{position.company}</span>
        </div>
        <span className="shrink-0 inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-tertiary text-xxs">
          {position.currency || '—'}
        </span>
      </div>
      <div className="border-t border-border pt-3">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
          Indice de référence
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-text-primary font-medium">{idx.name}</span>
          <span className="font-mono text-sm font-tabular text-text-primary">
            {formatPriceFR(idx.price)}
          </span>
        </div>
        <div className={`text-xs font-mono font-tabular mt-1 ${pnlColor(idx.percent_change)}`}>
          {formatPercent(idx.percent_change, { alreadyPercent: true })}
        </div>
      </div>
    </div>
  );
}

function CommoditiesCard({ position }) {
  const industry = TICKER_INDUSTRY_LABELS[position.ticker];
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono font-semibold text-text-primary">{position.ticker}</span>
          <span className="text-xs text-text-secondary truncate">{position.company}</span>
        </div>
        {industry && (
          <span className="shrink-0 inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-tertiary text-xxs">
            {industry}
          </span>
        )}
      </div>
      <div className="border-t border-border pt-3 space-y-1.5">
        {position.commodities.map((c) => (
          <div key={c.symbol} className="flex items-baseline justify-between gap-2">
            <span className="text-text-secondary text-xs">{c.name}</span>
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs font-tabular text-text-primary">
                {formatPriceFR(c.price)}
              </span>
              <span className={`font-mono text-xs font-tabular ${pnlColor(c.percent_change)}`}>
                {formatPercent(c.percent_change, { alreadyPercent: true })}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PortfolioConnections({ data, linkType, title }) {
  const positions = (data?.positions_with_index ?? []).filter((p) => {
    if (linkType === 'index') return p.index_ref;
    if (linkType === 'commodities') return Array.isArray(p.commodities) && p.commodities.length > 0;
    return false;
  });

  if (positions.length === 0) return null;

  return (
    <section>
      <SectionHeader title={title} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {positions.map((p) =>
          linkType === 'index' ? (
            <IndexCard key={p.ticker} position={p} />
          ) : (
            <CommoditiesCard key={p.ticker} position={p} />
          )
        )}
      </div>
    </section>
  );
}
