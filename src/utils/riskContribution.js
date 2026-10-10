/**
 * Contribution de chaque ligne au risque — vue PURE du bloc
 * `risk_contribution` de `GET /portfolio/risk` (forme **v7**).
 *
 * Module SANS JSX, comme `riskViews.js`, `benchmarkComposition.js` et
 * `sector.js` : le dépôt n'a pas de lanceur de tests React, donc ce qui se
 * VÉRIFIE vit ici et `scripts/check-risk-contribution.mjs` l'importe dans node
 * tel quel. Ce qui se REGARDE reste dans `RiskContributionCard.jsx`.
 *
 * ## AUCUN CHIFFRE N'EST CALCULÉ ICI, ET SURTOUT PAS UNE PART
 *
 * `percent_of_total`, `contribution_daily_pct`, `marginal_daily_pct`,
 * `weight`, la recomposition et le rang arrivent tous MESURÉS. Ce module trie,
 * nomme et formate. Les deux seules opérations arithmétiques du fichier sont
 * des COMPARAISONS (`< 0`, `=== null`) : aucune somme, aucune division, aucune
 * renormalisation.
 *
 * ## LES DEUX AXES VALENT CHACUN 100 % DU MÊME RISQUE, ET NE S'ADDITIONNENT
 * JAMAIS ENTRE EUX
 *
 * `by_ticker` découpe le risque par LIGNE ; `by_quote_ticker` le découpe par
 * SYMBOLE DE COTATION, donc par sous-jacent, en additionnant les lignes qui
 * partagent le même symbole. Les deux somment à 100 % du même total — c'est la
 * règle des axes de `/portfolio/summary` (« devise, ligne, secteur découpent le
 * MÊME euro et ne s'additionnent pas »), et la raison d'être de ce bloc.
 *
 * **D'où la décision de forme de cet écran : les deux axes sont EXCLUSIFS.**
 * Un seul est rendu à la fois, choisi par un sélecteur, et chaque axe porte sa
 * propre phrase de total. Deux colonnes côte à côte dans un même tableau
 * seraient additionnables du regard, et c'est exactement le faux que ce bloc
 * existe pour empêcher. Ce n'est pas une finition : c'est le cœur de l'écran.
 *
 * **Et la concentration reste visible sur l'axe par LIGNE**, qui est celui où
 * elle se cache : les lignes d'un même symbole y sont rendues CONTIGUËS
 * (`groupSortKey`) et teintées à part, et un bandeau nomme le groupe avec la
 * part de chacun de ses membres. Mesuré en production le 2026-10-10 sur le
 * bloc de la devise de compte : deux lignes de 11,65 % et 11,64 % de POIDS
 * portent 15,03 % et 15,01 % du risque, soit 30,05 % pour un seul symbole — un
 * lecteur qui trie par poids ne le voit pas.
 *
 * ## LA BARRE DE PARTS NE SE DESSINE QUE QUAND LA DÉCOMPOSITION FERME
 *
 * Trois conditions SERVIES, et les trois sont nécessaires :
 *
 * 1. `recomposition.within_tolerance === true` — la somme des contributions
 *    recompose la volatilité du bloc dans la tolérance SERVIE ;
 * 2. aucune ligne de l'axe ne porte de `degraded_reason` — `flexGrow` remplit
 *    toujours son conteneur, donc une ligne manquante ferait gonfler les
 *    autres jusqu'à 100 % d'un total amputé ;
 * 3. aucune part négative — une décomposition d'Euler n'est PAS bornée par
 *    zéro (le back ne borne rien : `share = contribution / daily`), et un
 *    `flexGrow` négatif est ignoré par le navigateur, donc SILENCIEUX.
 *
 * Sous ces conditions les parts somment à 100 % par construction et la barre
 * est bornée — mais c'est le payload qui le dit, pas une hypothèse. Hors de
 * ces conditions l'écran ne dessine rien et le tableau porte les absences
 * nommées : c'est la garde de front #67 appliquée à une grandeur qu'on a
 * VÉRIFIÉE bornée au lieu de la supposer.
 */

