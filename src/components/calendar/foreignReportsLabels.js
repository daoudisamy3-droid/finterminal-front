// Libellés des communiqués 6-K (R45-2). Le `subject_detail` et le `zero_meaning`
// servis citent des phases et des champs du back : ils ne sont pas des textes
// d'écran. La phrase `foreign_reports_detail` (titre hors du jeu), elle, est
// rendue telle quelle.

export const TITLE = 'Communiqués déposés à la SEC (6-K)';

export const INTRO =
  'Les sociétés étrangères cotées aux États-Unis publient leurs communiqués sous le formulaire 6-K. Le sujet de chacun n’est pas extrait : ouvre le document pour le lire.';

export const COUNT = (total, since) => `${total} ${total > 1 ? 'dépôts' : 'dépôt'} depuis le ${since}`;
export const SHOWN = (shown, total) => `${shown} affichés sur ${total}`;
export const NONE = (since) => `Aucun 6-K déposé depuis le ${since}.`;
export const NO_SUBJECT = 'sujet non extrait';
export const MAIN_LINK = 'Lire le document';
export const INDEX_LINK = 'Page du dépôt à la SEC';
export const PIECES = (n) => `${n} ${n > 1 ? 'autres pièces' : 'autre pièce'}`;
export const IMAGES = (n) => `${n} ${n > 1 ? 'images non listées' : 'image non listée'}`;
export const SHOW_ALL = (n) => `Voir les ${n}`;
export const SHOW_LESS = 'Voir les 5 plus récents';
export const CHECKED = (on) => `Relu le ${on}`;
export const STALE_NOTE = (days) => `relecture en retard (${days} jours)`;

export const ABSENT_REASONS = {
  not_in_dataset: 'Non relu : ce titre n’est pas dans la liste suivie. Aucun 6-K n’est affirmé ni écarté.',
  store_unreachable: 'Non relu : la base des 6-K ne répond pas. Aucun 6-K n’est affirmé ni écarté.',
};
export const UNKNOWN_CODE = (code) => `Non relu (${code}).`;
export const FAILED_REASON = 'Les 6-K n’ont pas pu être lus.';
export const MALFORMED_REASON = 'Réponse des 6-K illisible.';
