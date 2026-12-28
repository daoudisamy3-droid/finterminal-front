import { missingPerformances } from '../../../utils/marketSession';
import { useMarketColors } from '../colors';

/** Sous un tableau : quelles performances 5 j et 1 m le back retire, et pourquoi (D209). Rien si aucune. */
export default function MissingPerformanceNote({ items }) {
  const C = useMarketColors();
  const groups = missingPerformances(items);
  if (groups.length === 0) return null;
  return (
    <div className="mt-2 text-[11px] space-y-0.5" style={{ color: C.textSecondary }} data-testid="missing-performance">
      {groups.map(({ reason, labels }) => (
        <p key={reason}>
          « 5j » et « 1m » à « — » pour {labels.join(', ')} : {reason}.
        </p>
      ))}
    </div>
  );
}
