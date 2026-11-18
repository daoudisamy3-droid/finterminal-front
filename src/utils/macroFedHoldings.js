/**
 * Lecture de `/macro/soma/holdings` (back `#386`) — logique pure, aucune mise
 * en forme React. Vérifiée par `npm run check:macro-fed-holdings`.
 *
 * QUATRE FAITS DU PAYLOAD COMMANDENT L'ÉCRAN :
 *
 * 1. **Les sept postes ne sont rangés SOUS le total que si l'identité tient**
 *    sur la date servie (`decomposes_total: true`). Cassée ou non vérifiable,
 *    ils restent des lignes à plat et l'écran dit pourquoi.
 * 2. **La compensation d'inflation des TIPS est HORS du total publié**
 *    (`in_total: false`) : elle est servie à part, jamais additionnée, et sa
 *    note servie est rendue telle quelle.
 * 3. **Le profil d'échéances ne couvre que le Trésor**, en nominal, et n'est
 *    servi que si le détail ligne à ligne se rapproche du résumé : sinon sa
 *    raison, jamais des tranches vides.
 * 4. **La fenêtre (depuis le 2014-05-21) a été choisie APRÈS la mesure**, et
 *    le payload le dit (`chosen_after_measurement`) : la note servie passe
 *    avec la lecture.
 *
 * Rien n'est recalculé : ni les variations, ni l'écart de l'identité, ni les
 * parts des tranches, ni l'âge. UNE SEULE échelle d'affichage pour toute la
 * section, le milliard de dollars, pour que 6 364,92 Md$ et 2,35 Md$ se
 * comparent d'un regard ; le montant servi au dollar reste au survol. Ordre
 * servi, jamais retrié.
 */

import { formatDateShort } from './date.js';
import { formatNumber } from './format.js';
import {
  SOMA_IDENTITY_LABEL,
  SOMA_LINE_UNAVAILABLE,
  SOMA_PROFILE_UNAVAILABLE,
  SOMA_UNAVAILABLE,
} from '../components/macro/fedHoldingsLabels.js';

const DASH = '—';
const BILLION = 1e9;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Montant servi en dollars → « 6 364,92 Md$ » ; l'échelle seule change, jamais la devise. */
export function formatBnUsd(value) {
  return isNum(value) ? `${formatNumber(value / BILLION, 2)} Md$` : DASH;
}

/** Variation servie en dollars, signée (« +7,31 Md$ »). Un zéro reste « 0,00 Md$ ». */
export function formatBnUsdChange(value) {
  if (!isNum(value)) return DASH;
  return `${value > 0 ? '+' : ''}${formatNumber(value / BILLION, 2)} Md$`;
}

/** Le montant exact tel que servi, au cent (« 6 364 922 126 861,20 $ »), pour le survol. */
export function formatExactUsd(value) {
  return isNum(value) ? `${formatNumber(value, 2)} $` : DASH;
}

/** Part servie en pourcentage, deux décimales, sans signe. */
export function formatShare(value) {
  return isNum(value) ? `${formatNumber(value, 2)} %` : DASH;
}

/** Écart relatif servi (fraction) → « 0,0000 % » ; jamais recalculé. */
function formatRelDiff(value) {
  return isNum(value) ? `${formatNumber(value * 100, 4)} %` : DASH;
}

/** Date ISO servie → « 10/11/2026 » ; une forme inattendue est rendue telle quelle. */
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

function lineView(line, index) {
  const value = isNum(line?.value_usd) ? line.value_usd : null;
  const reason = line?.unavailable_reason ?? null;
  return {
    key: line?.key ?? `poste-${index}`,
    label: line?.label ?? line?.key ?? null,
    value,
    valueText: formatBnUsd(value),
    exactText: formatExactUsd(value),
    change1wText: formatBnUsdChange(line?.change_1w_usd),
    change1wMissing: !isNum(line?.change_1w_usd),
    change1yText: formatBnUsdChange(line?.change_1y_usd),
    change1yMissing: !isNum(line?.change_1y_usd),
    unavailableReason: value === null ? reason : null,
    unavailableLabel: value === null && reason ? SOMA_LINE_UNAVAILABLE[reason] ?? null : null,
  };
}

