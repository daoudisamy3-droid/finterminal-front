/**
 * Marchés › Devises — une paire en détail (F179).
 *
 * Lit `GET /api/v1/markets/forex/{pair}` (back R89-2d, `#1498`), servie sur les
 * taux de référence de la BCE depuis 1999 et par le même moteur que le détail
 * d'un secteur : ce module reprend les lectures de `sectorDetail.js` et n'ajoute
 * que ce qui diffère. Rien n'est calculé ici, chaque chiffre est SERVI.
 *
 * Ce qui diffère, et chaque point vient de la Phase 0 du back
 * (`docs/phase0/detail-devise-bce.md`) :
 *   - deux blocs de baisses, un par devise (`drawdown`, `drawdown_inverse`) :
 *     une paire n'a pas de sens privilégié, et les deux sens s'écartent de plus
 *     de 5 points sur les dix paires ;
 *   - les sauts au-delà du seuil, datés, sans qualificatif ;
 *   - les suites de fixings identiques, nommées sans couper la courbe.
 */

import { formatNumber, formatPercent } from './format.js';
import { dayDisplay } from './marketsSectorPerformance.js';
import {
  distributionView,
  drawdownView,
  monthDisplay,
  monthRow,
  pairs,
  pct,
  rollingView,
  seriesLine,
} from './sectorDetail.js';
import { ROLLING_KEYS } from '../components/markets/sectorPerformance/sectorDetailLabels.js';
import { FX_DETAIL_REASON_LABELS } from '../components/markets/forex/forexDetailLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Code d'une ligne de `/markets/forex` (clé « EUR/USD », symbole « EURUSD=X »)
 * tel que la route du détail l'attend : « EURUSD ». `null` si rien ne s'y lit.
 */
export function pairCode(key, item) {
  const fromSymbol = typeof item?.symbol === 'string' ? item.symbol.replace(/=X$/i, '') : '';
  if (/^[A-Z]{6}$/.test(fromSymbol)) return fromSymbol;
  const fromKey = typeof key === 'string' ? key.replace(/[/_\s-]/g, '') : '';
  return /^[A-Z]{6}$/.test(fromKey) ? fromKey : null;
}

function drawdownPair(block) {
  const view = drawdownView(block);
  return view ? { of: block?.of ?? null, ...view } : null;
}

function jumpsView(block) {
  const items = Array.isArray(block?.items) ? block.items : [];
  return {
    rule: block?.rule ?? null,
    items: items.map((j) => ({
      date: dayDisplay(j?.date),
      previous: dayDisplay(j?.previous_date),
      change: isNum(j?.change_pct) ? formatPercent(j.change_pct, { alreadyPercent: true }) : '—',
    })),
  };
}

function staleRunsView(block) {
  const items = Array.isArray(block?.items) ? block.items : [];
  return {
    rule: block?.rule ?? null,
    items: items.map((r) => ({
      first: dayDisplay(r?.first),
      last: dayDisplay(r?.last),
      fixings: isNum(r?.fixings) ? r.fixings : null,
      value: isNum(r?.value) ? formatNumber(r.value, 4) : '—',
    })),
  };
}

/** États : `pending`, `failed`, `none` (réponse sans chiffre), `ready`. */
export function fxDetailView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  const data = body.data;
  if (body.source === 'none' || data == null) {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'none',
      reason,
      reasonLabel: FX_DETAIL_REASON_LABELS[reason] ?? null,
      missingLeg: body.missing_leg ?? null,
    };
  }
  if (!data.level || !data.drawdown) return { state: 'failed' };
  const level = data.level;
  // La BCE publie chaque devise pour 1 EUR : une paire sans l'euro est un
  // croisement de deux séries, qui peut perdre des dates (`one_leg_dates`).
  const crossed = data.base_currency != null && data.quote_currency != null
    && data.base_currency !== 'EUR' && data.quote_currency !== 'EUR';
  return {
    state: 'ready',
    symbol: data.symbol ?? null,
    pair: data.pair ?? null,
    quoteUnit: data.quote_unit ?? null,
    construction: data.construction ?? null,
    crossed,
    oneLegDates: isNum(data.one_leg_dates) ? data.one_leg_dates : null,
    firstSession: dayDisplay(data.first_session),
    asOf: dayDisplay(data.as_of),
    sessions: isNum(data.sessions) ? data.sessions : null,
    droppedRows: isNum(data.dropped_rows) ? data.dropped_rows : null,
    basis: data.basis ?? null,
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
    rollingSampled: ROLLING_KEYS.some((key) => data.rolling_returns?.[key]?.sampling),
    drawdown: drawdownPair(data.drawdown),
    drawdownInverse: drawdownPair(data.drawdown_inverse),
    jumps: jumpsView(data.jumps),
    staleRuns: staleRunsView(data.stale_runs),
    months: Array.isArray(data.seasonality?.months) ? data.seasonality.months.map(monthRow) : [],
    seasonalityNote: data.seasonality?.note ?? null,
    distribution: distributionView(data.distribution),
  };
}
