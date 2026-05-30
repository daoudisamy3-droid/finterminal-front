import { formatNumber, formatPercent } from '../../utils/format';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

function formatChange(value, decimals) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, decimals)}`;
}

export default function MarketCard({
  name,
  currency,
  price,
  change,
  percentChange,
  priceDecimals = 2,
  priceSuffix,
}) {
  const hasPrice = price !== null && price !== undefined && !Number.isNaN(price);

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 min-h-[120px] flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-text-primary truncate">{name}</span>
        {currency && (
          <span className="shrink-0 inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-tertiary text-xxs">
            {currency}
          </span>
        )}
      </div>

      <div className="font-mono text-2xl font-semibold text-text-primary font-tabular leading-none">
        {hasPrice ? formatNumber(price, priceDecimals) : '—'}
        {hasPrice && priceSuffix && (
          <span className="text-xs text-text-tertiary font-sans ml-1.5 font-normal">
            {priceSuffix}
          </span>
        )}
      </div>

      <div className={`font-mono text-xs font-tabular ${pnlColor(change)}`}>
        {change === null || change === undefined ? (
          <span className="text-text-secondary">—</span>
        ) : (
          <>
            {formatChange(change, priceDecimals)}
            {percentChange !== null && percentChange !== undefined && (
              <span className="ml-1">
                ({formatPercent(percentChange, { alreadyPercent: true })})
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
