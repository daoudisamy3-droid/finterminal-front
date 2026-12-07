import { discardedQuotes } from '../../../utils/marketSession';
import { formatNumber } from '../../../utils/format';
import { decimalsFor } from '../forex/forexUtils';

/**
 * Quels points publiés marché fermé sont écartés, et d'où vient le cours
 * affiché. Rien si aucun. Le jour seul ne suffit pas : un point du vendredi
 * soir (D115) porte le jour d'une séance ouverte, d'où « publié marché fermé ».
 */
export default function DiscardedQuoteNote({ items }) {
  return discardedQuotes(items).map(({ day, replacement, points }) => (
    <p key={`${day}|${replacement}`}>
      Point daté du {day}, publié marché fermé, écarté :{' '}
      {points.map((p) => `${p.label} (${p.price === null ? '—' : formatNumber(p.price, decimalsFor(p.price))})`).join(', ')}
      {replacement ? ` ; ${replacement}` : ''}.
    </p>
  ));
}
