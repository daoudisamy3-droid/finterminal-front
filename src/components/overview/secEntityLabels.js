// Libellés du bloc « Identité déclarée à la SEC » (R7-2, back #264).
//
// Une raison inconnue ne reçoit AUCUNE phrase : son code est montré tel quel,
// jamais déguisé en l'une des quatre connues (`secEntityView`).

export const SEC_ENTITY_TITLE = 'Identité déclarée à la SEC';

export const SEC_ENTITY_UNREACHABLE = 'Le profil n’a pas pu être chargé';

// Les quatre raisons d'un bloc `null`, une par cause, jamais fusionnées —
// `app/services/sec_entity.py` du back.
export const SEC_ENTITY_REASONS = {
  out_of_coverage:
    'Aucune lecture SEC pour ce symbole : le serveur n’interroge la SEC que pour les symboles de cotation américains (une à cinq lettres).',
  not_in_sec_ticker_table:
    'Ce symbole ne figure pas dans la table des symboles de la SEC : aucune identité déclarée n’a été lue.',
  source_unavailable:
    'La SEC n’a pas répondu : l’identité déclarée n’a pas pu être lue pour l’instant.',
  empty_submissions:
    'La SEC a répondu sans index de dépôts pour ce symbole : aucune identité déclarée à afficher.',
};

export const SEC_ENTITY_UNKNOWN_REASON = 'Identité SEC non servie, raison non traduite :';

export const LISTINGS_REASONS = {
  tickers_exchanges_length_mismatch:
    'La SEC sert une liste de symboles et une liste de places de longueurs différentes : aucun appariement n’est deviné.',
};

// Statuts de déposant tels que la SEC les écrit. Un statut absent de cette
// table est rendu tel que servi (c'est un texte de la SEC, pas une clé du back).
export const FILER_CATEGORY_LABELS = {
  'Large accelerated filer': 'Grand déposant accéléré',
  'Accelerated filer': 'Déposant accéléré',
  'Non-accelerated filer': 'Déposant non accéléré',
  'Smaller reporting company': 'Petite société déclarante',
  'Emerging growth company': 'Société en croissance émergente',
};

export const ROW_LABELS = {
  sic: 'Code SIC',
  filer_category: 'Statut de déposant',
  fiscal_year_end: 'Fin d’exercice',
  listings: 'Symboles et places déclarés',
  state_of_incorporation: 'Constitution (code EDGAR)',
};

export const NOT_DECLARED = 'non déclaré à la SEC';
export const NO_LISTING = 'aucune place déclarée';
export const FISCAL_YEAR_END_UNPARSED = 'forme non reconnue, servie telle quelle';

export const SEC_ENTITY_SOURCE_NOTE =
  'Tel que déclaré dans l’index des dépôts de la SEC, sans correction ; le code de constitution est celui d’EDGAR (deux lettres d’État américain, ou un code pays EDGAR comme « X0 »).';

// Mots de jugement interdits dans ce bloc (`check:sec-entity`).
export const FORBIDDEN_SEC_ENTITY_WORDS = [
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
  'conforme',
  'halal',
  'haram',
];
