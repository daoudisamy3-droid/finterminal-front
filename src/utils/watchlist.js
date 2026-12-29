/**
 * La watchlist — vue PURE du payload `/api/v1/portfolio/watchlist`.
 *
 * Aucun rendu ici, et c'est ce qui rend l'onglet vérifiable : le dépôt n'a pas
 * de lanceur de tests React (cf. `CLAUDE.md`), donc la logique sort du
 * composant et se contrôle par `scripts/check-watchlist.mjs` sur une fixture
 * RÉELLE. Même découpage que `cashCard.js`, `portfolioSeries.js` et `fees.js`.
 *
 * ## LE PIÈGE DE CET ÉCRAN : `null` ≠ 0, dans les deux sens
 *
 * Les deux existent réellement dans le payload de production, mesurés le
 * 2026-09-13 :
 *
 * | ligne | champ | valeur | ce que ça veut dire |
 * |---|---|---|---|
 * | `TTAN` | `position_in_52w_pct` | **`0.0`** | le titre clôture SUR son plus bas de 52 semaines — une MESURE |
 * | `BCTXL` | `change_1d_pct` | **`null`** | une seule séance, il n'y a pas de veille — une ABSENCE |
 *
 * Un `0.0` affiché « — » effacerait l'information la plus forte de la colonne.
 * Un `null` affiché « 0,00 % » inventerait un titre stable. D'où `available`,
 * qui teste `=== null` et jamais la vérité d'une valeur — `if (!value)` aurait
 * confondu les deux sur la ligne la plus intéressante de l'écran.
 *
 * ## Aucune devise n'est servie, donc aucune devise n'est affichée
 *
 * Le back ne rend PAS la devise de cotation : elle coûterait un appel `.info`
 * par titre, c'est-à-dire le panier de la PR 2. Il rend la place (`mic`,
 * `exchange`). On affiche donc la clôture en NOMBRE NU, avec sa place à côté —
 * jamais un `$` ou un `€` qu'on aurait devinés. Une clôture de 37,54 sur XETR
 * et une de 206,74 sur XNAS ne sont pas comparables, et l'écran ne prétend pas
 * le contraire.
 *
 * ## La clôture n'est pas un prix
 *
 * `last_close` sort d'une série cachée 24 h côté back. C'est une CLÔTURE, et
 * elle ne va jamais sans `last_close_date` — l'âge de la donnée est toujours
 * visible. Le back le dit dans sa `note`, qu'on affiche.
 */

import { formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';

/** Ce que le back sert quand il n'a aucune série pour un titre. */
export const REASON_NO_PRICE_SERIES = 'no_price_series';

/**
 * Une cellule servie : la valeur brute, son rendu, et SI elle existe.
 *
 * `available` teste `null`/`undefined` explicitement. C'est tout l'enjeu du
 * module : `0` est disponible, et une cellule disponible ne porte jamais `why`.
 */
function cell(value, display, why = null) {
  const available = value !== null && value !== undefined && !Number.isNaN(value);
  return {
    value: available ? value : null,
    display: available ? display : INDISPONIBLE,
    available,
    why: available ? null : why,
  };
}

/**
 * Ce qu'on écrit dans une cellule absente.
 *
 * Un tiret cadratin, comme partout ailleurs dans le dépôt (`DataTable` le pose
 * déjà par défaut) — mais il ne voyage jamais seul : `why` porte la raison, que
 * le composant met en infobulle et en pied de ligne. Un tiret sans explication
 * se lit « zéro » ou « bug » selon l'humeur du lecteur.
 */
export const INDISPONIBLE = '—';

/** Le mot que la consigne impose, pour les infobulles et le pied de ligne. */
export const INDISPONIBLE_LABEL = 'indisponible';

/**
 * Pourquoi une fenêtre trop courte prive une colonne, en français.
 *
 * Le back sert `coverage` : l'amplitude réelle et le seuil appliqué. On ne
 * redéduit rien, on met en phrase ce qu'il a mesuré — 148 jours contre 350
 * requis, c'est une raison, pas un incident.
 */
export function coverageWhy(coverage, { forOneYear = true } = {}) {
  if (!coverage) return null;
  const { span_days: span, sessions, min_span_days_for_one_year: required } = coverage;
  if (sessions === 0) return `${INDISPONIBLE_LABEL} : aucune séance servie`;
  if (sessions === 1) {
    return `${INDISPONIBLE_LABEL} : une seule séance, il n’y a pas de veille`;
  }
  if (forOneYear && span !== null && span !== undefined) {
    return (
      `${INDISPONIBLE_LABEL} : fenêtre de ${formatNumber(span, 0)} jours, ` +
      `${formatNumber(required, 0)} requis pour couvrir un an`
    );
  }
  return `${INDISPONIBLE_LABEL} : la fenêtre ne remonte pas jusque-là`;
}

/**
 * Une ligne du tableau, prête à afficher.
 *
 * Les SIX colonnes gratuites du back, sous leurs noms exacts, plus l'identité
 * qui vient de la jointure avec l'univers.
 */
export function watchlistRow(item) {
  const coverage = item.coverage ?? null;
  const silent = item.unavailable_reason === REASON_NO_PRICE_SERIES;
  const silentWhy = silent
    ? `${INDISPONIBLE_LABEL} : la source ne sert aucune série pour ce titre`
    : null;

  const shortWindowWhy = silentWhy ?? coverageWhy(coverage);
  const noPreviousWhy = silentWhy ?? coverageWhy(coverage, { forOneYear: false });

  return {
    symbol: item.symbol,
    company: item.company ?? null,
    mic: item.mic ?? null,
    inUniverse: item.in_universe === true,
    addedAt: item.added_at ?? null,
    notes: item.notes ?? null,

    // Le SECTEUR, servi par ligne depuis la forme v2 — et jamais agrégé par le
    // back, exprès (cf. `sector.js`). `null` est un titre NON CLASSÉ, pas un
    // titre inconnu : `6525.T` est `in_universe: true` et personne ne l'a
    // classé. Il ne devient donc ni une cellule vide, ni un « — » qu'on
    // confondrait avec une donnée indisponible — les deux mentiraient sur un
    // champ dont la valeur n'est pas manquante, c'est le CLASSEMENT qui manque.
    sector: item.sector ?? null,

    // La raison servie par le back, telle quelle — traduite par `labels.js`.
    unavailableReason: item.unavailable_reason ?? null,
    coverage,

    // 1. La clôture, et sa date. Les deux ne se séparent jamais.
    lastClose: cell(
      item.last_close,
      formatNumber(item.last_close, 2),
      silentWhy ?? `${INDISPONIBLE_LABEL} : aucune clôture servie`
    ),
    lastCloseDate: item.last_close_date
      ? formatDateShort(item.last_close_date)
      : null,

    // 2. Variation du jour. `null` sur une séance unique — JAMAIS 0.
    change1d: cell(
      item.change_1d_pct,
      formatPercent(item.change_1d_pct, { alreadyPercent: true }),
      item.coverage?.sessions === 1
        ? `${INDISPONIBLE_LABEL} : une seule séance, il n’y a pas de veille`
        : noPreviousWhy
    ),

    // 3. Variation sur un mois.
    change1mo: cell(
      item.change_1mo_pct,
      formatPercent(item.change_1mo_pct, { alreadyPercent: true }),
      noPreviousWhy
    ),

    // 4. Variation sur un an — `null` dès que la fenêtre ne couvre pas l'année.
    change1y: cell(
      item.change_1y_pct,
      formatPercent(item.change_1y_pct, { alreadyPercent: true }),
      shortWindowWhy
    ),

    // 5. La bande de 52 semaines, servie d'un bloc : un plus-haut sans son
    //    plus-bas ne se lit pas.
    band52w: band(item, shortWindowWhy),

    // 6. La position dans la bande. C'est ICI que vit le zéro mesuré de TTAN.
    position52w: cell(
      item.position_in_52w_pct,
      formatPercent(item.position_in_52w_pct, {
        alreadyPercent: true,
        withSign: false,
      }),
      shortWindowWhy
    ),
  };
}

function band(item, why) {
  const low = item.low_52w;
  const high = item.high_52w;
  const available =
    low !== null && low !== undefined && high !== null && high !== undefined;
  return {
    value: available ? { low, high } : null,
    display: available
      ? `${formatNumber(low, 2)} – ${formatNumber(high, 2)}`
      : INDISPONIBLE,
    available,
    why: available ? null : why,
  };
}

/** Les colonnes, dans l'ordre. `sortKey` absent = colonne non triable. */
export const WATCHLIST_COLUMNS = [
  { key: 'symbol', label: 'Titre', align: 'left' },
  // Le secteur suit l'IDENTITÉ et précède les nombres : il dit quelle ligne est
  // dans quelle part du graphe de composition, ce qui est une question
  // d'identité, pas une mesure. Non triable — c'est le décompte au-dessus qui
  // regroupe, et `sortRows` compare des nombres.
  { key: 'sector', label: 'Secteur', align: 'left' },
  // Non triable (F171-5, Z3-7) : les clôtures sont dans la devise de chaque
  // cotation (6525.T en yens, un titre US en dollars), et `/watchlist` n'en
  // sert aucune. Trier 2 000 ¥ au-dessus de 150 $ classerait des devises, pas
  // des cours ; la Synthèse refuse le même tri sur ses colonnes natives.
  { key: 'lastClose', label: 'Clôture', align: 'right' },
  { key: 'change1d', label: 'Jour', align: 'right', sortKey: 'change1d' },
  { key: 'change1mo', label: '1 mois', align: 'right', sortKey: 'change1mo' },
  { key: 'change1y', label: '1 an', align: 'right', sortKey: 'change1y' },
  { key: 'band52w', label: 'Bande 52 sem.', align: 'right' },
  {
    key: 'position52w',
    label: 'Position 52 sem.',
    align: 'right',
    sortKey: 'position52w',
  },
];

/**
 * Tri, `null` TOUJOURS en dernier, dans les DEUX sens.
 *
 * Même règle que le screener du back (`nullslast` sur les deux directions) :
 * une valeur absente n'est ni la plus petite ni la plus grande, elle n'est pas
 * comparable. La mettre en haut d'un tri décroissant ferait passer une ligne
 * sans donnée devant celle qui a le plus progressé.
 *
 * Départage par symbole, sans quoi deux valeurs égales — deux `0.0`, deux
 * lignes muettes — changeraient d'ordre d'un rendu à l'autre.
 */
export function sortRows(rows, sortKey, direction = 'desc') {
  if (!sortKey) return [...rows];
  const factor = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const left = a[sortKey];
    const right = b[sortKey];
    const leftValue = left?.available ? sortableValue(left.value) : null;
    const rightValue = right?.available ? sortableValue(right.value) : null;

    if (leftValue === null && rightValue === null) {
      return a.symbol.localeCompare(b.symbol);
    }
    if (leftValue === null) return 1;
    if (rightValue === null) return -1;
    if (leftValue === rightValue) return a.symbol.localeCompare(b.symbol);
    return (leftValue - rightValue) * factor;
  });
}

