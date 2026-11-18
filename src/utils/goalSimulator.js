/**
 * Simulateur d'objectif (R64-2) — logique pure.
 *
 * Sur `GET /api/v1/goal/simulate` (back `#394`, enveloppe `{source, data}`,
 * `source: "computed"`). Le back calcule TOUT : valeur future, versement,
 * durée, la valeur témoin à `taux/12` et l'écart entre les deux. Ce module ne
 * fait que deux choses :
 *
 * 1. traduire la SAISIE en paramètres (virgule française, années + mois en
 *    mois entiers, champ vide = paramètre absent, aucun taux par défaut) ;
 * 2. lire la réponse en un état d'écran, sans recalculer un seul montant.
 *
 * Décisions (back `docs/phase0/simulateur-objectif.md`) que l'écran porte :
 * le taux saisi est un taux annuel EFFECTIF ; la convention d'Exceljet
 * (`taux/12`) est servie à côté comme TÉMOIN, avec son écart ; ni impôt, ni
 * frais, ni inflation ; une durée `null` porte sa raison, jamais un zéro.
 */

import { formatCurrency, formatNumber, formatPercent } from './format.js';

export const GOAL_IDLE = 'idle';
export const GOAL_PENDING = 'pending';
export const GOAL_REFUSED = 'refused';
export const GOAL_FAILED = 'failed';
export const GOAL_MALFORMED = 'malformed';
export const GOAL_READY = 'ready';

/** Les trois grandeurs que l'on peut chercher, et ce que chacune exige. */
export const GOAL_SOLVES = [
  { key: 'fv', label: 'Valeur future', needs: ['contribution', 'duration'] },
  { key: 'pmt', label: 'Versement mensuel', needs: ['target', 'duration'] },
  { key: 'nper', label: 'Durée', needs: ['contribution', 'target'] },
];

export const GOAL_TIMINGS = [
  { key: 'end', label: 'en fin de mois' },
  { key: 'begin', label: 'en début de mois' },
];

const FIELD_LABELS = {
  rate: 'Taux annuel',
  present: 'Montant de départ',
  contribution: 'Versement mensuel',
  target: 'Objectif',
  duration: 'Durée',
  // Noms des paramètres de la route, pour un refus de FastAPI (liste).
  annual_rate_pct: 'Taux annuel',
  present_value: 'Montant de départ',
  monthly_contribution: 'Versement mensuel',
  target_value: 'Objectif',
  months: 'Durée',
  solve: 'Grandeur cherchée',
  timing: 'Moment du versement',
};

export const EMPTY_GOAL_FORM = {
  solve: 'fv',
  rate: '',
  present: '',
  contribution: '',
  target: '',
  years: '',
  months: '',
  timing: 'end',
};

/**
 * Un nombre saisi à la française : « 327,92 », « 1 000 », « 7 ». Vide → `null`
 * (rien n'est envoyé) ; illisible → `NaN` (refusé avant l'envoi).
 */
export function parseInput(text) {
  if (text === null || text === undefined) return null;
  const s = String(text).replace(/[\s  ]/g, '').replace(',', '.');
  if (s === '') return null;
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return Number.NaN;
  return Number(s);
}

/**
 * Durée saisie en années et mois → mois entiers. Les deux vides → `null`.
 * Une année décimale (« 1,5 ») est refusée : la route ne prend que des mois
 * entiers, et arrondir ici choisirait une durée à la place du lecteur.
 */
export function durationMonths(years, months) {
  const y = parseInput(years);
  const m = parseInput(months);
  if (y === null && m === null) return null;
  if (Number.isNaN(y) || Number.isNaN(m)) return Number.NaN;
  if ((y !== null && !Number.isInteger(y)) || (m !== null && !Number.isInteger(m))) return Number.NaN;
  // Côté SAISIE seulement : « 6 » dans mois et rien dans ans, c'est 6 mois.
  const years12 = y === null ? 0 : y * 12;
  return m === null ? years12 : years12 + m;
}

