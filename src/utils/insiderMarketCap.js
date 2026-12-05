// La capitalisation qui sert de dénominateur au rapport « ventes /
// capitalisation » (back D102). Rien n'est recalculé : montant, source et date
// sont ceux du signal. Un serveur d'avant D102 ne sert que le montant.
import {
  MARKET_CAP_NO_DATE_LABELS,
  MARKET_CAP_SOURCE_LABELS,
} from '../components/smart-money/labels';

// L'heure est tranchée dans l'ISO : seul un décalage nul s'écrit « UTC », toute
// autre forme reste telle que servie.
const UTC_ISO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|\+00:00)$/;

function quoteDate(asOf) {
  const m = UTC_ISO.exec(asOf);
  return m ? `cours du ${m[3]}/${m[2]}/${m[1]} à ${m[4]} UTC` : `cours du ${asOf}`;
}

export function marketCapView(signal) {
  const amount = signal?.market_cap_usd;
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;

  const source = signal.market_cap_source;
  if (!source) return { amount, provenance: null };

  const reason = signal.market_cap_as_of_unavailable_reason;
  let date = null;
  if (signal.market_cap_as_of) date = quoteDate(signal.market_cap_as_of);
  else if (reason) date = MARKET_CAP_NO_DATE_LABELS[reason] ?? `date non servie (${reason})`;

  const label = MARKET_CAP_SOURCE_LABELS[source] ?? source;
  return { amount, provenance: [`Source : ${label}`, date].filter(Boolean).join(' · ') };
}
