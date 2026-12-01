/**
 * `GET /api/v1/portfolio/dividends/unrecorded` (back 26-3, F51), corps PLAT :
 * `missing` (versé, pas saisi), `awaiting` (pas encore en retard),
 * `unavailable` (source muette : on ne sait rien de ces lignes). Rien n'est
 * trié, additionné ni recalculé : l'ordre et les montants sont ceux servis.
 */
import { formatCurrency } from './format.js';

// « 2026-08-14 » → « 14/08/2026 », sans conversion de fuseau.
const day = (iso) =>
  typeof iso === 'string' && iso.length >= 10
    ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    : '—';

const line = (r) => ({
  key: `${r.isin ?? r.ticker}-${r.ex_date}`,
  ticker: r.ticker,
  exDate: day(r.ex_date),
  paidBy: day(r.paid_by),
  // `currency: null` = ordres en deux devises : le montant reste nu.
  gross: formatCurrency(r.gross_expected, r.currency),
  currencyUnknown: !r.currency,
});

export function unrecordedView(data, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError) return { state: 'failed' };
  if (![data?.missing, data?.awaiting, data?.unavailable].every(Array.isArray)) {
    return { state: 'malformed' };
  }
  const missing = data.missing.map(line);
  const awaiting = data.awaiting.map(line);
  const unverified = data.unavailable.map((u) => (u.tickers ?? []).join(' / '));
  return {
    state: 'ready',
    missing,
    awaiting,
    unverified,
    // « Aucun » n'est vrai que si toutes les lignes ont été vérifiées.
    allClear: missing.length === 0 && awaiting.length === 0 && unverified.length === 0,
    paidWithinDays: data.paid_within_days ?? null,
    asOf: day(data.as_of),
  };
}
