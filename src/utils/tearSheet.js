/**
 * Fiche synthèse (R31-2) — lecture PURE de `/tear-sheet` (back #331).
 *
 * Le back choisit 26 chiffres déjà servis par huit routes et n'en recalcule
 * aucun ; ce module n'en recalcule aucun non plus. Il ne fait que trois
 * choses : lire l'UNITÉ servie (`unit`) pour choisir le formateur, mettre la
 * raison servie à la place d'un `null`, et garder la provenance (outil,
 * source, chemin) de chaque chiffre.
 *
 * Trois pièges mesurés sur la fixture, et qui décident du code :
 * - `insiders_pct` était une FRACTION (0,016 → 1,60 %) et sort en POURCENTAGE
 *   depuis le back #876, `institutions_pct` en pourcentage (62,26 → 62,26 %) :
 *   le formateur suit `unit`, jamais le nom ;
 * - `volatility` est un GARCH(1,1) à un jour annualisé (`nature`), pas une
 *   volatilité réalisée sur un an : le libellé le dit ;
 * - le cours et l'objectif sont dans la devise de COTATION, les chiffres de
 *   qualité dans celle des COMPTES (RIO.L : GBp contre USD) ; une
 *   capitalisation à côté d'une cotation en sous-unité sort sans unité
 *   (`aggregateSymbol`).
 *
 * Aucune note globale, aucune couleur de jugement : la fiche cite.
 */

import {
  aggregateSymbol,
  formatCurrency,
  formatLargeNumber,
  formatNumber,
  formatPercent,
} from './format.js';
import {
  ACCOUNTS_NOTE,
  BETA_NOTE,
  CONCEPT_LABELS,
  CONCEPT_REASONS,
  INSIDERS_LARGE_HOLDERS_NOTE,
  INSTITUTIONS_ABOVE_100_NOTE,
  MARKET_STATE_PREFIX,
  MISSING_INPUTS_PREFIX,
  NEGATIVE_NET_DEBT_NOTE,
  PIOTROSKI_EVALUATED,
  PRICED_AT_PREFIX,
  RUBRIC_LABELS,
  TEAR_SHEET_REASONS,
  TOOL_LABELS,
  UNKNOWN_NATURE_PREFIX,
} from '../components/overview/tearSheetLabels.js';
import { qualityReasonLabel, statusLabel } from '../components/quality/labels.js';
import { marketStateText } from './marketState.js';
import { missingInputsText } from './missingInputs.js';
import { reconstructedNote } from './reconstructedInputs.js';
import { HISTORY_TRUNCATED } from './truncatedHistory.js';
import { yearRangeNote } from './yearRange.js';

export const GARCH_NATURE = 'garch_1_1_one_day_annualized';
export const INSIDERS_NATURE = 'insiders_incl_large_holders';

const QUOTE_CURRENCY_AMOUNTS = new Set(['price', 'high_52w', 'low_52w', 'target_mean']);
const MULTIPLES = new Set(['pe_trailing', 'pe_forward', 'pb', 'ev_ebitda']);
const TIMES = new Set(['interest_coverage', 'net_debt_to_ebitda']);

const isMissing = (v) => v === null || v === undefined;

/** Un pourcentage selon l'unité SERVIE ; sans unité, un nombre nu. */
export function unitPercentText(value, unit) {
  if (isMissing(value)) return '—';
  if (unit === 'percent') return formatPercent(value, { alreadyPercent: true, withSign: false });
  if (unit === 'fraction') return formatPercent(value, { withSign: false });
  return formatNumber(value, 2);
}

/** L'instant d'un ISO, tranché dans la chaîne — jamais converti au fuseau du lecteur. */
export function isoTimeText(iso) {
  if (typeof iso !== 'string') return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, tz] = m;
  const zone = !tz ? '' : tz === 'Z' || tz === '+00:00' ? ' UTC' : ` (${tz})`;
  return `${d}/${mo}/${y} à ${h}:${mi}${zone}`;
}

/** La phrase d'une raison servie, ou `null` : le composant montre alors le code. */
export function reasonText(code, concept) {
  if (!code) return null;
  return (
    CONCEPT_REASONS[concept]?.[code] ??
    TEAR_SHEET_REASONS[code] ??
    qualityReasonLabel(code) ??
    capitalize(statusLabel(code))
  );
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) + '.' : null;
}

function valueText(concept, e, quoteCurrency) {
  const v = e.value;
  if (isMissing(v)) return null;
  if (QUOTE_CURRENCY_AMOUNTS.has(concept)) return formatCurrency(v, quoteCurrency);
  if (concept === 'market_cap') return formatLargeNumber(v, aggregateSymbol(quoteCurrency));
  if (MULTIPLES.has(concept)) return formatNumber(v, 2);
  if (TIMES.has(concept)) return `${formatNumber(v, 2)} ×`;
  if (concept === 'piotroski') {
    // « score / critères ÉVALUÉS », jamais « / 9 » par défaut.
    return isMissing(e.criteria_evaluated) ? formatNumber(v, 0) : `${formatNumber(v, 0)} / ${e.criteria_evaluated}`;
  }
  if (concept === 'altman_z' || concept === 'beta') return formatNumber(v, 2);
  if (concept === 'analyst_count') return formatNumber(v, 0);
  if (e.unit) return unitPercentText(v, e.unit);
  return typeof v === 'number' ? formatNumber(v, 2) : String(v);
}

