/**
 * Marchés › Indices — un indice en détail (F192), libellés.
 *
 * Une clé inconnue n'a pas de libellé : le code servi reste affiché tel quel.
 */

// Toute la réponse sans chiffre (`source: "none"`, back R89-1c) : les raisons
// que `_etf_series` et la route servent (`app/routes/discovery.py`).
export const INDEX_DETAIL_REASON_LABELS = {
  yfinance_not_configured: 'Le service de cours n’est pas configuré côté serveur : aucune séance n’a été lue.',
  yfinance_unreachable: 'La source de cours est injoignable à la lecture. À relire plus tard.',
  yfinance_rate_limited: 'La source de cours est saturée. À relire plus tard.',
  ticker_not_found: 'Indice inconnu de la source.',
  empty_series: 'La source n’a rendu aucune séance complète pour cet indice.',
};
