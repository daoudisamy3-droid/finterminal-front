/**
 * Libellés du bloc « Ratios des filtres charia » (F191), sur
 * `GET /ticker/{s}/shariah-ratios` (back lot 3-1b). Décision de Daoudi,
 * ticket #1557 : « afficher les ratios, les seuils et les données manquantes,
 * sans aucun verdict halal, c'est moi qui tranche ».
 *
 * Aucun mot de verdict ici (le test et `check:shariah-ratios` les cherchent) :
 * une position face à un seuil se dit avec le libellé SERVI de `readings`,
 * jamais traduite en « conforme » ou son contraire.
 */

export const SHARIAH_RATIOS_TITLE = 'Ratios des filtres charia (MSCI et S&P)';

export const INTRO =
  'Deux méthodologies publiées, deux dénominateurs : MSCI divise par l’actif total, S&P par la capitalisation moyenne de 36 mois. Le même bilan donne deux lectures différentes, et aucune n’est « la bonne ».';

export const NO_STATUS_NOTE =
  'Aucun statut d’ensemble n’est calculé ici : le statut charia se vérifie chez le certificateur.';

export const EMPTY_IS_UNKNOWN =
  'Une case « — » est une donnée inconnue, jamais une non-conformité.';

export const MSCI_TITLE = 'MSCI Islamic — dénominateur : actif total';
export const SP_TITLE = 'S&P Shariah — dénominateur : capitalisation moyenne de 36 mois';

// Clés des ratios servis → libellé. Une clé inconnue garde son code, dit comme tel.
export const MSCI_RATIO_LABELS = {
  total_debt: 'Dette totale / actif total',
  cash_and_interest_bearing_securities: 'Trésorerie et titres porteurs d’intérêts / actif total',
  receivables_and_cash: 'Créances et trésorerie / actif total',
};
export const SP_RATIO_LABELS = {
  leverage: 'Dette / capitalisation moyenne',
  cash: 'Trésorerie et titres porteurs d’intérêts / capitalisation moyenne',
};

// Lignes du bilan lues (`inputs`), dans l'ordre servi.
export const INPUT_LABELS = {
  total_debt: 'Dette totale',
  cash_and_interest_bearing_securities: 'Trésorerie et placements à court terme',
  receivables: 'Créances clients',
  total_assets: 'Actif total',
};

// Raison d'un `null` (back `app/services/shariah_ratios.py`). Une raison
// inconnue ne se traduit pas : `reasonText` la dit « non traduite ici ».
export const REASONS = {
  input_not_served: 'ligne du bilan non servie par la source',
  non_positive_denominator: 'dénominateur nul ou négatif : le ratio ne se calcule pas',
  fewer_than_36_months_listed: 'coté depuis moins de 36 mois : la capitalisation moyenne de 36 mois n’existe pas',
  monthly_close_missing: 'clôtures mensuelles manquantes sur la fenêtre',
  shares_count_unknown: 'nombre d’actions inconnu : la capitalisation ne se calcule pas',
  currency_unknown: 'devise du cours ou des comptes inconnue',
  statement_and_quote_currency_differ: 'cours et comptes dans deux devises différentes : aucune conversion n’est faite',
  interest_income_not_served: 'produits d’intérêts non servis par la source',
  operating_revenue_not_served: 'chiffre d’affaires non servi par la source',
};

export const UNKNOWN_REASON = 'raison servie, non traduite ici :';

export const FAILED_REASON =
  'La source des comptes n’a pas répondu : aucun ratio n’est calculé sur une lecture partielle. Une panne ne se lit jamais comme une non-conformité.';
export const NOT_FOUND_REASON = 'Symbole inconnu de la source des comptes : aucun ratio à afficher.';
export const MALFORMED_REASON = 'Réponse illisible : les ratios n’ont pas pu être lus.';

export const INTEREST_TITLE = 'Part des produits d’intérêts dans le revenu';
export const NOT_SERVED_TITLE = 'Ce que ce bloc ne calcule pas';
export const SOURCE_PREFIX = 'Sources : comptes annuels lus chez Yahoo, exercice clos le';
