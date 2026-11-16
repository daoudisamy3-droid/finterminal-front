// Libellés du bloc « Solidité financière — comptes publiés » (R3-2), table,
// jamais en ligne. Les raisons d'absence viennent de la table de l'onglet
// Qualité (`qualityReasonLabel`) : le back sert le MÊME vocabulaire fermé pour
// les deux, et une seconde table divergerait au premier ajout.

// Les quatre mesures, dans l'ordre d'affichage. `unit` choisit le formateur :
// le ROIC est une FRACTION (0,1454 → 14,54 %), les trois autres des MULTIPLES
// (27,17 → 27,17×). `definition` est la clé de `data.definitions` du payload,
// d'où la formule est lue — jamais recopiée ici.
export const SOLVENCY_ROWS = [
  { key: 'interest_coverage', label: 'Couverture des intérêts', unit: 'multiple' },
  { key: 'net_debt_to_ebitda', label: 'Dette nette / EBITDA', unit: 'multiple' },
  { key: 'gross_debt_to_ebitda', label: 'Dette brute / EBITDA', unit: 'multiple' },
];

export const ROIC_ROW = { key: 'roic', label: 'ROIC', unit: 'fraction' };

// `/quality?years=1` : le back cache le payload complet et coupe à la sortie,
// donc ce nombre ne relance aucun calcul ; il borne seulement ce qui voyage.
export const SOLVENCY_YEARS = 1;

export const SOLVENCY_TITLE ='Solidité financière — comptes publiés';

// Ce que le bloc remplace, dit une fois : les trois cases des cartes du haut
// lisaient des noms que la source servie ne porte pas et restaient vides.
export const SOLVENCY_SOURCE_NOTE =
  'Calculé par FinTerminal sur les comptes annuels publiés, dernier exercice servi — le même calcul que l’onglet Qualité.';

// Une dette nette NÉGATIVE est une trésorerie nette : une mesure, servie telle
// quelle. La phrase le dit au lieu de la colorer.
export const NET_CASH_NOTE =
  'Dette nette négative : la trésorerie dépasse la dette financière.';

// Une couverture négative vient d'un résultat opérationnel négatif : une
// mesure aussi, pas une absence.
export const NEGATIVE_COVERAGE_NOTE =
  'Couverture négative : le résultat opérationnel de l’exercice est négatif.';

export const CURRENT_DEBT_LABEL = 'Dette courante retenue';

// Règle du back (R3-1, celle de l'EV/EBITDA) : une dette courante non publiée
// compte zéro dans la dette brute ET se nomme. Ici, elle se nomme.
export const CURRENT_DEBT_NOT_REPORTED_TEXT =
  'aucune publiée — comptée pour zéro dans la dette brute (ne rien publier n’est pas publier zéro).';

export const QUALITY_UNREACHABLE =
  'Bloc non chargé (source ou serveur injoignable). Réessaie plus tard.';

export const QUALITY_EMPTY = 'Aucun exercice servi pour ce titre : rien à calculer.';

// Mots qu'aucun libellé ni aucune phrase de ce bloc ne contient (vérifié par
// `scripts/check-solvency.mjs`, par frontière de mot, commentaires retirés).
export const FORBIDDEN_SOLVENCY_WORDS = [
  'solide',
  'fragile',
  'sain',
  'saine',
  'risqué',
  'risquée',
  'dangereux',
  'excellent',
  'bon',
  'bonne',
  'mauvais',
  'mauvaise',
  'faible',
  'élevé',
  'élevée',
  'inquiétant',
  'rassurant',
  'acheter',
  'vendre',
  'recommandé',
  'surendetté',
  'confortable',
];
