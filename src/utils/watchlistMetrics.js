/**
 * Les trois colonnes PAYANTES de la watchlist — vue PURE.
 *
 * Entrée : `GET /api/v1/portfolio/watchlist/metrics`, servi séparément des six
 * colonnes gratuites **à dessein**. Le back a chiffré les deux formes et
 * retenu l'endpoint séparé pour que « le tableau n'attend jamais ces
 * colonnes » soit un fait et non une règle (`docs/watchlist-paid-columns.md`).
 * Le front tient la même promesse du même côté : deux hooks, deux requêtes,
 * et une fusion qui n'a pas le droit de toucher aux lignes existantes.
 *
 * Aucun rendu ici. Le dépôt n'a pas de lanceur de tests React, donc la logique
 * sort du composant et se vérifie par `scripts/check-watchlist-metrics.mjs`
 * sur le payload RÉEL — même découpage que `watchlist.js` et `cashCard.js`.
 *
 * ## LES TROIS PIÈGES DE CET ÉCRAN
 *
 * **1. Le rendement est DÉJÀ en pourcentage.** Le back sert `2.77` pour EOG,
 * pas `0.0277`. Le multiplier par 100 « pour convertir » afficherait 277 % —
 * le piège a déjà été attrapé côté back, et le nom du champ porte `_pct` pour
 * cette raison. D'où `alreadyPercent: true` partout ici.
 *
 * **2. Plusieurs raisons de `null`, et elles ne disent pas la même chose.**
 * (Les quatre premières ci-dessous ; F171-5 a ajouté les devises mêlées et les
 * trois échecs du GARCH.)
 * `non_positive_earnings` : PER d'une société en perte. `not_published` : la
 * source a répondu sans le champ. `insufficient_history` : le GARCH n'a pas ses
 * 1 000 séances. `source_unavailable` : la source est muette. Seule cette
 * dernière vaudrait une nouvelle tentative, et les afficher pareil ferait croire
 * à une panne là où il y a un fait.
 *
 * **3. `null` ≠ 0, encore.** Une volatilité de `0.0` serait un titre qui n'a
 * pas bougé d'un centime en cinq ans — absurde mais MESURABLE ; `null` est une
 * absence. `available` teste `=== null`, jamais la vérité d'une valeur.
 *
 * ## La devise répare la limite de la PR #50
 *
 * Le tableau affichait ses clôtures en nombres nus faute de devise servie.
 * Celle-ci arrive ici, dans le même blob que le PER. `applyCurrency` la pose
 * sur la clôture **quand elle est connue, et seulement alors** : une devise
 * absente laisse le nombre nu plutôt que d'inventer un `$`, qui est le défaut
 * silencieux de `formatCurrency`.
 */

import { formatCurrency, formatNumber, formatPercent } from './format.js';
import { INDISPONIBLE, INDISPONIBLE_LABEL } from './watchlist.js';
import { marketStateText } from './marketState.js';

/** Le vocabulaire fermé du back, `app/services/watchlist_metrics.py`. */
export const REASON_NOT_PUBLISHED = 'not_published';
export const REASON_INSUFFICIENT_HISTORY = 'insufficient_history';
export const REASON_SOURCE_UNAVAILABLE = 'source_unavailable';
/** PER seul (back `#874`) : le BPA servi est nul ou négatif. */
export const REASON_NON_POSITIVE_EARNINGS = 'non_positive_earnings';
/** PER et rendement (back D264) : devise du cours ≠ devise des comptes. */
export const REASON_MIXED_CURRENCY = 'quote_and_financial_currency_differ';
/** Volatilité : les trois échecs de l'ajustement GARCH. */
export const REASON_FIT_NOT_CONVERGED = 'fit_not_converged';
export const REASON_DEGENERATE_FIT = 'degenerate_fit';
export const REASON_FIT_FAILED = 'fit_failed';

/**
 * Quatre raisons, quatre phrases. Elles doivent RESTER distinctes.
 *
 * Les fondre en « indisponible » ferait disparaître la seule information qui
 * change ce qu'un lecteur peut espérer : `source_unavailable` se retentera
 * demain, les autres non — pas avant un changement de l'émetteur, ou avant des
 * années de cotation.
 */
