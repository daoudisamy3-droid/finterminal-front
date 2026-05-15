import { formatPercent } from '../../utils/format';

export default function TrendBadge({ value, withArrow = true, alreadyPercent = false }) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return <span className="font-mono text-text-secondary">—</span>;
  }

  const isPositive = value > 0;
  const isNegative = value < 0;
  const colorClass = isPositive
    ? 'text-semantic-positive'
    : isNegative
    ? 'text-semantic-negative'
    : 'text-text-secondary';

  const arrow = isPositive ? '▲' : isNegative ? '▼' : '▬';

  return (
    <span className={`inline-flex items-center gap-1 font-mono font-medium font-tabular ${colorClass}`}>
      {withArrow && <span className="text-xs">{arrow}</span>}
      <span>{formatPercent(value, { alreadyPercent })}</span>
    </span>
  );
}
