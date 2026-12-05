/**
 * Calendrier des IPO — vue PURE de `GET /api/v1/markets/ipo-calendar`.
 *
 * Le back interroge Finnhub sur les 30 jours à venir et relaie `ipoCalendar`
 * tel quel, caché 1 h. Enveloppe : `{source, data, cached}`.
 *
 * ## Trois réponses 200, trois états distincts
 *
 * | `source` | `data` | état |
 * |---|---|---|
 * | `"none"` | `[]` | `unavailable` — rien de lu, `unavailable_reason` dit pourquoi |
 * | `"finnhub"` | `[]` | `empty` — Finnhub n'en liste aucune |
 * | `"finnhub"` | lignes | `ready` |
 *
 * Confondre les deux premiers dirait « aucune IPO » quand on n'a rien pu lire.
 * Et même `empty` ne dit pas qu'aucune n'est prévue : mesuré au back (D104-0),
 * la liste vide n'est établie ni comme vraie ni comme fausse.
 *
 * ## Deux faux chiffres de Finnhub, neutralisés
 *
 * - `price` est une CHAÎNE de fourchette (`"18.00-20.00"`), un nombre, ou
 *   `null` quand le prix n'est pas encore fixé.
 * - `totalSharesValue` vaut **`0`** quand le prix est absent (mesuré le
 *   2026-09-16 : `PTT`, `price: null`, `totalSharesValue: 0`). Ce zéro n'est
 *   pas un montant levé nul, c'est un produit par un prix manquant : il est
 *   rendu comme une absence, avec sa raison. Un `0` accompagné d'un prix, lui,
 *   resterait affiché.
 *
 * ## Aucune devise affichée
 *
 * Finnhub ne sert pas la devise de l'opération. Les places observées sont
 * américaines, mais le payload ne le garantit pas : les montants sont donc
 * des nombres nus, et l'écran le dit.
 *
 * Vérifié par `scripts/check-shown-routes.mjs`.
 */

import { formatDateShort } from './date.js';
import { formatLargeNumber, formatNumber } from './format.js';

export const IPO_STATUSES = {
  expected: 'attendue',
  priced: 'prix fixé',
  filed: 'dossier déposé',
  withdrawn: 'retirée',
};

export function ipoStatusLabel(status) {
  if (!status) return null;
  return IPO_STATUSES[status] ?? null;
}

export const IPO_SOURCES = { finnhub: 'Finnhub' };

export function ipoSourceLabel(source) {
  if (!source || source === 'none') return null;
  return IPO_SOURCES[source] ?? null;
}

const IPO_UNAVAILABLE_REASONS = {
  client_missing: 'Finnhub n’est pas configuré sur le serveur.',
  source_unavailable: 'La lecture chez Finnhub a échoué.',
  unexpected_shape: 'Finnhub a répondu dans une forme inattendue.',
};

/** Pourquoi la liste n'a pas pu être lue. Sans raison servie (avant D104), les
 *  deux causes que le serveur ne séparait pas. */
export function ipoUnavailableSentence(reason) {
  if (!reason) return 'Finnhub n’a pas répondu ou n’est pas configuré sur le serveur.';
  return IPO_UNAVAILABLE_REASONS[reason] ?? `Raison servie non reconnue : ${reason}.`;
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** `"18.00-20.00"` → `{low: 18, high: 20}` ; `15` → `{low: 15, high: 15}`. */
export function parseIpoPrice(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? { low: value, high: value } : null;
  }
  const parts = String(value)
    .split('-')
    .map((p) => toNumber(p.trim()));
  if (parts.length === 1 && parts[0] !== null) return { low: parts[0], high: parts[0] };
  if (parts.length === 2 && parts[0] !== null && parts[1] !== null) {
    return { low: Math.min(parts[0], parts[1]), high: Math.max(parts[0], parts[1]) };
  }
  return null;
}

export function priceLabel(price) {
  if (!price) return '—';
  if (price.low === price.high) return formatNumber(price.low, 2);
  return `${formatNumber(price.low, 2)} – ${formatNumber(price.high, 2)}`;
}

export function ipoRow(item) {
  const price = parseIpoPrice(item.price);
  const rawValue = toNumber(item.totalSharesValue);
  // Le zéro-produit : pas de prix, donc pas de montant.
  const valueMissingBecausePrice = rawValue === 0 && price === null;
  return {
    date: item.date ?? null,
    dateLabel: formatDateShort(item.date),
    symbol: item.symbol || null,
    name: item.name || null,
    exchange: item.exchange || null,
    status: ipoStatusLabel(item.status),
    price,
    priceLabel: priceLabel(price),
    shares: toNumber(item.numberOfShares),
    value: valueMissingBecausePrice ? null : rawValue,
    valueWhy: valueMissingBecausePrice
      ? 'prix non fixé : Finnhub sert 0 faute de prix, ce n’est pas un montant'
      : null,
  };
}

/** Date croissante, puis nom. Les lignes sans date ferment la liste. */
export function sortIpoRows(rows) {
  return [...rows].sort((a, b) => {
    if (a.date && !b.date) return -1;
    if (!a.date && b.date) return 1;
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return String(a.name ?? '').localeCompare(String(b.name ?? ''));
  });
}

export function ipoView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !response || typeof response !== 'object') return { state: 'failed' };
  if (response.source === 'none') {
    return { state: 'unavailable', why: ipoUnavailableSentence(response.unavailable_reason) };
  }
  if (!Array.isArray(response.data)) return { state: 'failed' };

  const rows = sortIpoRows(response.data.map(ipoRow));
  return {
    state: rows.length === 0 ? 'empty' : 'ready',
    source: ipoSourceLabel(response.source),
    // `cached` n'est posé que par le back ; son absence n'est pas « frais ».
    cached: typeof response.cached === 'boolean' ? response.cached : null,
    rows,
    count: rows.length,
    first: rows[0]?.date ?? null,
    last: rows[rows.length - 1]?.date ?? null,
  };
}

export function cacheLabel(cached) {
  if (cached === true) return 'servi depuis le cache du serveur (1 h au plus)';
  if (cached === false) return 'lu chez la source à cette requête';
  return null;
}

/** Un nombre d'actions ou un montant, sans unité monétaire. */
export function formatCount(value) {
  if (value === null || value === undefined) return '—';
  if (Math.abs(value) < 1e3) return formatNumber(value, 0);
  // `formatLargeNumber` suffixe l'unité après une espace : sans unité, elle
  // traînerait en fin de chaîne.
  return formatLargeNumber(value, '').trim();
}
