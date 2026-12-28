// Libellés de Macro › Pays (Banque mondiale, WDI — back #1451, R131 / P24).
// Table pure : aucune donnée, seulement des choix d'écran et des phrases.

/** Les trois indicateurs servis, dans l'ordre de la route (clé courte du back). */
export const WB_INDICATORS = [
  { key: 'gdp_growth', code: 'NY.GDP.MKTP.KD.ZG', short: 'Croissance du PIB', unit: 'percent' },
  { key: 'inflation', code: 'FP.CPI.TOTL.ZG', short: 'Inflation', unit: 'percent' },
  { key: 'population', code: 'SP.POP.TOTL', short: 'Population', unit: 'persons' },
];

/**
 * Les entités proposées au sélecteur. Ce sont des CHOIX d'écran, pas une liste
 * servie : le back n'expose pas de catalogue, et un code absent de sa table
 * revient `unknown_entity`, dit tel quel. Codes à trois lettres de la Banque
 * mondiale ; les agrégats sont des régions ou des groupes, jamais des pays.
 */
export const WB_COUNTRY_CHOICES = [
  { code: 'FRA', label: 'France' },
  { code: 'DEU', label: 'Allemagne' },
  { code: 'ITA', label: 'Italie' },
  { code: 'ESP', label: 'Espagne' },
  { code: 'NLD', label: 'Pays-Bas' },
  { code: 'BEL', label: 'Belgique' },
  { code: 'GBR', label: 'Royaume-Uni' },
  { code: 'CHE', label: 'Suisse' },
  { code: 'USA', label: 'États-Unis' },
  { code: 'CAN', label: 'Canada' },
  { code: 'JPN', label: 'Japon' },
  { code: 'KOR', label: 'Corée du Sud' },
  { code: 'CHN', label: 'Chine' },
  { code: 'IND', label: 'Inde' },
  { code: 'IDN', label: 'Indonésie' },
  { code: 'MYS', label: 'Malaisie' },
  { code: 'SAU', label: 'Arabie saoudite' },
  { code: 'ARE', label: 'Émirats arabes unis' },
  { code: 'QAT', label: 'Qatar' },
  { code: 'KWT', label: 'Koweït' },
  { code: 'TUR', label: 'Turquie' },
  { code: 'EGY', label: 'Égypte' },
  { code: 'MAR', label: 'Maroc' },
  { code: 'DZA', label: 'Algérie' },
  { code: 'TUN', label: 'Tunisie' },
  { code: 'NGA', label: 'Nigeria' },
  { code: 'ZAF', label: 'Afrique du Sud' },
  { code: 'BRA', label: 'Brésil' },
  { code: 'MEX', label: 'Mexique' },
  { code: 'AUS', label: 'Australie' },
  { code: 'WLD', label: 'Monde (agrégat)' },
  { code: 'HIC', label: 'Pays à revenu élevé (agrégat)' },
  { code: 'EUU', label: 'Union européenne (agrégat)' },
];

export const WB_DEFAULT_COUNTRY = 'FRA';
export const WB_DEFAULT_COMPARE = ['FRA', 'USA', 'DEU', 'JPN', 'SAU', 'MYS'];
/** Le plafond du back (`MAX_COMPARE_ENTITIES`) : au-delà, il répond 422. */
export const WB_MAX_COMPARE = 10;

/** Fenêtres de la vue détaillée, en années (null : tout l'historique servi). */
export const WB_PERIODS = [
  { key: '10', label: '10 ans', years: 10 },
  { key: '25', label: '25 ans', years: 25 },
  { key: 'tout', label: 'Tout', years: null },
];

export const WB_KIND_LABELS = { country: 'pays', aggregate: 'agrégat' };

/** Raisons d'absence servies au niveau de la réponse (`unavailable_reason`). */
const RESPONSE_REASONS = {
  no_rows: 'Pas encore de donnée : le premier chargement de la Banque mondiale n’a pas tourné.',
  store_unreachable:
    'Base de données injoignable : les valeurs de la Banque mondiale sont stockées par le back et n’ont pas pu être lues.',
  unknown_entity: 'Ce code n’est pas dans la table chargée depuis la Banque mondiale.',
  no_rows_in_window: 'Aucune valeur servie depuis l’année demandée.',
  unknown_entities: 'Aucun des codes demandés n’est dans la table chargée depuis la Banque mondiale.',
};

export function wbResponseReasonSentence(reason) {
  if (!reason) return 'Aucune valeur servie.';
  return RESPONSE_REASONS[reason] ?? `Indisponible (raison servie : ${reason}).`;
}

/** Raisons d'un indicateur absent de la fiche (`missing_indicators`). */
const MISSING_REASONS = {
  not_loaded: 'pas encore chargé par le back',
  no_rows_for_entity: 'aucune ligne pour cette entité',
};

export function wbMissingSentence(reason) {
  return MISSING_REASONS[reason] ?? `non servi (raison : ${reason})`;
}

/** Raisons d'une valeur `null` (point) ou d'une dernière valeur absente. */
const VALUE_REASONS = {
  null_in_source: 'case vide publiée par la Banque mondiale',
  no_value_in_window: 'aucune valeur dans la fenêtre servie',
};

export function wbValueReasonSentence(reason) {
  if (!reason) return null;
  return VALUE_REASONS[reason] ?? `raison servie : ${reason}`;
}