export const METRIC_UNAVAILABLE_REASONS = {
  [REASON_NOT_PUBLISHED]: 'la source ne publie pas cette valeur',
  [REASON_INSUFFICIENT_HISTORY]: 'historique trop court pour l’estimer',
  [REASON_SOURCE_UNAVAILABLE]: 'la source n’a pas répondu',
  [REASON_NON_POSITIVE_EARNINGS]:
    'société sans bénéfice (bénéfice par action nul ou négatif)',
  // F171-5 (Z2-11). PER et rendement retirés par le back (D264) : la source
  // mêle la devise du cours et celle des comptes. Mesuré le 2026-12-29 sur la
  // vraie route : le PER de NVO (cours USD, comptes DKK) sort ainsi.
  [REASON_MIXED_CURRENCY]:
    'non calculé : le cours et les comptes sont dans deux devises différentes',
  // Volatilité : le `degraded_reason` de `fit_garch` (`app/services/risk.py`),
  // relayé tel quel par le back.
  [REASON_FIT_NOT_CONVERGED]: 'le modèle GARCH n’a pas convergé',
  [REASON_DEGENERATE_FIT]:
    'ajustement GARCH dégénéré (paramètres hors des bornes admissibles)',
  [REASON_FIT_FAILED]: 'l’ajustement GARCH n’a pas abouti',
};

export function metricReasonLabel(reason) {
  if (!reason) return null;
  return METRIC_UNAVAILABLE_REASONS[reason] ?? null;
}

/**
 * La raison d'une case vide, pour l'infobulle. Un code servi mais absent de la
 * table n'est PAS une raison non servie (F171-5, Z2-11) : il est dit servi, sans
 * que l'identifiant machine atteigne l'écran.
 */
export function metricWhy(reason) {
  if (!reason) return 'raison non servie';
  return metricReasonLabel(reason) ?? 'raison servie, non traduite ici';
}

/** Ce qu'on écrit dans une cellule dont la colonne payante charge encore. */
export const EN_ATTENTE = 'pending';

/**
 * Une cellule payante : valeur, rendu, disponibilité, raison.
 *
 * `state` a TROIS valeurs et pas deux, et c'est ce qui distingue cet écran du
 * précédent : `ready` (servie), `missing` (servie et absente, avec sa raison),
 * `pending` (pas encore demandée). Confondre les deux dernières afficherait
 * « indisponible » sur une colonne qui arrive dans deux secondes.
 */
function cell(value, display, reason) {
  const available = value !== null && value !== undefined && !Number.isNaN(value);
  return {
    value: available ? value : null,
    display: available ? display : INDISPONIBLE,
    available,
    state: available ? 'ready' : 'missing',
    reason: available ? null : (reason ?? null),
    why: available
      ? null
      : `${INDISPONIBLE_LABEL} : ${metricWhy(reason)}`,
  };
}

/**
 * L'instant servi, tel quel : « 16/11 à 20:59 UTC ».
 *
 * Tranché dans la chaîne ISO, **jamais converti** vers le fuseau du lecteur :
 * le back sert l'instant en UTC et le dit. Une chaîne qui n'est pas un instant
 * UTC lisible rend `null` — pas de `Date`, donc jamais 1970 ni « Invalid Date ».
 */
export function sessionInstantDisplay(iso) {
  if (typeof iso !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|\+00:00)$/.exec(iso);
  if (!m) return null;
  return `${m[3]}/${m[2]} à ${m[4]}:${m[5]} UTC`;
}

/**
 * L'état de séance : le code servi (`POST`, `POSTPOST`, `PREPRE`…) traduit
 * mot pour mot par la table du Portefeuille (F96), et son instant à côté.
 * `value` garde le code. **Aucun résumé en « ouvert » ou « fermé »** et aucune
 * couleur ; un code inconnu s'écrit tel quel. Les deux champs portent chacun
 * leur raison d'absence ; un état servi sans son instant reste affiché,
 * l'instant dit pourquoi il manque.
 */
