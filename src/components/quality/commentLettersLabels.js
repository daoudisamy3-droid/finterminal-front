// Libellés du bloc « Lettres de commentaires de la SEC » de l'onglet Qualité
// (R39-2, back #350, Phase 0 back `docs/phase0/lettres-commentaires.md`).
//
// Une forme inconnue ne reçoit AUCUN libellé : son code est montré tel quel.

export const LETTERS_TITLE = 'Lettres de commentaires de la SEC';

// Les deux formes. Le libellé dit QUI écrit à QUI, rien de plus : un courrier
// de l'émetteur n'est pas toujours une réponse (ARDX, Phase 0 back).
export const FORM_LABELS = {
  UPLOAD: 'Lettre de la SEC à la société',
  CORRESP: 'Courrier de la société à la SEC',
};

export const FORM_NOTES = {
  UPLOAD: 'Quand ses services relisent un rapport, la SEC écrit à la société pour poser des questions ou demander des précisions.',
  CORRESP:
    'Courrier déposé par la société. Une demande de mise en vigueur d’un enregistrement d’émission se dépose aussi sous cette forme : l’index ne dit pas l’objet du courrier.',
};

export const INTRO =
  'Chaque ligne est un document daté de l’index de la SEC, montré seul : rien ne rattache un courrier à une lettre, et le sujet d’une lettre est dans son texte, non lu ici.';

export const PUBLICATION_NOTE =
  'La SEC ne publie ces documents qu’après la clôture de sa revue : une revue en cours n’apparaît pas encore.';

// Fenêtre lue. Aucune ligne ne veut pas dire « jamais ».
export const WINDOW_LABEL = (from, to) => `Index lu du ${from} au ${to}`;
export const INCOMPLETE_NOTE = (pages, filings) =>
  `Des pages plus anciennes de l’index n’ont pas été lues (${pages} page${pages > 1 ? 's' : ''}, ${filings} dépôts) : rien n’est dit avant le début de la fenêtre.`;
export const COMPLETE_NOTE = 'L’index entier de la société a été lu.';
export const COMPLETENESS_UNKNOWN_NOTE = 'L’index n’a pas pu être lu : la fenêtre n’est pas connue.';

export const EMPTY_WINDOW = (from) => `Rien dans la fenêtre lue depuis le ${from}.`;
export const EMPTY_NO_WINDOW = 'Aucune ligne servie, et la fenêtre lue n’est pas connue.';

export const LATEST_LABEL = 'Dernière ligne';
export const AGE_TEXT = (days) => `il y a ${days} jour${days > 1 ? 's' : ''}`;
export const TOTAL_LABEL = 'Lignes dans la fenêtre';

export const UNKNOWN_FORM = 'forme non traduite :';
export const LINK_TEXT = 'Voir sur EDGAR';
export const SHOW_MORE = (n) => `Afficher les ${n} autres lignes`;

export const FAILED_REASON =
  'Les lettres de commentaires n’ont pas pu être chargées (serveur ou SEC injoignable). Réessaie plus tard.';
export const MALFORMED_REASON = 'Le serveur n’a servi aucune liste de lettres : rien à afficher.';

// Lignes montrées avant de replier (RIO en sert 38).
export const VISIBLE_LETTERS = 8;

// Mots interdits dans ce bloc (`check:comment-letters`), par fragment : ni
// jugement, ni regroupement en échanges (la Phase 0 l'a refusé sur mesure).
export const FORBIDDEN_LETTERS_WORDS = [
  'alerte',
  'rien à signaler',
  'réponse',
  'répond',
  'échange',
  'fil ',
  'danger',
  'inquiét',
  'rassur',
  'suspect',
  'favorable',
  'acheter',
  'vendre',
  'recommand',
  'conforme',
  'halal',
  'haram',
];
