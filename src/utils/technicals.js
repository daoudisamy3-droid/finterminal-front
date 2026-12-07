/**
 * Indicateurs techniques (R32-2) — lecture PURE de `/technicals` (back #334).
 *
 * Le front calculait SMA, Bollinger, RSI et MACD sur la FENÊTRE affichée :
 * mesuré au back (Phase 0 R32-0, six titres sur six), sur 1M la SMA 50/200 et
 * le MACD manquaient et le RSI d'une même séance changeait de −4 à +7 points
 * selon la fenêtre (CRWD 47,46 contre 40,46). Le back les calcule désormais
 * sur la série `1day` ENTIÈRE ; ce module n'en recalcule aucun. Il lit :
 * - les dernières valeurs (`latest`), chacune avec sa raison servie quand
 *   elle est `null` — jamais un zéro, jamais un tiret nu ;
 * - les séries alignées (`series.columns` / `series.rows`), jointes par NOM
 *   de colonne, jamais par position ;
 * - la base de calcul (`close_basis`) : rendement total, donc une moyenne
 *   mobile plus basse que sur le cours affiché (1,2 à 1,8 % sur RIO, NVO, EOG).
 */

import { formatCurrency, formatNumber } from './format.js';
import { truncatedDetail } from './truncatedHistory.js';
import {
  AS_OF_PREFIX,
  CLOSE_BASIS_LABELS,
  DROPPED_NULL_CLOSE,
  INDICATOR_LABELS,
  PARTIAL_EXCLUDED,
  SERIES_STARTS_LATER,
  SERVED_BY_BACK,
  TECHNICALS_ERROR,
  TECHNICALS_MALFORMED,
  TECHNICALS_REASONS,
  UNKNOWN_REASON_PREFIX,
} from '../components/prices/technicalsLabels.js';

// Ce que le hook demande : 504 est la borne haute de la route. Couvre les
// fenêtres 1M, 3M et 1A en entier ; 5A et MAX disent où les courbes commencent.
export const TECHNICALS_SESSIONS = 504;

export const INDICATOR_KEYS = [
  'sma_50',
  'sma_200',
  'bb_upper',
  'bb_lower',
  'rsi_14',
  'macd',
  'macd_signal',
  'macd_hist',
  'atr_14',
];

// Indicateurs en unité de PRIX (devise de cotation) ; RSI sans unité, MACD en
// écart de moyennes exponentielles (unité de prix aussi).
const PRICE_UNIT = new Set(['sma_50', 'sma_200', 'bb_upper', 'bb_lower', 'atr_14', 'macd', 'macd_signal', 'macd_hist']);
const MACD_KEYS = new Set(['macd', 'macd_signal', 'macd_hist']);

const isMissing = (v) => v === null || v === undefined;

