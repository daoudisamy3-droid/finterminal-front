/**
 * Ce que vaut la « clôture » des bougies d'une paire de change (F79, back D106).
 *
 * `/ticker/{s}/ohlcv` sert `closes_basis` sur un symbole en `=X`, ou `null` avec
 * `closes_basis_unavailable_reason`. Mesures : le quotidien de Yahoo porte un
 * cours proche de l'ouverture (10 paires sur 10), le mensuel n'est pas la fin de
 * mois (10 sur 10), l'hebdomadaire n'est pas tranché (7 contre 3).
 */
const BASES = {
  fx_daily_bar_near_open:
    'la « clôture » de ces lignes quotidiennes de Yahoo est un cours proche de l’ouverture du jour, pas la clôture ; courbe et variations reposent sur ce cours',
  fx_month_bar_not_period_close: 'la « clôture » d’une bougie mensuelle n’est pas le cours de fin de mois',
};

const REASONS = {
  fx_weekly_close_not_established: 'ce que vaut la « clôture » hebdomadaire n’est pas établi par la mesure',
  fx_close_unmeasured_for_source: 'la source qui a répondu n’a pas été mesurée : ce que vaut sa « clôture » n’est pas établi',
};

/** `{ text }` à écrire en avertissement, ou `null` (rien servi). Un code inconnu reste tel quel. */
export function fxClosesNote(body) {
  const basis = body?.closes_basis;
  if (basis) return { text: BASES[basis] ?? `base des clôtures : ${basis}` };
  const reason = body?.closes_basis_unavailable_reason;
  if (reason) return { text: REASONS[reason] ?? `base des clôtures non servie : ${reason}` };
  return null;
}
