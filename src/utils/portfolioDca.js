/**
 * Portefeuille › DCA (F2-c, lot 2 du labo, tâche 3) — objectif contre versements.
 *
 * Sur `GET /api/v1/portfolio/dca` (corps PLAT, `shape_version` v2, toujours
 * 200) et `PUT /api/v1/portfolio/dca/target`. Le front ne calcule rien : le
 * versé du mois, l'écart et le statut sont SERVIS ; il les met en phrases.
 *
 * - Un versé `null` (`degraded_reason: fx_unknown`) se dit « taux de change
 *   inconnu », jamais 0 : un versement sans taux ne peut pas entrer dans un
 *   total en euros.
 * - Sans objectif (`no_target_set`), les statuts et les écarts sont `null` sur
 *   TOUS les mois — l'écran le dit une fois, au-dessus du tableau.
 * - Ordre servi (du plus ancien au plus récent), jamais retrié.
 * - Retiré et apport net (F32) sont SERVIS à côté ; l'écart et le statut ne
 *   portent que sur les versements.
 * - Mois et dates tranchés dans la chaîne servie : aucun `Date`, aucun fuseau.
 */

import { formatCurrency, formatNumber } from './format.js';
import {
  DCA_COMPLETENESS,
  DCA_DEGRADED,
  DCA_REASONS,
  DCA_STATUS_LABELS,
  labelOrCode,
} from '../components/portfolio/dcaLabels.js';

const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

/** « 2026-08 » → « août 2026 ». Une forme inattendue reste telle que servie. */
export function monthLabel(key) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(key ?? ''));
  if (!m) return key ?? '—';
  const name = MONTHS_FR[Number(m[2]) - 1];
  return name ? `${name} ${m[1]}` : key;
}

/** « 2026-05-07 » → « 07/05/2026 », tranché dans la chaîne. */
export function isoDay(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
}

/**
 * L'heure d'enregistrement de l'objectif, tranchée dans l'ISO servi. « UTC »
 * n'est écrit que si l'ISO le porte (`Z` ou `+00:00`) : la base de
 * production le sert, une base sans fuseau non, et on n'en invente pas.
 */
export function setAtLabel(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(value ?? ''));
  if (!m) return null;
  const utc = /(Z|\+00:00)$/.test(String(value)) ? ' UTC' : '';
  return `${m[3]}/${m[2]}/${m[1]} à ${m[4]}:${m[5]}${utc}`;
}

/** Écart signé tel que servi : « +20,00 € », « -40,68 € », « 0,00 € ». */
export function signedEur(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  const text = formatCurrency(value, 'EUR');
  return value > 0 ? `+${text}` : text;
}

function readLine(d) {
  return {
    id: d.id,
    date: isoDay(d.date),
    native: formatCurrency(d.amount, d.currency ?? null),
    rate: d.currency === 'EUR' || d.fx_rate_to_eur === null || d.fx_rate_to_eur === undefined
      ? null
      : formatNumber(d.fx_rate_to_eur, 4),
    eur: d.amount_eur === null || d.amount_eur === undefined
      ? (DCA_DEGRADED.fx_unknown)
      : formatCurrency(d.amount_eur, 'EUR'),
  };
}

/** Un montant servi, ou la raison de son absence — jamais 0. */
function amountOr(value, reason) {
  if (value === null || value === undefined) return reason ?? 'non servi';
  return formatCurrency(value, 'EUR');
}

function readMonth(m, noTarget) {
  const outDegraded = labelOrCode(DCA_DEGRADED, m.withdrawals_degraded_reason);
  const degraded = labelOrCode(DCA_DEGRADED, m.degraded_reason);
  const depositedKnown = m.deposited_eur !== null && m.deposited_eur !== undefined;
  let gapReason = null;
  if (m.gap_eur === null || m.gap_eur === undefined) {
    gapReason = degraded ?? (noTarget ? 'sans objectif' : 'non servi');
  }
  return {
    key: m.month,
    month: monthLabel(m.month),
    deposited: depositedKnown ? formatCurrency(m.deposited_eur, 'EUR') : degraded ?? 'non servi',
    depositedKnown,
    gap: signedEur(m.gap_eur),
    gapReason,
    status: labelOrCode(DCA_STATUS_LABELS, m.status),
    inProgress: m.status === 'month_in_progress',
    count: m.deposits_count ?? (m.deposits ?? []).length,
    degraded,
    deposits: (m.deposits ?? []).map(readLine),
    withdrawn: amountOr(m.withdrawn_eur, outDegraded),
    net: amountOr(m.net_eur, degraded ?? outDegraded),
    withdrawals: (m.withdrawals ?? []).map(readLine),
  };
}

/**
 * La réponse de `/portfolio/dca` mise en phrases. États : `loading`,
 * `failed`, `malformed`, `no_deposit` (aucun versement), `ready`.
 */
