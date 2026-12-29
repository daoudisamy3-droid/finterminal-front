/**
 * Marchés › Matières premières — un contrat en détail (F180), libellés.
 *
 * Une clé inconnue n'a pas de libellé : le code servi reste affiché tel quel.
 */

// La vue quotidienne absente (`detail_unavailable_reason`, back R89-3b), hors
// des cinq refus, qui portent leur propre phrase datée (`refusal.detail`).
export const COMMODITY_DAILY_REASON_LABELS = {
  yfinance_not_configured: 'Le service de cours n’est pas configuré côté serveur : aucune séance n’a été lue.',
  yfinance_unreachable: 'La source de cours est injoignable à la lecture. À relire plus tard.',
  yfinance_rate_limited: 'La source de cours est saturée. À relire plus tard.',
  ticker_not_found: 'Contrat inconnu de la source de cours.',
  empty_series: 'La source de cours n’a rendu aucune séance complète.',
};

// La référence mensuelle absente : les raisons du classeur sont celles du bloc
// « Cours mensuels » (`psReason`), plus les deux que la route ajoute.
export const COMMODITY_REFERENCE_REASON_LABELS = {
  series_missing: 'Le classeur de la Banque mondiale ne contient pas cette série.',
  world_bank_unreachable: 'La Banque mondiale n’a pas répondu.',
};
