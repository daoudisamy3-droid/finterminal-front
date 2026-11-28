/**
 * Taux EUR/USD du jour (`GET /portfolio/fx/eurusd`) et contexte macro des
 * positions (`GET /portfolio/macro-context`) — F2-f, lot 2 du labo, tâche 7.
 *
 * Logique pure : aucun calcul de taux ici. `usd_to_eur` est SERVI (l'inverse
 * est fait côté back) ; le front ne divise rien.
 */

import { fxSourceLabel } from '../components/portfolio/labels.js';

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

/**
 * D'où vient le taux et de quand il date (`fx_source`, `fx_as_of`, back `#646`).
 * L'heure est TRANCHÉE dans l'ISO servi, jamais convertie ; « UTC » n'est écrit
 * que si l'ISO le porte. Absence, source inconnue ou serveur d'avant : « — ».
 */
export function fxProvenance(payload) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|\+00:00)?/.exec(
    typeof payload?.fx_as_of === 'string' ? payload.fx_as_of : ''
  );
  return {
    source: fxSourceLabel(payload?.fx_source) ?? '—',
    asOf: m ? `${m[3]}/${m[2]}/${m[1]} à ${m[4]}${m[5] ? ' UTC' : ''}` : '—',
  };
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