function sessionCell(item) {
  const display = marketStateText(item.market_state);
  const state = display === null ? null : item.market_state;
  const base = cell(state, display, item.market_state_unavailable_reason);
  const atDisplay = sessionInstantDisplay(item.market_state_at);
  return {
    ...base,
    at: {
      available: atDisplay !== null,
      display: atDisplay ?? INDISPONIBLE,
      why:
        atDisplay !== null
          ? null
          : `Heure ${INDISPONIBLE_LABEL.toLowerCase()} : ${metricWhy(
              item.market_state_at_unavailable_reason
            )}`,
    },
  };
}

/** Une cellule qui n'a pas encore été demandée. Ni servie, ni absente. */
export function pendingCell() {
  return {
    value: null,
    display: INDISPONIBLE,
    available: false,
    state: EN_ATTENTE,
    reason: null,
    why: 'chargement en cours',
  };
}

/** Les trois colonnes en attente — l'état du tableau avant la seconde requête. */
export function pendingMetrics() {
  return {
    currency: null,
    peRatio: pendingCell(),
    dividendYield: pendingCell(),
    volatility: pendingCell(),
    marketState: pendingCell(),
    volatilityAsOf: null,
  };
}

/** Une ligne de métriques, depuis un item du payload. */
export function metricsRow(item) {
  return {
    symbol: item.symbol,
    currency: item.currency ?? null,
    peRatio: cell(
      item.pe_ratio,
      formatNumber(item.pe_ratio, 2),
      item.pe_ratio_unavailable_reason
    ),
    // `alreadyPercent` : le back sert 2,77 et non 0,0277. Cf. le piège n°1.
    // `withSign: false` : un rendement n'est ni une hausse ni une baisse, et un
    // « +2,77 % » le ferait lire comme une variation.
    dividendYield: cell(
      item.dividend_yield_pct,
      formatPercent(item.dividend_yield_pct, {
        alreadyPercent: true,
        withSign: false,
      }),
      item.dividend_yield_unavailable_reason
    ),
    volatility: cell(
      item.volatility_annualized_pct,
      formatPercent(item.volatility_annualized_pct, {
        alreadyPercent: true,
        withSign: false,
      }),
      item.volatility_unavailable_reason
    ),
    marketState: sessionCell(item),
    volatilityAsOf: item.volatility_as_of ?? null,
  };
}

/** `{symbole: ligne}` depuis le payload. Rend `{}` sur une réponse absente. */
export function metricsBySymbol(payload) {
  if (!payload || !Array.isArray(payload.items)) return {};
  return Object.fromEntries(
    payload.items.map((item) => [item.symbol, metricsRow(item)])
  );
}

/**
 * Pose la devise sur une clôture — **et seulement si elle est connue**.
 *
 * `formatCurrency` retombe sur le dollar quand la devise est inconnue
 * (`utils/format.js` : `return '$ …'` en dernier recours). Appeler ce
 * formateur sans devise afficherait donc « $ 37,54 » sur une ligne cotée en
 * euros à Francfort — un symbole DEVINÉ, c'est-à-dire exactement ce que la
 * PR #50 avait refusé de faire en servant des nombres nus.
 *
 * Sans devise, la cellule est donc rendue telle quelle.
 */
export function applyCurrency(closeCell, currency) {
  if (!closeCell || !closeCell.available || !currency) return closeCell;
  return {
    ...closeCell,
    display: formatCurrency(closeCell.value, currency),
    currency,
  };
}

/**
 * FUSION PAR SYMBOLE — jamais par index, jamais un remplacement.
 *
 * Les deux réponses portent les mêmes symboles dans le même ordre aujourd'hui.
 * S'y fier décalerait toutes les colonnes le jour où l'une des deux
 * tronquerait différemment : la watchlist plafonne à `max_symbols`, et les
 * deux endpoints appliquent ce plafond chacun de son côté.
 *
 * **L'ordre des lignes est celui du tableau déjà affiché**, et il ne bouge pas.
 * Une ligne sans métriques reçoit l'état `pending` ; le tableau reste entier.
 */
