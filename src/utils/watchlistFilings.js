/**
 * Les nouveaux dépôts SEC des titres suivis (R22-2).
 *
 * Entrée : `GET /api/v1/portfolio/watchlist/filings` (back `#305`, forme `v1`).
 * Enveloppe NUE (pas de `{source, data}`), toujours 200 : une watchlist vide
 * rend `items: []`, et chaque titre porte son `status` dans `symbols`.
 *
 * Règles :
 *  - la fenêtre et l'ordre sont ceux de l'HEURE D'ACCEPTATION (`accepted_at`,
 *    UTC) ; elle s'affiche en UTC, sans conversion de fuseau. La date de dépôt
 *    est montrée à côté parce qu'un dépôt accepté le soir à New York porte
 *    celle de la veille ;
 *  - une FAMILLE DE FORMULAIRE n'est pas une importance : « Initié » / « Autre »,
 *    ni couleur ni ordre propre ;
 *  - un titre sans ligne n'est pas un titre muet : `in_window` 0 se dit « aucun
 *    dépôt sur la période », `source_unavailable` se dit autrement ;
 *  - `out_of_coverage` (6525.T) est structurel, dit comme tel, sans nouvel essai ;
 *  - une heure absente garde sa date et sa raison, jamais une heure inventée.
 */

import { sessionInstantDisplay } from './watchlistMetrics.js';

const FAMILY_LABELS = {
  insider: 'Initié',
  other: 'Autre',
};

const STATUS_LABELS = {
  read: 'Index lu',
  out_of_coverage: 'Hors couverture SEC',
  not_in_sec_tickers: 'Absent de la table des émetteurs de la SEC',
  source_unavailable: 'Index non lu : source muette',
};

const TIME_REASONS = {
  not_published: 'heure non publiée',
};

/** `2026-11-16` → `16/11/2026`, tranché dans la chaîne ; sinon `null`. */
export function isoDayDisplay(iso) {
  if (typeof iso !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

function safeUrl(url) {
  return typeof url === 'string' && url.startsWith('https://www.sec.gov/') ? url : null;
}

function rowView(item, index) {
  const accepted = sessionInstantDisplay(item.accepted_at);
  const reason = item.accepted_at_unavailable_reason;
  return {
    key: item.accession ?? `${item.symbol}-${index}`,
    symbol: item.symbol,
    form: typeof item.form === 'string' && item.form !== '' ? item.form : null,
    family: item.family,
    familyLabel: FAMILY_LABELS[item.family] ?? null,
    items: Array.isArray(item.items) && item.items.length > 0 ? item.items : null,
    acceptedDisplay: accepted,
    // Pas d'heure lisible : on le dit, avec la raison servie si elle est connue.
    acceptedWhy: accepted ? null : TIME_REASONS[reason] ?? 'heure indisponible',
    filingDay: isoDayDisplay(item.filing_date),
    url: safeUrl(item.url),
  };
}

function symbolView(entry) {
  const label = STATUS_LABELS[entry.status] ?? null;
  const read = entry.status === 'read';
  return {
    symbol: entry.symbol,
    status: entry.status,
    statusLabel: label,
    inWindow: typeof entry.in_window === 'number' ? entry.in_window : null,
    // « aucun dépôt » seulement sur un titre LU : un titre non lu n'a rien dit.
    emptyWindow: read && entry.in_window === 0,
    latestDisplay: sessionInstantDisplay(entry.latest_accepted_at),
    reason: typeof entry.reason === 'string' && entry.reason !== '' ? entry.reason : null,
    retryable: entry.status === 'source_unavailable',
  };
}

/**
 * La vue du panneau. États : `pending`, `failed`, `empty` (aucun titre suivi),
 * `ready`. Un 200 sans dépôt mais avec des titres lus est `ready` : c'est un
 * fait (rien de nouveau), pas une absence de données.
 */
export function filingsView(data, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !data || !Array.isArray(data.items) || !Array.isArray(data.symbols)) {
    return { state: 'failed' };
  }
  if (data.symbols.length === 0 && data.items.length === 0) return { state: 'empty' };

  const rows = data.items.map(rowView);
  const insider = rows.filter((r) => r.family === 'insider');
  const other = rows.filter((r) => r.family !== 'insider');
  const symbols = data.symbols.map(symbolView);
  return {
    state: 'ready',
    rows,
    insider,
    other,
    symbols,
    total: typeof data.total === 'number' ? data.total : rows.length,
    count: typeof data.count === 'number' ? data.count : rows.length,
    truncated: data.truncated === true,
    days: data.window?.days ?? null,
    asOf: sessionInstantDisplay(data.as_of),
    freshnessNote:
      typeof data.freshness?.note === 'string' && data.freshness.note !== ''
        ? data.freshness.note
        : null,
    anyRetryable: symbols.some((s) => s.retryable),
  };
}

/** « 5 dépôts affichés sur 21 » quand la liste est coupée ; sinon `null`. */
export function filingsTruncationNotice(view) {
  if (!view || view.state !== 'ready' || !view.truncated) return null;
  return `Liste coupée : ${view.count} dépôt${view.count > 1 ? 's' : ''} affiché${
    view.count > 1 ? 's' : ''
  } sur ${view.total}, les plus récemment acceptés d’abord.`;
}

export const FILINGS_FAMILY_LABELS = FAMILY_LABELS;
export const FILINGS_STATUS_LABELS = STATUS_LABELS;