import { formatNumber, formatPercent } from './format.js';
import { isMissing } from './riskMetrics.js';
import {
  contributionMethodLabel,
  contributionMeasuredOnLabel,
  contributionReasonLabel,
} from '../components/portfolio/riskContributionLabels.js';

/**
 * Un nombre qui tient dans 16 caractères quand il vaut 4,44e-16.
 *
 * `formatNumber(-4.44e-16, 2)` rend « -0,00 », ce qui se lit comme un zéro
 * arrondi là où l'écart de recomposition est justement ce qui prouve que la
 * somme ferme. La notation scientifique d'`Intl` garde la virgule française et
 * l'ordre de grandeur. Un zéro EXACT (`sum_percent_of_total_gap` vaut 0 en
 * production) sort « 0 » et non « 0E0 » : une puissance de dix sur un zéro
 * n'apprend rien.
 */
export function formatScientific(value, { decimals = 2 } = {}) {
  if (isMissing(value)) return '—';
  if (value === 0) return formatNumber(value, 0);
  return new Intl.NumberFormat('fr-FR', {
    notation: 'scientific',
    maximumFractionDigits: decimals,
  }).format(value);
}

const pct = (value) =>
  isMissing(value) ? '—' : formatPercent(value, { alreadyPercent: true, withSign: false });

/** Une part SIGNÉE : une contribution négative existe, et son signe se lit. */
const signedPct = (value) =>
  isMissing(value) ? '—' : formatPercent(value, { alreadyPercent: true, withSign: true });

/**
 * Les lignes qui partagent un symbole de cotation, lues au PREMIER NIVEAU du
 * payload (`lines_sharing_a_quote_ticker`) et non déduites de l'axe par
 * symbole : le back sert ce dictionnaire exactement pour que personne n'ait à
 * le reconstruire. `check:risk-contribution` vérifie que les deux sources
 * concordent.
 */
function sharedQuoteByTicker(sharing) {
  const map = new Map();
  for (const [quote, tickers] of Object.entries(sharing ?? {})) {
    for (const ticker of tickers ?? []) map.set(ticker, quote);
  }
  return map;
}

/**
 * Une ligne de l'axe par LIGNE.
 *
 * `missing` n'est PAS « la valeur vaut zéro » : une contribution de `0.0`
 * servie est une MESURE (le back le dit dans sa note), et seule une
 * `degraded_reason` fait une absence.
 */
function lineRow(ticker, entry, quoteOfTicker) {
  const reason = entry?.degraded_reason ?? null;
  return {
    key: ticker,
    ticker,
    quote: quoteOfTicker ?? null,
    grouped: quoteOfTicker != null,
    share: entry?.percent_of_total ?? null,
    shareText: signedPct(entry?.percent_of_total),
    weightText: pct(isMissing(entry?.weight) ? null : entry.weight * 100),
    volatilityText: pct(entry?.volatility_daily_pct),
    marginalText: signedPct(entry?.marginal_daily_pct),
    contributionText: signedPct(entry?.contribution_daily_pct),
    reason: contributionReasonLabel(reason),
    reasonKey: reason,
    missing: reason != null,
  };
}

/** Une ligne de l'axe par SYMBOLE DE COTATION. */
function quoteRow(quote, entry) {
  const reason = entry?.degraded_reason ?? null;
  const tickers = Array.isArray(entry?.tickers) ? entry.tickers : [];
  return {
    key: quote,
    quote,
    tickers,
    tickersText: tickers.join(' + '),
    lines: entry?.lines ?? null,
    linesText: isMissing(entry?.lines) ? '—' : formatNumber(entry.lines, 0),
    grouped: (entry?.lines ?? null) !== null && entry.lines > 1,
    share: entry?.percent_of_total ?? null,
    shareText: signedPct(entry?.percent_of_total),
    weightText: pct(isMissing(entry?.weight) ? null : entry.weight * 100),
    marginalText: signedPct(entry?.marginal_daily_pct),
    contributionText: signedPct(entry?.contribution_daily_pct),
    reason: contributionReasonLabel(reason),
    reasonKey: reason,
    missing: reason != null,
  };
}

