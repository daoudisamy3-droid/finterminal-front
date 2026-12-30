/**
 * Libellés de la section « Courbe des taux zone euro » — `/macro/eu/curve`
 * (back `#174`). Table-driven comme `regimeLabels.js` : une clé inconnue ne
 * rend RIEN, jamais l'identifiant machine.
 */

/** Les deux variantes servies, dans cet ordre, et AUCUNE n'est un défaut. */
export const EU_CURVE_VARIANTS = ['aaa', 'all_ratings'];

/** Titre court d'une variante ; le libellé long servi reste en `title`. */
export const EU_CURVE_VARIANT_SHORT = {
  aaa: 'Émetteurs notés AAA',
  all_ratings: 'Toutes notations',
};

/** Les trois séances servies par variante. */
export const EU_CURVE_SESSIONS = [
  { key: 'as_of', label: 'Dernière séance', field: 'asOf' },
  { key: '1m_ago', label: '−1 mois', field: 'm1' },
  { key: '1y_ago', label: '−1 an', field: 'y1' },
];

/** Pourquoi la route ne sert aucune courbe (corps en 200, `data: null`). */
export const EU_CURVE_UNAVAILABLE = {
  ecb_unavailable: 'Le client BCE n’est pas disponible côté back : aucune série n’a été demandée.',
};

/** Corps `data: null` sans raison : la BCE n'a rendu aucune séance utilisable. */
export const EU_CURVE_NO_SESSION =
  'La BCE n’a rendu aucune séance commune aux deux variantes à cet appel : aucune courbe n’est construite.';

/** Une comparaison sans séance (avant la première séance du flux, 2004-09-06). */
export const EU_CURVE_SESSION_UNAVAILABLE = {
  no_observation_before_target: 'aucune séance publiée à cette date ou avant',
};

/** Pourquoi le Bund 10 ans manque, alors que la courbe est servie. */
export const BUND_UNAVAILABLE = {
  series_unavailable: 'Série du Bund non lue à cet appel (Bundesbank).',
  no_observation_at_as_of: 'Aucune valeur du Bund publiée à la date de la courbe : rien n’est reporté d’un autre jour.',
};

/** Ce que veut dire `method` — la phrase servie `not_directly_comparable_to` est rendue telle quelle à côté. */
export const EU_CURVE_METHOD_SENTENCE =
  'Courbe AJUSTÉE par la BCE, pas une suite de points cotés : chaque maturité est lue sur un modèle, en taux zéro-coupon à capitalisation continue.';

/** Les onze maturités que la route de détail sert (F186), dans l'ordre. */
export const EU_CURVE_DETAIL_KEYS = ['3M', '6M', '1Y', '2Y', '3Y', '5Y', '7Y', '10Y', '15Y', '20Y', '30Y'];

/** Les deux écarts servis, recalculés par le back aux séances communes : longue, courte. */
export const EU_CURVE_DETAIL_SPREADS = { '10Y_2Y': ['10Y', '2Y'], '10Y_3M': ['10Y', '3M'] };

/** Horizons de `changes`, dans l'ordre d'affichage. */
export const EU_CURVE_DETAIL_HORIZONS = [
  { key: '1m', label: '1 mois' },
  { key: '3m', label: '3 mois' },
  { key: '1y', label: '1 an' },
  { key: '5y', label: '5 ans' },
  { key: '10y', label: '10 ans' },
];

/** `unavailable_reason` d'une réponse de détail sans `data`. */
export const EU_CURVE_DETAIL_REASONS = {
  ecb_unavailable: 'Le client BCE n’est pas disponible côté back : aucune série n’a été demandée.',
  source_unavailable: 'La BCE n’a pas répondu pour cette maturité à cet appel. Les courbes ci-dessus ne sont pas concernées.',
};

/**
 * Mots interdits sur cette section : une courbe et un écart sont des mesures,
 * pas des consignes. `check:macro-eu-curve` les cherche par frontière de mot.
 */
export const FORBIDDEN_EU_CURVE_WORDS = [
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
  'récession',
  'bon',
  'mauvais',
  'favorable',
  'défavorable',
  'attractif',
  'cher',
];
