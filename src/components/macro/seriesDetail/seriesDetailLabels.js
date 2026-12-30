/**
 * Macro — un taux, un taux réel ou un écart de crédit en détail (F183),
 * libellés. Une clé inconnue ne s'écrit pas en français inventé : la vue garde
 * le code servi.
 */

/** Les trois groupes de `/macro/us/extended` que la route de détail sert (back R89-4b). */
export const DETAIL_GROUPS = ['rates', 'real_rates', 'credit'];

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
