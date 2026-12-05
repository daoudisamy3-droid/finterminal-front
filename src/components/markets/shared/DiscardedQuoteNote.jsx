import { discardedQuotes } from '../../../utils/marketSession';
import { formatNumber } from '../../../utils/format';
import { decimalsFor } from '../forex/forexUtils';

/** Quels points du samedi sont écartés, et d'où vient le cours affiché. Rien si aucun. */
export default function DiscardedQuoteNote({ items }) {
  return discardedQuotes(items).map(({ day, replacement, points }) => (
    <p key={`${day}|${replacement}`}>
      Point daté du {day} écarté :{' '}
      {points.map((p) => `${p.label} (${p.price === null ? '—' : formatNumber(p.price, decimalsFor(p.price))})`).join(', ')}
      {replacement ? ` ; ${replacement}` : ''}.
    </p>
  ));
}
