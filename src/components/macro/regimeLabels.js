/**
 * Libellés des deux sections « régime » de la page Macro — table-driven, comme
 * `extendedLabels.js` et `energyLabels.js`.
 *
 * Routes : `/macro/us/regime/stress` (back lot 10a, `#212`/`#213`) et
 * `/macro/us/regime/inflation-liquidity` (lot 10c, `#242`, arbitrage `#204`
 * option A : aucun seuil, aucun régime étiqueté sur cet axe).
 *
 * Une clé inconnue ne rend RIEN, jamais l'identifiant machine. Les raisons
 * inconnues remontent leur code dans `SectionShell` (« Raison servie : … »),
 * qui est le comportement commun de la page.
 */

/** Pourquoi l'axe stress ne sert aucune ligne (corps en 200, `data: null`). */
export const STRESS_UNAVAILABLE = {
  no_rows:
    'Aucun calcul n’a encore été écrit : le calcul hebdomadaire (vendredi 05:00 UTC) n’a jamais tourné. Ce n’est pas une panne de la page.',
  store_unreachable: 'La base qui garde le calcul hebdomadaire est injoignable pour le moment.',
};

/** Pourquoi l'estimateur a renoncé : la ligne existe, la probabilité est `null`. */
export const STRESS_FIT_REASONS = {
  insufficient_observations: 'Trop peu d’observations pour estimer les deux régimes : aucune probabilité n’est calculée.',
  fit_did_not_converge: 'L’estimation n’a pas convergé : aucune probabilité n’est retenue.',
  fit_failed: 'L’estimation a échoué : aucune probabilité n’est retenue.',
};

/**
 * Les deux régimes du modèle. Ce sont les NOMS des deux états de l'estimateur
 * (celui de plus grande variance est l'« agité »), lus contre le seuil SERVI —
 * pas un avis sur les marchés.
 */
export const STRESS_REGIMES = {
  stressed: 'Régime agité du modèle (probabilité au-dessus du seuil)',
  calm: 'Régime calme du modèle (probabilité sous le seuil)',
};

export const PROBABILITY_BASES = {
  filtered:
    'Probabilités filtrées : chaque semaine ne voit que les semaines déjà publiées. Une bascule apparaît donc avec retard, jamais en avance.',
};

/** Pourquoi la route inflation-liquidité ne sert rien du tout. */
export const INFLATION_UNAVAILABLE = {
  fred_key_missing: 'La clé FRED n’est pas configurée côté back : aucune série n’a été demandée.',
};

export const AXIS_LABELS = {
  inflation: 'Inflation',
  liquidity: 'Liquidité',
};

/** Les dix séries, dans l'ordre servi par le back. */
export const REGIME_SERIES_LABELS = {
  CPI: 'Prix à la consommation (CPI)',
  CORE_CPI: 'CPI hors alimentation et énergie',
  PCE: 'Déflateur des dépenses (PCE)',
  BREAKEVEN_5Y: 'Point mort d’inflation 5 ans',
  BREAKEVEN_10Y: 'Point mort d’inflation 10 ans',
  FORWARD_INFLATION_5Y5Y: 'Point mort 5 ans dans 5 ans',
  NET_LIQUIDITY: 'Liquidité nette (bilan − compte du Trésor − ON RRP)',
  FED_BALANCE_SHEET: 'Bilan de la Fed',
  RESERVES: 'Réserves des banques',
  M2: 'Masse monétaire M2',
};

/** La grandeur dont on lit la position — servie par `quantity`. */
export const QUANTITY_LABELS = {
  annual_change_pct: 'variation sur un an',
  level: 'niveau',
};

export const SERIES_UNAVAILABLE = {
  no_observation: 'Série non lue chez FRED à cet appel : aucune position calculée.',
};

export const LATEST_UNAVAILABLE = {
  year_ago_observation_missing: 'il manque l’observation d’un an plus tôt',
};

/**
 * Mots interdits sur ces deux sections : un percentile est une COORDONNÉE et
 * une probabilité de régime n'est pas une consigne. `check:macro-regime` les
 * cherche par frontière de mot dans les libellés, les composants et la logique.
 */
export const FORBIDDEN_REGIME_WORDS = [
  'élevé',
  'élevée',
  'faible',
  'inquiétant',
  'alerte',
  'signal',
  'danger',
  'risqué',
  'acheter',
  'vendre',
  'recommandation',
  'surchauffe',
  'récession',
  'bon',
  'mauvais',
  'favorable',
  'défavorable',
];
