/**
 * Libellés de la page Portefeuille — table-driven, comme `markets/labels.js`,
 * `macro/labels.js` et `smart-money/labels.js`.
 *
 * Les clés viennent du vocabulaire fermé du back. Une clé inconnue ne doit
 * jamais atteindre l'écran : la fonction rend `null`, et l'appelant n'affiche
 * rien plutôt qu'un identifiant machine.
 */

// `market_state` de yfinance, servi par ligne dans `/portfolio/summary`. Il
// dit ce que vaut l'horodatage du prix : en séance, le prix bouge encore ;
// hors séance, il est figé sur la dernière transaction.
//
// Les trois valeurs observées en production sur ce portefeuille sont
// `REGULAR`, `POST` et `POSTPOST` — les autres sont couvertes parce qu'elles
// arriveront le jour où la page sera ouverte à une autre heure, pas par
// spéculation.
export const MARKET_STATES = {
  PREPRE: 'avant pré-ouverture',
  PRE: 'pré-ouverture',
  REGULAR: 'en séance',
  POST: 'après-bourse',
  POSTPOST: 'hors séance',
  CLOSED: 'place fermée',
};

export function marketStateLabel(state) {
  if (!state) return null;
  return MARKET_STATES[state] ?? null;
}

// `fx_source` : d'où vient le taux qui convertit la page en euros. Les deux
// endpoints portefeuille n'utilisent pas la même source, et c'est voulu —
// `/summary` valorise au marché de l'instant, `/risk` mesure sur une série de
// clôtures reproductible. Nommer la source est ce qui rend l'écart lisible au
// lieu de le laisser deviner.
export const FX_SOURCES = {
  yfinance: 'spot yfinance',
  ECB: 'fixing BCE',
};

export function fxSourceLabel(source) {
  if (!source) return null;
  return FX_SOURCES[source] ?? null;
}

// `base_currency` de `/portfolio/risk`. La page est en euros, la mesure de
// risque est en dollars : le dire est tout l'objet de l'item.
export const BASE_CURRENCIES = {
  USD: 'dollars',
  EUR: 'euros',
};

export function baseCurrencyLabel(code) {
  if (!code) return null;
  return BASE_CURRENCIES[code] ?? null;
}

// `price_source` : de quel champ yfinance sort le prix affiché. Sert à
// expliquer un `price_priced_at` NUL — le back ne date pas une clôture de la
// veille par `regularMarketTime`, qui horodate la séance en cours. Sans ce
// libellé, l'absence d'heure se lirait comme une donnée manquante alors
// qu'elle dit « ce prix n'est pas celui d'aujourd'hui ».
export const PRICE_SOURCES = {
  regularMarketPrice: null, // prix de séance : c'est l'horodatage qui parle
  currentPrice: null,
  regularMarketPreviousClose: 'clôture précédente',
  previousClose: 'clôture précédente',
};

export function priceSourceLabel(source) {
  if (!source) return null;
  return PRICE_SOURCES[source] ?? null;
}

// `transaction_type` : le vocabulaire fermé du back (`TRANSACTION_TYPES`).
// Une clé inconnue rend `null` — l'écran affiche « — » plutôt qu'un
// identifiant machine, et un quatrième type ajouté au back sans passer ici se
// remarque tout de suite.
export const TRANSACTION_TYPES = {
  BUY: 'Achat',
  SELL: 'Vente',
  DIVIDEND: 'Dividende',
  DEPOSIT: 'Versement',
};

export function transactionTypeLabel(type) {
  if (!type) return null;
  return TRANSACTION_TYPES[type] ?? null;
}
