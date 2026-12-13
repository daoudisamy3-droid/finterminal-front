/**
 * Événements › Réactions (F129).
 *
 * Lit `GET /api/v1/ticker/{s}/event-study?type=` (back `#1087`). Le front ne
 * calcule rien : chaque chiffre est SERVI, déjà en pour cent.
 */

import { formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import { alertShortLabel } from '../components/filings/alertLabels.js';
import {
  NOT_MEASURED_REASONS,
  REASONS,
  UNKNOWN_FILING,
} from '../components/calendar/eventStudyLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const signed = (v) => formatPercent(v, { alreadyPercent: true });
const unsigned = (v) => formatPercent(v, { alreadyPercent: true, withSign: false });
const day = (v) => (v ? formatDateShort(v) : '—');
const reason = (code) => (code ? (REASONS[code] ?? code) : null);

function summaryView(s) {
  if (!s) return null;
  return {
    events: isNum(s.events) ? s.events : null,
    mean: signed(s.mean_car_pct),
    error: unsigned(s.standard_error_pct),
    magnitude: unsigned(s.mean_abs_car_pct),
    reason: reason(s.unavailable_reason),
  };
}

function rowView(e) {
  const published = Array.isArray(e.published) ? e.published : [];
  const [before, zero, after] = Array.isArray(e.abnormal_pct) ? e.abnormal_pct : [];
  const near = e.confounded_with_earnings;
  return {
    key: e.day_zero,
    day: day(e.day_zero),
    amounts: published.map((p) => p.amount).filter(isNum),
    items: published
      .filter((p) => Array.isArray(p.types))
      .map((p) => ({
        key: p.accession ?? p.at,
        label: p.types.map((t) => alertShortLabel(t) ?? UNKNOWN_FILING).join(', '),
        url: p.url ?? null,
      })),
    before: signed(before),
    zero: signed(zero),
    after: signed(after),
    total: signed(e.car_pct),
    beta: formatNumber(e.beta, 2),
    used: isNum(e.estimation?.sessions_used) ? e.estimation.sessions_used : null,
    excluded: isNum(e.estimation?.sessions_excluded) ? e.estimation.sessions_excluded : null,
    nearEarnings: near === true ? 'oui' : near === false ? 'non' : '—',
  };
}

function notMeasured(list) {
  const counts = new Map();
  for (const e of Array.isArray(list) ? list : []) {
    counts.set(e.reason, (counts.get(e.reason) ?? 0) + 1);
  }
  return [...counts].map(([code, n]) => `${n}, ${NOT_MEASURED_REASONS[code] ?? code}`);
}

/** États : `pending`, `refused` (hors couverture), `failed`, `ready`. */
export function eventStudyView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (body?.unavailable) return { state: 'refused', reason: body.detail ?? null };
  const data = body?.data;
  if (isError || !data?.summary || !Array.isArray(data.events)) return { state: 'failed' };
  const method = data.method ?? {};
  return {
    state: 'ready',
    type: data.type,
    summary: summaryView(data.summary),
    without: summaryView(data.summary_without_confounded),
    ordinary: {
      magnitude: unsigned(data.ordinary?.mean_abs_car_pct),
      sessions: isNum(data.ordinary?.sessions) ? data.ordinary.sessions : null,
    },
    earningsReason: reason(data.earnings_unavailable_reason),
    overlapping: isNum(data.overlapping_windows) ? data.overlapping_windows : 0,
    rows: data.events.map(rowView),
    notMeasured: notMeasured(data.not_measured),
    benchmark: data.benchmark?.name ?? data.benchmark?.symbol ?? '—',
    method: {
      sessions: method.estimation_sessions,
      end: method.estimation_ends_at,
      minEvents: method.min_events_for_mean,
    },
    from: day(data.series?.first_session),
    to: day(data.series?.last_session),
    eventsFrom: data.sources?.events_from ? day(data.sources.events_from) : null,
  };
}
