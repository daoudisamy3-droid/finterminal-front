/**
 * La courbe comparative de la watchlist — vue PURE.
 *
 * Entrée : `GET /api/v1/portfolio/watchlist/chart`, servi en forme DENSE — les
 * dates une fois, puis un tableau aligné par série. Recharts, lui, veut une
 * ligne par date. Tout ce module fait la bascule entre les deux, et rien
 * d'autre : aucun calcul, aucun rebasage, aucune interpolation.
 *
 * Le dépôt n'a pas de lanceur de tests React, donc la logique sort du
 * composant et se vérifie par `scripts/check-watchlist-chart.mjs` sur le
 * payload RÉEL — même découpage que `portfolioSeries.js`, `watchlist.js` et
 * `cashCard.js`.
 *
 * ## LE PIÈGE DE RECHARTS : un point dans un `dataKey` est un CHEMIN
 *
 * `dataKey="AIXA.DE"` ne lit pas la clé `"AIXA.DE"` : recharts la comprend
 * comme `row.AIXA.DE`, c'est-à-dire la propriété `DE` d'un objet `AIXA` qui
 * n'existe pas. La courbe serait vide, sans erreur, sans rien dans la console.
 *
 * Or **87 222 des 112 671 lignes de l'univers portent un point**, et l'indice
 * s'appelle `^GSPC`. Chaque série reçoit donc une clé SÛRE (`s0`, `s1`…) et
 * garde son symbole dans ses métadonnées. Le symbole sert à l'affichage, la
 * clé sûre au tracé, et les deux ne se mélangent jamais.
 *
 * ## `null` ≠ 0, et c'est le piège de cet écran
 *
 * Un `null` dans une série est une ABSENCE : la place ne cotait pas ce
 * jour-là, ou la série n'avait pas encore commencé. Il ne doit ni descendre à
 * zéro, ni raccrocher la ligne à l'axe.
 *
 * Deux choses le garantissent, et il faut les deux :
 *
 * 1. on recopie `null` tel quel — jamais `?? 0`, jamais `|| 0` ;
 * 2. `connectNulls` reste à son défaut `false` côté composant, ce qui BRISE la
 *    ligne au lieu de tirer une droite par-dessus le trou.
 *
 * Le cas est réel et mesuré : sur le payload de production, `EOG`, `TTAN` et
 * `^GSPC` ont **un `null` au premier point** — le 2025-09-11 est une séance
 * XETRA où `AIXA.DE` cote et où New York est fermé. Le calendrier UNION la
 * garde, et c'est tout l'intérêt.
 *
 * ## Aucune unité monétaire
 *
 * L'axe est en **base 100**. Le payload dit `fx_converted: false` et
 * `rebase_scope: "native_currency"` : les courbes comparent des rendements
 * LOCAUX. Écrire « € » ou « $ » sur cet axe serait mentir sur l'unité — il n'y
 * a pas d'argent sur ce graphe.
 */

import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';

/** Le back ne sert qu'une raison sur ce chemin, plus celle d'une base absente. */
export const CHART_UNAVAILABLE_REASONS = {
  no_price_series: 'aucune série de prix n’est servie pour ce titre.',
  no_usable_base: 'aucune séance utilisable pour poser la base 100.',
};

export function chartReasonLabel(reason) {
  if (!reason) return null;
  return CHART_UNAVAILABLE_REASONS[reason] ?? null;
}

/**
 * Palette des séries. Hex et non classes Tailwind : les libs de graphique
 * veulent des couleurs, c'est l'exception documentée dans `CLAUDE.md`.
 *
 * Dix teintes pour dix titres — le plafond du back. Elles sont ordonnées pour
 * que deux courbes voisines dans la légende ne se ressemblent pas.
 */
export const SERIES_COLORS = [
  '#2D7FF9', // info
  '#00D395', // positive
  '#FF3B5C', // negative
  '#8B5CF6', // premium
  '#FA8000', // sunset
  '#FFB800', // warning
  '#00B8D9', // cyan
  '#F062C0', // magenta
  '#7BC62D', // lime
  '#C2410C', // rust
];

/**
 * La référence a sa propre teinte, sourde, et un trait discontinu.
 *
 * **Elle est choisie sur `kind === "index"`, jamais sur le symbole.** Le back
 * sert le type précisément pour ça ; écrire `symbol === '^GSPC'` ici ferait
 * une seconde vérité, et le jour où la référence changerait le graphe
 * traiterait l'indice comme un titre ordinaire.
 */
export const INDEX_COLOR = '#8B95A7';

/**
 * La teinte d'un point reporté — la même que `PortfolioValueChart` : le jeton
 * d'avertissement du THÈME (clé de `useThemeColors`), donc `#FFB800` en
 * sombre et `#AB6400` en clair (F3-b). Axes et grille suivent le thème aussi :
 * ils ne vivent plus ici.
 */
export const CARRIED_TOKEN = 'warning';

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

/**
 * Une clé de tracé SÛRE. Voir le piège des points en tête de module.
 *
 * Volontairement opaque : un lecteur qui la voit dans le DOM ne doit pas
 * croire qu'elle porte un sens. Le symbole vit dans les métadonnées.
 */
export function safeKey(index) {
  return `s${index}`;
}

/**
 * Les métadonnées d'une série : de quoi dessiner ET de quoi légender.
 *
 * `carriedDates` devient un `Set` : le composant teste l'appartenance une fois
 * par point et par série — 258 × 11 fois sur le payload réel — et une
 * recherche linéaire dans un tableau y serait payée à chaque test.
 *
 * **Les dates reportées sont LUES, jamais recalculées.** Le back sait quelles
 * séances il a reportées ; les redériver côté écran ferait deux vérités, et
 * celle du front serait fausse dès que la borne de report changerait.
 */
