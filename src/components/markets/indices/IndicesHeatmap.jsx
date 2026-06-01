import { SectionHeader } from '../../ui';
import { formatNumber, formatPercent } from '../../../utils/format';
import { INDEX_LABELS, INDEX_REGIONS, REGION_LABELS } from '../labels';

const HEATMAP_COLORS = [
  { min: 2, bg: '#639922', fg: '#EAF3DE' },
  { min: 1, bg: '#97C459', fg: '#173404' },
  { min: 0, bg: '#EAF3DE', fg: '#173404' },
  { min: -1, bg: '#FCEBEB', fg: '#501313' },
  { min: -2, bg: '#F09595', fg: '#501313' },
  { min: -Infinity, bg: '#A32D2D', fg: '#FCEBEB' },
];

function colorFor(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) {
    return { bg: '#1C2330', fg: '#5A6478' };
  }
  return HEATMAP_COLORS.find((c) => pct >= c.min) || HEATMAP_COLORS[HEATMAP_COLORS.length - 1];
}

function formatPriceFR(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return formatNumber(value, value >= 1000 ? 0 : 2);
}

function HeatmapTile({ indexKey, item }) {
  const label = INDEX_LABELS[indexKey] || indexKey;
  const pct = item?.percent_change;
  const { bg, fg } = colorFor(pct);

  const handleClick = () => {
    if (typeof window !== 'undefined' && typeof window.sendPrompt === 'function') {
      window.sendPrompt(`Analyse ${label}`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="rounded-card p-3 flex flex-col gap-1 text-left transition-transform hover:scale-[1.02]"
      style={{ backgroundColor: bg, color: fg }}
    >
      <span className="text-xs font-semibold opacity-90">{label}</span>
      <span className="font-mono font-tabular text-base">{formatPriceFR(item?.price)}</span>
      <span className="font-mono font-tabular text-xs">
        {formatPercent(pct, { alreadyPercent: true })}
      </span>
    </button>
  );
}

export default function IndicesHeatmap({ data }) {
  return (
    <section className="space-y-6">
      {Object.entries(INDEX_REGIONS).map(([region, keys]) => (
        <div key={region}>
          <SectionHeader title={REGION_LABELS[region] || region} />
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
