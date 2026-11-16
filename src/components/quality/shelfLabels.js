// Libellés du bloc « Étagères d'émission » de l'onglet Qualité (R13-2, back #291).
//
// Une raison ou une valeur inconnue ne reçoit AUCUNE phrase : son code est
// montré tel quel, jamais déguisé en l'une des connues (`shelfView`).

export const SHELF_TITLE = 'Étagères d’émission en vigueur';

export const SHELF_UNREACHABLE = 'Les scores n’ont pas pu être chargés';

// Le sens du bloc, servi dans `meaning`. Une étagère est une CAPACITÉ, pas une
// émission : EOG en porte une et ses sept prospectus de la fenêtre ne mentionnent
// aucun programme d'émission au fil de l'eau (`docs/phase0/dilution.md` §5.1).
export const SHELF_MEANINGS = {
  capacity_to_issue_not_an_issuance:
    'Une étagère est une capacité d’émettre sans nouvel enregistrement, pas une émission : elle ne dit pas que la société a émis ni qu’elle émettra.',
};

// Les raisons d'un bloc `null` — mêmes quatre que `sec_entity`, une par cause.
export const SHELF_REASONS = {
  out_of_coverage:
    'Aucune lecture SEC pour ce symbole : le serveur n’interroge la SEC que pour les symboles de cotation américains (une à cinq lettres).',
  not_in_sec_ticker_table:
    'Ce symbole ne figure pas dans la table des symboles de la SEC : aucune étagère n’a été lue.',
  source_unavailable:
    'La SEC n’a pas répondu : les étagères n’ont pas pu être lues pour l’instant.',
  empty_submissions:
    'La SEC a répondu sans index de dépôts pour ce symbole : aucune étagère à afficher.',
};

export const SHELF_UNKNOWN_REASON = 'Étagères non servies, raison non traduite :';

// Les quatre formes d'enregistrement lues (`forms_read`). Une forme absente de
// cette table est montrée telle que servie.
export const FORM_LABELS = {
  'S-3': 'S-3 (enregistrement simplifié)',
  'S-3ASR': 'S-3ASR (enregistrement automatique, émetteur bien connu)',
  'F-3': 'F-3 (enregistrement simplifié, émetteur étranger)',
  'F-3ASR': 'F-3ASR (enregistrement automatique, émetteur étranger bien connu)',
};

// D'où vient la date d'effet — `effective_date_basis` du back.
export const BASIS_LABELS = {
  automatic_shelf_effective_on_filing: 'effective au dépôt (étagère automatique)',
  effect_notice_same_file_number: 'premier avis d’effet du même dossier',
};

// Pourquoi une limite est absente — `three_year_limit_unavailable_reason`.
export const LIMIT_REASONS = {
  no_effect_notice_in_index:
    'aucun avis d’effet dans l’index : la date d’effet, donc la limite, n’est pas établie',
};

export const FIELD_LABELS = {
  filing: 'Dépôt',
  effective: 'Effet',
  limit: 'Limite de trois ans',
  file_number: 'Dossier',
};

export const ABSENT_VALUE = 'non servi';

// Une liste vide ne dit « aucune » que si l'index couvre toute la fenêtre.
export const EMPTY_COMPLETE =
  'Aucune étagère en vigueur dans l’index des dépôts sur la fenêtre servie.';
export const EMPTY_INCOMPLETE =
  'Aucune étagère trouvée, mais l’index des dépôts ne couvre pas toute la fenêtre : cette liste vide ne dit pas qu’il n’y en a pas.';
export const EMPTY_COMPLETENESS_UNKNOWN =
  'Aucune étagère trouvée ; le serveur ne dit pas si l’index couvre toute la fenêtre.';

export const COMPLETE_NOTE = 'Index des dépôts : couvre toute la fenêtre';
export const INCOMPLETE_NOTE =
  'Index des dépôts : ne couvre pas toute la fenêtre, des étagères plus anciennes peuvent manquer';

// Ce que la limite n'est pas : un retrait ou un remplacement avant cette date ne
// sont pas lus (back, `docs/phase0/dilution.md` §6).
export const LIMIT_NOTE =
  'La limite est une borne haute : un retrait ou un remplacement avant cette date ne sont pas lus.';

// Mots de jugement interdits dans ce bloc (`check:shelf`), par fragment.
export const FORBIDDEN_SHELF_WORDS = [
  'dilu',
  'acheter',
  'vendre',
  'recommand',
  'risqué',
  'alerte',
  'danger',
  'inquiét',
  'rassur',
  'favorable',
  'défavorable',
  'excellent',
  'mauvais',
  'conforme',
  'halal',
  'haram',
];
