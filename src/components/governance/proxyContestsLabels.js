// Libellés du bloc « Courses aux procurations » (R42-3).

export const CONTESTS_TITLE = 'Courses aux procurations';

export const CONTESTS_INTRO =
  'Formulaires de contestation d’assemblée déposés à la SEC et visant la société, sur trois ans glissants. ' +
  'Chaque ligne recopie le code du formulaire, sa date et ses déposants : aucune issue n’est donnée.';

export const ZERO_TEXT = (since, checked) =>
  `Aucun dépôt de contestation depuis le ${since}. SEC relue le ${checked}.`;

export const COUNT_TEXT = (total, since, checked) =>
  `${total} dépôt(s) de contestation depuis le ${since}. SEC relue le ${checked}.`;

export const TRUNCATED_TEXT = (shown, total) => `Les ${shown} plus récents sur ${total} sont listés.`;

export const STALE_TEXT = (age, max) =>
  `Relecture ancienne : ${age} jours, au-delà des ${max} attendus. Des dépôts récents peuvent manquer.`;

export const UNREAD_TEXT = {
  not_in_dataset:
    'Non relu : seuls les titres du portefeuille et de la watchlist qui déposent à la SEC sont relus, chaque jeudi. Rien n’est affirmé sur ce titre.',
  store_unreachable: 'Non relu : les relevés enregistrés sont injoignables. Rien n’est affirmé sur ce titre.',
};
export const UNREAD_UNKNOWN = 'Non relu. Rien n’est affirmé sur ce titre.';

export const COLUMNS = ['Date', 'Formulaire', 'Déposants'];
export const BY_ISSUER = 'la société elle-même';
export const FILER_UNNAMED = (cik) => (cik === null ? 'Déposant sans nom' : `Déposant sans nom (CIK ${cik})`);

// Mots que le bloc ne doit jamais écrire. Lue par `check:proxy-contests`.
export const FORBIDDEN_CONTEST_WORDS = ['activis', 'hostile', 'raid', 'menace', 'alerte', 'victoire', 'échec', 'aucune course'];
