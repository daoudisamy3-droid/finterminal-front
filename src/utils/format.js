export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * LES QUATRE DEVISES QUI ONT UN SYMBOLE, ET RIEN D'AUTRE.
 *
 * Table unique du dépôt. Elle vivait en DOUBLE — une copie dans les branches
 * de `formatCurrency`, une autre dans `KNOWN_BY_FORMAT_CURRENCY` /
 * `LARGE_SYMBOLS` d'`analysts.js`, plus quatorze ternaires recopiés dans les
 * composants. Les copies avaient déjà divergé : les ternaires rendaient « $ »
 * pour le yen là où `formatCurrency` rendait « ¥ », donc le prix et la
 * capitalisation d'un même en-tête pouvaient nommer deux devises différentes.
 *
 * Ajouter une devise ici la sert partout, d'un coup.
 */
const CURRENCY_SYMBOLS = { USD: '$', EUR: '€', GBP: '£', JPY: '¥' };

/**
 * Les devises dont le SYMBOLE se pose après le montant, à la française.
 *
 * Un CODE ISO se pose toujours après, lui — « 7 622,90 GBp » se lit comme une
 * unité, « GBp 7 622,90 » comme une étiquette collée devant un nombre. C'est
 * la convention que portait déjà `formatAmount` de l'onglet Analystes, et
 * `check:analysts` la vérifie au caractère près sur RIO.L.
 */
const SUFFIXED_CURRENCIES = new Set(['EUR']);

/**
 * LE SYMBOLE D'UNE DEVISE, OU SON CODE, OU RIEN — JAMAIS UN DOLLAR PAR DÉFAUT.
 *
 * Trois sorties, et c'est la règle explicite du dépôt :
 *
 * 1. devise connue → son symbole ;
 * 2. devise SERVIE mais sans symbole (`GBp`, `CHF`, `CAD`, `USX`…) → son CODE,
 *    écrit tel quel. `GBp` n'est PAS `GBP` : c'est le penny sterling, donc
 *    7 300 GBp = 73,00 GBP. On n'en convertit rien et on affiche l'unité
 *    servie ; « 7 300,00 GBp » se lit, là où un « p » isolé se confondrait avec
 *    une unité et où « £ 7 300,00 » serait faux d'un facteur cent ;
 * 3. devise ABSENTE → chaîne vide. Pas de symbole, et surtout pas « $ ».
 *
 * Utilisé aussi pour `formatLargeNumber`, qui prend un SYMBOLE et non un code.
 */
export function currencySymbol(currency) {
  if (!currency) return '';
  return CURRENCY_SYMBOLS[currency] ?? currency;
}

/**
 * LES DEVISES DE COTATION EN SOUS-UNITÉ. Même liste que
 * `MINOR_UNIT_CURRENCIES` du back (`app/services/total_return.py`), et pour une
 * raison voisine : un facteur cent qui ne se voit pas.
 */
export const MINOR_UNIT_CURRENCIES = new Set(['GBp', 'GBX', 'ZAc', 'ILA']);

/**
 * L'UNITÉ D'UN AGRÉGAT SERVI À CÔTÉ D'UNE COTATION EN SOUS-UNITÉ EST INCONNUE.
 *
 * Mesuré le 2026-09-17 sur RIO.L : le prix vaut **7 327 GBp** (pence) et la
 * capitalisation **119 163 355 136**. Lue en pence, cette capitalisation
 * implique 16,3 M d'actions ; lue en livres, 1,63 Md — et c'est le vrai nombre
 * d'actions de Rio Tinto. La capitalisation est donc servie dans l'unité
 * MAJEURE quand le prix l'est dans la sous-unité : les deux champs du MÊME
 * payload n'ont pas la même unité.
 *
 * Rien dans le payload ne le dit, et nous n'avons mesuré que RIO.L. On ne peut
 * donc ni étiqueter « GBp » (faux d'un facteur cent) ni étiqueter « GBP »
 * (juste ici, supposé ailleurs). L'agrégat sort donc SANS unité sur ces
 * lignes — ce qui est exactement ce que l'on sait.
 *
 * Avant ce correctif l'étiquette était « $ », donc fausse de deux façons. À
 * rouvrir quand le back servira l'unité de la capitalisation ; c'est un point
 * ouvert, pas une limite définitive.
 */
export function aggregateSymbol(quoteCurrency) {
  if (quoteCurrency && MINOR_UNIT_CURRENCIES.has(quoteCurrency)) return '';
  return currencySymbol(quoteCurrency);
}

