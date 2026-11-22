/**
 * Portefeuille › DCA (F2-c, lot 2 du labo, tâche 4) — dividendes à venir.
 *
 * Sur `GET /api/v1/portfolio/dividends/calendar` (corps PLAT, `shape_version`
 * v1, toujours 200, `items: []` sur un portefeuille vide). Ce sont des DATES
 * annoncées par une source, pas un revenu : aucun montant n'est servi, aucun
 * n'est affiché, rien n'est additionné.
 *
 * - **Ordre servi**, jamais retrié (le back met déjà le à-venir en tête).
 * - **Un détachement passé dont le paiement est à venir** se dit « Paiement à
 *   venir » : le `status` du back ne regarde que le détachement, et une ligne
 *   « Passé » ferait croire que tout est réglé alors que l'argent n'est pas
 *   encore arrivé. Lu sur `dividend_payment.is_upcoming` SERVI.
 * - **Deux lignes, une cotation** (`AIXA` et `AIXA.DE`) : chacune garde sa
 *   ligne, et l'écran dit que c'est une seule date, pas deux dividendes.
 * - `days_until` est SERVI et signé ; une date absente reste « — » avec sa
 *   raison, jamais dérivée du détachement.
 */

import {
  CALENDAR_REASONS,
  CALENDAR_TIMING_LABELS,
  labelOrCode,
} from '../components/portfolio/dcaLabels.js';
import { isoDay } from './portfolioDca.js';

/** « dans 55 j », « aujourd'hui », « il y a 99 j » — sur le `days_until` servi. */
export function daysLabel(days) {
  if (days === null || days === undefined || Number.isNaN(days)) return null;
  if (days === 0) return 'aujourd’hui';
  return days > 0 ? `dans ${days} j` : `il y a ${-days} j`;
}

function timingOf(item) {
  if (item.status === 'upcoming') return 'upcoming';
  if (item.status === 'past') return item.dividend_payment?.is_upcoming === true ? 'payment_upcoming' : 'past';
  return null;
}

function readItem(item, quoteCounts) {
  const timing = timingOf(item);
  const ex = item.ex_dividend ?? {};
  const pay = item.dividend_payment ?? {};
  const shared = quoteCounts.get(item.quote_symbol) > 1;
  return {
    ticker: item.ticker,
    quoteSymbol: item.quote_symbol,
    // La cotation n'est écrite que si elle diffère du ticker (`AIXA` → `AIXA.DE`).
    quoteShown: item.quote_symbol && item.quote_symbol !== item.ticker ? item.quote_symbol : null,
    shared,
    timing,
    timingLabel: timing
      ? CALENDAR_TIMING_LABELS[timing]
      : labelOrCode(CALENDAR_REASONS, item.unavailable_reason) ?? 'non servi',
    exDate: ex.date ? isoDay(ex.date) : null,
    exWhen: daysLabel(ex.days_until),
    payDate: pay.date ? isoDay(pay.date) : null,
    payWhen: daysLabel(pay.days_until),
    payReason: pay.date ? null : labelOrCode(CALENDAR_REASONS, pay.unavailable_reason) ?? 'non servi',
    // `false` seulement quand les deux dates existent et sont à l'envers.
    pairInverted: item.pair_consistent === false,
  };
}

/**
 * États : `loading`, `failed`, `malformed`, `empty` (aucune ligne ouverte),
 * `ready`.
 */
export function calendarView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError) return { state: 'failed' };
  if (!body || typeof body !== 'object' || !Array.isArray(body.items)) return { state: 'malformed' };
  const head = {
    asOf: isoDay(body.as_of),
    count: body.count ?? body.items.length,
    upcomingCount: body.upcoming_count ?? null,
    note: body.note ?? null,
  };
  if (body.items.length === 0) return { state: 'empty', ...head };
  const quoteCounts = new Map();
  for (const it of body.items) {
    quoteCounts.set(it.quote_symbol, quoteCounts.has(it.quote_symbol) ? quoteCounts.get(it.quote_symbol) + 1 : 1);
  }
  return { state: 'ready', ...head, rows: body.items.map((it) => readItem(it, quoteCounts)) };
}
