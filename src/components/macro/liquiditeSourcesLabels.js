/**
 * Libellés des deux sections ajoutées au sous-onglet « Liquidité et stress »
 * le 28/12/2026 : Trésor américain (Fiscal Data, back #1449) et OFR (back
 * #1452). Table-driven : un code servi inconnu garde son code, aucune phrase
 * n'est inventée à sa place.
 */

/** Raisons d'une réponse entière absente (`source: "none"`, `data: null`). */
export const LIQ_UNAVAILABLE = {
  no_rows: 'Pas encore de donnée : le premier chargement n’a pas tourné.',
  store_unreachable: 'La base de FinTerminal n’a pas répondu : rien n’est affiché plutôt que des zéros.',
  no_rows_in_window: 'Aucune valeur publiée dans la période demandée.',
};

export function liqUnavailableSentence(reason) {
  if (!reason) return 'Indisponible : aucune raison servie.';
  return LIQ_UNAVAILABLE[reason] ?? `Indisponible (raison servie : ${reason}).`;
}

/** Raisons d'un point servi `null`. */
export const LIQ_MISSING = {
  published_null_by_source: 'publiée vide par le Trésor',
  disclosure_edit: 'masquée par la source (confidentialité)',
  no_value_published: 'aucune valeur publiée (jour sans échange ou masquage)',
};

export const liqMissingText = (reason) => (reason ? LIQ_MISSING[reason] ?? `raison servie : ${reason}` : 'sans raison servie');

/** Noms courts des tuiles. Le libellé servi reste au survol (`fullLabel`). */
export const TREASURY_DEBT_LABELS = {
  debt_total: 'Dette fédérale totale',
  debt_held_public: 'Dette détenue par le public',
  debt_intragov: 'Dette intragouvernementale',
};

/** Catégories publiées du jeu `interest_expense` (libellés du Trésor, en anglais). */
export const TREASURY_INTEREST_CATEGORIES = {
  'INTEREST EXPENSE ON PUBLIC ISSUES': 'Intérêts — titres détenus par le public',
  'INTEREST EXPENSE ON GOVT ACCOUNT SERIES': 'Intérêts — comptes de l’État (GAS)',
};

export const TREASURY_COMPUTED_NOTE =
  'Total CALCULÉ PAR FINTERMINAL : le Trésor ne publie aucun total mensuel. C’est la somme brute des lignes publiées du mois, comptes intragouvernementaux compris.';

export const OFR_LABELS = {
  OFR_FSI: 'OFR FSI — indice',
  OFR_FSI_CREDIT: 'Crédit',
  OFR_FSI_EQUITY_VALUATION: 'Valorisation actions',
  OFR_FSI_SAFE_ASSETS: 'Actifs sûrs',
  OFR_FSI_FUNDING: 'Financement',
  OFR_FSI_VOLATILITY: 'Volatilité',
  OFR_FSI_UNITED_STATES: 'États-Unis',
  OFR_FSI_OTHER_ADVANCED: 'Autres économies avancées',
  OFR_FSI_EMERGING: 'Économies émergentes',
  'REPO-TRI_AR_TOT-P': 'Repo tri-party — taux',
  'REPO-DVP_AR_TOT-P': 'Repo DVP — taux',
  'REPO-GCF_AR_TOT-P': 'Repo GCF — taux',
  'REPO-TRI_TV_TOT-P': 'Repo tri-party — volume',
  'REPO-DVP_TV_TOT-P': 'Repo DVP — volume',
  'REPO-GCF_TV_TOT-P': 'Repo GCF — volume',
  'MMF-MMF_RP_TOT-M': 'Fonds monétaires — repo',
  'FPF-ALLQHF_GAVN10_LEVERAGERATIO_AVERAGE': 'Hedge funds — levier (10 plus gros)',
  'FPF-ALLQHF_GAV_SUM': 'Hedge funds — actif brut',
};

/**
 * Les groupes de la section OFR, dans l'ordre d'affichage. Le FSI se lit en
 * trois rangées : l'indice, puis ses 5 catégories, puis ses 3 régions — les
 * catégories somment à l'indice, les régions aussi (note de la source).
 */
export const OFR_GROUPS = [
  { key: 'fsi', title: 'Indice de stress financier OFR (FSI), quotidien', ids: ['OFR_FSI'] },
  {
    key: 'fsi-categories',
    title: 'Contributions par catégorie (somment à l’indice)',
    ids: ['OFR_FSI_CREDIT', 'OFR_FSI_EQUITY_VALUATION', 'OFR_FSI_SAFE_ASSETS', 'OFR_FSI_FUNDING', 'OFR_FSI_VOLATILITY'],
  },
  {
    key: 'fsi-regions',
    title: 'Contributions par région (somment à l’indice)',
    ids: ['OFR_FSI_UNITED_STATES', 'OFR_FSI_OTHER_ADVANCED', 'OFR_FSI_EMERGING'],
  },
  {
    key: 'repo',
    title: 'Repo par segment — données préliminaires',
    ids: ['REPO-TRI_AR_TOT-P', 'REPO-DVP_AR_TOT-P', 'REPO-GCF_AR_TOT-P', 'REPO-TRI_TV_TOT-P', 'REPO-DVP_TV_TOT-P', 'REPO-GCF_TV_TOT-P'],
  },
  { key: 'mmf', title: 'Fonds monétaires', ids: ['MMF-MMF_RP_TOT-M'] },
  {
    key: 'fpf',
    title: 'Hedge funds (Form PF, trimestriel)',
    ids: ['FPF-ALLQHF_GAVN10_LEVERAGERATIO_AVERAGE', 'FPF-ALLQHF_GAV_SUM'],
  },
];

export const FREQUENCY_TEXT = {
  daily: 'quotidienne',
  daily_business_days: 'quotidienne (jours ouvrés)',
  monthly: 'mensuelle',
  quarterly: 'trimestrielle',
};

export const PREVIOUS_LABEL = {
  daily: 'Séance préc.',
  daily_business_days: 'Séance préc.',
  monthly: 'Mois préc.',
  quarterly: 'Trim. préc.',
};

/** Les choix de période de la vue détaillée. `value` = ce que la route reçoit. */
export const OFR_PERIODS = [
  { key: '1a', label: '~1 an', points: 280 },
  { key: '5a', label: '~5 ans', points: 1300 },
  { key: 'max', label: 'Tout', points: 10000 },
];

export const TREASURY_PERIODS = {
  debt: [
    { key: '1a', label: '13 mois', days: 400 },
    { key: '4a', label: '4 ans', days: 4 * 366 },
    { key: '10a', label: '10 ans', days: 10 * 366 },
  ],
  interest: [
    { key: '2a', label: '2 ans', days: 731 },
    { key: '8a', label: '8 ans', days: 8 * 366 },
    { key: 'max', label: 'Depuis 2010', start: '2010-05-01' },
  ],
};

export const SOURCE_NAMES = {
  treasury_fiscal_data: 'Trésor américain (Fiscal Data)',
  ofr: 'OFR (Office of Financial Research)',
};

/**
 * Mots que les deux sections ne portent jamais : ce sont des mesures
 * publiées, pas des avis. Le test les cherche dans le texte rendu.
 */
export const FORBIDDEN_LIQ_WORDS = [
  'signal',
  'haussier',
  'baissier',
  'acheter',
  'vendre',
  'achat',
  'vente',
  'alerte',
  'danger',
  'inquiétant',
  'rassurant',
  'favorable',
  'défavorable',
  'record',
  'anormal',
  'prévision',
  'NFCI',
];
