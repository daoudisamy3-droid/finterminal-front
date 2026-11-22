/**
 * Taux EUR/USD du jour (`GET /portfolio/fx/eurusd`) et contexte macro des
 * positions (`GET /portfolio/macro-context`) — F2-f, lot 2 du labo, tâche 7.
 *
 * Logique pure : aucun calcul de taux ici. `usd_to_eur` est SERVI (l'inverse
 * est fait côté back) ; le front ne divise rien.
 */

/** Phrase rendue telle quelle : la route ne sert ni source ni date. */
export const FX_NO_SOURCE = 'Source et date non servies par le back';

function finite(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * `{ rate, usdToEur }` lus tels que servis, ou `null` si `rate` est absent
 * (source muette : la route répond 200 avec `rate: null`).
 */
export function readEurUsd(payload) {
  const rate = finite(payload?.rate);
  if (rate === null) return null;
  return { rate, usdToEur: finite(payload?.usd_to_eur) };
}

/** États de la carte du taux : loading, failed, silent, ok. */
export function eurUsdView(payload, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError || !payload || typeof payload !== 'object') return { state: 'failed' };
  const read = readEurUsd(payload);
  if (!read) return { state: 'silent' };
  return { state: 'ok', ...read };
}

/**
 * Contexte macro : les lignes servies, dans l'ordre servi, et celles qui ne
 * portent NI indice NI matière. Le back rend `index_ref: null` aussi bien
 * quand aucun rapprochement n'existe que quand la cotation de l'indice a
 * manqué : l'écran ne nomme donc aucune cause.
 */
export function macroContextView(payload, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError) return { state: 'failed' };
  const lines = payload?.positions_with_index;
  if (!Array.isArray(lines)) return { state: 'malformed' };
  if (lines.length === 0) return { state: 'empty' };
  const withIndex = lines.filter((p) => p.index_ref);
  const withCommodities = lines.filter((p) => Array.isArray(p.commodities) && p.commodities.length > 0);
  const bare = lines
    .filter((p) => !p.index_ref && !(Array.isArray(p.commodities) && p.commodities.length > 0))
    .map((p) => p.ticker);
  return {
    state: 'ok',
    count: lines.length,
    withIndex: withIndex.length,
    withCommodities: withCommodities.length,
    bare,
  };
}
