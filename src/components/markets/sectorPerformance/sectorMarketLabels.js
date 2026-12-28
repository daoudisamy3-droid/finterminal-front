/**
 * Marchés › Secteurs — le marché lu (P30 étape 1), libellés.
 *
 * L'adresse porte le mot français (`?marche=us|monde|europe`), la route le mot
 * du back (`?market=us|world|europe`). États-Unis est le défaut : il n'écrit
 * rien dans l'adresse et n'envoie aucun paramètre, la vue US reste celle d'avant.
 */

export const SECTOR_MARKETS = [
  { address: 'us', api: 'us', label: 'États-Unis' },
  { address: 'monde', api: 'world', label: 'Monde' },
  { address: 'europe', api: 'europe', label: 'Europe' },
];

export const DEFAULT_SECTOR_MARKET = SECTOR_MARKETS[0];

/** Le marché de l'adresse ; absent ou inconnu → États-Unis. */
export function sectorMarketFromAddress(value) {
  return SECTOR_MARKETS.find((m) => m.address === value) ?? DEFAULT_SECTOR_MARKET;
}

// Les deux classifications servies. Elles ne se recouvrent pas : l'écran le dit.
export const CLASSIFICATION_NOTES = {
  GICS: 'Classification GICS (MSCI et S&P), la même que la vue États-Unis.',
  ICB: 'Classification ICB (FTSE Russell), pas GICS : ses secteurs ne recouvrent pas exactement ceux des vues États-Unis et Monde, et ne se comparent pas case à case.',
};

export const DISTRIBUTION_LABELS = {
  accumulating: 'capitalise ses dividendes',
  distributing: 'distribue ses dividendes',
};

// Toute la réponse sans chiffre (`source: "none"`), hors États-Unis.
export const MARKET_RESPONSE_REASON_LABELS = {
  yfinance_not_configured: 'Le service de cours n’est pas configuré côté serveur : aucune série n’a été lue.',
  no_etf_series_served: 'Aucun des fonds sectoriels de ce marché n’a rendu de série de cours.',
};

// Hors États-Unis, les blocs qui ne lisent que des sociétés américaines ne sont pas montrés.
export const US_ONLY_SENTENCE =
  'Hors États-Unis, cet onglet montre la carte des secteurs lue sur un fonds indiciel par secteur. ' +
  'La liste des sociétés de chaque secteur, leurs fondamentaux déposés à la SEC et les industries pendant les récessions ' +
  'ne portent que sur les États-Unis et ne sont pas montrés ici. La liste des sociétés par pays arrive à l’étape 2.';