/**
 * Ordre des lignes : part DÉCROISSANTE, membres d'un même symbole CONTIGUS,
 * absences en dernier.
 *
 * La contiguïté se fait sans lire l'autre axe : chaque ligne reçoit comme clé
 * de tri la plus grande part de SON groupe, donc les deux lignes d'un même
 * symbole se suivent forcément. C'est ce qui fait qu'un lecteur voit les deux
 * segments voisins au lieu de les chercher aux deux bouts de la barre.
 */
function orderRows(rows) {
  const best = new Map();
  for (const row of rows) {
    const groupKey = row.grouped ? row.quote : row.key;
    const current = best.get(groupKey);
    if (row.share === null) continue;
    if (current === undefined || row.share > current) best.set(groupKey, row.share);
  }
  const sortKey = (row) => {
    const groupKey = row.grouped ? row.quote : row.key;
    const value = best.get(groupKey);
    return value === undefined ? null : value;
  };
  return [...rows].sort((a, b) => {
    const ka = sortKey(a);
    const kb = sortKey(b);
    if (ka === null && kb === null) return 0;
    if (ka === null) return 1;
    if (kb === null) return -1;
    if (kb !== ka) return kb - ka;
    // Même groupe : la plus grosse part d'abord, et une absence après.
    if (a.share === null && b.share === null) return 0;
    if (a.share === null) return 1;
    if (b.share === null) return -1;
    return b.share - a.share;
  });
}

/**
 * Un axe prêt à rendre : ses lignes, sa phrase de total, et le droit de
 * dessiner sa barre.
 */
function axisView(key, label, rows, recomposition) {
  const ordered = orderRows(rows);
  const anyMissing = ordered.some((row) => row.missing);
  const anyNegative = ordered.some((row) => row.share !== null && row.share < 0);
  const closes = recomposition?.within_tolerance === true;
  return {
    key,
    label,
    rows: ordered,
    anyMissing,
    anyNegative,
    closes,
    // LES TROIS CONDITIONS SERVIES, et la barre n'existe que sous les trois.
    barDrawable: closes && !anyMissing && !anyNegative,
    barRefusalReason: closes
      ? anyNegative
        ? 'Une part est négative : une contribution peut couvrir le risque du portefeuille au lieu de s’y ajouter. Une barre de parts ne représente pas un nombre négatif, et la dessiner la rendrait muette — les parts sont dans le tableau.'
        : anyMissing
          ? 'Au moins une ligne n’est pas décomposée : les parts servies ne couvrent donc pas tout le risque du bloc, et une barre les étirerait jusqu’à 100 % d’un total amputé. Chaque absence porte sa raison dans le tableau.'
          : null
      : 'La somme des contributions ne recompose pas la volatilité du bloc dans la tolérance servie : aucune barre de parts n’est dessinée tant que l’écart n’est pas refermé.',
  };
}

/**
 * Le bandeau des symboles PARTAGÉS : ce que l'axe par ligne ne montre pas.
 *
 * Il n'existe que quand `lines_sharing_a_quote_ticker` est non vide — le
 * portefeuille peut parfaitement n'avoir aucun doublon, et un bandeau
 * permanent qui dit « aucun » finirait par ne plus être lu.
 *
 * Les parts des membres sont servies, celle du groupe aussi : la phrase
 * n'additionne rien, elle juxtapose trois chiffres MESURÉS sur le MÊME axe —
 * et à l'intérieur d'un axe, les parts s'additionnent bien. C'est ENTRE les
 * deux axes que la somme n'a pas de sens.
 */
