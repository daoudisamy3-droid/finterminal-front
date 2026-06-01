import { formatNumber, formatPercent } from '../../../utils/format';
import Sparkline from '../shared/Sparkline';
import { COMMODITY_LABELS, USX_KEYS } from '../labels';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

function normalize(key, item) {
  if (!USX_KEYS.has(key) && item?.currency !== 'USX') return { ...item, displaySuffix: null };
  return {
    ...item,
    price: item?.price !== null && item?.price !== undefined ? item.price / 100 : null,
    change: item?.change !== null && item?.change !== undefined ? item.change / 100 : null,
    displaySuffix: '$/bu',
  };
}

export default function CommodityCard({ commodityKey, item }) {
  const display = normalize(commodityKey, item || {});
  const label = COMMODITY_LABELS[commodityKey] || commodityKey;
  const hasPrice = display.price !== null && display.price !== undefined && !Number.isNaN(display.price);

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-text-primary font-semibold">{label}</div>
          <div className="text-xxs text-text-tertiary font-mono">{item?.symbol || '—'}</div>
        </div>
        <span className="shrink-0 inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-tertiary text-xxs">
          {display.displaySuffix ? 'USD' : item?.currency || '—'}
        </span>
      </div>

      <div className="font-mono text-[22px] font-semibold text-text-primary font-tabular leading-none">
        {hasPrice ? formatNumber(display.price, 2) : '—'}
        {hasPrice && display.displaySuffix && (
          <span className="ml-1.5 text-xs font-sans text-text-tertiary font-normal">
            {display.displaySuffix}
          </span>
        )}
      </div>

      <div className={`font-mono text-xs font-tabular ${pnlColor(display.change)}`}>
        {display.change !== null && display.change !== undefined ? (
          <>
            {display.change > 0 ? '+' : ''}
            {formatNumber(display.change, 2)}
            {item?.percent_change !== null && item?.percent_change !== undefined && (
              <span className="ml-1">
                ({formatPercent(item.percent_change, { alreadyPercent: true })})
              </span>
            )}
          </>
        ) : (
          '—'
        )}
      </div>

      <div className="-mx-1">
        <Sparkline data={item?.sparkline_30d} width={200} height={32} strokeWidth={1.5} />
      </div>

      <div className="grid grid-cols-2 gap-2 text-xxs text-text-tertiary">
        <div>
          YTD :{' '}
          <span className={`font-mono font-tabular ${pnlColor(item?.perf_ytd_pct)}`}>
            {formatPercent(item?.perf_ytd_pct, { alreadyPercent: true })}
          </span>
        </div>
        <div>
          52 sem :{' '}
          <span className="font-mono font-tabular text-text-secondary">
            {item?.position_in_52w_pct !== null && item?.position_in_52w_pct !== undefined
              ? `${formatNumber(item.position_in_52w_pct, 0)} %`
              : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}
