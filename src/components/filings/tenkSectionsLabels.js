// Sections du 10-K (R47-2), onglet Dépôts SEC. Un VOLUME, jamais un contenu :
// la Phase 0 du back n'a pas su dire ce qui change dans le texte.

export const TITLE = 'Rapport annuel (10-K) : volume des sections';

export const INTRO =
  'Longueur de chaque section dans les deux derniers rapports annuels. Seul le volume est mesuré : il ne dit rien du contenu, qui se lit dans les documents.';

export const SECTION_HEADER = 'Section';
export const LATEST_HEADER = 'Dernier rapport';
export const PREVIOUS_HEADER = 'Rapport précédent';
export const CHANGE_HEADER = 'Évolution du volume';

export const CHARS = (text) => `${text} caractères`;
export const GAINED = (pct) => `La section a gagné ${pct} en volume`;
export const LOST = (pct) => `La section a perdu ${pct} en volume`;
export const SAME = 'Volume identique';
// `chars` null : le back n'a pas servi l'écart en caractères, on ne l'invente pas.
export const ALMOST_SAME = (chars, gained) =>
  chars === null
    ? 'Écart inférieur à 0,05 % du volume (écart en caractères non servi)'
    : `Section modifiée : ${gained ? '+' : '−'}${chars} caractères, moins de 0,05 % du volume`;

export const PERIOD = (date) => `Exercice clos le ${date}`;
export const FILED = (date) => `déposé le ${date}`;
export const LINK_TEXT = 'Lire sur EDGAR';
export const CHECKED = (date) => `Vérifié le ${date}`;
export const STALE_NOTE = (days) => `Relevé ancien : ${days} jours.`;

export const CAUSE_LABELS = {
  not_found: 'Section non trouvée dans le document',
  under_1000_chars: 'Moins de 1 000 caractères : un renvoi vers un autre endroit',
  summary_only: 'Seul un résumé a été lu, pas la section',
};

export const CHANGE_REASONS = {
  latest_unread: 'Dernier rapport non lu',
  latest_refused: 'Pas de longueur dans le dernier rapport',
  no_previous_10k: 'Un seul 10-K déposé : rien à comparer',
  previous_unread: 'Rapport précédent non lu',
  previous_refused: 'Pas de longueur dans le rapport précédent',
  not_in_dataset: 'Rapport précédent pas encore lu',
};

export const UNREADABLE = 'Non lu';
export const ABSENT_REASONS = {
  store_unreachable: 'La base des sections ne répond pas : ce n’est pas une absence de rapport.',
};
export const UNKNOWN_CODE = (code) => `Motif non traduit : ${code}`;
export const FAILED_REASON = 'Les sections du 10-K n’ont pas pu être chargées.';
export const MALFORMED_REASON = 'La réponse du serveur est dans une forme inattendue.';
