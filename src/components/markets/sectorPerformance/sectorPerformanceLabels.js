/**
 * Marchés › Secteurs — carte des performances (F14), libellés.
 *
 * Une clé inconnue n'a pas de libellé : le code servi reste affiché tel quel,
 * aucune phrase n'est inventée à sa place.
 */

// Les quatre horizons servis, dans l'ordre servi par le back (`HORIZONS`).
export const HORIZONS = ['day', 'week', 'month', 'year'];

export const HORIZON_LABELS = {
  day: 'Séance',
  week: 'Semaine',
  month: 'Mois',
  year: 'Un an',
};

// Toute la réponse sans chiffre (`source: "none"`).
export const RESPONSE_REASON_LABELS = {
  yfinance_not_configured: 'Le service de cours n’est pas configuré côté serveur : aucune série n’a été lue.',
  no_etf_series_served: 'Aucun des onze fonds sectoriels n’a rendu de série de cours.',
};

// Une ligne dont la série n'a pas été lue (`served: false`).
export const ROW_REASON_LABELS = {
  ticker_not_found: 'Fonds inconnu de la source',
  yfinance_rate_limited: 'Source saturée, à relire plus tard',
  yfinance_unreachable: 'Source injoignable à la lecture',
  empty_series: 'Série vide',
  not_requested: 'Série non demandée',
};

// Un horizon sans valeur.
export const HORIZON_REASON_LABELS = {
  series_unavailable: 'Série non lue',
  empty_series: 'Aucune séance complète',
  no_prior_session: 'Aucune séance avant la dernière',
  window_starts_after_bound: 'Série trop courte pour cet horizon',
};

// La date commune `D` absente.
export const AS_OF_REASON_LABELS = {
  no_series_served: 'aucune série servie',
  d_differs_between_etfs: 'les fonds n’ont pas tous la même dernière séance : chaque case dit la sienne',
};

// Le poids Yahoo absent.
export const WEIGHT_REASON_LABELS = {
  yahoo_sector_unreachable: 'poids non servi : au moins un secteur Yahoo n’a pas répondu',
  not_in_a_single_yahoo_sector: 'poids non servi : le fonds n’est rattaché à aucun secteur Yahoo, ou à plusieurs',
  weight_not_served_by_yahoo: 'poids non publié par Yahoo pour ce secteur',
};
