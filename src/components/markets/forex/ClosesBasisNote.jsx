import { closesBasisGroups } from '../../../utils/marketSession';
import { useMarketColors } from '../colors';

/** Sur quoi reposent les chiffres `subject` ; les paires sont nommées quand la base ne vaut pas pour toutes. */
export default function ClosesBasisNote({ subject, items }) {
  const C = useMarketColors();
  return closesBasisGroups(items).map(({ text, warning, labels, all }) => (
    <p key={text} data-testid="closes-basis" className="text-[11px]" style={{ color: warning ? C.amber : C.textSecondary }}>
      {warning ? 'Attention — ' : ''}
      {subject}
      {all ? '' : ` (${labels.join(', ')})`} : {text}.
    </p>
  ));
}
