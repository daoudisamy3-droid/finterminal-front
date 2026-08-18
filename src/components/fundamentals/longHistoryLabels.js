// Libellés FR des concepts XBRL servis par /fundamentals/long.
// Aucune clé machine ne doit atteindre l'écran.

export const CONCEPT_LABELS = {
  revenues: "Chiffre d'affaires",
  gross_profit: 'Marge brute',
  operating_income: 'Résultat opérationnel',
  net_income: 'Résultat net',
  assets: 'Total actif',
  liabilities: 'Total passif',
  stockholders_equity: 'Capitaux propres',
  cash_and_equivalents: 'Trésorerie',
  long_term_debt: 'Dette long terme',
  operating_cash_flow: "Flux de trésorerie d'exploitation",
  capex: 'Investissements (capex)',
  shares_outstanding_basic: 'Actions en circulation (moy. pondérée)',
};

// Ordre de lecture : compte de résultat, puis bilan, puis flux.
export const CONCEPT_ORDER = [
  'revenues',
  'gross_profit',
  'operating_income',
  'net_income',
  'assets',
  'liabilities',
  'stockholders_equity',
  'cash_and_equivalents',
  'long_term_debt',
  'operating_cash_flow',
  'capex',
  'shares_outstanding_basic',
];

// Concepts proposés au graphique. Douze boutons seraient du bruit — le tableau
// montre déjà tout. `long_term_debt` est préféré à `capex` : meilleure
// couverture (11/12 émetteurs du panel contre 10/12) et capex est vide chez
// les banques.
export const CHART_CONCEPTS = [
  'revenues',
  'net_income',
  'assets',
  'stockholders_equity',
  'operating_cash_flow',
  'long_term_debt',
];
