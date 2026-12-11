// La séance de la veille sans clôture chez la source (F109, back D147-1) : le
// back la complète par la cotation qui la clôt, ou la laisse vide et dit
// pourquoi, sur la DERNIÈRE ligne (`closing_quote_check`). Vide, elle n'a pas de
// bougie : la phrase est alors la seule trace de la séance à l'écran.
import { CLOSING_QUOTE_LABELS as L } from '../components/prices/closingQuoteLabels.js';

export function closingQuoteNote(body) {
  const row = Array.isArray(body?.data) ? body.data.at(-1) : null;
  const check = row?.closing_quote_check;
  if (!check) return null;
  const date = String(row.Date).slice(0, 10);
  const head = L.session(`${date.slice(8, 10)}/${date.slice(5, 7)}`);
  if (check.status === 'filled') return `${head} : ${L.filled}.`;
  return `${head} : ${L.empty} ${L.reasons[check.reason] ?? L.unknown}.`;
}
