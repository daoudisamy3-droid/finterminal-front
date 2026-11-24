// Libellés du bloc « Ce que la circulaire balise encore » (R42-2).
// Une clé du back sans libellé garde son code à l'écran : jamais une phrase
// inventée pour une valeur qu'on ne connaît pas.

export const CIRCULAR_TITLE = 'Ce que la circulaire balise encore';

export const INTRO =
  'Valeurs balisées par la société dans sa circulaire de vote, recopiées telles quelles. ' +
  'Une case « non balisé » veut dire que la société ne l’a pas renseignée dans les données structurées, pas « non ».';

export const POLICY_TITLE = 'Politique de trading des initiés';
export const POLICY_LABEL = 'Politique et procédures adoptées';

export const TIMING_TITLE = 'Calendrier des attributions d’options (règle 402(x))';

export const FLAG_LABELS = {
  mnpi_considered:
    'Une information privilégiée est prise en compte pour fixer la date ou les conditions des attributions',
  dates_predetermined: 'Les dates des attributions sont fixées à l’avance',
  mnpi_disclosure_timed_for_comp_value:
    'La publication d’une information privilégiée a été calée en fonction de la valeur des rémunérations',
};

// Tri-état : deux valeurs publiées, une absence.
export const TRI_STATE_TEXT = (value) =>
  value === true ? 'Oui, tel que balisé' : value === false ? 'Non, tel que balisé' : 'Non balisé';

export const CLOSE_TITLE = 'Options attribuées près d’une publication d’information privilégiée';

export const CLOSE_STATUS_TEXT = {
  none_declared: 'Aucune attribution de ce type déclarée dans la circulaire.',
  not_tagged: 'Rien de balisé sur ce point : aucune ligne à citer.',
};
export const PUBLISHED_EMPTY = 'Lignes déclarées par la société, mais aucune n’a pu être servie.';
export const UNKNOWN_STATUS ='Statut non reconnu, servi tel quel :';

export const CLOSE_COLUMNS = [
  { key: 'publishedText', label: 'Texte publié' },
  { key: 'factDate', label: 'Date du fait balisé' },
  { key: 'exercisePrice', label: 'Prix d’exercice' },
  { key: 'grantDateFairValue', label: 'Juste valeur à l’attribution' },
  { key: 'underlyingSecurities', label: 'Titres sous-jacents' },
  { key: 'marketPriceChangeAsTagged', label: 'Variation du cours (telle que balisée)' },
];

export const CLOSE_NOTE =
  'Le texte publié est ce que la société a écrit dans la ligne : un nom chez certaines, une date chez d’autres. ' +
  'La date affichée est celle du fait balisé, pas forcément celle de l’attribution — aucune date d’attribution n’est déduite.';

export const PRICE_CHANGE_NOTE =
  'La variation du cours est recopiée sans unité : selon les sociétés, elle est balisée en pour cent (3,47) ou en fraction (0,0057). Elle n’est pas convertie.';

export const CLOSE_TOTAL = (shown, total) =>
  total === null
    ? `${shown} ligne(s) servie(s), total non servi`
    : shown === total
      ? `${total} ligne(s)`
      : `${shown} ligne(s) montrée(s) sur ${total} déclarée(s)`;

export const PEERS_TITLE = 'Composition du groupe de pairs';
export const PEERS_NONE = 'Non balisée dans la circulaire.';
export const PEERS_TRUNCATED = (chars) =>
  `Texte coupé à 2 000 caractères${chars === null ? '' : ` sur ${chars}`} : la suite est dans la circulaire.`;
export const PEERS_LANGUAGE = 'Texte en anglais, tel que déposé.';

export const UNREADABLE =
  'Les données structurées de la circulaire n’ont pas pu être lues : rien n’est affirmé sur ces trois points.';

export const MEMBER_TITLE = (member, awardType) =>
  [member ? `Membre balisé : ${member}` : null, awardType ? `Type d’attribution : ${awardType}` : null]
    .filter((s) => s !== null)
    .join(' · ');

// Mots que le bloc ne doit jamais écrire : il recopie, il ne juge pas. Lue par
// `check:proxy-circular`, nulle part ailleurs.
export const FORBIDDEN_CIRCULAR_WORDS = [
  'suspect',
  'alerte',
  'risque',
  'fraude',
  'conforme',
  'irrégul',
  'manipul',
  'opportunis',
  'backdat',
  'antidat',
  'bonne pratique',
  'mauvaise',
  'inquiét',
  'drapeau rouge',
];
