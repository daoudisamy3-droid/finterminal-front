import { formatNumber } from '../../../utils/format';

function fillClass(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return 'bg-text-tertiary';
  if (pct >= 80) return 'bg-semantic-positive';
  if (pct >= 50) return 'bg-semantic-positive/60';
  if (pct >= 20) return 'bg-semantic-warning';
  return 'bg-semantic-negative';
}

export default function PositionBar({ positionPct, width = 80, label = true }) {
  if (positionPct === null || positionPct === undefined || Number.isNaN(positionPct)) {
    return <span className="text-text-tertiary text-xxs">—</span>;
  }
  const clamped = Math.max(0, Math.min(100, positionPct));

  return (
    <div className="inline-flex items-center gap-2 align-middle">
      <div
        className="relative h-1.5 rounded-full bg-bg-hover overflow-hidden"
        style={{ width: `${width}px` }}
      >
        <div
          className={`absolute inset-y-0 left-0 ${fillClass(clamped)}`}
          style={{ width: `${clamped}%` }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-0.5 h-2.5 bg-text-primary"
          style={{ left: `calc(${clamped}% - 1px)` }}
        />
      </div>
      {label && (
        <span className="text-xxs text-text-tertiary font-mono font-tabular">
          {formatNumber(clamped, 0)} %
        </span>
      )}
    </div>
  );
}
