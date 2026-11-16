/**
 * Libellés du sous-onglet « Portefeuille › Taille selon la volatilité »
 * (`GET /portfolio/sizing`, forme v1, lot 9b du back).
 *
 * Même règle que les autres tables du dépôt : une clé inconnue ne rend AUCUN
 * libellé (le code servi reste affiché en police mono, jamais traduit au
 * hasard). Les secteurs, eux, passent par `sectorLabel` de `labels.js`, la
 * seule table de secteurs du front.
 */

// Le σ retenu, nommé par le back dans `sizing.sigma_source`. Le payload le
// sert parce qu'il existe DEUX volatilités par ligne dans `/portfolio/risk` et
// qu'elles s'écartent de plus de 11 points sur une même ligne (Phase 0 du lot 9).
export const SIGMA_SOURCE_LABELS = {
  position_own_history_annualized:
    'Volatilité annualisée propre à chaque ligne, sur tout son historique — pas celle de la fenêtre commune du bloc risque, qui dépend des autres lignes.',
};

// Pourquoi une ligne n'entre pas dans l'allocation (`sizing.lines_refused`) ou
// n'a pas de cours dans le panier (`whole_shares.lines[].unavailable_reason`).
export const SIZING_REASONS = {
  no_volatility: 'aucune volatilité mesurée : la ligne reste hors de l’allocation, elle n’est jamais pondérée à zéro',
  no_price: 'aucun cours à la date du calcul : la ligne est nommée et n’est comptée nulle part dans le panier',
};

// Un plafond qui a mordu, tel que le back l'écrit dans `sizing.binding` :
// `line:<sous-jacent>` ou `sector:<secteur>`. Les deux préfixes sont les seuls
// servis ; un troisième ne rend aucun libellé.
export const BINDING_KINDS = {
  line: 'Plafond par sous-jacent',
  sector: 'Plafond par secteur',
};