function sharedGroups(sharing, byTicker, byQuote) {
  return Object.entries(sharing ?? {}).map(([quote, tickers]) => {
    const group = byQuote?.[quote] ?? null;
    return {
      key: quote,
      quote,
      tickers: tickers ?? [],
      tickersText: (tickers ?? []).join(' + '),
      linesText: formatNumber((tickers ?? []).length, 0),
      groupShareText: signedPct(group?.percent_of_total),
      groupWeightText: pct(isMissing(group?.weight) ? null : group.weight * 100),
      groupReason: contributionReasonLabel(group?.degraded_reason ?? null),
      members: (tickers ?? []).map((ticker) => ({
        key: ticker,
        ticker,
        shareText: signedPct(byTicker?.[ticker]?.percent_of_total),
        weightText: pct(
          isMissing(byTicker?.[ticker]?.weight) ? null : byTicker[ticker].weight * 100
        ),
        reason: contributionReasonLabel(byTicker?.[ticker]?.degraded_reason ?? null),
      })),
    };
  });
}

/**
 * La recomposition, servie comme un CHAMP et non comme une promesse.
 *
 * L'écart est en POINT DE POURCENTAGE quotidien, la même unité que les deux
 * grandeurs qu'il sépare, et la tolérance est RELATIVE : les deux ne se
 * comparent pas entre elles, donc les deux sont affichées avec leur unité.
 */
function recompositionView(r) {
  return {
    sumText: pct(r?.sum_contribution_daily_pct),
    servedText: pct(r?.served_volatility_daily_pct),
    gapText: formatScientific(r?.gap_daily_pct),
    gapRelativeText: formatScientific(r?.gap_relative),
    toleranceText: formatScientific(r?.tolerance_relative),
    withinTolerance: r?.within_tolerance ?? null,
    sumShareText: pct(r?.sum_percent_of_total),
    sumShareGapText: formatScientific(r?.sum_percent_of_total_gap),
  };
}

/**
 * Le CONDITIONNEMENT, et ce qu'il mesure — jamais une exception.
 *
 * Mesuré par le back : `np.linalg.inv` lève sur une machine et PAS sur
 * l'autre, face à la MÊME dégénérescence. C'est donc le RANG qui est servi et
 * lu, et l'écran dit ce que ce rang mesure : le nombre de directions de risque
 * linéairement indépendantes parmi les lignes entrées dans la matrice.
 *
 * `lines` est le nombre de lignes ENTRÉES DANS LA MATRICE, pas le nombre de
 * lignes du portefeuille (côté back : `len(usable)`). Une ligne sans rendement
 * exploitable n'y est pas, et l'écran ne doit donc pas annoncer « sur N lignes
 * du portefeuille ».
 *
 * La plus petite valeur propre est servie TELLE QUELLE, négative comprise :
 * une covariance empirique de rang incomplet n'est pas semi-définie positive
 * en flottant, et borner ce signe à zéro masquerait précisément la
 * dégénérescence qu'on mesure.
 *
 * **MESURÉ LE 2026-10-10, ET LE SIGNE DÉPEND DU BLOC** : −5,38e-20 dans le
 * bloc en devise de BASE, +1,73e-19 dans celui de la devise de COMPTE, qui est
 * celui que cet écran lit. Le même payload sert donc les deux signes pour la
 * même dégénérescence — ce qui est la meilleure raison possible de n'en borner
 * aucun. Le RANG, lui, vaut 5 dans les deux : la dégénérescence est
 * structurelle, seul son résidu flottant change de côté.
 */