/**
 * Formulaire → `{ params, errors }`. `params` est `null` dès qu'il y a une
 * erreur. Les BORNES (taux, durée) ne sont pas recopiées ici : la route les
 * porte et les dit dans son refus, rendu tel quel.
 */
export function buildGoalParams(form) {
  const errors = [];
  const solve = GOAL_SOLVES.find((s) => s.key === form.solve);
  if (!solve) return { params: null, errors: ['Grandeur cherchée inconnue.'] };

  const rate = parseInput(form.rate);
  if (rate === null) errors.push('Saisis un taux annuel : aucun n’est proposé par l’outil.');
  else if (Number.isNaN(rate)) errors.push('Taux annuel illisible.');

  const values = {
    present: parseInput(form.present),
    contribution: parseInput(form.contribution),
    target: parseInput(form.target),
    duration: durationMonths(form.years, form.months),
  };
  for (const [field, v] of Object.entries(values)) {
    if (Number.isNaN(v)) {
      errors.push(
        field === 'duration'
          ? 'Durée illisible : des années et des mois entiers.'
          : `${FIELD_LABELS[field]} illisible.`
      );
    }
  }
  for (const field of solve.needs) {
    if (values[field] === null) errors.push(`${FIELD_LABELS[field]} : à saisir pour chercher « ${solve.label.toLowerCase()} ».`);
  }
  if (errors.length > 0) return { params: null, errors };

  const params = { solve: solve.key, annual_rate_pct: rate, timing: form.timing === 'begin' ? 'begin' : 'end' };
  if (values.present !== null) params.present_value = values.present;
  // Seuls les champs que la grandeur cherchée exige partent : un objectif
  // saisi puis oublié ne doit pas voyager avec une recherche de valeur future.
  if (solve.needs.includes('contribution')) params.monthly_contribution = values.contribution;
  if (solve.needs.includes('target')) params.target_value = values.target;
  if (solve.needs.includes('duration')) params.months = values.duration;
  return { params, errors: [] };
}

const eur = (v) => formatCurrency(v, 'EUR');
const signedEur = (v) => (v === null || v === undefined ? '—' : `${v > 0 ? '+' : ''}${eur(v)}`);
const signedPct = (v) => formatPercent(v, { alreadyPercent: true, decimals: 2 });
const monthlyRate = (v) => formatPercent(v, { alreadyPercent: true, decimals: 4, withSign: false });

/** « 186 mois (15 ans et 6 mois) » — mise en forme d'un entier servi. */
export function monthsText(n) {
  if (n === null || n === undefined) return '—';
  const y = Math.floor(n / 12);
  const m = n % 12;
  const parts = [];
  if (y > 0) parts.push(`${y} an${y > 1 ? 's' : ''}`);
  if (m > 0) parts.push(`${m} mois`);
  return y > 0 ? `${n} mois (${parts.join(' et ')})` : `${n} mois`;
}

const signedMonths = (n) => (n === null || n === undefined ? '—' : `${n > 0 ? '+' : ''}${n} mois`);

export const DURATION_REASONS = {
  goal_already_reached: 'Objectif déjà atteint : le montant de départ est au moins égal à l’objectif.',
  goal_unreachable: 'Objectif hors d’atteinte avec ces versements et ce taux : le solde n’y arrive jamais.',
  beyond_max_months: 'Au-delà de la durée la plus longue que le serveur calcule.',
};

/** Raison d'une durée absente : phrase connue, ou code servi tel quel. */
export function durationReasonLabel(code) {
  if (code === null || code === undefined) return null;
  return DURATION_REASONS[code] ?? code;
}

/** Refus 422 : chaîne du module rendue telle quelle, liste de FastAPI lue champ par champ. */
export function refusalLines(detail) {
  if (typeof detail === 'string') return [detail];
  if (Array.isArray(detail)) {
    return detail.map((e) => {
      const name = Array.isArray(e?.loc) ? e.loc[e.loc.length - 1] : null;
      const label = FIELD_LABELS[name] ?? name ?? 'paramètre';
      return `${label} : refusé par le serveur (${e?.msg ?? 'sans motif servi'}).`;
    });
  }
  return ['Paramètres refusés par le serveur, sans motif servi.'];
}