export function seriesMeta(entry, index) {
  return {
    key: safeKey(index),
    symbol: entry.symbol,
    kind: entry.kind,
    isIndex: entry.kind === 'index',
    color: entry.kind === 'index' ? INDEX_COLOR : SERIES_COLORS[index % SERIES_COLORS.length],
    baseDate: entry.base_date ?? null,
    baseDateLabel: entry.base_date ? formatDateShort(entry.base_date) : null,
    partial: entry.partial === true,
    sessions: entry.sessions ?? 0,
    carriedCount: entry.carried_forward_points ?? 0,
    carriedDates: new Set(entry.carried_forward_dates ?? []),
    unavailableReason: entry.unavailable_reason ?? null,
    // Une série sans aucune valeur n'a rien à tracer : la légende la montre,
    // le graphe n'en dessine pas la ligne.
    hasValues: (entry.values ?? []).some((v) => !isMissing(v)),
  };
}

/**
 * Les lignes que recharts consomme : une par date, une colonne par série.
 *
 * `null` est recopié TEL QUEL. C'est la moitié de la garantie ; l'autre est
 * `connectNulls={false}` côté composant.
 */
export function toRows(dates, series, metas) {
  return dates.map((date, position) => {
    const row = { date };
    series.forEach((entry, index) => {
      const value = (entry.values ?? [])[position];
      row[metas[index].key] = isMissing(value) ? null : value;
      // Le drapeau de report, par série et par date, posé ici plutôt que
      // recalculé à chaque rendu du point.
      row[`${metas[index].key}__carried`] = metas[index].carriedDates.has(date);
    });
    return row;
  });
}

/**
 * La phrase de troncature. Le plafond du back est de 10 séries.
 *
 * Le singulier est traité : « 1 favoris masqués » est le genre de détail qui
 * fait douter du reste de l'écran.
 */
export function truncationNotice(view) {
  if (!view || !view.truncated) return null;
  const n = view.hiddenCount;
  return n === 1
    ? `1 favori n’est pas tracé : le graphe est plafonné à ${view.maxSeries} courbes.`
    : `${formatNumber(n, 0)} favoris ne sont pas tracés : le graphe est plafonné à ${view.maxSeries} courbes.`;
}

/**
 * La ligne discrète sous le graphe.
 *
 * Elle porte les trois choses qu'un lecteur ne peut pas deviner : l'unité
 * (base 100, pas de l'argent), l'absence de conversion de change, et
 * l'absence de la courbe du portefeuille avec sa raison en une ligne.
 */
export function footnote(view) {
  if (!view || view.state !== 'ready') return null;
  return (
    `Base ${formatNumber(view.baseValue, 0)} à la première séance de chaque ` +
    'courbe, en devise locale — aucune conversion de change. Les variations ' +
    'sont des rendements de prix, hors dividendes. La courbe du portefeuille ' +
    'n’est pas ici : une courbe de valeur monte quand on verse, et la ' +
    'comparaison flux pour flux vit dans le graphe du portefeuille.'
  );
}

/**
 * La vue complète.
 *
 * `state` porte le cycle : `pending`, `ready`, `failed`, `empty`. **Aucun de
 * ces états ne doit toucher au tableau en dessous** — c'est la promesse de
 * cette PR, et elle tient parce que le graphe a son propre hook.
 */
export function chartView(payload, { isLoading = false, isError = false } = {}) {
  const blank = {
    state: 'pending',
    rows: [],
    metas: [],
    dates: [],
    count: 0,
    total: 0,
    truncated: false,
    hiddenCount: 0,
    maxSeries: null,
    baseValue: null,
    from: null,
    to: null,
    sessions: 0,
    note: null,
  };

  if (isError) return { ...blank, state: 'failed' };
  if (isLoading || !payload) return blank;

  const series = Array.isArray(payload.series) ? payload.series : [];
  const dates = Array.isArray(payload.dates) ? payload.dates : [];
  const metas = series.map(seriesMeta);
  const count = payload.count ?? 0;
  const total = payload.total ?? count;
  const hiddenCount = Math.max(0, total - count);

  return {
    // `empty` n'est PAS `failed` : une watchlist sans titre est l'état du
    // premier jour. Le back sert quand même l'indice, mais un graphe à une
    // seule courbe ne compare rien — l'écran le dit plutôt que de le tracer.
    state: count === 0 ? 'empty' : 'ready',
    rows: toRows(dates, series, metas),
    metas,
    dates,
    count,
    total,
    truncated: hiddenCount > 0,
    hiddenCount,
    maxSeries: payload.max_series ?? null,
    baseValue: payload.base_value ?? 100,
    fxConverted: payload.fx_converted === true,
    rebaseScope: payload.rebase_scope ?? null,
    valueDecimals: payload.value_decimals ?? 3,
    from: payload.from ?? null,
    to: payload.to ?? null,
    sessions: payload.sessions ?? dates.length,
    note: payload.note ?? null,
  };
}

/**
 * La valeur affichée dans l'infobulle. Deux décimales, pas trois.
 *
 * Le back en sert trois parce qu'un payload doit pouvoir être recalculé ; un
 * œil qui survole une courbe n'en lit pas trois. Ce n'est pas une troncature
 * de mesure — la valeur servie reste dans le payload — c'est un choix
 * d'affichage, et il est le même que partout ailleurs dans le dépôt.
 */
export function formatBase100(value) {
  if (isMissing(value)) return '—';
  return formatNumber(value, 2);
}
