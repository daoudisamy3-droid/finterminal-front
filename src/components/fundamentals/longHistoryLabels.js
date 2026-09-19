// Libellés FR des concepts XBRL servis par /fundamentals/long.
// Aucune clé machine ne doit atteindre l'écran.

// LES TRENTE-SEPT CONCEPTS, ET LES VINGT-CINQ QUI FUITAIENT.
//
// `CONCEPTS` du back est passé de 12 à 14, puis 30, puis 35, puis 37 sans que
// cette table suive : mesuré le 2026-09-19 sur ASML.AS, le tableau affichait
// « retained_earnings », « ppe_net », « sga », « income_taxes_payable » et
// vingt et une autres clés machine en clair, sur le chemin US comme sur
// l'autre — la règle « une clé backend n'atteint jamais l'écran » était donc en
// défaut depuis trois chantiers. `check:non-us` compare cette table aux
// concepts réellement servis et échoue sur le premier concept non nommé.
export const CONCEPT_LABELS = {
  // Compte de résultat
  revenues: "Chiffre d'affaires",
  gross_profit: 'Marge brute',
  sga: 'Frais généraux et administratifs',
  research_and_development: 'Recherche et développement',
  operating_income: 'Résultat opérationnel',
  depreciation_amortization: 'Amortissements et dépréciations',
  share_based_compensation: 'Rémunération en actions',
  interest_expense: "Charges d'intérêts",
  pretax_income: 'Résultat avant impôt',
  income_tax: 'Impôt sur le résultat',
  net_income: 'Résultat net',
  eps_diluted: 'Résultat par action (dilué)',
  // Bilan — actif
  assets: 'Total actif',
  assets_current: 'Actif courant',
  cash_and_equivalents: 'Trésorerie',
  accounts_receivable: 'Créances clients',
  inventory: 'Stocks',
  ppe_net: 'Immobilisations corporelles (nettes)',
  goodwill: "Écarts d'acquisition",
  // Bilan — passif et capitaux propres
  liabilities: 'Total passif',
  liabilities_current: 'Passif courant',
  accounts_payable: 'Dettes fournisseurs',
  income_taxes_payable: 'Impôt à payer',
  debt_current: 'Dette courante (total publié)',
  long_term_debt_current: 'Dette LT — part courante',
  short_term_borrowings: 'Emprunts à court terme',
  long_term_debt: 'Dette long terme',
  stockholders_equity: 'Capitaux propres',
  retained_earnings: 'Réserves et report à nouveau',
  // Flux de trésorerie
  operating_cash_flow: "Flux de trésorerie d'exploitation",
  capex: 'Investissements (capex)',
  dividends_paid: 'Dividendes versés',
  share_repurchases: "Rachats d'actions",
  share_issuance_proceeds: "Produits d'émission d'actions",
  // Nombre d'actions
  shares_outstanding_basic: 'Actions en circulation (moy. pondérée)',
  shares_outstanding_diluted: 'Actions en circulation (diluées)',
  shares_outstanding_end: "Actions en circulation (fin d'exercice)",
};

// Ordre de lecture : compte de résultat, puis bilan, puis flux, puis actions.
// Les douze premiers sont ceux d'avant, dans leur ordre d'avant : l'écran d'un
// titre américain ne change pas de début, il gagne une suite.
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
  // Les vingt-cinq suivants, dans l'ordre des états.
  'sga',
  'research_and_development',
  'depreciation_amortization',
  'share_based_compensation',
  'interest_expense',
  'pretax_income',
  'income_tax',
  'eps_diluted',
  'assets_current',
  'accounts_receivable',
  'inventory',
  'ppe_net',
  'goodwill',
  'liabilities_current',
  'accounts_payable',
  'income_taxes_payable',
  'debt_current',
  'long_term_debt_current',
  'short_term_borrowings',
  'retained_earnings',
  'dividends_paid',
  'share_repurchases',
  'share_issuance_proceeds',
  'shares_outstanding_diluted',
  'shares_outstanding_end',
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