export function dcaView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError) return { state: 'failed' };
  if (!body || typeof body !== 'object' || !Array.isArray(body.months)) return { state: 'malformed' };

  const target = body.target ?? null;
  const reasonCode = body.unavailable_reason ?? null;
  const base = {
    target: target && {
      min: formatCurrency(target.min_eur, 'EUR'),
      max: target.max_eur === null || target.max_eur === undefined ? null : formatCurrency(target.max_eur, 'EUR'),
      minRaw: target.min_eur,
      maxRaw: target.max_eur ?? null,
      setAt: setAtLabel(target.set_at),
    },
    fxNote: body.fx?.note ?? null,
    reasonCode,
    reason: reasonCode ? labelOrCode(DCA_REASONS, reasonCode) : null,
  };
  if (reasonCode === 'no_deposit_recorded') return { state: 'no_deposit', ...base };

  const cov = body.coverage ?? {};
  const noTarget = !target;
  return {
    state: 'ready',
    ...base,
    noTarget,
    coverage: {
      firstDeposit: isoDay(cov.first_deposit_date),
      monthsServed: cov.months_served ?? body.months.length,
      incomplete: cov.record_completeness === 'incomplete_before_first_deposit',
      completeness: labelOrCode(DCA_COMPLETENESS, cov.record_completeness),
      earlyCount: cov.purchases_before_first_deposit ?? null,
      withdrawalsBefore: cov.withdrawals_before_first_month ?? null,
      // `null` quand un achat n'a pas de taux : le compte reste, le total non.
      earlyEur: cov.purchases_before_first_deposit_eur === null || cov.purchases_before_first_deposit_eur === undefined
        ? null
        : formatCurrency(cov.purchases_before_first_deposit_eur, 'EUR'),
    },
    months: body.months.map((m) => readMonth(m, noTarget)),
  };
}

// --- La saisie de l'objectif -------------------------------------------------
//
// Les trois messages sont ceux du modèle `DcaTargetIn` du back, au caractère
// près : le front refuse AVANT d'envoyer ce que le back refuserait, avec les
// mêmes mots. Le back reste juge (son 422 est lu par `backValidationMessages`).

export const DCA_TARGET_MESSAGES = {
  minRequired: 'min_eur est obligatoire',
  minPositive: 'min_eur doit être strictement positif',
  maxPositive: 'max_eur doit être strictement positif, ou absent',
  maxBelowMin: 'max_eur doit être supérieur ou égal à min_eur, ou absent',
  unreadable: 'montant illisible',
};

/** « 150 », « 150,50 », « 1 000 » → nombre ; vide → null ; illisible → NaN. */
export function parseEur(raw) {
  const text = String(raw ?? '').replace(/[\s  ]/g, '').replace(',', '.');
  if (text === '') return null;
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : Number.NaN;
}

/**
 * `{ body, errors }` : `body` est ce qui part au PUT, ou `null` si la saisie
 * est refusée. Un plafond vide part à `null` (cible à une seule borne), jamais
 * à 0.
 */
export function validateDcaTarget(minRaw, maxRaw) {
  const min = parseEur(minRaw);
  const max = parseEur(maxRaw);
  const errors = {};
  if (min === null) errors.min_eur = DCA_TARGET_MESSAGES.minRequired;
  else if (Number.isNaN(min)) errors.min_eur = DCA_TARGET_MESSAGES.unreadable;
  else if (min <= 0) errors.min_eur = DCA_TARGET_MESSAGES.minPositive;
  if (max !== null) {
    if (Number.isNaN(max)) errors.max_eur = DCA_TARGET_MESSAGES.unreadable;
    else if (max <= 0) errors.max_eur = DCA_TARGET_MESSAGES.maxPositive;
    else if (!errors.min_eur && max < min) errors.max_eur = DCA_TARGET_MESSAGES.maxBelowMin;
  }
  if (Object.keys(errors).length > 0) return { body: null, errors };
  return { body: { min_eur: min, max_eur: max }, errors: {} };
}

/**
 * Les messages d'un refus du back, débarrassés du préfixe de pydantic. Un 422
 * dont `detail` est une liste rend une phrase par entrée, le champ nommé
 * quand le message ne le nomme pas (« Field required »). Toute autre erreur
 * rend `null` : le composant dit que l'enregistrement a échoué, sans inventer
 * de cause.
 */
export function backValidationMessages(error) {
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail;
  if (status !== 422) return null;
  if (typeof detail === 'string') return [detail];
  if (!Array.isArray(detail)) return null;
  return detail.map((item) => {
    const msg = String(item?.msg ?? '').replace(/^Value error, /, '');
    const field = item?.loc?.[item.loc.length - 1];
    return typeof field === 'string' && field !== 'body' && !msg.includes(field) ? `${field} : ${msg}` : msg;
  });
}
