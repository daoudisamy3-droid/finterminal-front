/**
 * Marchés › Secteurs — vue détaillée d'un secteur (F128), libellés.
 *
 * Une clé inconnue n'a pas de libellé : le code servi reste affiché tel quel.
 */

export const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

export const FREQUENCY_LABELS = {
  monthly: 'une valeur par mois',
  weekly: 'une valeur par semaine',
  // Rendements glissants depuis R89-1c : la courbe garde une fin d'année civile
  // par point, plus le mois le plus récent (`sampling` servi).
  annual_last: 'une valeur par fin d’année, plus le dernier mois',
};

// `ecb` : une devise en détail se lit sur les taux de référence de la BCE (F179).
// `world_bank` : la référence mensuelle d'une matière première (F180).
export const SOURCE_LABELS = { yfinance: 'Yahoo Finance', ecb: 'BCE', world_bank: 'Banque mondiale' };

// Toute la réponse sans chiffre (`source: "none"`).
export const DETAIL_REASON_LABELS = {
  yfinance_not_configured: 'Le service de cours n’est pas configuré côté serveur : aucune série n’a été lue.',
  yfinance_unreachable: 'La source de cours est injoignable à la lecture. À relire plus tard.',
  yfinance_rate_limited: 'La source de cours est saturée. À relire plus tard.',
  ticker_not_found: 'Fonds inconnu de la source.',
  empty_series: 'La source n’a rendu aucune séance complète.',
};

export const ROLLING_KEYS = ['1y', '3y', '5y', '10y'];

export const ROLLING_LABELS = {
  '1y': '1 an',
  '3y': '3 ans',
  '5y': '5 ans',
  '10y': '10 ans',
};

export const HISTORY_REASON_LABELS = {
  insufficient_history: 'Historique trop court',
};
