/**
 * Mouvements du jour : hausses, baisses, plus actifs, plus shortés (R56-2).
 *
 * Entrée : `GET /api/v1/markets/movers?screen=…&limit=…` (back `#114`,
 * revérifié à R56), enveloppe `{source, data}`, toujours 200 sur les quatre
 * écrans. `data` porte `screen`, `filters`, `matches_total` et `quotes`.
 *
 * Règles :
 *  - LE FILTRE PASSE AVANT LE CLASSEMENT. Un écran prédéfini de Yahoo est
 *    filtré et son nom ne le dit pas : « plus fortes hausses » veut dire
 *    « parmi les sociétés US de plus de 2 Md$ cotées au-dessus de 5 $ ». Le
 *    filtre est lu dans `filters` tel que servi, jamais recopié ici ; une clé
 *    inconnue s'affiche telle quelle plutôt que d'être tue ;
 *  - un plancher ABSENT se dit : mesuré le 2026-11-17, `most_actives` n'a pas
 *    de plancher de cours (GRAB à 3,18 $, NIO à 2,81 $), et
 *    `most_shorted_stocks` n'a pas de plancher de capitalisation
 *    (`no_market_cap_floor`, DKI à 69 518 $ en tête) ;
 *  - l'ordre est celui de Yahoo, jamais retrié ; le rang est la position servie ;
 *  - `matches_total` est le nombre de lignes qui passent le filtre, `quotes`
 *    celles affichées : les deux sont dits, et un total absent n'est pas un zéro ;
 *  - un écran vide n'est pas une panne, une panne n'est pas un écran vide ;
 *  - la capitalisation est en dollars PAR LE NOM DU CHAMP (`market_cap_usd`),
 *    le cours dans la devise servie par ligne ; rien n'est converti ni calculé ;
 *  - `0` est une mesure, `null` une absence : `??` partout, jamais `||`.
 */

import { formatCurrency, formatLargeNumber, formatNumber, formatPercent } from './format.js';

/** Les quatre écrans que le back accepte, dans l'ordre de sa liste. */
export const MOVER_SCREENS = [
  { key: 'day_gainers', label: 'Plus fortes hausses' },
  { key: 'day_losers', label: 'Plus fortes baisses' },
  { key: 'most_actives', label: 'Plus gros volumes' },
  { key: 'most_shorted_stocks', label: 'Plus vendus à découvert' },
];

const SCREEN_LABELS = Object.fromEntries(MOVER_SCREENS.map((s) => [s.key, s.label]));

const UNAVAILABLE_REASONS = {
  yahoo_screen_unreachable: 'Yahoo n’a pas répondu pour cet écran',
  service_not_configured: 'le service de lecture Yahoo n’est pas configuré sur le serveur',
};

const UNIVERSE_LABELS = {
  us_listings: 'cotations américaines seulement',
};

function isNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function amountUsd(v) {
  return isNumber(v) ? formatLargeNumber(v, '$') : String(v);
}

/**
 * Une clé de filtre servie → une phrase. Une clé inconnue garde son nom et sa
 * valeur brute : le back peut gagner un critère avant que ce fichier le traduise,
 * et un critère tu serait un classement dont on ignore le filtre.
 */
function filterLine(key, value) {
  switch (key) {
    case 'region':
      return value === 'us' ? 'cotations américaines seulement' : `région : ${value}`;
    case 'min_change_percent':
      return `variation du jour : plancher ${formatPercent(value, { alreadyPercent: true })}`;
    case 'max_change_percent':
      return `variation du jour : plafond ${formatPercent(value, { alreadyPercent: true })}`;
    case 'min_intraday_market_cap_usd':
      return `capitalisation : plancher ${amountUsd(value)}`;
    case 'min_intraday_price_usd':
      return `cours : plancher ${isNumber(value) ? formatCurrency(value, 'USD') : value}`;
    case 'min_day_volume':
      return `volume du jour : plancher ${isNumber(value) ? formatNumber(value, 0) : value}`;
    case 'min_average_volume_3m':
      return `volume moyen sur 3 mois : plancher ${isNumber(value) ? formatNumber(value, 0) : value}`;
    case 'no_market_cap_floor':
      return value === true ? 'aucun plancher de capitalisation' : null;
    default:
      return `${key} : ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`;
  }
}

/**
 * Le filtre servi, en phrases, dans l'ordre servi. `missingFloors` nomme les
 * planchers que les autres écrans portent et que celui-ci n'a pas.
 */
