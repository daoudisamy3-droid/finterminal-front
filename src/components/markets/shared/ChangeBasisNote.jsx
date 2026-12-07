import { changeBasisGroups } from '../../../utils/marketSession';
import { useMarketColors } from '../colors';

/** Sous un bloc : les variations du jour qui ne sont pas calculées contre la veille officielle (F94). Rien sinon. */
export default function ChangeBasisNote({ items }) {
  const C = useMarketColors();
  const groups = changeBasisGroups(items);
  if (groups.length === 0) return null;
  return (
    <div className="mt-2 text-[11px] space-y-0.5" style={{ color: C.textSecondary }} data-testid="change-basis">
      {groups.map(({ text, labels }) => (
        <p key={text}>
          Variation du jour de {labels.join(', ')} : {text}.
        </p>
      ))}
    </div>
  );
}
