// Libellés du bloc « Résultats des votes en assemblée » (R43-2).
// Une clé du back sans libellé garde son code à l'écran : jamais une phrase
// inventée pour une valeur qu'on ne connaît pas.

export const VOTES_TITLE = 'Résultats des votes en assemblée';

export const VOTES_INTRO =
  'Voix telles que publiées par la société dans son dernier rapport de résultats de vote (8-K, rubrique 5.07). ' +
  'Rien n’est additionné ni recalculé, et aucune issue n’est indiquée.';

export const FILING_LINE = (form, date) =>
  `${form ?? 'Dépôt'} déposé le ${date} · rubrique 5.07`;
export const LINK_DOCUMENT = 'Lire le document';
export const LINK_INDEX = 'Index du dépôt';

export const TABLES_ONLY =
  'Lu en tableaux seulement : une résolution dont les voix sont écrites en phrases n’apparaît pas ici, la liste peut donc être incomplète.';

export const COLUMN_LABELS = {
  for: 'Pour',
  against: 'Contre',
  withheld: 'Refus',
  abstain: 'Abstentions',
  broker_non_votes: 'Non-votes de courtiers',
  pct_published: '% publié',
};

export const FREQUENCY_TITLE = 'Vote sur la fréquence du vote consultatif sur les rémunérations';
export const FREQUENCY_LABELS = {
  one_year: '1 an',
  two_years: '2 ans',
  three_years: '3 ans',
  abstain: 'Abstentions',
  broker_non_votes: 'Non-votes de courtiers',
};

export const LABEL_COLUMN = 'Résolution ou candidat';
export const LABEL_NULL = 'Résolution non nommée dans le document';
export const LABEL_FROM_TEXT = 'Libellé repris du texte qui précède le tableau';
export const GROUP_PREFIX = 'Liste :';
export const GROUP_NONE = 'Hors des listes';

export const RESULTS_COUNT = (shown, total) =>
  total === null
    ? `${shown} résultat(s) servi(s), total non servi`
    : shown === total
      ? `${total} résultat(s) lu(s)`
      : `${shown} résultat(s) montré(s) sur ${total} lu(s)`;

export const ROWS_NOT_READ = (n) =>
  `${n} ligne(s) de tableau non reprise(s) : leurs nombres ne tombaient pas sous leurs en-têtes.`;

export const TABLES_NOT_READ = (n) =>
  `${n} tableau(x) de votes vu(s) dans ce dépôt mais non lu(s) : leurs résultats n’apparaissent pas ici.`;

// Aucun résultat servi mais des tableaux ou des lignes refusés : « aucun tableau
// de voix n'y a été trouvé » serait faux (ADPT, 4 tableaux refusés, D214).
export const VOTES_NOT_READ = 'La société publie des votes dans ce dépôt, mais nous n’avons pas su les lire.';

export const PCT_NOTE = 'Le pourcentage n’apparaît que si la société le publie ; sa base est celle de la société.';

export const REASON_TEXT = {
  no_8k_filed:
    'Aucun 8-K dans l’index de la société à la SEC : un émetteur étranger n’en dépose pas. Pas de résultats de vote à lire ici.',
  no_item_507_8k_filed: 'Aucun 8-K de résultats de vote (rubrique 5.07) dans l’index de la société.',
  no_item_507_8k_in_recent_index:
    'Aucun 8-K de résultats de vote dans les dépôts récents lus ; les plus anciens ne sont pas lus, on ne sait donc pas s’il en existe.',
  no_primary_document_in_index: 'Le dépôt existe, mais son index ne nomme pas de document : rien n’a pu être lu.',
  no_vote_table_in_document:
    'Le 8-K a été lu, mais aucun tableau de voix n’y a été trouvé : des résultats écrits en phrases ne sont pas repris.',
  source_unavailable: 'SEC injoignable au moment de la lecture : les résultats n’ont pas été lus. Ils le seront à la prochaine ouverture.',
  document_unreadable: 'Le document du 8-K n’a pas pu être lu : aucun résultat n’est affiché.',
};
export const UNKNOWN_REASON = 'Raison non reconnue, servie telle quelle :';

export const reasonSentence = ({ reason, rowsNotRead, tablesNotRead }) =>
  reason === 'no_vote_table_in_document' && (rowsNotRead > 0 || tablesNotRead > 0)
    ? VOTES_NOT_READ
    : REASON_TEXT[reason];

// Mots que le bloc ne doit jamais écrire : il recopie des voix, il ne dit ni
// l'issue ni ce qu'il en pense. Lue par `check:meeting-votes`, nulle part
// ailleurs.
export const FORBIDDEN_VOTES_WORDS = [
  'adopté',
  'rejeté',
  'approuvé',
  'élu',
  'battu',
  'majorité',
  'victoire',
  'défaite',
  'contestation',
  'activiste',
  'fronde',
  'désaveu',
  'large soutien',
  'faible soutien',
  'inquiét',
  'alerte',
];
