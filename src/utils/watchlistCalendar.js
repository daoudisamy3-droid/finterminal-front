/**
 * Le panneau calendrier de la watchlist — vue PURE.
 *
 * Entrée : `GET /api/v1/portfolio/watchlist/calendar`. Chaque titre y est
 * interrogé par DEUX routes (`/earnings-calendar` et `/earnings-surprises`),
 * et le back QUALIFIE leur accord au lieu d'élire une date :
 *
 * | statut | `dates` servi |
 * |---|---|
 * | `confirmed` | une date, les deux routes |
 * | `estimated` | **les deux dates**, chacune avec sa route |
 * | `single_source` | une date, une route, et `single_source_cause` |
 * | `null` | `[]`, et `unavailable_reason` |
 *
 * ## Ce module ne choisit JAMAIS une date
 *
 * Sur `estimated`, les deux dates passent à l'écran, dans l'ordre servi
 * (chronologique), chacune avec la route et la source qui la portent. La
 * mesure back est 29 accords pour 34 désaccords sur 63 paires, et une
 * vérification contre l'émetteur sur deux cas seulement : rien n'autorise à
 * présenter l'une comme la bonne.
 *
 * Le TRI des lignes lit la date la plus proche (`dates[0]`). C'est un ordre de
 * lecture — « qu'est-ce qui arrive en premier » — et non une élection : la
 * ligne continue d'afficher toutes ses dates.
 *
 * Vérifié par `scripts/check-shown-routes.mjs` sur le payload RÉEL
 * du 2026-09-16.
 */

import { formatDateShort } from './date.js';
import { formatNumber } from './format.js';
import {
  calendarRouteLabel,
  calendarSourceLabel,
  calendarStatus,
  calendarUnavailableReasonLabel,
  singleSourceCauseLabel,
  skippedSourceReasonLabel,
} from '../components/portfolio/calendarLabels.js';

/** Détail d'UNE route pour une ligne : ce qu'elle a rendu, et d'où. */
function routeDetail(key, outcome) {
  const o = outcome ?? {};
  const skipped = Object.entries(o.skipped_sources ?? {})
    .map(([source, reason]) => ({
      source: calendarSourceLabel(source),
      reason: skippedSourceReasonLabel(reason),
    }))
    // Une source ou un motif inconnu ne s'affiche pas brut.
    .filter((s) => s.source && s.reason);
  return {
    key,
    label: calendarRouteLabel(key),
    source: calendarSourceLabel(o.source),
    nextDate: o.next_date ?? null,
    // La valeur telle que la source l'a écrite (yfinance porte une heure et un
    // décalage). Servie en infobulle : la date affichée est lue dans le
    // décalage de la source, jamais reconvertie.
    sourceValue: o.source_value ?? null,
    reason: calendarUnavailableReasonLabel(o.unavailable_reason),
    skipped,
  };
}

export function calendarRow(item) {
  const routes = item.routes ?? {};
  const routeDetails = Object.keys(routes)
    .sort()
    .map((key) => routeDetail(key, routes[key]))
    .filter((r) => r.label);
  const byKey = Object.fromEntries(routeDetails.map((r) => [r.key, r]));

  const dates = (item.dates ?? []).map((d) => ({
    date: d.date,
    dateLabel: formatDateShort(d.date),
    routes: (d.routes ?? [])
      .map((key) => {
        const detail = byKey[key];
        if (!detail) return null;
        return {
          key,
          label: detail.label,
          source: detail.source,
          sourceValue: detail.sourceValue,
        };
      })
      .filter(Boolean),
  }));

  const status = calendarStatus(item.status);
  return {
    symbol: item.symbol,
    statusKey: item.status ?? null,
    status,
    dates,
    firstDate: dates.length ? dates[0].date : null,
    spreadDays: item.spread_days ?? null,
    cause: singleSourceCauseLabel(item.single_source_cause),
    reason: calendarUnavailableReasonLabel(item.unavailable_reason),
    routeDetails,
  };
}

/**
 * Plus proche d'abord ; les lignes SANS date ferment la liste ; à date égale,
 * ordre alphabétique du symbole. Une comparaison de chaînes ISO suffit
 * (`YYYY-MM-DD`) et évite tout passage par un fuseau.
 */
export function sortCalendarRows(rows) {
  return [...rows].sort((a, b) => {
    if (a.firstDate && !b.firstDate) return -1;
    if (!a.firstDate && b.firstDate) return 1;
    if (a.firstDate && b.firstDate && a.firstDate !== b.firstDate) {
      return a.firstDate < b.firstDate ? -1 : 1;
    }
    return String(a.symbol).localeCompare(String(b.symbol));
  });
}

export function statusCounts(rows) {
  const counts = { confirmed: 0, estimated: 0, single_source: 0, undated: 0 };
  for (const row of rows) {
    if (row.statusKey && row.statusKey in counts) counts[row.statusKey] += 1;
    else if (!row.statusKey) counts.undated += 1;
  }
  return counts;
}

/** « 1 jour d'écart », « 2 jours d'écart ». `0` n'arrive pas sur `estimated`. */
export function spreadLabel(days) {
  if (days === null || days === undefined) return null;
  return `${formatNumber(days, 0)} jour${days > 1 ? 's' : ''} d’écart`;
}

export function calendarView(payload, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !payload || !Array.isArray(payload.items)) {
    return { state: 'failed' };
  }

  const rows = sortCalendarRows(payload.items.map(calendarRow));
  const count = payload.count ?? rows.length;
  const total = payload.total ?? count;
  return {
    state: rows.length === 0 ? 'empty' : 'ready',
    rows,
    counts: statusCounts(rows),
    asOf: payload.as_of ?? null,
    note: payload.note ?? null,
    count,
    total,
    maxSymbols: payload.max_symbols ?? null,
    truncated: total > count,
    hiddenCount: Math.max(0, total - count),
  };
}

export function calendarTruncationNotice(view) {
  if (!view?.truncated) return null;
  const n = view.hiddenCount;
  return n === 1
    ? `Calendrier tronqué : 1 favori n’est pas interrogé (plafond de ${view.maxSymbols}).`
    : `Calendrier tronqué : ${formatNumber(n, 0)} favoris ne sont pas interrogés (plafond de ${view.maxSymbols}).`;
}
