// Libellés du module Risque/Performance — table, jamais en ligne.
//
// Vocabulaire fermé du back : `app/services/risk_metrics.py` (titre) et
// `app/services/portfolio_performance.py` (portefeuille). Même règle que les
// autres tables du dépôt : une clé inconnue ne rend RIEN (`null`), jamais un
// identifiant machine. Le composant affiche alors « — » sans explication.
//
// Distinct de `portfolio/riskLabels.js`, qui porte le vocabulaire GARCH de
// `/portfolio/risk` et `/volatility` : les deux familles partagent une clé
// (`insufficient_history`) mais pas son seuil — 1 000 séances d'un côté,
// 189 à 756 observations selon la mesure de l'autre. Les fusionner ferait
// afficher le mauvais seuil.

// Pourquoi une mesure est nulle. La phrase ne porte PAS de chiffre : le
// compte « N / requis observations » est servi à côté, par mesure.
export const RISK_REASONS = {
  insufficient_history: 'Historique insuffisant pour cette mesure',
  degenerate_series:
    'Série dégénérée : dispersion nulle ou valeur non finie, la mesure n’est pas définie',
  no_benchmark_rule:
    'Aucun indice de référence n’est tabulé pour la place de cotation de ce titre',
  benchmark_unavailable:
    'L’indice de référence n’a pas servi ses clôtures : les mesures relatives sont suspendues, le reste vit',
  benchmark_is_symbol:
    'Le titre est lui-même l’indice de référence : une régression sur soi-même n’a pas de sens',
  not_defensible: 'Non servie : aucune méthode n’est défendable (voir la note)',
  risk_free_unavailable:
    'Taux sans risque €STR indisponible sur la période : aucun taux n’est inventé',
  beta_not_positive: 'Bêta nul ou négatif : le ratio de Treynor n’est pas défini',
};

export function riskReasonLabel(reason) {
  if (!reason) return null;
  return RISK_REASONS[reason] ?? null;
}

// `/portfolio/performance` : pourquoi le payload entier est vide. Toujours un
// 200, jamais une panne — ces raisons disent ce qui MANQUE, pas ce qui a cassé.
export const PERFORMANCE_UNAVAILABLE_REASONS = {
  no_transaction: 'Aucune transaction saisie : il n’y a pas de performance à mesurer.',
  no_valuation: 'Aucune séance valorisée : la courbe de valeur est vide.',
  incomplete_valuation:
    'Au moins une séance n’est pas entièrement valorisée : une ligne manquante fabriquerait un faux rendement de sa taille, la chaîne est donc refusée plutôt que composée à travers.',
  undefined_return:
    'Un rendement quotidien n’est pas défini (valeur de départ nulle) : la chaîne ne peut pas être composée.',
  fx_unknown:
    'Taux de change inconnu sur au moins une transaction : les flux en euros ne peuvent pas être reconstitués.',
};

export function performanceUnavailableLabel(reason) {
  if (!reason) return null;
  return PERFORMANCE_UNAVAILABLE_REASONS[reason] ?? null;
}

// Qui a choisi l'indice. Toujours affiché : un bêta ne se lit pas sans savoir
// contre quoi il est mesuré, ni pourquoi celui-là.
export const BENCHMARK_SELECTIONS = {
  caller: 'indice demandé explicitement (paramètre `benchmark`)',
  portfolio_mapping: 'table indice ↔ ligne du portefeuille',
  market_rule: 'règle par place de cotation',
};

export function benchmarkSelectionLabel(selection) {
  if (!selection) return null;
  return BENCHMARK_SELECTIONS[selection] ?? null;
}

// Clés de `MARKET_INDEX_RULE` (back `config_portfolio.py`), telles que yfinance
// les sert dans `market`.
export const MARKET_LABELS = {
  us_market: 'marché américain',
  gb_market: 'marché britannique',
  de_market: 'marché allemand',
  fr_market: 'marché français',
  nl_market: 'marché néerlandais',
  it_market: 'marché italien',
  es_market: 'marché espagnol',
  ch_market: 'marché suisse',
  jp_market: 'marché japonais',
  hk_market: 'marché de Hong Kong',
  ca_market: 'marché canadien',
  au_market: 'marché australien',
  kr_market: 'marché coréen',
  se_market: 'marché suédois',
};

