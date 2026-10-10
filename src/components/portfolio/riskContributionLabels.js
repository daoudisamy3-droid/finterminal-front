/**
 * Libellés du bloc « contribution au risque » de `/portfolio/risk` (v7).
 *
 * Table-driven, comme `riskLabels.js` et `benchmarkLabels.js`, et même règle :
 * une clé inconnue rend `null`, et l'appelant affiche « — » plutôt qu'un
 * identifiant machine. Les clés viennent du vocabulaire FERMÉ du back
 * (`app/services/risk.py`).
 *
 * **Le vocabulaire des refus est DISJOINT, et le garder disjoint est le
 * travail de ce fichier.** `absent_from_covariance` dit que la ligne n'est pas
 * dans la matrice ; `not_measurable` dit qu'elle y est mais que sa
 * contribution n'est pas un nombre fini ; `incomplete_group` dit que la ligne
 * qu'on lit va peut-être très bien et que c'est sa VOISINE qui manque. Les
 * fondre en « indisponible » enverrait chercher la panne au mauvais endroit —
 * et ces trois-là se corrigent à trois endroits différents.
 */

// Les cinq refus du bloc : les trois propres à la décomposition, plus les deux
// du bloc portefeuille qu'elle hérite quand la covariance entière manque.
export const CONTRIBUTION_REASONS = {
  absent_from_covariance:
    'Ligne absente de la matrice de covariance : aucun rendement exploitable. La cause est portée par sa propre ligne de positions.',
  not_measurable:
    'Ligne présente dans la matrice, mais sa contribution n’est pas un nombre fini.',
  incomplete_group:
    'Groupe incomplet : une des lignes de ce symbole manque, donc la somme ne couvrirait qu’une partie du sous-jacent.',
  conditioning_unavailable:
    'Le rang de la matrice n’a pas pu être lu (décomposition en valeurs singulières non convergente).',
  insufficient_intersection: 'Moins de 250 séances communes à toutes les lignes',
  insufficient_positions: 'Moins de deux lignes mesurables',
  degenerate_covariance: 'Matrice de covariance dégénérée',
  no_market_value: 'Aucune valeur de marché exploitable',
};

export function contributionReasonLabel(reason) {
  if (!reason) return null;
  return CONTRIBUTION_REASONS[reason] ?? null;
}

// La MÉTHODE de décomposition. Une seule valeur servie aujourd'hui ; une
// seconde (bêta contre le portefeuille, risk parity) n'aurait pas les mêmes
// propriétés, donc elle ne porterait pas le même nom.
export const CONTRIBUTION_METHODS = {
  euler: 'décomposition d’Euler',
};

export function contributionMethodLabel(method) {
  if (!method) return null;
  return CONTRIBUTION_METHODS[method] ?? null;
}

// SUR QUOI la décomposition est mesurée. Le champ existe parce que le payload
// sert aussi un bloc `garch`, qui est UNIVARIÉ : il n'y a aucune covariance
// GARCH dans la réponse, donc rien n'y est décomposé, et les deux ne se
// mélangent jamais.
export const CONTRIBUTION_MEASURED_ON = {
  empirical_covariance: 'covariance empirique du bloc',
};

export function contributionMeasuredOnLabel(key) {
  if (!key) return null;
  return CONTRIBUTION_MEASURED_ON[key] ?? null;
}
