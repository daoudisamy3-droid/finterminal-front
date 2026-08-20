/**
 * Libellés du module Risque — table-driven, comme `markets/labels.js`.
 *
 * Les clés viennent du vocabulaire fermé du back (`app/services/risk.py`). Une
 * clé inconnue ne doit jamais atteindre l'écran : la fonction rend `null`, et
 * l'appelant affiche « — » sans explication plutôt qu'un identifiant machine.
 */

// Pourquoi un bloc est nul. Deux familles : les lignes / blocs GARCH, et le
// bloc portefeuille. Le vocabulaire est distinct des deux, à dessein.
export const DEGRADED_REASONS = {
  insufficient_history: 'Historique trop court : moins de 1 000 séances',
  fit_not_converged: "L'optimiseur n'a pas convergé",
  degenerate_fit:
    'Ajustement dégénéré : ω, α ou α+β hors des bornes admissibles',
  fit_failed: "L'ajustement n'a pas abouti",
  source_unavailable: 'Source de prix indisponible pour cette ligne',
  fx_unavailable: 'Taux de change indisponible : la ligne EUR reste non convertie',
  insufficient_intersection:
    'Moins de 250 séances communes à toutes les lignes',
  insufficient_positions: 'Moins de deux lignes mesurables',
  no_market_value: 'Aucune valeur de marché exploitable',
  degenerate_covariance: 'Matrice de covariance dégénérée',
};

export function degradedLabel(reason) {
  if (!reason) return null;
  return DEGRADED_REASONS[reason] ?? null;
}

// `weights_priced_at` : d'où viennent les poids. Servi par l'API pour que le
// lecteur sache que ce n'est pas un prix live.
export const WEIGHTS_PRICED_AT = {
  as_of_close: 'clôture de la séance de référence',
};

export function weightsPricedAtLabel(key) {
  if (!key) return null;
  return WEIGHTS_PRICED_AT[key] ?? null;
}