export function marketLabel(market) {
  if (!market) return null;
  return MARKET_LABELS[market] ?? null;
}

export const RISK_PRICE_SERIES = {
  // Neutre sur la FAÇON d'obtenir la série : reconstruite depuis les coupons
  // pour un titre (`total_return_rule`), servie par yfinance pour l'ETF de
  // référence du portefeuille. La phrase exacte est dans `assumptions`.
  close_total_return: 'rendement total (coupons réinvestis)',
  close_split_adjusted_only: 'prix ajusté des seuls splits',
};

export function riskPriceSeriesLabel(series) {
  if (!series) return null;
  return RISK_PRICE_SERIES[series] ?? null;
}

export const VAR_METHODS = {
  historical_order_statistic: 'historique, statistique d’ordre sans interpolation',
};

export function varMethodLabel(method) {
  if (!method) return null;
  return VAR_METHODS[method] ?? null;
}

// Ligne d'un tableau de régression : libellé et nature de la valeur. `kind`
// choisit le formateur — un bêta n'est pas un pourcentage, un alpha l'est
// DÉJÀ (`*_pct`), un R² est une fraction.
export const REGRESSION_ROWS = [
  { key: 'beta', label: 'Bêta', kind: 'ratio' },
  { key: 'beta_standard_error', label: 'Erreur-type du bêta', kind: 'ratio', indent: true },
  { key: 'beta_blume', label: 'Bêta ajusté de Blume (0,67·β + 0,33)', kind: 'ratio', indent: true },
  { key: 'correlation', label: 'Corrélation', kind: 'ratio' },
  { key: 'r_squared', label: 'R²', kind: 'ratio' },
  {
    key: 'alpha_annualized_pct',
    label: 'Ordonnée à l’origine annualisée',
    hint: 'Pas un alpha de Jensen : régression sur rendements bruts, sans taux sans risque',
    kind: 'pct',
  },
  {
    key: 'alpha_annualized_standard_error_pct',
    label: 'Erreur-type de l’ordonnée à l’origine',
    kind: 'pct_unsigned',
    indent: true,
  },
];

// Mesures en attente du portefeuille, dans l'ordre d'affichage. Les ratios
// ne sont PAS masqués sous leur seuil : on dit quand ils arriveront.
export const PORTFOLIO_OWN_METRICS = [
  { key: 'volatility_annualized_pct', label: 'Volatilité annualisée', kind: 'pct_unsigned' },
  { key: 'sharpe', label: 'Sharpe', kind: 'ratio' },
  { key: 'sortino', label: 'Sortino', kind: 'ratio' },
  { key: 'calmar', label: 'Calmar', kind: 'ratio' },
];

export const PORTFOLIO_RELATIVE_METRICS = [
  { key: 'beta', label: 'Bêta', kind: 'ratio' },
  { key: 'beta_standard_error', label: 'Erreur-type du bêta', kind: 'ratio' },
  { key: 'correlation', label: 'Corrélation', kind: 'ratio' },
  { key: 'r_squared', label: 'R²', kind: 'ratio' },
  { key: 'tracking_error_pct', label: 'Tracking error', kind: 'pct_unsigned' },
  { key: 'information_ratio', label: 'Ratio d’information', kind: 'ratio' },
  { key: 'jensen_alpha_pct', label: 'Alpha de Jensen', kind: 'pct' },
  { key: 'treynor', label: 'Treynor', kind: 'ratio' },
];

export const TRAILING_HORIZONS = [
  { key: '1y', label: '1 an' },
  { key: '3y', label: '3 ans' },
  { key: '5y', label: '5 ans' },
];
