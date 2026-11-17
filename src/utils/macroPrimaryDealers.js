/**
 * Lecture de `/macro/primary-dealers/positions` (back `#365`) — logique pure,
 * aucune mise en forme React. Vérifiée par `npm run check:macro-primary-dealers`.
 *
 * TROIS FAITS DU PAYLOAD COMMANDENT L'ÉCRAN :
 *
 * 1. **Le total Trésor se lit « y compris TIPS »**, contre le libellé de la NY
 *    Fed (« hors TIPS ») : mesuré au back (R55-0), il égale la somme des
 *    quinze composantes TIPS comprises, 123 semaines sur 123. Le libellé
 *    d'origine est rendu tel que servi, à côté.
 * 2. **Les tranches ne sont rangées SOUS le total que si l'identité tient**
 *    sur la semaine servie (`decomposes_total: true`). Cassée ou non
 *    vérifiable, elles restent des lignes à plat et l'écran dit pourquoi :
 *    une décomposition n'est jamais affirmée sans sa preuve.
 * 3. **Un centile est une position dans la fenêtre servie** (la rupture
 *    `SBN2024` seule, depuis le 03/07/2024), jamais un avis. Sa fenêtre est
 *    dite avec lui, et sa marque n'existe que dans [0, 100].
 *
 * Rien n'est recalculé : ni la variation d'une semaine, ni le centile, ni
 * l'écart de l'identité, ni l'âge. Les montants restent en millions de
 * dollars, l'unité servie. Ordre servi, jamais retrié.
 */

import { formatDateShort } from './date.js';
import { formatNumber } from './format.js';
import {
  PD_GROUP_LABEL,
  PD_IDENTITY_LABEL,
  PD_LINE_UNAVAILABLE,
  PD_UNAVAILABLE,
} from '../components/macro/primaryDealersLabels.js';

const DASH = '—';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Un montant servi en millions de dollars, sans signe (une position). */
export function formatMusd(value) {
  return isNum(value) ? `${formatNumber(value, 0)} M$` : DASH;
}

/** Une variation en millions de dollars, signée (« +14 512 M$ »). Un zéro reste « 0 M$ ». */
export function formatMusdChange(value) {
  if (!isNum(value)) return DASH;
  return `${value > 0 ? '+' : ''}${formatNumber(value, 0)} M$`;
}

/** Centile servi, une décimale, sans unité. */
export function formatPercentile(value) {
  return isNum(value) ? formatNumber(value, 1) : DASH;
}

/** Date ISO servie → « 04/11/2026 » ; une forme inattendue est rendue telle quelle. */
function dateText(iso) {
  if (isIsoDate(iso)) return formatDateShort(iso);
  return iso ?? DASH;
}

/** Âge SERVI, dit en clair ; jamais recalculé. */
export function ageText(days) {
  if (!Number.isInteger(days)) return null;
  if (days === 0) return 'données du jour';
  return `données vieilles de ${days} jour${days > 1 ? 's' : ''}`;
}

