/**
 * `GET /api/v1/portfolio/tax-sheet` (back 27-1, F54), corps PLAT : les règles
 * avec leur source publiée, le constat sur les versements saisis et les dates
 * 2778-DIV. Rien n'est trié, additionné ni recalculé ; aucun montant d'impôt.
 * Les dates sont conditionnelles : jamais « due » ni « manquée ».
 */
import { formatCurrency, formatPercent } from './format.js';
import {
  CONDITIONS,
  DUE_REASONS,
  GENERIC_CONDITION,
  GENERIC_ITEM,
  GENERIC_REASON,
  ITEM_LABELS,
  JUDGED_REASONS,
  NO_SOURCE,
  SILENT_SOURCE,
  SOURCE_FILES,
} from '../components/portfolio/taxSheetLabels.js';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

// « 2026-08-06 » → « 06/08/2026 », sans conversion de fuseau.
const day = (iso) =>
  typeof iso === 'string' && iso.length >= 10
    ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    : '—';

const rate = (v) => formatPercent(v, { decimals: 1, withSign: false });
const euros = (v) => formatCurrency(v, 'EUR', 0);

// La valeur servie change de forme d'une règle à l'autre ; une forme inconnue
// ne s'écrit pas, la note servie reste.
function valueText(item) {
  const v = item.value;
  if (v === null || v === undefined) return null;
  if (item.item === 'pfu_rate') return rate(v);
  if (item.item === 'dispense_threshold') {
    return `${euros(v.single)} (personne seule) · ${euros(v.joint)} (couple)`;
  }
  if (item.item === 'form_3916_fine') {
    return `${euros(v.per_account)} par compte · ${euros(v.non_cooperative_state)} pour un État non coopératif`;
  }
  if (typeof v !== 'string') return null;
  return ISO_DAY.test(v) ? day(v) : v;
}

// « fichier.md page 4 ; autre.md § 260 » → titres en clair avec leur repère.
// Un fichier inconnu ne s'écrit pas.
function sourceText(source) {
  if (typeof source !== 'string') return NO_SOURCE;
  const parts = source.split(' ; ').map((part) => {
    const [file, ...rest] = part.split(' ');
    const name = SOURCE_FILES[file];
    if (!name) return null;
    const where = rest.join(' ');
    if (where === '(silence)') return `${name} : ${SILENT_SOURCE}`;
    return [name, where].filter(Boolean).join(', ');
  });
  return parts.filter(Boolean).join(' · ') || null;
}

function rule(item) {
  return {
    key: item.item,
    label: ITEM_LABELS[item.item] ?? GENERIC_ITEM,
    value: valueText(item),
    toVerify: item.status !== 'established',
    note: item.note ?? null,
    source: sourceText(item.source),
  };
}

const amount = (v, currency) =>
  v === null || v === undefined ? '—' : formatCurrency(v, currency, 2);

// `false` ne dit pas qu'un prélèvement a eu lieu : la retenue étrangère suffit.
function proof(r) {
  if (r.proves_no_french_levy === true) return 'aucun prélèvement français';
  if (r.proves_no_french_levy === false) return 'ne prouve rien';
  return JUDGED_REASONS[r.reason] ?? GENERIC_REASON;
}

/**
 * Le rapport s'écrit au dixième comme le seuil, sauf quand il s'arrondirait au
 * même texte sans lui être égal (Z3-8) : 0,8143 et 0,8137 sortaient tous deux
 * « 81,4 % », comme le seuil de 0,814, avec deux verdicts opposés. Le back sert
 * le rapport à quatre décimales, donc deux décimales de pourcentage suffisent.
 */
function ratioText(ratio, threshold) {
  const text = rate(ratio);
  if (typeof ratio !== 'number' || typeof threshold !== 'number' || ratio === threshold) return text;
  return text === rate(threshold) ? formatPercent(ratio, { decimals: 2, withSign: false }) : text;
}

function judged(r, index, threshold) {
  return {
    id: `${r.ticker}-${r.paid_on}-${index}`,
    ticker: r.ticker ?? '—',
    paidOn: day(r.paid_on),
    ratio: ratioText(r.received_over_gross, threshold),
    proof: proof(r),
  };
}

function due(r, index) {
  return {
    id: `${r.ticker}-${r.paid_on ?? r.ex_date}-${index}`,
    ticker: r.ticker ?? '—',
    exDate: day(r.ex_date),
    paidOn: day(r.paid_on),
    dueOn: day(r.due_on),
    dueNote: r.due_unavailable_reason
      ? DUE_REASONS[r.due_unavailable_reason] ?? GENERIC_REASON
      : null,
    received: amount(r.received_native, r.currency),
    expected: amount(r.gross_expected_native, r.currency),
  };
}

export function taxSheetView(data, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError || !data) return { state: 'failed' };
  const levy = data.french_levy;
  const schedule = data.schedule_2778_div;
  if (!Array.isArray(data.items) || !Array.isArray(levy?.judged) || !Array.isArray(schedule?.lines)) {
    return { state: 'malformed' };
  }
  const rules = data.items.map(rule);
  return {
    state: 'ready',
    established: rules.filter((r) => !r.toVerify),
    toVerify: rules.filter((r) => r.toVerify),
    judged: levy.judged.map((r, i) => judged(r, i, levy.threshold)),
    // Les deux comptes viennent du serveur ou de la liste servie, aucun calcul.
    proving: levy.proving ?? null,
    judgedCount: levy.judged.length,
    threshold: rate(levy.threshold),
    schedule: schedule.lines.map(due),
    conditions: (schedule.conditional_on ?? []).map((c) => CONDITIONS[c] ?? GENERIC_CONDITION),
    weekendHandled: schedule.weekend_shift_handled === true,
    unchecked: (data.unavailable ?? []).flatMap((u) => u.tickers ?? []),
    sourcesReadOn: day(data.sources_read_on),
    asOf: day(data.as_of),
  };
}
