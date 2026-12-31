/**
 * Ratios des filtres charia MSCI et S&P (F191), lecture PURE de
 * `GET /ticker/{s}/shariah-ratios` (back lot 3-1b, `shape_version` 1).
 *
 * Règles (décision de Daoudi, ticket #1557, « sans aucun verdict halal ») :
 * - deux blocs, jamais mêlés : MSCI divise par l'actif total, S&P par la
 *   capitalisation moyenne de 36 mois ;
 * - `value_pct` est DÉJÀ en pour cent (EOG 16,232 → « 16,23 % ») : aucune
 *   multiplication ;
 * - la position face au seuil est le libellé SERVI de `readings`, jamais
 *   traduite en statut ; un code de lecture inconnu reste son code ;
 * - un `null` montre sa raison, jamais « non conforme » ;
 * - aucun statut d'ensemble, aucun écart au seuil calculé ici.
 */
import { formatLargeNumber, formatNumber, formatPercent } from './format.js';
import {
  INPUT_LABELS,
  MSCI_RATIO_LABELS,
  REASONS,
  SP_RATIO_LABELS,
  UNKNOWN_REASON,
} from '../components/halal/shariahRatiosLabels.js';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** « 2023-12 » → « déc. 2023 » ; autre forme : telle quelle ; absente : « — ». */
export function monthText(ym) {
  if (typeof ym !== 'string') return '—';
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  const i = Number(m[2]) - 1;
  return i >= 0 && i < 12 ? `${MONTHS[i]} ${m[1]}` : ym;
}

