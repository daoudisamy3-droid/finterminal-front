import { stoppedRowGroups } from '../../../utils/marketSession';
import { useMarketColors } from '../colors';

/** Le soir, les chiffres `subject` s'arrêtent à la clôture de 17 h à New York, pas le cours affiché (F105). */
export default function StoppedRowNote({ subject, items }) {
  const C = useMarketColors();
  return stoppedRowGroups(items).map(({ day, labels, all }) => (
    <p key={day ?? 'sans-date'} data-testid="stopped-row" className="text-[11px]" style={{ color: C.textSecondary }}>
      {subject}
      {all ? '' : ` (${labels.join(', ')})`} : arrêt à{' '}
      {day ? `la clôture du ${day}` : 'une clôture dont la date n’est pas servie'}, 17 h à New York. Le cours et la
      variation du jour, eux, sont ceux du moment.
    </p>
  ));
}
