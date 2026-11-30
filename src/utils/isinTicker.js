/**
 * Le ticker d'un ISIN à la saisie (F49) — `GET /portfolio/isin/{isin}`.
 *
 * Le ticker ne vient QUE des opérations déjà saisies. Les cotations de
 * l'univers sont des propositions : le back a mesuré qu'elles ne résolvent pas
 * un ISIN (ADR de RIO, AIXA.DE entre deux places), donc aucune n'est choisie ici.
 */

/** Le code à demander, ou `null` tant que l'ISIN n'a pas ses 12 caractères. */
export function isinQuery(raw) {
  const code = String(raw ?? '').trim().toUpperCase();
  // La clé de contrôle n'est PAS recalculée ici : la route la juge (422).
  return code.length >= 12 ? code : null;
}

/** La réponse de la route, ou `null` quand il n'y a rien à lire. */
export function isinView(data) {
  if (!data) return null;
  if (data.invalid) return { state: 'invalid', detail: data.detail };
  const proposals = Array.isArray(data.proposals) ? data.proposals : [];
  const entered = Array.isArray(data.entered_tickers) ? data.entered_tickers : [];
  const rest = { entered, proposals, note: data.proposals_note ?? null };
  if (data.ticker) return { state: 'entered', ticker: data.ticker, ...rest };
  if (data.ticker_unavailable_reason === 'several_tickers') return { state: 'several', ...rest };
  if (data.ticker_unavailable_reason === 'never_entered') return { state: 'never', ...rest };
  return { state: 'unknown', reason: data.ticker_unavailable_reason ?? null, ...rest };
}

/**
 * Ce que devient la case Titre quand la lecture change. `auto` est le ticker que
 * l'ISIN a posé : lui seul peut être remplacé ou retiré, jamais une frappe.
 */
export function nextTicker(ticker, auto, view) {
  const replaceable = ticker === '' || ticker === auto;
  if (view?.state === 'entered' && replaceable) return { ticker: view.ticker, auto: view.ticker };
  if (auto !== null && ticker === auto) return { ticker: '', auto: null };
  return { ticker, auto: null };
}

/** « « A » et « B » » */
export const named = (tickers) => tickers.map((t) => `« ${t} »`).join(' et ');
