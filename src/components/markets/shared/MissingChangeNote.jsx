import { missingChanges } from '../../../utils/marketSession';
import { useMarketColors } from '../colors';
import DiscardedQuoteNote from './DiscardedQuoteNote';

/** Sous un bloc : quelles variations manquent, et pourquoi. Rien si aucune. */
export default function MissingChangeNote({ items }) {
  const C = useMarketColors();
  const groups = missingChanges(items);
  if (groups.length === 0) return null;
  return (
    <div className="mt-2 text-[11px] space-y-0.5" style={{ color: C.textSecondary }} data-testid="missing-change">
      {groups.map(({ reason, labels }) => (
        <p key={reason}>
          Variation du jour « — » pour {labels.join(', ')} : {reason}.
        </p>
      ))}
      <DiscardedQuoteNote items={items} />
    </div>
  );
}