/** « 2026-11-13 » → « 13/11/2026 », tranché dans la chaîne, jamais converti. */
export function isoDateText(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '—';
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

/** Corps servi → forme lue, ou `null` si la forme n'est pas celle du contrat. */
export function readTechnicals(body) {
  const d = body?.data;
  if (!d || typeof d !== 'object' || !d.latest || typeof d.latest !== 'object') return null;
  const latest = {};
  for (const key of INDICATOR_KEYS) {
    const cell = d.latest[key];
    latest[key] = {
      value: isMissing(cell?.value) ? null : cell.value,
      reason: cell?.unavailable_reason ?? null,
    };
  }
  const s = d.series;
  const series =
    s && Array.isArray(s.columns) && Array.isArray(s.rows) && s.columns.includes('date')
      ? { columns: s.columns, rows: s.rows }
      : null;
  return {
    symbol: d.symbol ?? null,
    asOf: d.as_of ?? null,
    sessions: d.sessions ?? null,
    close: d.close ?? null,
    closeBasis: d.close_basis ?? null,
    droppedNullClose: d.dropped_null_close ?? null,
    excludedPartial: d.excluded_partial ?? null,
    minSessions: d.min_sessions ?? {},
    notice: d.notice ?? null,
    latest,
    series,
  };
}

/** Quatre états, dans l'ordre du dépôt : chargement, absence nommée, erreur, contenu. */
export function technicalsView(body, { isLoading, isError, error }) {
  if (isLoading) return { state: 'loading' };
  if (body?.unavailable) return { state: 'unavailable', detail: body.detail ?? null };
  const truncated = isError && !body ? truncatedDetail(error) : null;
  if (truncated) return { state: 'unavailable', detail: truncated };
  if (isError || !body) return { state: 'error' };
  const read = readTechnicals(body);
  if (!read) return { state: 'malformed' };
  return { state: 'ready', ...read };
}

/** Phrase d'une raison servie ; une raison inconnue garde son code. */
export function reasonText(reason, key, view) {
  if (isMissing(reason)) return null;
  const f = TECHNICALS_REASONS[reason];
  if (f) return f(view?.minSessions?.[key], view?.sessions);
  return `${UNKNOWN_REASON_PREFIX}${reason}`;
}

/** Texte d'une valeur selon son unité. */
export function valueText(key, value, currency) {
  if (isMissing(value)) return '—';
  if (key === 'rsi_14') return formatNumber(value, 2);
  if (MACD_KEYS.has(key)) return formatNumber(value, 4);
  if (PRICE_UNIT.has(key)) return formatCurrency(value, currency);
  return formatNumber(value, 2);
}

/** Lignes du bloc « Stats techniques » : valeur, ou raison servie à sa place. */
export function statsRows(view, currency, keys = ['sma_50', 'sma_200', 'rsi_14', 'macd', 'macd_signal', 'atr_14']) {
  if (view?.state !== 'ready') return [];
  return keys.map((key) => {
    const cell = view.latest[key];
    return {
      key,
      label: INDICATOR_LABELS[key],
      served: !isMissing(cell.value),
      text: valueText(key, cell.value, currency),
      reasonText: isMissing(cell.value) ? reasonText(cell.reason, key, view) ?? 'valeur non servie' : null,
    };
  });
}

/** Notes de calcul : base, séance de référence, séance en cours, clôtures retirées. */
export function basisNotes(view) {
  if (view?.state !== 'ready') return [];
  const notes = [];
  if (view.asOf) notes.push(`${AS_OF_PREFIX}${isoDateText(view.asOf)}`);
  if (view.excludedPartial) notes.push(PARTIAL_EXCLUDED(isoDateText(view.excludedPartial)));
  if (!isMissing(view.droppedNullClose) && view.droppedNullClose > 0) {
    notes.push(DROPPED_NULL_CLOSE(view.droppedNullClose));
  }
  return notes;
}

export function closeBasisText(view) {
  if (view?.state !== 'ready' || isMissing(view.closeBasis)) return null;
  return CLOSE_BASIS_LABELS[view.closeBasis] ?? `base de calcul servie : ${view.closeBasis}`;
}

/**
 * Points d'une colonne servie, à partir de `fromTime` (première séance de la
 * fenêtre affichée). Une valeur `null` n'est pas un point : la courbe
 * commence là où le back l'a servie (SMA 200 de TTAN après 200 séances).
 */
export function seriesLine(view, column, fromTime = null) {
  if (view?.state !== 'ready' || !view.series) return [];
  const iDate = view.series.columns.indexOf('date');
  const iCol = view.series.columns.indexOf(column);
  if (iDate < 0 || iCol < 0) return [];
  const out = [];
  for (const row of view.series.rows) {
    const time = row[iDate];
    const value = row[iCol];
    if (typeof time !== 'string' || isMissing(value)) continue;
    if (fromTime && time < fromTime) continue;
    out.push({ time, value });
  }
  return out;
}

/** Première séance servie par `series`, ou `null`. */
export function seriesFirstDate(view) {
  if (view?.state !== 'ready' || !view.series || view.series.rows.length === 0) return null;
  const iDate = view.series.columns.indexOf('date');
  return view.series.rows[0][iDate] ?? null;
}

/**
 * Notes au-dessus du graphique. Chargement : rien (les bougies s'affichent
 * seules) ; panne : une phrase, les bougies restent ; contenu : d'où viennent
 * les courbes, leur base, et où elles commencent si la fenêtre est plus longue.
 */
export function chartNotes(view, firstChartTime) {
  if (!view || view.state === 'loading') return [];
  if (view.state === 'unavailable') return [view.detail ?? TECHNICALS_ERROR];
  if (view.state === 'error') return [TECHNICALS_ERROR];
  if (view.state === 'malformed') return [TECHNICALS_MALFORMED];
  const notes = [SERVED_BY_BACK];
  const basis = closeBasisText(view);
  if (basis) notes.push(basis);
  const cover = coverageSentence(view, firstChartTime);
  if (cover) notes.push(cover);
  return notes;
}

/**
 * Phrase quand la fenêtre affichée commence AVANT les séries servies (5A,
 * MAX) : les courbes n'y sont pas tracées, et l'écran le dit au lieu de
 * laisser croire à une absence de données.
 */
export function coverageSentence(view, firstChartTime) {
  const first = seriesFirstDate(view);
  if (!first || !firstChartTime || first <= firstChartTime) return null;
  return SERIES_STARTS_LATER(view.series.rows.length, isoDateText(first));
}