function identityView(identity, labelByKey) {
  if (!identity || typeof identity !== 'object') return null;
  const status = identity.status ?? null;
  const missing = Array.isArray(identity.missing_fields) ? identity.missing_fields : [];
  return {
    status,
    label: status ? SOMA_IDENTITY_LABEL[status] ?? null : null,
    // Tri-état lu tel quel : seul `true` range les postes sous le total.
    decomposes: identity.decomposes_total === true,
    rule: identity.rule ?? null,
    sumText: formatBnUsd(identity.components_sum_usd),
    gapText: formatExactUsd(identity.gap_usd),
    toleranceText: isNum(identity.tolerance_rel) ? `${formatNumber(identity.tolerance_rel * 100, 3)} %` : DASH,
    missing: missing.map((k) => labelByKey[k] ?? k),
  };
}

function profileView(p, labelByKey) {
  if (!p || typeof p !== 'object') return null;
  const base = {
    status: p.status ?? null,
    scope: p.scope ?? null,
    asOfText: dateText(p.as_of),
    toleranceText: isNum(p.tolerance_rel) ? `${formatNumber(p.tolerance_rel * 100, 2)} %` : DASH,
    reconciliation: p.reconciliation && typeof p.reconciliation === 'object'
      ? Object.entries(p.reconciliation).map(([field, r]) => ({
          // Le libellé servi du poste, jamais la clé machine.
          field: labelByKey[field] ?? field,
          detailText: formatBnUsd(r?.detail_sum_usd),
          summaryText: formatBnUsd(r?.summary_usd),
          relDiffText: formatRelDiff(r?.rel_diff),
        }))
      : [],
  };
  if (p.status !== 'ok' || !Array.isArray(p.buckets)) {
    const reason = p.unavailable_reason ?? null;
    return {
      ...base,
      ok: false,
      unavailableReason: reason,
      unavailableLabel: reason ? SOMA_PROFILE_UNAVAILABLE[reason] ?? null : null,
      unknownTypes: Array.isArray(p.unknown_types) ? p.unknown_types : [],
    };
  }
  const buckets = p.buckets.map((b, i) => ({
    key: b?.key ?? `tranche-${i}`,
    label: b?.label ?? b?.key ?? DASH,
    par: isNum(b?.par_usd) ? b.par_usd : null,
    parText: formatBnUsd(b?.par_usd),
    exactText: formatExactUsd(b?.par_usd),
    shareText: formatShare(b?.share_pct),
  }));
  return {
    ...base,
    ok: true,
    rows: Number.isInteger(p.rows) ? p.rows : null,
    totalParText: formatBnUsd(p.total_par_usd),
    buckets,
    // La barre ne se dessine que si chaque tranche a un montant servi positif
    // ou nul : `flexGrow` ignore un négatif en silence.
    barDrawable: buckets.length > 0 && buckets.every((b) => b.par !== null && b.par >= 0),
  };
}

export function fedHoldingsView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null && body.source === 'none') {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableReasonLabel: reason ? SOMA_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const d = body.data;
  if (!d || typeof d !== 'object' || !d.total || !Array.isArray(d.components) || !d.components.length) {
    return { state: 'malformed' };
  }

  const total = lineView(d.total, 0);
  const components = d.components.map((c, i) => lineView(c, i + 1));
  const labelByKey = Object.fromEntries([[total.key, total.label], ...components.map((c) => [c.key, c.label])]);
  const tips = d.tips_inflation_compensation ?? null;
  const w = d.window ?? {};

  const history = Array.isArray(d.history_total)
    ? d.history_total
        .filter((p) => Array.isArray(p) && isIsoDate(p[0]))
        .map(([date, v]) => ({ date, total: isNum(v) ? v / BILLION : null }))
    : [];

  const unavailable = components.filter((c) => c.value === null);

  return {
    state: 'ready',
    source: body.source ?? null,
    asOfText: dateText(d.as_of),
    ageText: ageText(d.data_age_days),
    previousDateText: d.previous_date ? dateText(d.previous_date) : null,
    yearAgoDateText: d.year_ago_date ? dateText(d.year_ago_date) : null,
    units: d.units ?? null,
    window: {
      fromText: dateText(w.from),
      toText: dateText(w.to),
      weeks: Number.isInteger(w.weeks) ? w.weeks : null,
      chosenAfterMeasurement: w.chosen_after_measurement === true,
      note: w.note ?? null,
    },
    total,
    components,
    identity: identityView(d.identity, labelByKey),
    tips: tips
      ? {
          ...lineView(tips, components.length + 1),
          // Tri-état : seul `false` servi autorise la phrase « hors du total ».
          outsideTotal: tips.in_total === false,
          note: tips.note ?? null,
        }
      : null,
    history,
    historyFirstText: history.length ? dateText(history[0].date) : null,
    historyLastText: history.length ? dateText(history[history.length - 1].date) : null,
    profile: profileView(d.maturity_profile, labelByKey),
    unavailableCount: unavailable.length,
  };
}
