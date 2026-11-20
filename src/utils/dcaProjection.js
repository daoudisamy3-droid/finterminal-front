/**
 * Fourchette d'un plan de versements (F18) — logique pure.
 *
 * Sur `GET /api/v1/portfolio/dca/projection` (back `#427`, R50-2, corps PLAT
 * comme toutes les routes `/portfolio/*`, `shape_version` 1). Le back calcule
 * TOUT : la fourchette rejouée (p10, médiane, p90, moyenne, part des chemins
 * sous le versé), le témoin log-normal et ses écarts, la sensibilité aux σ
 * glissantes et le chiffre sans aléa du simulateur. Ce module :
 *
 * 1. traduit la SAISIE en paramètres (mêmes règles que le simulateur
 *    d'objectif : virgule française, années + mois entiers, aucun taux ni
 *    versement par défaut, bornes laissées au serveur) ;
 * 2. lit la réponse en un état d'écran, sans recalculer un seul montant.
 *
 * Le seul calcul est la POSITION des repères sur la bande (une coordonnée
 * d'affichage, jamais un chiffre montré). Décisions du back
 * (`docs/phase0/projection-versements.md`) que l'écran porte : le rendement
 * est SAISI, seul l'aléa vient de l'historique ; la fourchette servie est le
 * rejeu, la normale n'est qu'un témoin ; σ n'est pas stable et la sensibilité
 * le montre ; c'est la composition DU JOUR.
 */

import { formatCurrency, formatNumber, formatPercent } from './format.js';
import { durationMonths, monthsText, parseInput, refusalLines } from './goalSimulator.js';

export const DCA_IDLE = 'idle';
export const DCA_PENDING = 'pending';
export const DCA_REFUSED = 'refused';
export const DCA_UNAVAILABLE = 'unavailable';
export const DCA_FAILED = 'failed';
export const DCA_MALFORMED = 'malformed';
export const DCA_READY = 'ready';

export const EMPTY_DCA_FORM = { rate: '', contribution: '', years: '', months: '' };

/**
 * Formulaire → `{ params, errors }`. Les trois champs sont exigés par la route
 * (aucun n'a de défaut côté serveur, aucun ici). Les BORNES (taux, durée,
 * versement négatif) ne sont pas recopiées : le 422 les dit.
 */
export function buildDcaParams(form) {
  const errors = [];
  const rate = parseInput(form.rate);
  if (rate === null) errors.push('Saisis un taux annuel : aucun n’est proposé par l’outil.');
  else if (Number.isNaN(rate)) errors.push('Taux annuel illisible.');
  const contribution = parseInput(form.contribution);
  if (contribution === null) errors.push('Saisis un versement mensuel (0 si tu ne verses rien).');
  else if (Number.isNaN(contribution)) errors.push('Versement mensuel illisible.');
  const months = durationMonths(form.years, form.months);
  if (months === null) errors.push('Saisis une durée.');
  else if (Number.isNaN(months)) errors.push('Durée illisible : des années et des mois entiers.');
  if (errors.length > 0) return { params: null, errors };
  return { params: { annual_rate_pct: rate, monthly_contribution: contribution, months }, errors: [] };
}

/** Raisons d'une fourchette absente (`unavailable_reason`), garde du bloc euro comprise. */
export const DCA_REASONS = {
  insufficient_history: 'Série trop courte : moins de séances communes que le seuil servi, la fourchette n’a rien sur quoi s’appuyer.',
  insufficient_positions: 'Une seule ligne a un historique de prix : la série du portefeuille en euros n’existe pas, donc aucune fourchette.',
  insufficient_intersection: 'Trop peu de séances communes à toutes les lignes : la série du portefeuille en euros est trop courte.',
  no_market_value: 'Valeur de marché du portefeuille inconnue : les poids de la série ne peuvent pas être posés.',
};

/** Phrase connue, ou code servi tel quel — jamais une phrase inventée. */
export function dcaReasonLabel(code) {
  if (code === null || code === undefined) return null;
  return DCA_REASONS[code] ?? code;
}

const eur = (v) => formatCurrency(v, 'EUR');
const eur0 = (v) => formatCurrency(v, 'EUR', 0);
const pct = (v) => formatPercent(v, { alreadyPercent: true, decimals: 2, withSign: false });
const signedPct = (v) => formatPercent(v, { alreadyPercent: true, decimals: 2 });
const signedPt = (v) => (v === null || v === undefined || Number.isNaN(v) ? '—' : `${v > 0 ? '+' : ''}${formatNumber(v, 2)} pt`);

/** « 2026-11-19 » → « 19/11/2026 », tranché dans la chaîne servie (aucun fuseau). */
export function isoDay(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(s)) return s ?? '—';
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
}

/** Part des chemins sous le versé : `null` quand rien n'est versé, jamais 0. */
function belowText(v) {
  return v === null || v === undefined ? 'sans objet : rien de versé' : pct(v);
}