/**
 * UN MONTANT DANS SA DEVISE. UNE DEVISE INCONNUE OU ABSENTE NE DEVIENT JAMAIS
 * UN DOLLAR.
 *
 * Le défaut corrigé : la fonction retombait sur `$ ` pour toute devise qui
 * n'était pas exactement `EUR`, `GBP` ou `JPY` — donc pour `GBp`, `CHF`, `CAD`,
 * `USX`, et aussi pour `null`. Mesuré sur RIO.L, qui cote en **GBp** : l'en-tête
 * affichait « $ 7 327,00 » pour un prix en pence. Deux erreurs empilées, un
 * mauvais symbole ET un facteur cent, sur le chiffre le plus lu de la page.
 *
 * Et la valeur par défaut du paramètre était l'autre moitié du problème : à
 * `'USD'`, un appel SANS devise annonçait le dollar. Elle vaut maintenant
 * `null`, ici comme sur les vingt-deux composants qui portaient le même défaut
 * en `prop`. Une devise absente sort donc un montant NU : un nombre sans
 * symbole se lit comme un nombre dont on ne connaît pas la devise, ce qui est
 * vrai ; un nombre précédé de « $ » affirme quelque chose de faux.
 *
 * Ce que ce correctif NE change pas, délibérément : les quatre devises à
 * symbole gardent leur rendu exact, préfixe et suffixe compris. C'est ce qui
 * laisse les écrans en euros du portefeuille et du tableau de bord (34 appels
 * avec `'EUR'` littéral) rigoureusement identiques, et ce que
 * `check:cash` (« 130,00 € · $ 0,01 ») et `check:watchlist-metrics`
 * (« $ 147,36 », « 37,54 € ») vérifient au caractère près.
 */
export function formatCurrency(value, currency = null, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  // Le yen ne s'écrit pas avec des décimales : sa sous-unité n'a plus cours.
  const num = currency === 'JPY' ? formatNumber(value, 0) : formatNumber(value, decimals);
  const symbol = currencySymbol(currency);
  if (!symbol) return num;
  // Un code ISO relayé tel quel (`GBp`, `CHF`) se pose APRÈS le montant ; seuls
  // les quatre symboles connus gardent leur placement historique.
  const isCode = symbol === currency && !(currency in CURRENCY_SYMBOLS);
  return isCode || SUFFIXED_CURRENCIES.has(currency) ? `${num} ${symbol}` : `${symbol} ${num}`;
}

/**
 * Écart en devise, signé : le signe se pose AVANT le symbole (`+$ 3,33`,
 * `-$ 4,82`), jamais entre le symbole et le montant. `formatCurrency` seul
 * collait le signe d'un négatif au nombre (`$ -4,82`) pendant que le `+` posé
 * par l'appelant précédait le symbole : deux conventions dans une colonne (F58).
 * Une devise suffixée (`GBp`, `CHF`) garde le signe devant le nombre. Un écart
 * qui s'arrondit à zéro n'a pas de signe.
 */
export function formatSignedCurrency(value, currency = null, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const places = currency === 'JPY' ? 0 : decimals;
  const rounded = Math.round(Math.abs(value) * 10 ** places);
  const sign = rounded === 0 ? '' : value > 0 ? '+' : '-';
  return `${sign}${formatCurrency(Math.abs(value), currency, decimals)}`;
}

/**
 * Grand montant abrégé. Le second paramètre est un SYMBOLE, pas un code ISO —
 * ne pas confondre les deux signatures ; passer un code par
 * `currencySymbol(code)`.
 *
 * Le défaut de `'$'` a été retiré pour la même raison que celui de
 * `formatCurrency` : une capitalisation sans devise n'est pas une
 * capitalisation en dollars. Un symbole vide rend le montant nu, sans espace
 * en fin de chaîne.
 */
export function formatLargeNumber(value, currency = '') {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const abs = Math.abs(value);
  const suffixed = (num, scale) => `${num}${scale ? ` ${scale}` : ''}${currency ? ` ${currency}` : ''}`;
  if (abs >= 1e12) return suffixed(formatNumber(value / 1e12, 2), 'Bn');
  if (abs >= 1e9) return suffixed(formatNumber(value / 1e9, 2), 'Md');
  if (abs >= 1e6) return suffixed(formatNumber(value / 1e6, 2), 'M');
  if (abs >= 1e3) return suffixed(formatNumber(value / 1e3, 1), 'K');
  return suffixed(formatNumber(value, 2), '');
}

/**
 * Un pourcentage. Le signe suit la valeur ARRONDIE, comme `formatSignedCurrency` :
 * une révision de 8,82861 à 8,82902 (+0,0046 %) s'écrivait « +0,00 % », un
 * signe posé sur un zéro affiché (Z1-15, audit du 25/12). Un infini n'est pas
 * un pourcentage : « — », plus « +∞ % ».
 */
export function formatPercent(value, { alreadyPercent = false, decimals = 2, withSign = true } = {}) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const v = alreadyPercent ? value : value * 100;
  if (Math.round(Math.abs(v) * 10 ** decimals) === 0) return `${formatNumber(0, decimals)} %`;
  const sign = withSign && v > 0 ? '+' : '';
  return `${sign}${formatNumber(v, decimals)} %`;
}

export function isInternationalTicker(symbol) {
  return symbol.includes('.');
}
