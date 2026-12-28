/**
 * `GET /ticker/{s}/tenk-sections` (back #543, R47-1b) : le volume des items 1,
 * 1A, 1C, 7 et 7A des deux derniers 10-K, lu dans un jeu reconstruit chaque
 * samedi. Logique pure, aucun rendu.
 *
 * Les écarts sont SERVIS, jamais recalculés. Un `null` porte sa cause.
 *
 * États : `pending` → `refused` (404 `out_of_coverage`, avant l'erreur) →
 * `failed` → `absent` (`data: null` nommé) → `malformed` → `nofiling` (20-F :
 * zéro 10-K, un zéro lu) → `content`.
 */
import { refusalView } from './nonUsCoverage.js';
import { formatNumber, formatPercent } from './format.js';
import {
  ABSENT_REASONS,
  CAUSE_LABELS,
  CHANGE_REASONS,
  CHARS,
  GAINED,
  LOST,
  SAME,
  ALMOST_SAME,
  UNKNOWN_CODE,
  UNREADABLE,
} from '../components/filings/tenkSectionsLabels.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const known = (table, code) => table[code] ?? UNKNOWN_CODE(code);

/** Une longueur servie, ou la raison de son absence : jamais un tiret nu. */
function lengthCell(chars, cause, filing, noFilingReason) {
  if (num(chars) !== null) return { value: CHARS(formatNumber(chars, 0)), reason: null };
  if (cause) return { value: null, reason: known(CAUSE_LABELS, cause) };
  if (filing?.status === 'unreadable') return { value: null, reason: UNREADABLE };
  return { value: null, reason: noFilingReason };
}

function changeCell(s) {
  const pct = num(s.change_pct);
  if (pct === null) {
    return { value: null, reason: known(CHANGE_REASONS, s.change_reason) };
  }
  // Z2-9 : le back arrondit `change_pct` à 0,1 (`round(…, 1)`), donc un écart
  // sous 0,05 % sort `0.0` alors que `change_chars` n'est pas nul. « Identique »
  // ne se dit que sur zéro caractère d'écart ; sinon on nomme l'écart servi.
  if (pct === 0) {
    const chars = num(s.change_chars);
    if (chars === 0) return { value: SAME, reason: null };
    return {
      value: ALMOST_SAME(chars === null ? null : formatNumber(Math.abs(chars), 0), chars > 0),
      reason: null,
    };
  }
  const shown = formatPercent(Math.abs(pct), { alreadyPercent: true, decimals: 1, withSign: false });
  return { value: pct > 0 ? GAINED(shown) : LOST(shown), reason: null };
}

function filingView(f) {
  if (!f) return null;
  return {
    period: text(f.period_of_report),
    filed: text(f.filing_date),
    url: text(f.document_url),
    unread: f.status === 'unreadable',
    detail: text(f.detail),
  };
}

export function tenkSectionsView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  const refusal = refusalView(response);
  if (refusal) return { ...refusal, state: 'refused' };
  if (isError) return { state: 'failed' };
  const d = response?.data;
  if (!d) {
    const code = text(response?.unavailable_reason);
    if (!code) return { state: 'malformed' };
    return { state: 'absent', reason: text(response.detail) ?? known(ABSENT_REASONS, code) };
  }
  if (!Array.isArray(d.sections)) return { state: 'malformed' };

  const checked = {
    on: text(d.checked_on),
    // Tri-état : seul `true` affiche la note d'ancienneté.
    staleDays: d.stale === true ? num(d.checked_age_days) : null,
  };
  if (d.latest_reason === 'no_10k_filed') {
    return { state: 'nofiling', reason: text(d.detail) ?? UNKNOWN_CODE(d.latest_reason), checked };
  }
  if (d.sections.length === 0) return { state: 'malformed' };

  const previousCode = d.previous_reason === 'single_10k_filed' ? 'no_previous_10k' : text(d.previous_reason);
  const noPrevious = previousCode ? known(CHANGE_REASONS, previousCode) : UNREADABLE;
  return {
    state: 'content',
    source: text(response.source),
    latest: filingView(d.latest),
    previous: filingView(d.previous),
    noPrevious: d.previous ? null : noPrevious,
    checked,
    // Ordre servi, aucun tri.
    sections: d.sections.map((s) => ({
      item: text(s.item),
      label: text(s.label),
      latest: lengthCell(s.latest_chars, s.latest_cause, d.latest, UNREADABLE),
      previous: lengthCell(s.previous_chars, s.previous_cause, d.previous, noPrevious),
      change: changeCell(s),
    })),
  };
}
