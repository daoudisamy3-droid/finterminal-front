/**
 * Libellés des stress tests historiques (`/portfolio/stress/historical`).
 *
 * Table-driven comme `riskLabels.js`, avec une différence qui porte tout le
 * fichier : **trois des sept raisons du back sont PARAMÉTRÉES par une date**
 * (`no_price_history_before_2007-10-09`,
 * `no_session_on_or_before_2020-03-23`, `no_fx_fixing_on_2020-02-19`). Elles ne
 * peuvent donc pas être des clés de table, et une table seule les laisserait
 * sortir brutes à l'écran — exactement ce que la convention du dépôt interdit.
 *
 * `stressReasonLabel` reconnaît donc d'abord les trois FORMES, puis la table
 * des quatre raisons fixes, puis rend `null`. Une raison inconnue n'atteint
 * jamais l'écran, comme partout ailleurs.
 *
 * **LES TROIS FORMES DATÉES NE DISENT PAS LA MÊME CHOSE, et les confondre
 * enverrait chercher la panne au mauvais endroit** — c'est la règle de
 * précédence que le back documente :
 *
 *   profondeur  la ligne ne cotait pas encore. Rien à retenter, jamais.
 *   calendrier  la ligne cote, mais sa place n'a aucune séance à cette date.
 *   change      le fixing BCE manque à cette séance. Jamais interpolé.
 *
 * Un appelant qui lit « source indisponible » retentera ; un appelant qui lit
 * « aucun cours avant le … » saura qu'il n'y a rien à retenter.
 */

import { formatDateShort } from '../../utils/date.js';

// Les quatre raisons SANS date. Les trois datées sont reconnues par forme.
export const STRESS_REASONS = {
  source_unavailable: 'La source de prix n’a pas répondu pour cette ligne.',
  no_reference_session_in_search_window:
    'Aucune séance de la série de référence dans la fenêtre : l’épisode n’a pas pu être daté, donc rien n’a pu être mesuré.',
  incomplete_covered_returns:
    'Un rendement manque sur une ligne pourtant couverte : l’agrégat entier est refusé plutôt que servi amputé — une somme à laquelle une ligne manque se lirait comme une somme complète.',
  no_covered_line_in_this_episode:
    'Aucune ligne du portefeuille ne cotait pendant cet épisode : il n’y a rien à mesurer, et ce n’est pas une panne.',
};

const DATED_REASONS = [
  [
    /^no_price_history_before_(\d{4}-\d{2}-\d{2})$/,
    (day) =>
      `Aucun cours avant le ${formatDateShort(day)} : cette ligne ne cotait pas encore au début de l’épisode. Fait de profondeur, rien à retenter.`,
  ],
  [
    /^no_session_on_or_before_(\d{4}-\d{2}-\d{2})$/,
    (day) =>
      `Aucune séance le ${formatDateShort(day)} ni avant sur cette place : la ligne cote, son calendrier n’a simplement pas cette date.`,
  ],
  [
    /^no_fx_fixing_on_(\d{4}-\d{2}-\d{2})$/,
    (day) =>
      `Aucun fixing BCE le ${formatDateShort(day)} : la séance est refusée, jamais interpolée ni reportée.`,
  ],
];

export function stressReasonLabel(reason) {
  if (!reason) return null;
  for (const [pattern, build] of DATED_REASONS) {
    const match = pattern.exec(reason);
    if (match) return build(match[1]);
  }
  return STRESS_REASONS[reason] ?? null;
}

/**
 * CE QUE LA MESURE EST — le champ le plus important du payload.
 *
 * `measure.kind` vaut `hypothetical_exposure`, et c'est le cadre de tout
 * l'écran : les poids d'aujourd'hui appliqués aux rendements d'un épisode, sur
 * une histoire où ce portefeuille n'existait pas. Contrefactuelle par
 * construction. L'histoire RÉELLE du portefeuille est mesurée ailleurs, par le
 * `twr` de `/portfolio/performance`, et les deux ne se réconcilient jamais.
 *
 * Une valeur inconnue rend `null` : l'écran affiche alors l'étiquette servie
 * par le back, qui est rédigée, plutôt qu'un mot que ce fichier aurait deviné.
 */
export const STRESS_MEASURE_KINDS = {
  hypothetical_exposure: 'exposition hypothétique',
};

export function stressMeasureKindLabel(kind) {
  if (!kind) return null;
  return STRESS_MEASURE_KINDS[kind] ?? null;
}

// La série de prix d'une ligne contre celle de la référence. Les deux ne se
// comparent pas terme à terme : un indice ne sert aucun détachement, donc son
// drawdown est un drawdown de PRIX, là où les lignes portent un rendement
// TOTAL reconstruit depuis la clôture et les dividendes.
export const STRESS_PRICE_SERIES = {
  close_total_return: 'rendement total (clôture et dividendes)',
  close_price_only: 'prix de clôture seul',
};

export function stressPriceSeriesLabel(key) {
  if (!key) return null;
  return STRESS_PRICE_SERIES[key] ?? null;
}

// D'où viennent les poids. Même valeur et même libellé que `/portfolio/risk` :
// le back déclare lui-même que les deux routes partagent la base
// (`weights.same_basis_as`).
export const STRESS_WEIGHTS_PRICED_AT = {
  as_of_close: 'clôture de la séance de référence',
};

export function stressWeightsPricedAtLabel(key) {
  if (!key) return null;
  return STRESS_WEIGHTS_PRICED_AT[key] ?? null;
}