export function filtersView(filters) {
  if (!filters || typeof filters !== 'object') {
    return { served: false, lines: [], missingFloors: [] };
  }
  const lines = Object.entries(filters)
    .map(([k, v]) => filterLine(k, v))
    .filter((line) => line !== null);
  const missingFloors = [];
  if (!('min_intraday_price_usd' in filters)) missingFloors.push('price');
  if (filters.no_market_cap_floor === true) missingFloors.push('market_cap');
  return { served: true, lines, missingFloors };
}

function rowView(q, index) {
  return {
    rank: index + 1,
    symbol: typeof q.symbol === 'string' ? q.symbol : null,
    name: typeof q.name === 'string' ? q.name : null,
    exchange: typeof q.exchange === 'string' ? q.exchange : null,
    currency: typeof q.currency === 'string' ? q.currency : null,
    price: isNumber(q.price) ? q.price : null,
    changePercent: isNumber(q.change_percent) ? q.change_percent : null,
    volume: isNumber(q.volume) ? q.volume : null,
    averageVolume3m: isNumber(q.average_volume_3m) ? q.average_volume_3m : null,
    marketCapUsd: isNumber(q.market_cap_usd) ? q.market_cap_usd : null,
  };
}

/** Raison servie → phrase ; une raison inconnue garde son code. */
export function moversReasonLabel(reason) {
  if (typeof reason !== 'string' || reason === '') return null;
  return UNAVAILABLE_REASONS[reason] ?? reason;
}

export function screenLabel(key) {
  return SCREEN_LABELS[key] ?? null;
}

/**
 * La vue d'un écran. États : `pending`, `failed` (requête en erreur ou corps
 * illisible), `none` (200 sans données : Yahoo muet ou service absent),
 * `empty` (écran servi sans ligne), `ready`.
 */
export function moversView(body, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError || !body || typeof body !== 'object') return { state: 'failed' };
  if (body.data === null || body.data === undefined) {
    return {
      state: 'none',
      reason: moversReasonLabel(body.unavailable_reason),
      reasonCode: typeof body.unavailable_reason === 'string' ? body.unavailable_reason : null,
    };
  }
  const data = body.data;
  if (typeof data !== 'object' || !Array.isArray(data.quotes)) return { state: 'failed' };
  const rows = data.quotes.map(rowView);
  return {
    state: rows.length === 0 ? 'empty' : 'ready',
    screen: typeof data.screen === 'string' ? data.screen : null,
    screenLabel: screenLabel(data.screen),
    filters: filtersView(data.filters),
    matchesTotal: isNumber(data.matches_total) ? data.matches_total : null,
    shown: rows.length,
    rows,
    universe: UNIVERSE_LABELS[body.universe] ?? (typeof body.universe === 'string' ? body.universe : null),
    disclaimer: typeof body.disclaimer === 'string' ? body.disclaimer : null,
  };
}

/** « 25 lignes affichées sur 37 qui passent le filtre » ; total absent dit tel. */
export function countLine(view) {
  const shown = `${view.shown} ligne${view.shown > 1 ? 's' : ''} affichée${view.shown > 1 ? 's' : ''}`;
  if (view.matchesTotal === null) return `${shown} · nombre total de lignes qui passent le filtre non servi`;
  return `${shown} sur ${formatNumber(view.matchesTotal, 0)} qui passent le filtre`;
}

/**
 * L'écran choisi vit dans l'ADRESSE (`?classement=day_losers`, F2-b) : un lien
 * copié ou un rechargement rouvre le même classement. Paramètre absent ou
 * inconnu → le premier écran, sans phrase : une adresse mal tapée n'est pas une
 * panne, et aucun écran hors des quatre n'est jamais demandé au back (il
 * répondrait 422).
 */
export const SCREEN_PARAM = 'classement';
export const DEFAULT_SCREEN = MOVER_SCREENS[0].key;

export function screenFromParam(value) {
  return typeof value === 'string' && SCREEN_LABELS[value] ? value : DEFAULT_SCREEN;
}

/** L'adresse de l'onglet complet, sur un écran donné. */
export function moversPath(screen) {
  return `/marches/mouvements?${SCREEN_PARAM}=${encodeURIComponent(screenFromParam(screen))}`;
}

/**
 * La bande de l'Aperçu : hausses et baisses, cinq lignes chacune. Elle lit la
 * MÊME requête que l'onglet (25 lignes, même clé de cache) et n'en garde que les
 * cinq premières dans l'ordre servi : ouvrir ensuite l'onglet ne relit rien.
 * Couper n'est pas trier — le rang reste la position servie.
 */
export const STRIP_SCREENS = ['day_gainers', 'day_losers'];
export const STRIP_SIZE = 5;

export function stripView(view) {
  if (!view || view.state !== 'ready') return view;
  const rows = view.rows.slice(0, STRIP_SIZE);
  return { ...view, rows, shown: rows.length };
}