function lineView(line, servedAsOf, index) {
  const status = line?.status ?? null;
  const base = {
    key: line?.key ?? `ligne-${index}`,
    label: line?.label ?? line?.key ?? null,
    keyid: line?.nyfed_keyid ?? null,
    group: line?.group ?? null,
    isTotal: index === 0 && line?.key === 'treasury_total_incl_tips',
    status,
  };
  if (status !== 'ok') {
    const reason = line?.unavailable_reason ?? null;
    return {
      ...base,
      ok: false,
      unavailableReason: reason,
      unavailableLabel: reason ? PD_LINE_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const p = isNum(line.percentile_in_break) ? line.percentile_in_break : null;
  return {
    ...base,
    ok: true,
    asOf: line.as_of ?? null,
    // Une ligne arrêtée à une autre semaine que la réponse le dit.
    asOfDiffers: Boolean(line.as_of) && Boolean(servedAsOf) && line.as_of !== servedAsOf,
    asOfText: dateText(line.as_of),
    net: isNum(line.net_musd) ? line.net_musd : null,
    netText: formatMusd(line.net_musd),
    change: isNum(line.change_1w_musd) ? line.change_1w_musd : null,
    changeText: formatMusdChange(line.change_1w_musd),
    changeMissing: !isNum(line.change_1w_musd),
    percentile: p,
    percentileText: formatPercentile(p),
    // Une marque de POSITION, seulement si le centile servi est dans [0, 100].
    percentileLeft: p !== null && p >= 0 && p <= 100 ? p : null,
    weeks: Number.isInteger(line.weeks_in_break) ? line.weeks_in_break : null,
    nonNumeric: Number.isInteger(line.non_numeric_in_break) ? line.non_numeric_in_break : null,
  };
}

function identityView(identity, labelByKeyid) {
  if (!identity || typeof identity !== 'object') return null;
  const status = identity.status ?? null;
  const missing = Array.isArray(identity.missing_keyids) ? identity.missing_keyids : [];
  return {
    status,
    label: status ? PD_IDENTITY_LABEL[status] ?? null : null,
    // Tri-état lu tel quel : seul `true` range les tranches sous le total.
    decomposes: identity.decomposes_total === true,
    rule: identity.rule ?? null,
    weekText: dateText(identity.week),
    sumText: formatMusd(identity.components_sum_musd),
    gapText: formatMusdChange(identity.gap_musd),
    toleranceText: formatMusd(identity.tolerance_musd),
    missing: missing.map((k) => labelByKeyid[k] ?? k),
  };
}

export function primaryDealersView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null && body.source === 'none') {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableReasonLabel: reason ? PD_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const d = body.data;
  if (!d || typeof d !== 'object' || !Array.isArray(d.lines) || !d.lines.length) return { state: 'malformed' };

  const lines = d.lines.map((line, i) => lineView(line, d.as_of, i));
  const labelByKeyid = Object.fromEntries(lines.filter((l) => l.keyid).map((l) => [l.keyid, l.label]));
  const tt = d.treasury_total ?? {};
  const identity = identityView(tt.identity, labelByKeyid);

  // Groupes dans l'ordre de PREMIÈRE apparition servie.
  const groups = [];
  for (const line of lines) {
    let g = groups.find((x) => x.key === line.group);
    if (!g) {
      g = { key: line.group, label: PD_GROUP_LABEL[line.group] ?? line.group ?? DASH, lines: [] };
      groups.push(g);
    }
    g.lines.push(line);
  }

  const history = Array.isArray(tt.history)
    ? tt.history
        .filter((p) => Array.isArray(p) && isIsoDate(p[0]))
        .map(([date, v]) => ({ date, net: isNum(v) ? v : null }))
    : [];

  const w = d.window ?? {};
  const unavailable = lines.filter((l) => !l.ok);

  return {
    state: 'ready',
    source: body.source ?? null,
    asOf: d.as_of ?? null,
    asOfText: dateText(d.as_of),
    ageText: ageText(d.data_age_days),
    units: d.units ?? null,
    window: {
      breakName: w.series_break ?? null,
      fromText: dateText(w.from),
      toText: dateText(w.to),
      weeks: Number.isInteger(w.weeks) ? w.weeks : null,
      note: w.note ?? null,
    },
    total: {
      label: tt.label ?? null,
      nyfedLabel: tt.nyfed_label ?? null,
      line: lines[0]?.isTotal ? lines[0] : null,
      identity,
      history,
      historyFirstText: history.length ? dateText(history[0].date) : null,
      historyLastText: history.length ? dateText(history[history.length - 1].date) : null,
    },
    groups,
    unavailableCount: unavailable.length,
    unavailableLabels: unavailable.map((l) => l.label ?? l.keyid),
  };
}
