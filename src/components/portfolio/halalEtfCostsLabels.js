/**
 * Libellés du bloc « Frais et rendements publiés des fonds halal US »
 * (Portefeuille › Performance, R52-2), sur `GET /portfolio/halal-etf-costs`
 * (back #545). Une clé servie sans libellé n'est jamais affichée traduite :
 * l'écran garde son code, il n'invente pas de phrase.
 */

export const HALAL_ETF_COSTS_TITLE = 'Frais et rendements publiés des fonds halal US';

export const HALAL_ETF_COSTS_MEANINGS = {
  published_costs_and_past_returns_at_the_report_date_not_a_ranking:
    'Ce que chaque fonds a coûté et rendu, tel qu’il l’a publié dans son dernier rapport annuel à la SEC. Ce n’est pas un classement.',
};

export const EXPENSE_KINDS = {
  actual_paid_over_the_fiscal_year_not_the_prospectus_ratio:
    'Frais constatés sur l’exercice clos (ce que le fonds a réellement prélevé), pas le ratio annoncé dans son prospectus.',
};

export const PAST_RETURNS_NOTE =
  'Rendements passés, annualisés au-delà d’un an : ils ne disent rien des rendements futurs.';

export const NO_RANKING_NOTE =
  'Deux fonds n’ont ni le même univers de titres ni le même filtre charia : rien ne se déduit en les comparant ligne à ligne.';

export const SPREAD_PERIODS_NOTE =
  'Les exercices ne se terminent pas à la même date : les rendements ne couvrent donc pas la même période d’un fonds à l’autre.';

export const HORIZONS = [
  { key: '1y', label: '1 an' },
  { key: '5y', label: '5 ans' },
  { key: '10y', label: '10 ans' },
  { key: 'other', label: 'Depuis le lancement' },
];

/** Raison pour laquelle une classe entière n'est pas servie. */
export const ROW_REASONS = {
  no_public_ncsr: 'Aucun rapport annuel public trouvé pour ce fonds',
  no_xbrl_instance: 'Le rapport annuel n’est pas balisé : rien n’a pu en être lu',
  document_unreadable: 'Rapport annuel illisible',
  class_not_in_report: 'Cette classe de parts n’apparaît pas dans le rapport',
};

/** Raison d'un frais absent alors que la classe est servie. */
export const EXPENSE_REASONS = {
  expense_ratio_ambiguous: 'Le rapport porte deux frais différents pour cette classe : aucun n’est retenu',
  class_not_in_report: 'Frais absent du rapport pour cette classe',
};

export const INDEX_REASONS = {
  index_not_attributable:
    'L’indice déposé ne couvre pas les mêmes périodes que cette classe : il n’est pas mis en regard',
};

/** Amana ne dépose pas le nom de ses indices (`no_label_in_filing`). */
export const INDEX_LABEL_REASONS = {
  no_label_in_filing: 'Indice large déclaré par le fonds (nom non déposé)',
};

export const SALES_LOADS = {
  without: 'sans frais d’entrée',
  with: 'avec frais d’entrée',
};

export const INDEX_PREFIX = 'Indice';
export const UNKNOWN_CODE = 'Raison non traduite :';
export const LINK_TEXT = 'Rapport à la SEC';
export const FAILED_REASON =
  'Les rapports de la SEC n’ont pas pu être lus. C’est une panne, pas des frais absents : réessaie plus tard.';
export const MALFORMED_REASON = 'Réponse du serveur sans liste de fonds.';
export const UNRESOLVED_LABEL = 'Symboles que la SEC n’a pas reconnus';
export const STALE_NOTE = (days) => `Rapport ancien : exercice clos il y a ${days} jours.`;
export const LAUNCH_SINCE = (date) => `depuis le ${date}`;

/** Mots qu'aucun texte affiché de ce bloc ne porte (le check les cherche). */
export const FORBIDDEN_HALAL_ETF_COSTS_WORDS = [
  'meilleur',
  'moins cher',
  'plus cher',
  'recommand',
  'conseill',
  'à privilégier',
  'à éviter',
  'gagnant',
  'perdant',
  'surperform',
  'sous-perform',
  'bat l',
  'battu',
  'conforme',
  'idéal',
];
