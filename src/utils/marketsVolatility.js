/**
 * Futures VIX, indices de volatilité Cboe et SKEW (R23-2).
 *
 * Entrée : `GET /api/v1/markets/volatility` (back `#307`, forme `v1`), enveloppe
 * `{source, data}`, toujours 200. Trois blocs — `curve`, `indices`,
 * `skew_history` — chacun avec son `status` : on lit le `status` AVANT les
 * valeurs, et une panne d'un bloc ne retire jamais les deux autres.
 *
 * Règles :
 *  - AUCUNE pente n'est qualifiée (ni contango, ni backwardation) et aucun
 *    signal : la courbe se montre, elle ne se juge pas ;
 *  - la séance de la courbe est la dernière séance `XCBF` close ; si le fichier
 *    du jour n'est pas encore publié (`settlement_pending: true`), c'est la
 *    séance précédente qui est servie et l'écran le dit. `settlement_pending:
 *    null` est un TROISIÈME état — le délai est inconnu —, jamais « non » ;
 *  - l'heure d'une cotation s'affiche telle que Cboe l'écrit (New York, sans
 *    fuseau dans la source) ET en UTC converti par le back ; l'heure de la
 *    réponse (`as_of`) n'est jamais celle de la donnée ;
 *  - le SKEW annuel finit à `history_last_date`, qui peut précéder la cotation
 *    du jour : les deux dates sont montrées, jamais confondues ;
 *  - `0` est une mesure, `null` une absence : `??` partout, jamais `||` sur une
 *    valeur numérique.
 */

import { isoDayDisplay } from './watchlistFilings.js';
import { sessionInstantDisplay } from './watchlistMetrics.js';

const INDEX_LABELS = {
  VIX: 'VIX — volatilité implicite à 30 jours',
  VIX9D: 'VIX9D — 9 jours',
  VIX3M: 'VIX3M — 3 mois',
  VIX6M: 'VIX6M — 6 mois',
  VVIX: 'VVIX — volatilité du VIX',
  SKEW: 'SKEW — asymétrie des options',
  VIX1D: 'VIX1D — 1 jour',
};

const BLOCK_REASONS = {
  source_unavailable: 'la source Cboe n’a pas répondu',
};

/** `2026-11-16T16:15:01` → `16/11 à 16:15` ; sinon `null`. Tel qu'écrit, sans fuseau. */
export function newYorkTimeDisplay(iso) {
  if (typeof iso !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/.exec(iso);
  return m ? `${m[3]}/${m[2]} à ${m[4]}:${m[5]}` : null;
}

function reasonLabel(reason) {
  if (typeof reason !== 'string' || reason === '') return null;
  return BLOCK_REASONS[reason] ?? reason;
}

function isNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function curveView(curve) {
  if (!curve || typeof curve !== 'object') return { status: 'missing' };
  if (curve.status !== 'ok') {
    return {
      status: 'unavailable',
      reason: reasonLabel(curve.unavailable_reason),
      requestedDay: isoDayDisplay(curve.requested_session_date),
    };
  }
  const contracts = (Array.isArray(curve.contracts) ? curve.contracts : []).map((c) => ({
    symbol: c.symbol,
    expiryDisplay: isoDayDisplay(c.expiry),
    daysToExpiry: isNumber(c.days_to_expiry) ? c.days_to_expiry : null,
    settlement: isNumber(c.settlement) ? c.settlement : null,
  }));
  const pending = curve.settlement_pending;
  return {
    status: 'ok',
    contracts,
    sessionDay: isoDayDisplay(curve.session_date),
    requestedDay: isoDayDisplay(curve.requested_session_date),
    // Trois états : `true` (la veille est servie), `false`, `null` (inconnu).
    pending: pending === true ? 'yes' : pending === false ? 'no' : 'unknown',
    weeklyExcluded: isNumber(curve.weekly_excluded) ? curve.weekly_excluded : null,
    weeklyReason:
      typeof curve.weekly_excluded_reason === 'string' ? curve.weekly_excluded_reason : null,
    plotted: contracts.filter((c) => c.daysToExpiry !== null && c.settlement !== null),
  };
}

function indexRow(item) {
  const ok = item.status === 'ok';
  return {
    symbol: item.symbol,
    label: INDEX_LABELS[item.symbol] ?? null,
    status: ok ? 'ok' : 'unavailable',
    reason: ok ? null : reasonLabel(item.unavailable_reason),
    value: isNumber(item.value) ? item.value : null,
    change: isNumber(item.change) ? item.change : null,
    changePct: isNumber(item.change_pct) ? item.change_pct : null,
    prevClose: isNumber(item.prev_close) ? item.prev_close : null,
    newYorkTime: newYorkTimeDisplay(item.last_trade_time_new_york),
    utcTime: sessionInstantDisplay(item.last_trade_time_utc),
  };
}

function skewView(skew) {
  if (!skew || typeof skew !== 'object') return { status: 'missing' };
  if (skew.status !== 'ok') {
    return { status: 'unavailable', reason: reasonLabel(skew.unavailable_reason) };
  }
  const points = (Array.isArray(skew.points) ? skew.points : [])
    .filter((p) => typeof p.date === 'string' && isNumber(p.value))
    .map((p) => ({ date: p.date, value: p.value }));
  return {
    status: points.length > 0 ? 'ok' : 'unavailable',
    reason: points.length > 0 ? null : 'aucun point servi',
    points,
    lastDay: isoDayDisplay(skew.history_last_date),
    firstDay: points.length > 0 ? isoDayDisplay(points[0].date) : null,
    windowDays: isNumber(skew.window_days) ? skew.window_days : null,
  };
}

/**
 * La vue de l'onglet. États : `pending`, `failed` (requête en erreur ou corps
 * illisible), `none` (200 sans aucun bloc servi : Cboe muet ou client absent),
 * `ready`.
 */
export function volatilityView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  if (body.data === null || body.data === undefined) {
    return { state: 'none', reason: reasonLabel(body.unavailable_reason) };
  }
  const data = body.data;
  const curve = curveView(data.curve);
  const indices = (Array.isArray(data.indices) ? data.indices : []).map(indexRow);
  const skew = skewView(data.skew_history);
  const anyServed =
    curve.status === 'ok' || skew.status === 'ok' || indices.some((i) => i.status === 'ok');
  return {
    state: anyServed ? 'ready' : 'none',
    reason: anyServed ? null : 'Cboe n’a répondu sur aucun des trois blocs',
    curve,
    indices,
    skew,
    asOf: sessionInstantDisplay(data.as_of),
  };
}

/** « +3,61 » / « -0,81 » / « 0,00 » : le signe est celui du nombre servi. */
export function signedNumber(value, decimals, format) {
  if (!isNumber(value)) return '—';
  return `${value > 0 ? '+' : ''}${format(value, decimals)}`;
}

export const VOLATILITY_INDEX_LABELS = INDEX_LABELS;
