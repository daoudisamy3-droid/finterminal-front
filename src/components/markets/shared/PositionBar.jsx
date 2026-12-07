import { formatNumber } from '../../../utils/format';

// Une position dans une fourchette est une coordonnée : la longueur et le repère
// la portent, la teinte ne change pas (F83 : les bornes 80 / 50 / 20 % allaient
// du vert au rouge sans aucune source).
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
          className="absolute inset-y-0 left-0 bg-semantic-premium"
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