export function mergeMetrics(rows, bySymbol, { loaded = true } = {}) {
  return rows.map((row) => {
    const metrics = bySymbol[row.symbol];
    if (!metrics) {
      // Deux absences différentes : la requête n'a pas encore répondu
      // (`pending`), ou elle a répondu sans cette ligne (`missing`, source
      // muette du côté payant). La seconde n'arrive pas aujourd'hui, mais la
      // distinguer coûte un drapeau et évite d'afficher « chargement » pour
      // toujours.
      const blank = pendingMetrics();
      if (loaded) {
        blank.peRatio = cell(null, null, REASON_SOURCE_UNAVAILABLE);
        blank.dividendYield = cell(null, null, REASON_SOURCE_UNAVAILABLE);
        blank.volatility = cell(null, null, REASON_SOURCE_UNAVAILABLE);
        blank.marketState = cell(null, null, REASON_SOURCE_UNAVAILABLE);
      }
      return { ...row, ...blank };
    }
    return {
      ...row,
      currency: metrics.currency,
      peRatio: metrics.peRatio,
      dividendYield: metrics.dividendYield,
      volatility: metrics.volatility,
      marketState: metrics.marketState,
      volatilityAsOf: metrics.volatilityAsOf,
      // La devise répare la clôture de la PR #50, sur cette ligne seulement.
      lastClose: applyCurrency(row.lastClose, metrics.currency),
    };
  });
}

/** Les trois colonnes ajoutées, dans l'ordre. Triables comme les gratuites. */
export const PAID_COLUMNS = [
  { key: 'peRatio', label: 'PER', align: 'right', sortKey: 'peRatio' },
  {
    key: 'dividendYield',
    label: 'Rendement',
    align: 'right',
    sortKey: 'dividendYield',
  },
  {
    key: 'volatility',
    label: 'Volatilité',
    align: 'right',
    sortKey: 'volatility',
  },
  // Non triable : un tri alphabétique des états n'a aucun sens pour le
  // lecteur (R21-2).
  { key: 'marketState', label: 'État de séance', align: 'right' },
];

/**
 * La note de bas de tableau pour les colonnes payantes.
 *
 * Elle dit ce que la volatilité EST — un GARCH(1,1) annualisé, dans la devise
 * de cotation — parce qu'un pourcentage sans son modèle ni sa devise n'est pas
 * comparable d'une ligne à l'autre, et que le back sert les deux.
 */
export function metricsNotice(view) {
  if (!view || view.state !== 'ready') return null;
  return (
    'PER et rendement relevés avec la cotation ; volatilité GARCH(1,1) ' +
    'annualisée, dans la devise de cotation de chaque titre. Le rendement est ' +
    'servi en pourcentage par la source. L’état de séance est traduit ' +
    'littéralement depuis la source (« hors séance », « après-bourse »…), avec ' +
    'l’heure de la dernière cotation en UTC : jamais résumé en « ouvert » ou ' +
    '« fermé », ni converti.'
  );
}

/**
 * L'état des colonnes payantes, pour le composant.
 *
 * `state` porte le cycle complet : `pending` tant que rien n'est revenu,
 * `ready` quand le payload est là, `failed` quand la requête a échoué. **Aucun
 * de ces trois états ne doit toucher au tableau** — c'est la promesse de la
 * PR, et elle se tient ici en ne rendant jamais autre chose que des cellules.
 */
export function metricsView(payload, { isLoading = false, isError = false } = {}) {
  if (isError) {
    return { state: 'failed', bySymbol: {}, count: 0, total: 0, note: null };
  }
  if (isLoading || !payload) {
    return { state: EN_ATTENTE, bySymbol: {}, count: 0, total: 0, note: null };
  }
  return {
    state: 'ready',
    bySymbol: metricsBySymbol(payload),
    count: payload.count ?? 0,
    total: payload.total ?? 0,
    note: payload.note ?? null,
  };
}
