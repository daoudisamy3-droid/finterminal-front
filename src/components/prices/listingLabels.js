// Libellés du bloc « Cotation » de Prix & Graphique (R33-2, back #337).
//
// Une raison inconnue ne reçoit AUCUNE phrase : son code est montré tel quel,
// jamais déguisé en l'une des raisons connues (`listingView`).

export const LISTING_TITLE = 'Cotation';

export const LISTING_UNREACHABLE = 'Le profil n’a pas pu être chargé';

// Les trois raisons d'un bloc `null`, une par cause —
// `app/services/listing_metadata.py` du back.
export const LISTING_REASONS = {
  not_served_by_source:
    'La source ne sert ni place, ni fuseau, ni première séance pour ce symbole.',
  source_unavailable:
    'La source n’a pas répondu : place, fuseau et première séance n’ont pas pu être lus pour l’instant.',
  not_found_by_source:
    'La source ne connaît pas ce symbole : place, fuseau et première séance ne sont pas servis.',
};

export const LISTING_UNKNOWN_REASON = 'Cotation non servie, raison non traduite :';

// Les raisons d'une première séance `null` quand le bloc est servi.
export const FIRST_TRADE_REASONS = {
  not_served_by_source: 'non servie par la source',
  no_exchange_timezone:
    'non datée : la source ne sert pas le fuseau de la place, et il n’est jamais déduit du symbole',
  unknown_timezone: 'non datée : le fuseau servi n’est pas reconnu, la date n’est pas convertie',
};

export const ROW_LABELS = {
  exchange: 'Place',
  exchange_timezone: 'Fuseau de la place',
  first_trade_date: 'Première séance de l’historique',
};

export const NOT_SERVED = 'non servi par la source';

// La date est celle du calendrier de la place (`exchange_local_date`) : lue
// en UTC, BHP.AX reculerait d'un jour (mesure du back, R33-1).
export const BASIS_LABELS = {
  exchange_local_date: 'date du calendrier de la place',
};

export const LISTING_SOURCE_NOTE =
  'Lu dans la fiche Yahoo, quelle que soit la source du reste du profil. La première séance est la première cotation que la source connaît : ce n’est pas une date d’introduction en bourse, et l’historique du graphique ne remonte pas plus loin.';

// Mots de jugement interdits dans ce bloc (`check:listing`).
export const FORBIDDEN_LISTING_WORDS = [
  'acheter',
  'vendre',
  'recommandé',
  'solide',
  'fragile',
  'risqué',
  'sûr',
  'fiable',
  'douteux',
  'attractif',
  'favorable',
  'défavorable',
  'excellent',
  'mauvais',
  'bon',
  'jeune',
  'ancien',
  'mature',
  'halal',
  'haram',
];