function notesFor(concept, e) {
  const notes = [];
  if (concept === 'price') {
    const at = isoTimeText(e.priced_at);
    if (at) notes.push(`${PRICED_AT_PREFIX} ${at}`);
    // Traduit mot pour mot (F96), code inconnu tel quel.
    const state = marketStateText(e.market_state);
    if (state) notes.push(`${MARKET_STATE_PREFIX} : ${state}`);
  }
  if ((concept === 'high_52w' || concept === 'low_52w') && !isMissing(e.value)) {
    const n = yearRangeNote(e.high_low_52w_basis, e.high_low_52w_basis_unavailable_reason);
    if (n) notes.push(n);
  }
  if (e.tool === 'ticker_quality' && !isMissing(e.value)) {
    const n = ACCOUNTS_NOTE(e.fiscal_year ?? null, e.currency ?? null);
    if (n) notes.push(n);
  }
  if (concept === 'piotroski' && !isMissing(e.value)) {
    const n = PIOTROSKI_EVALUATED(e.criteria_evaluated, e.criteria_total);
    if (n) notes.push(n);
  }
  if (concept === 'altman_z' && !isMissing(e.value)) {
    // F178 (back D33) : EOG ne publie pas son total des dettes, le Z″ le lit
    // reconstruit. Liste vide ou absente (avant D33) : rien.
    const n = reconstructedNote(e.reconstructed_inputs);
    if (n) notes.push(n);
  }
  if (concept === 'net_debt_to_ebitda' && typeof e.value === 'number' && e.value < 0) {
    notes.push(NEGATIVE_NET_DEBT_NOTE);
  }
  if (concept === 'beta' && !isMissing(e.value)) {
    const n = BETA_NOTE(e.benchmark ?? null, e.frequency ?? null);
    if (n) notes.push(n);
  }
  if (concept === 'volatility' && e.nature && e.nature !== GARCH_NATURE) {
    notes.push(`${UNKNOWN_NATURE_PREFIX} ${e.nature}`);
  }
  if (concept === 'insiders_pct' && e.nature && !isMissing(e.value)) {
    notes.push(e.nature === INSIDERS_NATURE ? INSIDERS_LARGE_HOLDERS_NOTE : `${UNKNOWN_NATURE_PREFIX} ${e.nature}`);
  }
  if (concept === 'institutions_pct' && e.unit === 'percent' && typeof e.value === 'number' && e.value > 100) {
    notes.push(INSTITUTIONS_ABOVE_100_NOTE);
  }
  const missing = missingInputsText(e.missing_inputs);
  if (missing) notes.push(`${MISSING_INPUTS_PREFIX} ${missing}`);
  return notes;
}

function rowFor(concept, e, quoteCurrency, tools) {
  const served = !isMissing(e.value);
  // Outil muet OU refus étiqueté relayé comme raison : la phrase servie
  // (`detail`) dit pourquoi, telle quelle.
  const tool = tools?.[e.tool];
  const relayed = served ? null : e.unavailable_reason ?? null;
  const code =
    relayed === 'tool_unavailable' && tool?.error === HISTORY_TRUNCATED ? HISTORY_TRUNCATED : relayed;
  const toolDetail =
    code && (code === 'tool_unavailable' || code === tool?.error) ? tool?.detail ?? null : null;
  return {
    key: concept,
    label: CONCEPT_LABELS[concept],
    served,
    text: valueText(concept, e, quoteCurrency),
    reasonCode: code,
    reasonText: served ? null : reasonText(code, concept),
    toolDetail,
    notes: notesFor(concept, e),
    provenance: [e.tool, e.source, e.path].filter(Boolean).join(' · ') || null,
  };
}

/**
 * La vue du bloc. Quatre états, dans l'ordre du dépôt : `pending`,
 * `refused` (refus servi, avant l'erreur), `failed`, `ready`.
 */
export function tearSheetView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (body?.unavailable) return { state: 'refused', detail: body.detail ?? null };
  const data = body?.data;
  if (isError || !data || typeof data.rubrics !== 'object' || data.rubrics === null) {
    return { state: 'failed' };
  }
  const quoteCurrency = data.rubrics.identity?.currency?.value ?? null;
  const rubrics = Object.entries(data.rubrics)
    .filter(([r]) => RUBRIC_LABELS[r])
    .map(([r, concepts]) => ({
      key: r,
      label: RUBRIC_LABELS[r],
      rows: Object.entries(concepts ?? {})
        .filter(([c]) => CONCEPT_LABELS[c])
        .map(([c, e]) => rowFor(c, e ?? {}, quoteCurrency, data.tools)),
    }));
  const toolsUnavailable = (data.tools_unavailable ?? [])
    .filter((t) => TOOL_LABELS[t] && data.tools?.[t]?.error !== HISTORY_TRUNCATED)
    .map((t) => ({
      key: t,
      label: TOOL_LABELS[t],
      httpStatus: data.tools?.[t]?.http_status ?? null,
    }));
  return {
    state: 'ready',
    symbol: data.symbol ?? body.symbol ?? null,
    notice: data.notice ?? null,
    quoteCurrency,
    served: data.coverage?.served ?? null,
    total: data.coverage?.concepts ?? null,
    rubrics,
    toolsUnavailable,
  };
}