function bandOf(b) {
  return {
    p10: eur0(b.p10_eur),
    p50: eur0(b.p50_eur),
    p90: eur0(b.p90_eur),
    mean: eur0(b.mean_eur),
    below: belowText(b.below_paid_in_pct),
  };
}

/**
 * Positions (0 à 100) des repères sur la bande : p10, médiane, p90, versé et
 * chiffre sans aléa, rapportés au plus petit et au plus grand d'entre eux.
 * Coordonnée d'affichage seulement ; aucun de ces nombres n'est écrit.
 * `null` si un repère manque ou si tous coïncident.
 */
export function stripPositions(values) {
  const vals = Object.values(values);
  if (vals.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return null;
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  if (!(hi > lo)) return null;
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, ((v - lo) / (hi - lo)) * 100]));
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** La réponse lue pour l'écran. Ne recalcule aucun montant. */
export function dcaProjectionView(response, { isLoading = false, isError = false, idle = false } = {}) {
  if (idle) return { state: DCA_IDLE };
  if (isLoading) return { state: DCA_PENDING };
  if (response?.refused) return { state: DCA_REFUSED, lines: refusalLines(response.detail) };
  // Portefeuille vide : 404 `out_of_coverage` hérité de `/risk`, une réponse.
  if (response?.unavailable) return { state: DCA_UNAVAILABLE, detail: response.detail ?? null };
  if (isError) return { state: DCA_FAILED };
  const d = response;
  if (!d || !d.inputs || !d.window || !isNum(d.paid_in_eur) || !('replay' in d)) return { state: DCA_MALFORMED };

  const replay = d.replay && isNum(d.replay.p50_eur) ? d.replay : null;
  const w = d.witness_normal ?? null;
  const s = d.sensitivity ?? null;
  const sensitivityRow = (key, label) => {
    const r = s?.[key];
    if (!r) return null;
    return {
      key,
      label,
      window: `du ${isoDay(r.window_first_session)} au ${isoDay(r.window_last_session)}`,
      sigma: pct(r.sigma_annualized_pct),
      ...bandOf(r),
      gaps: [signedPct(r.p10_gap_pct), signedPct(r.p50_gap_pct), signedPct(r.p90_gap_pct)],
      belowGap: signedPt(r.below_paid_in_gap_pt),
    };
  };

  return {
    state: DCA_READY,
    asOf: isoDay(d.as_of),
    lines: d.lines ?? null,
    presentValueBasis: d.present_value_basis ?? null,
    inputs: [
      ['Taux annuel saisi', formatPercent(d.inputs.annual_rate_pct, { alreadyPercent: true, withSign: false })],
      ['Départ : valeur du portefeuille', eur(d.inputs.present_value_eur)],
      ['Versement mensuel', eur(d.inputs.monthly_contribution_eur)],
      ['Durée', monthsText(d.inputs.months)],
      ['Versement', d.inputs.timing === 'end' ? 'en fin de mois' : String(d.inputs.timing ?? '—')],
    ],
    paidIn: eur0(d.paid_in_eur),
    goalFv: eur0(d.goal_simulator_fv_eur),
    band: replay ? bandOf(replay) : null,
    strip: replay
      ? stripPositions({ p10: replay.p10_eur, p50: replay.p50_eur, p90: replay.p90_eur, paidIn: d.paid_in_eur, goalFv: d.goal_simulator_fv_eur })
      : null,
    reason: replay ? null : dcaReasonLabel(d.unavailable_reason) ?? 'Fourchette non servie, sans raison donnée par le serveur.',
    witness: w
      ? {
          sigma: pct(w.sigma_annualized_pct),
          ...bandOf(w),
          gaps: [signedPct(w.p10_gap_pct), signedPct(w.p50_gap_pct), signedPct(w.p90_gap_pct)],
          belowGap: signedPt(w.below_paid_in_gap_pt),
        }
      : null,
    sensitivity: s
      ? {
          rolling: s.rolling_sessions ?? null,
          windows: s.windows ?? null,
          rows: [sensitivityRow('sigma_min', 'σ glissante la plus basse'), sensitivityRow('sigma_max', 'σ glissante la plus haute')].filter(Boolean),
        }
      : null,
    window: {
      first: isoDay(d.window.first_session),
      last: isoDay(d.window.last_session),
      sessions: d.window.sessions ?? null,
      blocks: d.window.blocks ?? null,
      blockSessions: d.window.block_sessions ?? null,
      minSessions: d.window.min_sessions ?? null,
    },
    draws: isNum(d.draws) ? formatNumber(d.draws, 0) : '—',
    seed: d.seed ?? null,
    lawReplay: d.laws?.replay ?? null,
    lawNormal: d.laws?.normal ?? null,
    composition: d.composition ?? null,
    hypothesis: d.hypothesis ?? null,
    notIncluded: Array.isArray(d.not_included) && d.not_included.length > 0 ? d.not_included : null,
  };
}