/** La bande est un objet ; on trie sur son plus-haut. Le reste est un nombre. */
function sortableValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return value.high ?? null;
  return value;
}

/**
 * La vue complète : lignes, compteurs, troncature, et ce que le back dit de
 * ses propres chiffres.
 *
 * **`count` et `total` sont servis tous les deux, et c'est la seule façon de
 * voir une troncature.** Le back plafonne à `max_symbols` ; sans cette
 * comparaison, un favori disparaîtrait de l'écran sans que rien ne l'explique —
 * exactement ce qu'on refuse à une ligne muette.
 */
export function watchlistView(payload) {
  if (!payload) {
    return {
      rows: [],
      count: 0,
      total: 0,
      isEmpty: true,
      truncated: false,
      hiddenCount: 0,
      maxSymbols: null,
      priceSeries: null,
      yearRangeBasis: null,
      yearRangeBasisReason: null,
      sectorClassification: null,
      note: null,
      lastCloseDate: null,
    };
  }

  const items = Array.isArray(payload.items) ? payload.items : [];
  const rows = items.map(watchlistRow);
  const count = payload.count ?? rows.length;
  const total = payload.total ?? count;
  const hiddenCount = Math.max(0, total - count);

  return {
    rows,
    count,
    total,
    isEmpty: total === 0,
    truncated: hiddenCount > 0,
    hiddenCount,
    maxSymbols: payload.max_symbols ?? null,
    priceSeries: payload.price_series ?? null,
    // Base de la bande et de la position sur 52 semaines (back D133).
    yearRangeBasis: payload.high_low_52w_basis ?? null,
    yearRangeBasisReason: payload.high_low_52w_basis_unavailable_reason ?? null,
    // Le bloc qui DATE la classification. Il ne porte aucun compte — le back
    // n'agrège rien ici — juste la taxonomie, la source et l'âge de
    // l'instantané, les trois choses qu'une ligne ne peut pas dire seule.
    sectorClassification: payload.sector_classification ?? null,
    note: payload.note ?? null,
    // La clôture la plus récente de l'écran : c'est elle qui date la page.
    lastCloseDate: mostRecentCloseDate(items),
  };
}

function mostRecentCloseDate(items) {
  const dates = items
    .map((item) => item.last_close_date)
    .filter((value) => typeof value === 'string' && value.length > 0)
    .sort();
  const latest = dates[dates.length - 1];
  return latest ? formatDateShort(latest) : null;
}

/**
 * La phrase de troncature. Rendue ICI pour être vérifiable hors rendu.
 *
 * Le singulier n'est pas de la coquetterie : « 1 favoris masqués » est le genre
 * de détail qui fait douter du reste de la page.
 */
export function truncationNotice(view) {
  if (!view.truncated) return null;
  const n = view.hiddenCount;
  return n === 1
    ? `Liste tronquée : 1 favori n’est pas affiché (plafond de ${view.maxSymbols}).`
    : `Liste tronquée : ${formatNumber(n, 0)} favoris ne sont pas affichés (plafond de ${view.maxSymbols}).`;
}
