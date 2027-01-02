/**
 * Marchés › Matières premières — un contrat en détail (F180), libellés.
 *
 * Une clé inconnue n'a pas de libellé : le code servi reste affiché tel quel.
 */

// La vue quotidienne absente (`detail_unavailable_reason`, back R89-3b). Les
// cinq refus de R89-3b (`refused_by_measure`) sont tombés avec R89-3d (`#1504`) :
// le back ne les sert plus, et un code resté servi s'afficherait tel quel.
export const COMMODITY_DAILY_REASON_LABELS = {
  yfinance_not_configured: 'Le service de cours n’est pas configuré côté serveur : aucune séance n’a été lue.',
  yfinance_unreachable: 'La source de cours est injoignable à la lecture. À relire plus tard.',
  yfinance_rate_limited: 'La source de cours est saturée. À relire plus tard.',
  ticker_not_found: 'Contrat inconnu de la source de cours.',
  empty_series: 'La source de cours n’a rendu aucune séance complète.',
  // F207 (back R164) : cacao et coton.
  no_continuous_series:
    'Pas de courbe quotidienne : la source de cours ne sert aucune série continue pour ce contrat, seulement des échéances datées, et le terminal n’en raccorde aucune. Seule la référence mensuelle est montrée.',
};

// La référence mensuelle absente : les raisons du classeur sont celles du bloc
// « Cours mensuels » (`psReason`), plus les deux que la route ajoute.
export const COMMODITY_REFERENCE_REASON_LABELS = {
  series_missing: 'Le classeur de la Banque mondiale ne contient pas cette série.',
  world_bank_unreachable: 'La Banque mondiale n’a pas répondu.',
  // F207 (back R164) : palladium, riz, bovins et porcs ; la raison servie suit.
  not_paired: 'Aucune série de la Banque mondiale n’est appariée à ce contrat.',
};

// Les séances sans échange (or, argent, platine, back R89-3d) non comptées.
export const NO_TRADE_REASON_LABELS = {
  ohlc_missing: 'La source n’a pas servi l’ouverture, le plus haut et le plus bas : la part n’est pas comptée.',
};
