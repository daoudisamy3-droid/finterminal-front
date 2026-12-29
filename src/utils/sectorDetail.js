/**
 * Marchés › Secteurs — vue détaillée d'un secteur (F128).
 *
 * Lit `GET /api/v1/markets/sector-performance/{symbol}` (back `#1082`). Le
 * front ne calcule rien : chaque chiffre est SERVI, ce module ne fait que le
 * mettre en forme. Les unités sont déjà des POUR CENT ici (la liste des
 * performances, elle, sert des ratios).
 */

import { formatNumber, formatPercent } from './format.js';
import { dayDisplay } from './marketsSectorPerformance.js';
import {
  DETAIL_REASON_LABELS,
  FREQUENCY_LABELS,
  HISTORY_REASON_LABELS,
  MONTH_NAMES,
  ROLLING_KEYS,
  ROLLING_LABELS,
  SOURCE_LABELS,
} from '../components/markets/sectorPerformance/sectorDetailLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** « 2026-11 » → « 11/2026 » ; autre forme → telle quelle. */
export function monthDisplay(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})$/.exec(value);
  return m ? `${m[2]}/${m[1]}` : value;
}

export const pct = (v, options) => formatPercent(v, { alreadyPercent: true, ...options });

/** Début, source et fréquence d'une série : ce que chaque bloc écrit. */
export function seriesLine(block) {
  if (!block) return null;
  const first = /^\d{4}-\d{2}$/.test(block.first ?? '') ? monthDisplay(block.first) : dayDisplay(block.first);
  return [
    first ? `depuis ${/^\d{2}\/\d{4}$/.test(first) ? first : `le ${first}`}` : 'début non servi',
    `source ${SOURCE_LABELS[block.source] ?? block.source ?? 'non servie'}`,
    FREQUENCY_LABELS[block.frequency] ?? block.frequency ?? 'fréquence non servie',
  ].join(' · ');
}

export const pairs = (block, keyName) =>
  Array.isArray(block?.points)
    ? block.points.map(([when, value]) => ({ [keyName]: when, value: isNum(value) ? value : null }))
    : [];

function extreme(e) {
  if (!e || !isNum(e.value_pct)) return { value: '—', month: null };
  return { value: pct(e.value_pct), month: monthDisplay(e.month) };
}

// Depuis que la courbe ne garde qu'une fin d'année par point (`annual_last`),
// le `n` servi compte les POINTS de la courbe (27 sur EUR/USD à 1 an), quand
// `negative` compte TOUS les mois (154 sur 323, `months_computed`) : « 154 sur
// 27 ». Le compte des mois prime ; sans lui (séries d'avant), `n` est ce compte.
export function rollingView(key, block) {
  const reason = block?.unavailable_reason ?? null;
  return {
    key,
    label: ROLLING_LABELS[key],
    line: seriesLine(block),
    reasonLabel: reason ? (HISTORY_REASON_LABELS[reason] ?? reason) : null,
    latest: extreme(block?.latest),
    min: extreme(block?.min),
    max: extreme(block?.max),
    median: pct(block?.median_pct),
    negative: isNum(block?.negative) ? block.negative : null,
    n: isNum(block?.months_computed) ? block.months_computed : isNum(block?.n) ? block.n : null,
    points: pairs(block, 'month'),
  };
}

export function drawdownView(d) {
  if (!d) return null;
  let recovery = null;
  if (d.recovered === true) recovery = `niveau d’avant la baisse retrouvé le ${dayDisplay(d.recovery_date)}`;
  else if (d.recovered === false) recovery = 'niveau d’avant la baisse pas encore retrouvé';
  return {
    line: seriesLine(d.underwater),
    max: pct(d.max_drawdown_pct),
    peak: dayDisplay(d.peak_date),
    trough: dayDisplay(d.trough_date),
    recovery,
    current: pct(d.current_drawdown_pct),
    currentPeak: dayDisplay(d.current_peak_date),
    points: pairs(d.underwater, 'date'),
  };
}

export function monthRow(row) {
  const n = isNum(row?.n) ? row.n : null;
  return {
    month: row?.month ?? null,
    name: MONTH_NAMES[(row?.month ?? 0) - 1] ?? String(row?.month ?? '—'),
    n,
    mean: pct(row?.mean_pct),
    median: pct(row?.median_pct),
    min: pct(row?.min_pct),
    max: pct(row?.max_pct),
    negative: isNum(row?.negative) ? row.negative : null,
  };
}

export function distributionView(d) {
  if (!d) return null;
  const reason = d.unavailable_reason ?? null;
  return {
    reasonLabel: reason ? (HISTORY_REASON_LABELS[reason] ?? reason) : null,
    n: isNum(d.n) ? d.n : null,
    mean: pct(d.mean_pct),
    deviation: pct(d.standard_deviation_pct, { withSign: false }),
    q1: pct(d.q1_pct),
    median: pct(d.median_pct),
    q3: pct(d.q3_pct),
    min: extreme(d.min),
    max: extreme(d.max),
    negative: isNum(d.negative) ? d.negative : null,
  };
}

/** États : `pending`, `failed`, `none` (réponse sans chiffre), `ready`. */
export function sectorDetailView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  const data = body.data;
  if (body.source === 'none' || data == null) {
    const reason = body.unavailable_reason ?? null;
    return { state: 'none', reason, reasonLabel: DETAIL_REASON_LABELS[reason] ?? null };
  }
  if (!data.level || !data.drawdown) return { state: 'failed' };
  const level = data.level;
  return {
    state: 'ready',
    symbol: data.symbol ?? null,
    gicsSector: data.gics_sector ?? null,
    firstSession: dayDisplay(data.first_session),
    asOf: dayDisplay(data.as_of),
    excludedPartial: dayDisplay(data.excluded_partial),
    droppedRows: isNum(data.dropped_rows) ? data.dropped_rows : null,
    basis: data.basis ?? null,
    basisReason: data.basis_unavailable_reason ?? null,
    monthDefinition: data.month_definition ?? null,
    level: {
      line: seriesLine(level),
      latest: isNum(level.latest?.level) ? formatNumber(level.latest.level, 1) : '—',
      latestDate: dayDisplay(level.latest?.date),
      points: pairs(level, 'date'),
    },
    running: data.running_month
      ? { month: monthDisplay(data.running_month.month), asOf: dayDisplay(data.running_month.as_of), value: pct(data.running_month.return_pct) }
      : null,
    missingMonths: Array.isArray(data.monthly_returns?.missing_months) ? data.monthly_returns.missing_months.map(monthDisplay) : [],
    returnsLine: seriesLine(data.monthly_returns),
    rolling: ROLLING_KEYS.map((key) => rollingView(key, data.rolling_returns?.[key])),
    drawdown: drawdownView(data.drawdown),
    months: Array.isArray(data.seasonality?.months) ? data.seasonality.months.map(monthRow) : [],
    seasonalityNote: data.seasonality?.note ?? null,
    distribution: distributionView(data.distribution),
  };
}
