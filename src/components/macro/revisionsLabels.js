/**
 * Libellés de la section « Chiffres publiés et révisions (ALFRED) » de la
 * page Macro — `/macro/us/revisions/{clé}` (back `#382`, millésimes FRED).
 * Table-driven comme `chokepointsLabels.js` : un code servi inconnu ne reçoit
 * AUCUNE phrase inventée, il reste affiché tel quel.
 */

/**
 * Les six clés du panel du back (`alfred.PANEL`), dans l'ordre du sélecteur.
 * Le libellé de la série est SERVI ; celui-ci ne nomme que le bouton. Une clé
 * hors de cette liste est refusée en 422 par la route : elle n'est jamais
 * envoyée.
 */
export const REVISION_SERIES = [
  { key: 'NONFARM_PAYROLLS', short: 'Emplois' },
  { key: 'GDP', short: 'PIB' },
  { key: 'UNEMPLOYMENT', short: 'Chômage' },
  { key: 'CPI', short: 'Prix (CPI)' },
  { key: 'RETAIL_SALES', short: 'Ventes au détail' },
  { key: 'INDUSTRIAL_PRODUCTION', short: 'Production industrielle' },
];

/** Série ouverte par défaut : les emplois, la plus révisée en volume (R61-0). */
export const REV_SERIES_DEFAULT = 'NONFARM_PAYROLLS';

/** Raisons de la réponse entière (`data: null`, `source: "none"`). */
export const REV_UNAVAILABLE = {
  fred_key_missing: 'La clé FRED n’est pas configurée côté serveur : aucun millésime n’a été demandé.',
  fred_unavailable: 'FRED n’a pas répondu : rien n’est affiché plutôt que des révisions nulles.',
  truncated:
    'FRED a rendu moins de lignes qu’il n’en annonçait : une réponse partielle fausserait les révisions, rien n’est affiché.',
  no_rows: 'FRED a répondu sans aucun millésime : ce n’est pas une absence de révision, c’est une lecture vide.',
};

/** Ce que mesure la grandeur comparée (`quantity` servie). */
export const REV_QUANTITY = {
  monthly_change: 'variation d’un mois, calculée dans un même millésime',
  monthly_change_pct: 'variation d’un mois en %, calculée dans un même millésime',
  published_value: 'valeur telle que publiée',
};

/**
 * Unité de la grandeur ET de sa révision (`unit` servie). Une révision d'un
 * pourcentage est un écart en POINTS : « +0,050 pt », jamais « +0,050 % ».
 */
// Trois décimales sur une révision en points : la production industrielle de
// juillet 2026 est révisée de -0,007054 pt, que deux décimales écriraient
// « -0,01 pt » (mesuré sur le corps servi).
export const REV_UNIT = {
  thousands_persons: { value: 'milliers', revision: 'milliers', decimals: 0, revisionDecimals: 0, statDecimals: 1 },
  percent: { value: '%', revision: 'pt', decimals: 2, revisionDecimals: 3, statDecimals: 3 },
};

/** Les lignes du bloc de statistiques, dans l'ordre d'affichage. */
export const REV_STATS = [
  { key: 'n', label: 'Observations comparées', kind: 'count' },
  { key: 'mean_abs', label: 'Révision moyenne, en valeur absolue', kind: 'revision' },
  { key: 'median_abs', label: 'Révision médiane, en valeur absolue', kind: 'revision' },
  { key: 'p90_abs', label: '90 % des révisions sont sous', kind: 'revision' },
  { key: 'max_abs', label: 'Plus grande révision', kind: 'revision_max' },
  { key: 'mean_signed', label: 'Révision moyenne, avec son signe', kind: 'revision_signed' },
  { key: 'share_nonzero', label: 'Part des observations révisées', kind: 'share' },
  { key: 'scale_mean_abs_latest', label: 'Valeur absolue moyenne de la grandeur (dernier millésime)', kind: 'value' },
  { key: 'ratio_to_scale', label: 'Révision moyenne rapportée à cette valeur', kind: 'ratio' },
  { key: 'sign_flips', label: 'Changements de signe entre première et dernière', kind: 'flips' },
];

/** `sign_flips: null` : la grandeur est toujours positive (le chômage). */
export const REV_FLIPS_NULL = 'sans objet : la grandeur est toujours positive';

/**
 * Mots que la section ne doit jamais porter. Une révision est l'écart entre
 * deux chiffres publiés par l'agence elle-même : ni le « vrai » chiffre, ni
 * une erreur, ni une prévision. `check:macro-revisions` les cherche par
 * frontière de mot, dans les quatre fichiers ET dans les textes servis.
 */
export const FORBIDDEN_REV_WORDS = [
  'signal',
  'haussier',
  'baissier',
  'alerte',
  'erreur',
  'faux',
  'fausse',
  'fiable',
  'manipulation',
  'manipulé',
  'truqué',
  'prévision',
  'surestimé',
  'sous-estimé',
  'inquiétant',
  'rassurant',
  'favorable',
  'défavorable',
  'acheter',
  'vendre',
];