function conditioningView(c, { sharedCount }) {
  const reason = c?.degraded_reason ?? null;
  const rank = c?.rank ?? null;
  const lines = c?.lines ?? null;
  return {
    rankText: isMissing(rank) ? '—' : formatNumber(rank, 0),
    linesText: isMissing(lines) ? '—' : formatNumber(lines, 0),
    fullRank: c?.full_rank ?? null,
    smallestText: formatScientific(c?.smallest_eigenvalue),
    largestText: formatScientific(c?.largest_eigenvalue),
    reason: contributionReasonLabel(reason),
    missing: reason != null || isMissing(rank),
    // Le lien entre rang incomplet et symboles partagés n'est affirmé que
    // quand les deux faits sont servis ensemble. Un rang incomplet peut avoir
    // d'autres causes (deux lignes parfaitement corrélées sans être le même
    // sous-jacent), et l'écran n'en invente aucune.
    explainedBySharedQuote: c?.full_rank === false && sharedCount > 0,
  };
}

/**
 * Vue complète du bloc, dans la devise de COMPTE.
 *
 * Le bloc affiché est `portfolio_eur`, comme tout le reste de `RiskSection`
 * depuis la forme v5 (`accountCurrencyBlock`) : c'est la volatilité que subit
 * le porteur, pas celle d'un investisseur en dollars. **Et ce choix DÉPLACE
 * les chiffres, il ne les laisse pas identiques** — mesuré le 2026-10-10 sur
 * les deux blocs servis, la part du symbole partagé vaut 31,79 % en base
 * dollar et 30,05 % en devise de compte, et son RANG dans l'axe par symbole
 * change avec. L'écran nomme donc sa devise de mesure, et `comparison` sert la
 * part du même groupe dans l'AUTRE bloc pour que l'écart se lise au lieu
 * d'être deviné.
 */
export function riskContributionView(payload) {
  const block = payload?.portfolio_eur ?? null;
  const contribution = block?.risk_contribution ?? null;
  if (!contribution) return null;

  const sharing = payload?.lines_sharing_a_quote_ticker ?? {};
  const quoteOf = sharedQuoteByTicker(sharing);
  const byTicker = contribution.by_ticker ?? {};
  const byQuote = contribution.by_quote_ticker ?? {};

  const lineRows = Object.entries(byTicker).map(([ticker, entry]) =>
    lineRow(ticker, entry, quoteOf.get(ticker))
  );
  const quoteRows = Object.entries(byQuote).map(([quote, entry]) => quoteRow(quote, entry));
  const recomposition = contribution.recomposition ?? null;
  const groups = sharedGroups(sharing, byTicker, byQuote);

  const other = payload?.portfolio?.risk_contribution?.by_quote_ticker ?? null;

  return {
    state: contribution.degraded_reason ? 'degraded' : 'content',
    reason: contributionReasonLabel(contribution.degraded_reason ?? null),
    reasonKey: contribution.degraded_reason ?? null,
    currency: payload?.account_currency ?? null,
    baseCurrency: payload?.base_currency ?? null,
    asOf: payload?.as_of ?? null,
    method: contributionMethodLabel(contribution.method),
    measuredOn: contributionMeasuredOnLabel(contribution.measured_on),
    // La note du back est servie TELLE QUELLE, comme l'approximation de change
    // de `RiskSection` : la reformuler ferait diverger deux descriptions du
    // même compromis.
    note: contribution.note ?? null,
    axes: [
      axisView('line', 'Par ligne', lineRows, recomposition),
      axisView('quote', 'Par symbole de cotation', quoteRows, recomposition),
    ],
    sharedGroups: groups,
    // La part du MÊME groupe dans l'autre bloc de devise. Jamais un écart
    // calculé : deux chiffres servis, côte à côte, chacun avec sa devise.
    comparison: groups.map((group) => ({
      key: group.key,
      quote: group.quote,
      accountShareText: group.groupShareText,
      baseShareText: signedPct(other?.[group.quote]?.percent_of_total),
    })),
    recomposition: recompositionView(recomposition),
    conditioning: conditioningView(contribution.conditioning, {
      sharedCount: Object.keys(sharing).length,
    }),
  };
}
