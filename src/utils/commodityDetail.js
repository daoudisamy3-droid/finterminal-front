/**
 * Marchés › Matières premières — un contrat en détail (F180).
 *
 * Lit `GET /api/v1/markets/commodities/{symbol}` (back R89-3b, `#1501`), servie
 * par le même moteur que le détail d'un secteur ou d'une paire : ce module
 * reprend les lectures de `sectorDetail.js` et n'ajoute que ce qui diffère.
 * Rien n'est calculé ici, chaque chiffre est SERVI.
 *
 * Ce qui diffère, et chaque point vient de la Phase 0 du back
 * (`docs/phase0/detail-matiere.md`) :
 *   - quatre contrats sur neuf ont une vue quotidienne (Brent, cuivre, blé,
 *     maïs) ; les cinq autres sont REFUSÉS par la mesure et la réponse dit
 *     pourquoi, avec des dates (`refusal.detail`) : jamais une courbe vide ;
 *   - la base nomme le prix : contrat le plus proche, changements d'échéance
 *     sans raccord (« Chicago » pour le blé et le maïs) ;
 *   - la moyenne mensuelle de la Banque mondiale est un NIVEAU seul, dans son
 *     unité, à part : une moyenne lisse les variations, elle n'a ni rendement
 *     ni baisse, et ne se pose jamais sur l'axe de la base 100.
 */

import { formatNumber } from './format.js';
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
import { COMMODITY_LABELS } from '../components/markets/labels.js';
import {
  COMMODITY_DAILY_REASON_LABELS,
  COMMODITY_REFERENCE_REASON_LABELS,
} from '../components/markets/commodities/commodityDetailLabels.js';
import { psReason } from '../components/markets/commodities/pinkSheetLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Code d'une carte de `/markets/commodities` (« BRENT ») tel que la route du
 * détail l'accepte : les neuf noms de la liste, et rien d'autre.
 */
export function commodityCode(key) {
  return typeof key === 'string' && Object.hasOwn(COMMODITY_LABELS, key) ? key : null;
}

/** Un niveau de la référence : deux décimales sous 100 (Brent 1960 : 1,6 $/bbl), aucune au-delà. */
export function referenceNumber(v) {
  if (!isNum(v)) return '—';
  return formatNumber(v, Math.abs(v) < 100 ? 2 : 0);
}

export function referenceView(block) {
  if (!block || typeof block !== 'object') return null;
  const common = {
    label: block.label ?? null,
    definition: block.definition ?? null,
    price: block.price ?? null,
  };
  const reason = block.unavailable_reason ?? null;
  if (reason) {
    return {
      ...common,
      available: false,
      reason,
      reasonLabel: COMMODITY_REFERENCE_REASON_LABELS[reason] ?? psReason(reason) ?? null,
    };
  }
  const points = pairs(block, 'month');
  const last = [...points].reverse().find((p) => p.value != null) ?? null;
  return {
    ...common,
    available: true,
    unit: block.unit ?? null,
    vintage: block.vintage ?? null,
    sourceUrl: typeof block.source_url === 'string' && /^https:\/\//.test(block.source_url) ? block.source_url : null,
    line: seriesLine(block),
    n: isNum(block.n) ? block.n : null,
    latest: last ? { value: referenceNumber(last.value), month: monthDisplay(last.month) } : null,
    points,
  };
}

/**
 * États : `pending`, `failed`, `none` (réponse sans chiffre), `refused` (refus
 * mesuré, référence seule), `reference` (vue quotidienne muette, référence
 * seule), `ready`.
 */
export function commodityDetailView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  const data = body.data;
  if (body.source === 'none' || data == null) {
    const reason = body.unavailable_reason ?? null;
    const referenceReason = body.reference_unavailable_reason ?? null;
    return {
      state: 'none',
      reason,
      reasonLabel: COMMODITY_DAILY_REASON_LABELS[reason] ?? null,
      referenceReason,
      referenceReasonLabel: referenceReason
        ? (COMMODITY_REFERENCE_REASON_LABELS[referenceReason] ?? psReason(referenceReason) ?? null)
        : null,
    };
  }
  const head = {
    symbol: data.symbol ?? null,
    name: data.name ?? null,
    reference: referenceView(data.reference_monthly_level),
  };
  const dailyReason = data.detail_unavailable_reason ?? null;
  if (dailyReason === 'refused_by_measure') {
    return { state: 'refused', ...head, refusal: data.refusal?.detail ?? null };
  }
  if (dailyReason) {
    return { state: 'reference', ...head, reason: dailyReason, reasonLabel: COMMODITY_DAILY_REASON_LABELS[dailyReason] ?? null };
  }
  if (!data.level || !data.drawdown) return { state: 'failed' };
  const level = data.level;
  return {
    state: 'ready',
    ...head,
    contract: data.contract ?? null,
    firstSession: dayDisplay(data.first_session),
    asOf: dayDisplay(data.as_of),
    sessions: isNum(data.sessions) ? data.sessions : null,
    excludedPartial: dayDisplay(data.excluded_partial),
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
    drawdown: drawdownView(data.drawdown),
    months: Array.isArray(data.seasonality?.months) ? data.seasonality.months.map(monthRow) : [],
    seasonalityNote: data.seasonality?.note ?? null,
    distribution: distributionView(data.distribution),
  };
}
