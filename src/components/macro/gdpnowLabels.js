/**
 * Libellés de la section « Estimation du PIB en temps réel (GDPNow) » —
 * `/macro/us/gdpnow` (back `#315`). Table-driven comme `euCurveLabels.js` : une
 * clé inconnue ne rend RIEN de traduit, son code reste affiché en clair.
 */

/** Ce qu'est le chiffre, dit AVANT lui : `kind: "model_estimate"`. */
export const GDPNOW_KIND_LABEL = {
  model_estimate: 'Estimation de modèle',
};

export const GDPNOW_KIND_SENTENCE =
  'Ce n’est pas une statistique publiée : c’est la prévision d’un modèle de la Fed d’Atlanta, recalculée à chaque nouvelle statistique, avant que le BEA (l’institut statistique américain) ne publie son premier chiffre du trimestre.';

/** Contre quoi le modèle est jugé (`judged_against`). */
export const GDPNOW_JUDGED_AGAINST = {
  bea_advance_estimate: 'l’estimation avancée du BEA, elle-même révisée ensuite',
};

/** Les trois classes de position, dans l'ordre servi par le back. */
export const GDPNOW_HORIZON_CLASSES = [
  'more_than_30_days_before_quarter_end',
  '0_to_30_days_before_quarter_end',
  'after_quarter_end',
];

export const GDPNOW_HORIZON_LABEL = {
  more_than_30_days_before_quarter_end: 'Plus de 30 jours avant la fin du trimestre',
  '0_to_30_days_before_quarter_end': 'De 0 à 30 jours avant la fin du trimestre',
  after_quarter_end: 'Après la fin du trimestre',
};

/** Pourquoi la valeur courante manque (`current.unavailable_reason`). */
export const GDPNOW_CURRENT_UNAVAILABLE = {
  fred_key_missing: 'Valeur non lue : la clé FRED n’est pas configurée côté back.',
  source_unavailable: 'Valeur non lue : FRED n’a rien rendu à cet appel.',
};

/** Pourquoi l'erreur attendue manque alors que la valeur est servie. */
export const GDPNOW_ERROR_UNAVAILABLE = {
  estimate_date_unknown:
    'Erreur attendue non servie : FRED ne date pas cette estimation, donc sa position dans le trimestre est inconnue.',
  workbook_unavailable: 'Erreur attendue non servie : le classeur de la Fed d’Atlanta n’a pas été lu à cet appel.',
};

/** Pourquoi le classeur (évolution, palmarès, précision) manque. */
export const GDPNOW_WORKBOOK_UNAVAILABLE = {
  source_unavailable: 'Le classeur de la Fed d’Atlanta n’a pas répondu à cet appel : évolution, palmarès et précision non servis.',
  client_missing: 'Le client de la Fed d’Atlanta n’est pas disponible côté back : évolution, palmarès et précision non servis.',
};

/** Les deux sources possibles de la date de publication du palmarès. */
export const GDPNOW_RELEASE_BASIS = {
  tracking_archives: 'archives du classeur',
  track_record: 'palmarès',
};

/** Ni FRED ni le classeur n'ont répondu (`source: "none"`). */
export const GDPNOW_ALL_DOWN = 'Ni FRED ni la Fed d’Atlanta n’ont répondu à cet appel : aucune estimation n’est affichée.';

/**
 * Mots interdits : une estimation se cite, elle ne se juge pas (aucun seuil,
 * aucun régime côté back). `check:macro-gdpnow` les cherche par frontière de mot.
 */
export const FORBIDDEN_GDPNOW_WORDS = [
  'récession',
  'expansion',
  'ralentissement',
  'surchauffe',
  'robuste',
  'solide',
  'fiable',
  'élevé',
  'élevée',
  'faible',
  'inquiétant',
  'alerte',
  'signal',
  'danger',
  'acheter',
  'vendre',
  'recommandation',
  'bon',
  'mauvais',
  'favorable',
  'défavorable',
];
