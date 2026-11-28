import { formatNumber, formatPercent } from '../../../utils/format';
import { INDEX_LABELS, INDEX_REGIONS, REGION_LABELS } from '../labels';
import { heatmapColors, useMarketColors } from '../colors';
import { changeReason, sessionLabel } from '../../../utils/marketSession';

function formatPriceFR(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return formatNumber(value, value >= 1000 ? 0 : 2);
}

function HeatmapTile({ indexKey, item }) {
  const C = useMarketColors();
  const label = INDEX_LABELS[indexKey] || indexKey;
  const pct = item?.percent_change;
  const { bg, fg } = heatmapColors(C, pct);

  const handleClick = () => {
    if (typeof window !== 'undefined' && typeof window.sendPrompt === 'function') {
      window.sendPrompt(`Analyse ${label}`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={changeReason(item) ?? undefined}
      className="rounded-card p-3 flex flex-col gap-1 text-left transition-transform hover:scale-[1.02]"
      style={{ backgroundColor: bg, color: fg }}
    >
      <span className="text-[12px] font-medium" style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif' }}>
        {label}
      </span>
      <span className="font-mono font-tabular text-base font-semibold">
        {formatPriceFR(item?.price)}
      </span>
      <span
        className="text-[11px] font-medium"
        style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif', color: fg }}
      >
        {formatPercent(pct, { alreadyPercent: true })}
      </span>
      {item && <span className="text-[10px]">{sessionLabel(item.price_date)}</span>}
    </button>
  );
}

export default function IndicesHeatmap({ data }) {
  return (
    <section className="space-y-3.5">
      {Object.entries(INDEX_REGIONS).map(([region, keys]) => (
        <div key={region}>
          <h3 className="text-[10px] uppercase tracking-[0.08em] font-medium text-text-secondary mb-2">
            {REGION_LABELS[region] || region}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {keys.map((k) => (
              <HeatmapTile key={k} indexKey={k} item={data?.[k]} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
