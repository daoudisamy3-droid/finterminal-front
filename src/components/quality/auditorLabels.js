// Libellés du bloc « Auditeur et contrôle interne » de l'onglet Qualité (R12-2,
// back #500).
//
// Une raison ou une valeur inconnue ne reçoit AUCUNE phrase : son code est
// montré tel quel, jamais déguisé en l'une des connues (`auditorView`).

export const AUDITOR_TITLE = 'Auditeur et contrôle interne';

// Les raisons d'un bloc `null` : les quatre de `sec_entity` (lecture de
// l'index) puis les quatre du rapport annuel (`app/services/auditor.py`).
export const AUDITOR_REASONS = {
  out_of_coverage:
    'Aucune lecture SEC pour ce symbole : le serveur n’interroge la SEC que pour les symboles de cotation américains (une à cinq lettres).',
  not_in_sec_ticker_table:
    'Ce symbole ne figure pas dans la table des symboles de la SEC : aucun rapport annuel n’a été lu.',
  source_unavailable:
    'La SEC n’a pas répondu à temps : l’auditeur n’a pas pu être lu pour l’instant.',
  empty_submissions:
    'La SEC a répondu sans index de dépôts pour ce symbole : aucun rapport annuel à lire.',
  no_annual_report_filed:
    'Aucun rapport annuel (10-K, 20-F ou 40-F) dans l’index des dépôts de cet émetteur.',
  annual_report_outside_recent_index:
    'Le dernier rapport annuel n’est pas dans la partie récente de l’index des dépôts : il n’a pas été lu.',
  no_xbrl_in_report:
    'Le dernier rapport annuel ne porte pas de données structurées (XBRL) : l’auditeur n’y est pas lisible.',
  report_unreadable:
    'Le dernier rapport annuel n’a pas pu être lu.',
};

export const AUDITOR_UNKNOWN_REASON = 'Auditeur non servi, raison non traduite :';

// Pourquoi un champ est `null` dans un bloc servi.
export const FIELD_REASONS = {
  not_filed: 'non déposé dans le rapport',
  conflicting_values: 'valeurs contradictoires dans le rapport',
  unreadable_value: 'valeur déposée illisible',
};

// D'où vient le CIK du rapport lu — `cik_basis`.
export const CIK_BASIS_LABELS = {
  company_tickers_table: null,
  reporting_cik:
    'Rapport lu sous le CIK qui l’a déposé, différent de celui de la table des symboles de la SEC (holding ou entité déclarante).',
};

export const FORM_LABELS = {
  '10-K': '10-K (rapport annuel)',
  '20-F': '20-F (rapport annuel, émetteur étranger)',
  '40-F': '40-F (rapport annuel, émetteur canadien)',
};

// L'attestation est une valeur DÉPOSÉE : `false` n'est pas une absence.
export const ICFR_TRUE = 'Oui : l’auditeur atteste le contrôle interne de l’information financière.';
export const ICFR_FALSE =
  'Non, tel que déposé : l’auditeur n’atteste pas le contrôle interne (les sociétés dites non accélérées en sont dispensées).';

export const FIELD_LABELS = {
  report: 'Rapport lu',
  period: 'Exercice clos le',
  filing: 'Déposé le',
  name: 'Cabinet',
  firm_id: 'Identifiant PCAOB',
  location: 'Bureau signataire',
  icfr: 'Attestation du contrôle interne',
};

export const ABSENT_VALUE = 'non servi';

export const FIRM_ID_NOTE =
  'Deux cabinets se comparent par leur identifiant PCAOB (le régulateur américain des auditeurs), pas par leur nom ; le bureau signataire peut changer sans que le cabinet change.';
export const SEVERAL_AUDITORS_NOTE = 'Le rapport nomme plusieurs auditeurs : chacun est listé tel que déposé.';
export const NO_AUDITORS_TEXT = 'Aucun auditeur nommé';
export const AS_FILED_NOTE = 'Lu tel que déposé dans le rapport, jamais complété.';
export const EDGAR_LINK = 'Voir le dépôt sur EDGAR';

// Mots de jugement interdits dans ce bloc (`check:auditor`), par fragment.
export const FORBIDDEN_AUDITOR_WORDS = [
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
  'fiable',
  'suspect',
  'fraude',
  'conforme',
  'halal',
  'haram',
];
