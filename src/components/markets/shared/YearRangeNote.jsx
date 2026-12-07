import { yearRangeGroups } from '../../../utils/yearRange';
import { useMarketColors } from '../colors';

/** Clôtures ou séance, par ligne servie ; les lignes sont nommées quand la base ne vaut pas pour toutes (F100). */
export default function YearRangeNote({ items }) {
  const C = useMarketColors();
  return yearRangeGroups(items).map(({ text, labels, all }) => (
    <p key={text} data-testid="year-range-basis" className="text-[11px]" style={{ color: C.textSecondary }}>
      Plage 52 semaines, plus haut et plus bas{all ? '' : ` (${labels.join(', ')})`} : {text}.
    </p>
  ));
}
