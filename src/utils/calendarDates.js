/**
 * Dates clés d'une action (F2-d, lot 2 du labo, tâche 5) : lecture de
 * `GET /ticker/{symbol}/calendar-dates`. Fonctions pures, aucun calcul : le
 * caractère passé ou à venir (`is_upcoming`) et les jours (`days_until`,
 * signés) sont servis par le back. Un `null` reste un `null`, jamais 0 — et un
 * `is_upcoming: null` n'est jamais lu « passé ».
 */
import { isoDay } from './portfolioDca.js';

export const HISTORY_SIZE = 8;

/** Même phrase que le calendrier des dividendes du portefeuille (`DividendsCalendarCard`). */
export const PAIR_INVERTED_SENTENCE =
  'paiement servi avant le détachement : les deux dates ne décrivent pas le même versement';

export const REASON_LABELS = {
  not_served_by_source: 'non servi par la source',
  source_unavailable: 'source indisponible',
};

/** Libellé d'un code ; un code absent de la table n'est jamais rendu vide. */
export function reasonLabel(code) {
  if (code == null) return null;
  return REASON_LABELS[code] ?? `motif non documenté (${code})`;
}

/** `true`, `false`, ou `null` quand le back ne tranche pas : jamais « passé ». */
export function readUpcoming(value) {
  return typeof value === 'boolean' ? value : null;
}

/** Date + son caractère passé / à venir ; l'inconnu est dit aussi. */
export function dayStatusLabel(iso, upcoming) {
  if (upcoming === true) return `${isoDay(iso)} (à venir)`;
  if (upcoming === false) return `${isoDay(iso)} (passé)`;
  return `${isoDay(iso)} (statut non servi)`;
}

/** Une date absente n'est jamais un tiret nu : le motif servi l'accompagne. */
export function missingDayLabel(label) {
  return `— (${label ?? 'aucun motif servi'})`;
}

/** Jours signés servis : « dans 8 jours », « il y a 72 jours ». */
export function daysPhrase(days) {
  if (days == null) return null;
  if (days === 0) return "aujourd'hui";
  const n = Math.abs(days);
  return days > 0 ? `dans ${n} jour${n > 1 ? 's' : ''}` : `il y a ${n} jour${n > 1 ? 's' : ''}`;
}

const triple = (b) => ({ low: b?.low ?? null, average: b?.average ?? null, high: b?.high ?? null });

function readDay(block) {
  if (!block || block.date == null) return null;
  return { date: block.date, daysUntil: block.days_until ?? null, upcoming: readUpcoming(block.is_upcoming) };
}

/** À venir d'abord (la plus proche en tête), puis passées (la plus récente en tête), 8 au plus. */
function readHistory(dates) {
  const rows = (dates ?? []).filter((d) => d?.date).map((d) => ({ date: d.date, upcoming: readUpcoming(d.is_upcoming) }));
  const upcoming = rows.filter((r) => r.upcoming === true).sort((a, b) => a.date.localeCompare(b.date));
  const past = rows.filter((r) => r.upcoming === false).sort((a, b) => b.date.localeCompare(a.date));
  const unknown = rows.filter((r) => r.upcoming === null).sort((a, b) => b.date.localeCompare(a.date));
  return [...upcoming, ...past, ...unknown].slice(0, HISTORY_SIZE);
}

function blockReason(block, d) {
  if (block?.date != null) return null;
  return reasonLabel(block?.unavailable_reason ?? d.unavailable_reason ?? null);
}

export function readCalendarDates(envelope) {
  const d = envelope?.data ?? {};
  // Une date passée n'est jamais « prochaine » : si la liste datée dit qu'elle
  // n'est plus à venir, la carte n'a pas de prochains résultats.
  const entry = (d.earnings_dates ?? []).find((e) => e?.date === d.next_earnings_date);
  const nextEarnings =
    d.next_earnings_date && entry?.is_upcoming !== false
      ? { date: d.next_earnings_date, daysUntil: entry?.days_until ?? null }
      : null;
  return {
    asOf: d.as_of ?? null,
    source: envelope?.source ?? null,
    note: d.note ?? null,
    nextEarnings,
    epsEstimates: triple(d.earnings_estimates),
    revenueEstimates: triple(d.revenue_estimates),
    exDividend: readDay(d.ex_dividend),
    payment: readDay(d.dividend_payment),
    // F171 (Z1-7) : `false` seulement quand les deux dates existent et que le
    // paiement précède le détachement (NESN.SW au MCP le 28/12 : payé le
    // 24/04/2025, détaché le 20/04/2026). `null` n'affirme rien.
    pairInverted: d.pair_consistent === false,
    earningsHistory: readHistory(d.earnings_dates),
    reasonLabel: reasonLabel(d.unavailable_reason ?? d.dividend_payment?.unavailable_reason ?? null),
    earningsReasonLabel: reasonLabel(d.unavailable_reason ?? null),
    exDividendReasonLabel: blockReason(d.ex_dividend, d),
    paymentReasonLabel: blockReason(d.dividend_payment, d),
  };
}