/** « 2025-12-31 » → « 31/12/2025 » ; autre forme : telle quelle. */
export function dayText(iso) {
  if (typeof iso !== 'string') return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Un pourcentage servi en pour cent, deux décimales, sans signe. */
export function pctText(v) {
  return formatPercent(num(v), { alreadyPercent: true, withSign: false });
}

/** Un seuil publié : décimales seulement quand il en a (30 → « 30 % », 33,33 → « 33,33 % »). */
export function thresholdText(v) {
  const n = num(v);
  if (n === null) return '—';
  return `${formatNumber(n, Number.isInteger(n) ? 0 : 2)} %`;
}

/** La raison d'un `null` en français ; une raison inconnue est dite comme telle, avec son code. */
export function reasonText(code) {
  if (code === null || code === undefined) return null;
  return REASONS[code] ?? `${UNKNOWN_REASON} ${code}`;
}

/** Le libellé servi d'une lecture ; un code absent de `readings` reste son code. */
function readingText(code, readings) {
  if (code === null || code === undefined) return null;
  return (isObj(readings) && typeof readings[code] === 'string' ? readings[code] : null) ?? code;
}

function msciThresholds(r) {
  const parts = [];
  if (num(r.entry_buffer_pct) !== null) parts.push(`marge d’entrée ${thresholdText(r.entry_buffer_pct)}`);
  if (num(r.threshold_pct) !== null) parts.push(`seuil ${thresholdText(r.threshold_pct)}`);
  if (num(r.exit_buffer_pct) !== null) parts.push(`zone de sortie jusqu’à ${thresholdText(r.exit_buffer_pct)}`);
  else if (num(r.threshold_pct) !== null) parts.push('sans zone de sortie');
  return parts.join(' · ');
}

function spThresholds(r) {
  const parts = [];
  if (num(r.maximum_pct) !== null) parts.push(`maximum ${thresholdText(r.maximum_pct)}`);
  if (num(r.buffer_points) !== null) parts.push(`marge de ${formatNumber(r.buffer_points, Number.isInteger(r.buffer_points) ? 0 : 2)} pt`);
  return parts.join(' · ');
}

function ratioRows(ratios, labels, readings, thresholds, extraReason) {
  if (!isObj(ratios)) return [];
  return Object.entries(ratios).map(([key, r]) => {
    const row = isObj(r) ? r : {};
    const value = num(row.value_pct);
    // Un `null` sans raison servie n'en reçoit aucune inventée : « — » seul.
    let reason = value === null ? reasonText(row.reason) : null;
    if (value === null && extraReason && row.reason === extraReason.code) reason = extraReason.text;
    return {
      key,
      label: labels[key] ?? key,
      known: key in labels,
      value: pctText(value),
      reason,
      reading: value === null ? null : readingText(row.reading, readings),
      thresholds: thresholds(row),
      page: num(row.page),
    };
  });
}

function sourceText(src) {
  if (!isObj(src)) return null;
  const parts = [src.title, src.version].filter((s) => typeof s === 'string' && s);
  return parts.length ? parts.join(', ') : null;
}

/**
 * La vue du bloc. États : `loading`, `failed` (503, réseau), `not_found`
 * (404 nu), `malformed` (enveloppe sans les deux blocs), `content`.
 */
export function shariahRatiosView(body, { isLoading = false, isError = false, status = null } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError) return { state: status === 404 ? 'not_found' : 'failed' };
  const data = isObj(body) ? body.data : null;
  if (!isObj(data) || !isObj(data.msci) || !isObj(data.sp)) return { state: 'malformed' };

  const readings = data.readings;
  const currency = typeof data.financial_currency === 'string' ? data.financial_currency : null;
  const den = isObj(data.sp.denominator) ? data.sp.denominator : {};
  const denCurrency = typeof den.currency === 'string' ? den.currency : null;

  // ADR : la phrase nomme les deux devises SERVIES (NVO : comptes DKK, capitalisation USD).
  const mismatch =
    currency && denCurrency && currency !== denCurrency
      ? {
          code: 'statement_and_quote_currency_differ',
          text: `comptes en ${currency}, capitalisation en ${denCurrency} : aucune conversion n’est faite`,
        }
      : null;

  const inputs = isObj(data.inputs)
    ? Object.entries(data.inputs)
        .filter(([, v]) => isObj(v))
        .map(([key, v]) => ({
          key,
          label: INPUT_LABELS[key] ?? key,
          line: typeof v.line === 'string' ? v.line : null,
          value: num(v.value) === null ? '—' : formatLargeNumber(v.value, currency ?? ''),
        }))
    : [];

  const missing = Array.isArray(data.msci.missing_inputs) ? data.msci.missing_inputs.filter((s) => typeof s === 'string') : [];
  const spikes = Array.isArray(den.spikes_removed) ? den.spikes_removed.filter((s) => typeof s === 'string') : [];
  const ii = isObj(data.interest_income_share) ? data.interest_income_share : null;

  return {
    state: 'content',
    fiscalPeriod: typeof data.fiscal_period === 'string' ? dayText(data.fiscal_period) : null,
    currency,
    inputs,
    debtLineNote: isObj(data.inputs) && typeof data.inputs.debt_line_note === 'string' ? data.inputs.debt_line_note : null,
    msci: {
      source: sourceText(data.msci.source),
      rows: ratioRows(data.msci.ratios, MSCI_RATIO_LABELS, readings, msciThresholds, null),
      missing,
      missingRule: typeof data.msci.missing_data_rule === 'string' ? data.msci.missing_data_rule : null,
    },
    sp: {
      source: sourceText(data.sp.source),
      rows: ratioRows(data.sp.ratios, SP_RATIO_LABELS, readings, spThresholds, mismatch),
      denominator: {
        value: num(den.value) === null ? '—' : formatLargeNumber(den.value, denCurrency ?? ''),
        reason: num(den.value) === null ? reasonText(den.reason) : null,
        window:
          typeof den.window_start === 'string' && typeof den.window_end === 'string'
            ? `${monthText(den.window_start)} à ${monthText(den.window_end)}`
            : null,
        months: num(den.months_with_value),
        firstClose: typeof den.first_monthly_close === 'string' ? monthText(den.first_monthly_close) : null,
        method: typeof den.method === 'string' ? den.method : null,
        spikes: spikes.map(dayText),
      },
      receivablesNote: typeof data.sp.receivables_note === 'string' ? data.sp.receivables_note : null,
      youngListingNote: typeof data.sp.young_listing_note === 'string' ? data.sp.young_listing_note : null,
    },
    interest: ii
      ? {
          value: pctText(ii.value_pct),
          reason: num(ii.value_pct) === null ? reasonText(ii.reason) : null,
          definition: typeof ii.definition === 'string' ? ii.definition : null,
          note: typeof ii.note === 'string' ? ii.note : null,
          period: typeof ii.income_period === 'string' ? dayText(ii.income_period) : null,
        }
      : null,
    notServed: Array.isArray(data.not_served) ? data.not_served.filter((s) => typeof s === 'string') : [],
  };
}
