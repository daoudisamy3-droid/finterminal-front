/**
 * Macro — une série en détail (F183 pour les taux, F184 pour les autres
 * séries), libellés. Une clé inconnue ne s'écrit pas en français inventé : la vue garde
 * le code servi.
 */

/**
 * Les groupes de `/macro/us/extended` que la route de détail sert : les trois
 * des taux (back R89-4b), puis les six des « autres séries » (R89-5b, `#1513`).
 */
export const DETAIL_GROUPS = [
  'rates',
  'real_rates',
  'credit',
  'liquidity',
  'cycle',
  'stress',
  'profits',
  'uncertainty',
  'uncertainty_topics',
];

/**
 * Clés d'un groupe servi que la route refuse (422) : l'indicateur NBER est un
 * 0/1 dont un « rang » ne dirait rien, le back l'a sorti du panneau (R89-5b) ;
 * la liquidité nette est un CALCUL du groupe (bilan − TGA − ON RRP), pas une
 * série FRED (trouvé par le test des clés valides, F184).
 */
export const NOT_DETAILED = ['NBER_RECESSION', 'NET_LIQUIDITY'];

/** `change_unit` d'une variation hors points : l'unité dite en toutes lettres. */
export const CHANGE_UNIT_LABELS = {
  thousands_persons: 'milliers de personnes',
  thousands: 'milliers',
  persons: 'personnes',
  index: 'points d’indice',
  millions_usd: 'M$',
  billions_usd: 'Md$',
};

/** `change_pct_unavailable_reason` : pourquoi pas de variation en %, en infobulle. */
export const PCT_REASONS = {
  rate_like:
    'Pas de variation en % : la série se lit comme un taux ou un indice de niveau, sa variation se donne dans son unité.',
  history_not_strictly_positive:
    'Pas de variation en % : la série a valu zéro ou moins dans son histoire, un pourcentage n’y aurait pas de sens.',
};

/** `percentile_rule` : combien de rangs la série sert (R89-4b, R89-5b). */
export const RANK_RULES = { two: 'two_windows', full: 'full_history', none: 'trend_series' };

/** `revisions.last_value.unavailable_reason` : la première publication n'a pas été lue. */
export const REVISION_REASONS = {
  fred_unavailable: 'ALFRED (les versions successives publiées par FRED) n’a pas répondu : date de première publication non lue.',
  source_unavailable: 'ALFRED (les versions successives publiées par FRED) n’a pas répondu : date de première publication non lue.',
  truncated: 'Réponse d’ALFRED tronquée : date de première publication non lue plutôt que lue en partie.',
  no_rows: 'ALFRED ne sert aucune version de cette valeur : date de première publication non lue.',
  no_vintage_for_last_value: 'ALFRED ne sert aucune version de la dernière valeur : date de première publication non lue.',
};

/** Horizons servis par `changes`, dans l'ordre d'affichage. */
export const DETAIL_HORIZONS = [
  { key: '1m', label: '1 mois' },
  { key: '3m', label: '3 mois' },
  { key: '1y', label: '1 an' },
  { key: '5y', label: '5 ans' },
  { key: '10y', label: '10 ans' },
];

/** `unavailable_reason` d'une réponse sans `data`. */
export const DETAIL_REASONS = {
  fred_key_missing: 'La clé FRED n’est pas configurée sur le serveur : aucune série n’est lue.',
  source_unavailable: 'FRED n’a pas répondu pour cette série. Les tuiles ci-dessus ne sont pas concernées.',
  empty_series: 'FRED n’a rendu aucune valeur pour cette série.',
};

/** `unavailable_reason` d'un bloc annexe (moyenne mensuelle, calcul). */
export const BLOCK_REASONS = {
  source_unavailable: 'FRED n’a pas répondu sur la série qui le nourrit : bloc absent de cette réponse, pas vide.',
};

/** `sampling` : ce que la courbe montre, jamais la fréquence de publication. */
export const SAMPLING_LABELS = {
  weekly_last: 'courbe : dernière séance de chaque semaine (les chiffres ci-dessous portent sur toutes les séances)',
  native: 'courbe : toutes les valeurs publiées',
};