function inputsRows(inputs) {
  const timing = GOAL_TIMINGS.find((t) => t.key === inputs.timing);
  const rows = [
    ['Taux annuel saisi', formatPercent(inputs.annual_rate_pct, { alreadyPercent: true, withSign: false })],
    ['Montant de départ', eur(inputs.present_value_eur)],
  ];
  if (inputs.monthly_contribution_eur !== null && inputs.monthly_contribution_eur !== undefined) {
    rows.push(['Versement mensuel', eur(inputs.monthly_contribution_eur)]);
  }
  if (inputs.target_value_eur !== null && inputs.target_value_eur !== undefined) {
    rows.push(['Objectif', eur(inputs.target_value_eur)]);
  }
  if (inputs.months !== null && inputs.months !== undefined) rows.push(['Durée', monthsText(inputs.months)]);
  rows.push(['Versement', timing ? timing.label : String(inputs.timing ?? '—')]);
  return rows;
}

/** La réponse lue pour l'écran. Ne recalcule aucun montant. */
export function goalView(response, { isLoading = false, isError = false, idle = false } = {}) {
  if (idle) return { state: GOAL_IDLE };
  if (isLoading) return { state: GOAL_PENDING };
  if (response?.refused) return { state: GOAL_REFUSED, lines: refusalLines(response.detail) };
  if (isError) return { state: GOAL_FAILED };
  const d = response?.data;
  const r = d?.result;
  const w = d?.witness;
  if (!d || !r || !w || !d.inputs || !GOAL_SOLVES.some((s) => s.key === d.solve)) return { state: GOAL_MALFORMED };

  const common = {
    state: GOAL_READY,
    solve: d.solve,
    solveLabel: GOAL_SOLVES.find((s) => s.key === d.solve).label,
    inputs: inputsRows(d.inputs),
    effectiveRate: monthlyRate(r.monthly_rate_pct),
    witnessRate: monthlyRate(w.monthly_rate_pct),
    conventionEffective: d.conventions?.effective ?? null,
    conventionWitness: d.conventions?.exceljet ?? null,
    notIncluded: Array.isArray(d.not_included) && d.not_included.length > 0 ? d.not_included : null,
    hypothesis: d.hypothesis ?? null,
    source: response.source ?? null,
  };

  if (d.solve === 'fv') {
    return {
      ...common,
      effective: eur(r.future_value_eur),
      witness: eur(w.future_value_eur),
      gap: `${signedEur(w.gap_eur)} (${signedPct(w.gap_pct)})`,
      details: [
        ['Total versé (départ compris)', eur(r.total_paid_in_eur)],
        ['Part due au rendement saisi', eur(r.growth_eur)],
      ],
      reason: null,
      notice: null,
    };
  }
  if (d.solve === 'pmt') {
    return {
      ...common,
      effective: eur(r.monthly_contribution_eur),
      witness: eur(w.monthly_contribution_eur),
      gap: `${signedEur(w.gap_eur)} (${signedPct(w.gap_pct)})`,
      details: [],
      reason: null,
      // Tri-état : seul `true` déclenche la phrase ; le montant garde son signe.
      notice: r.start_alone_reaches_target === true
        ? 'Versement négatif : le départ, grossi au taux saisi, dépasse seul l’objectif. Le montant est montré avec son signe, jamais ramené à zéro.'
        : null,
    };
  }
  return {
    ...common,
    effective: r.months_whole === null || r.months_whole === undefined ? null : monthsText(r.months_whole),
    witness: w.months_whole === null || w.months_whole === undefined ? null : monthsText(w.months_whole),
    gap: signedMonths(w.gap_months),
    details: r.months_exact === null || r.months_exact === undefined
      ? []
      : [['Durée exacte (avant arrondi au mois supérieur)', `${formatNumber(r.months_exact, 2)} mois`]],
    reason: durationReasonLabel(r.unavailable_reason),
    witnessReason: durationReasonLabel(w.unavailable_reason),
    notice: null,
  };
}
