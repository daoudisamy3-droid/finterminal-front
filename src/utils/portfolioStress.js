/**
 * Stress tests historiques 2008 / 2020 / 2022 — vue PURE de
 * `GET /portfolio/stress/historical`.
 *
 * Module SANS JSX, comme `riskContribution.js` et `benchmarkComposition.js` :
 * `scripts/check-stress-historical.mjs` l'importe dans node sur le payload de
 * production figé.
 *
 * ## CE QUE CETTE MESURE EST, ET LE MOT QUI EST INTERDIT
 *
 * **Une EXPOSITION HYPOTHÉTIQUE.** Les poids de la clôture `as_of` appliqués
 * aux rendements d'un épisode, sur une histoire où ce portefeuille n'existait
 * pas. Contrefactuelle par construction. Elle répond à « ce que l'exposition
 * d'aujourd'hui aurait subi pendant CET épisode », et à rien d'autre.
 *
 * **Ce n'est jamais un rendement réellement obtenu.** L'histoire réelle du
 * portefeuille est mesurée ailleurs, par le `twr` de `/portfolio/performance`.
 * Deux mesures, deux questions, jamais réconciliées.
 *
 * Un test du back interdit le mot « performance » dans ce payload hors du
 * renvoi vers cette route, et `check:stress-historical` fait l'équivalent
 * côté front : le mot n'apparaît dans ce module et dans sa section que dans le
 * chemin `/portfolio/performance`, nulle part ailleurs.
 *
 * ## AUCUN CHIFFRE N'EST CALCULÉ, ET AUCUN POIDS N'EST RENORMALISÉ
 *
 * `weights_renormalized: false` est servi, et l'affichage ne renormalise pas
 * non plus : les poids servis somment à `weight_covered`, jamais à 1. Les deux
 * grandeurs d'impact arrivent CALCULÉES et ÉTIQUETÉES, et il faut les deux :
 * l'impact au niveau du portefeuille (mécaniquement SOUS-ESTIMÉ, et le payload
 * le dit dans sa propre phrase) et le même ramené à la part couverte. Servir
 * l'une sans l'autre tromperait dans un sens ou dans l'autre.
 *
 * ## LA COUVERTURE EST IMPOSSIBLE À CONTOURNER
 *
 * Elle est servie par épisode, en LIGNES et en POIDS, et chaque ligne non
 * couverte porte sa raison nommée. Mesuré en production le 2026-10-10 :
 * 2008 ne couvre que 4 lignes sur 6, soit 53,95 % du poids, et ces 4 lignes ne
 * portent que 3 SOUS-JACENTS DISTINCTS. La barre de couverture reprend le
 * dispositif de front #66 (pleine largeur, part non couverte HACHURÉE) et ses
 * largeurs viennent des POIDS SERVIS par `flexGrow`, jamais d'un pourcentage
 * calculé ici — donc un poids couvert nul produit un segment de largeur nulle.
 *
 * **Et la seconde barre est celle qui montre le chiffre caché** : à l'intérieur
 * de la part couverte, un segment par ligne couverte, largeur posée sur le
 * POIDS SERVI de la ligne. Les deux lignes d'un même symbole y sont contiguës,
 * donc leur part de la portion couverte se LIT, géométriquement, sans qu'aucun
 * quotient ne soit calculé. C'est le refus volontaire d'écrire « 43,17 % de la
 * part couverte » : ce nombre n'est pas servi, et le front ne divise pas.
 */

import { formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import { isMissing } from './riskMetrics.js';
import { sessionCloseLines } from './sessionClose.js';
import {
  stressMeasureKindLabel,
  stressPriceSeriesLabel,
  stressReasonLabel,
  stressWeightsPricedAtLabel,
} from '../components/portfolio/stressLabels.js';

/** Un rendement ou un impact : SIGNÉ, déjà en pourcentage. */
const signedPct = (value) =>
  isMissing(value) ? '—' : formatPercent(value, { alreadyPercent: true, withSign: true });

/** Un poids servi en FRACTION, rendu en pourcentage non signé. */
const weightPct = (value) =>
  isMissing(value) ? '—' : formatPercent(value * 100, { alreadyPercent: true, withSign: false });

const count = (value) => (isMissing(value) ? '—' : formatNumber(value, 0));

/**
 * Une des deux grandeurs d'impact, avec SON étiquette servie.
 *
 * `label`, `basis` et `understatement` viennent du back et sont rendus tels
 * quels : ce sont eux qui disent de quoi le chiffre est l'impact. Les
 * reformuler ferait diverger deux descriptions du même compromis.
 *
 * Une valeur `null` n'est JAMAIS un zéro : elle porte `reason`, et un impact
 * de 0,0 servi serait au contraire une mesure.
 */
function impactView(block) {
  if (!block) return null;
  const reason = block.reason ?? null;
  return {
    text: signedPct(block.value),
    value: block.value ?? null,
    missing: isMissing(block.value),
    label: block.label ?? null,
    basis: block.basis ?? null,
    understated: block.is_understated_by_construction === true,
    understatement: block.understatement ?? null,
    weightsSumText: weightPct(block.weights_sum),
    coveredWeightText: weightPct(block.covered_weight),
    weightsRenormalized: block.weights_renormalized ?? null,
    reason: stressReasonLabel(reason),
    reasonKey: reason,
  };
}

/**
 * La couverture d'un épisode : deux compteurs de LIGNES, deux POIDS, et les
 * sous-jacents DISTINCTS.
 *
 * `distinct_underlyings_covered` est le compteur qui fait exister ce bloc :
 * quatre lignes couvertes peuvent ne porter que trois émetteurs, et un lecteur
 * qui compte les lignes croit tenir quatre paris là où il en tient trois.
 */
function coverageView(coverage, lines) {
  const covered = lines.filter((line) => line.covered);
  return {
    linesCoveredText: count(coverage?.lines_covered),
    linesTotalText: count(coverage?.lines_total),
    linesCovered: coverage?.lines_covered ?? null,
    linesTotal: coverage?.lines_total ?? null,
    // LES DEUX POIDS SERVIS, qui posent les largeurs de la barre. Jamais un
    // pourcentage calculé : `flexGrow` reçoit les fractions servies.
    weightCovered: coverage?.weight_covered ?? null,
    weightUncovered: coverage?.weight_uncovered ?? null,
    weightCoveredText: weightPct(coverage?.weight_covered),
    weightUncoveredText: weightPct(coverage?.weight_uncovered),
    isComplete: coverage?.is_complete_portfolio ?? null,
    distinctCoveredText: count(coverage?.distinct_underlyings_covered),
    distinctTotalText: count(coverage?.distinct_underlyings_total),
    distinctCovered: coverage?.distinct_underlyings_covered ?? null,
    weightsRenormalized: coverage?.weights_renormalized ?? null,
    uncovered: (coverage?.lines_uncovered ?? []).map((entry) => ({
      key: entry.ticker,
      ticker: entry.ticker,
      weightText: weightPct(entry.weight),
      reason: stressReasonLabel(entry.reason),
      reasonKey: entry.reason ?? null,
    })),
    // Les sous-jacents portés par PLUSIEURS lignes, servis par le back avec
    // leur poids de groupe et leur état de couverture.
    duplicated: (coverage?.duplicated_underlyings ?? []).map((entry) => ({
      key: entry.quote_ticker,
      quote: entry.quote_ticker,
      tickers: entry.tickers ?? [],
      tickersText: (entry.tickers ?? []).join(' + '),
      linesText: count((entry.tickers ?? []).length),
      weightText: weightPct(entry.weight),
      covered: entry.covered ?? null,
    })),
    // LES SEGMENTS DE LA SECONDE BARRE : une ligne couverte, un poids servi.
    // Ordonnés pour que les lignes d'un même symbole soient contiguës, par
    // poids décroissant de symbole puis de ligne.
    coveredSegments: orderSegments(covered),
  };
}

/**
 * Ordre des segments de la part couverte : poids décroissant, lignes d'un même
 * symbole CONTIGUËS.
 *
 * Même procédé que `orderRows` de `riskContribution.js` : la clé de tri d'une
 * ligne est le plus grand poids de SON symbole, donc deux lignes du même
 * symbole se suivent forcément. C'est ce qui rend lisible, sans aucun calcul,
 * la part qu'un seul émetteur occupe dans la portion couverte.
 */
function orderSegments(lines) {
  const best = new Map();
  for (const line of lines) {
    const key = line.quoteTicker;
    const current = best.get(key);
    if (isMissing(line.weight)) continue;
    if (current === undefined || line.weight > current) best.set(key, line.weight);
  }
  const keyOf = (line) => {
    const value = best.get(line.quoteTicker);
    return value === undefined ? null : value;
  };
  return [...lines].sort((a, b) => {
    const ka = keyOf(a);
    const kb = keyOf(b);
    if (ka === null && kb === null) return 0;
    if (ka === null) return 1;
    if (kb === null) return -1;
    if (kb !== ka) return kb - ka;
    if (isMissing(a.weight) && isMissing(b.weight)) return 0;
    if (isMissing(a.weight)) return 1;
    if (isMissing(b.weight)) return -1;
    return b.weight - a.weight;
  });
}

/**
 * Une ligne de l'épisode.
 *
 * **Le rendement est servi dans TROIS vues** (`native`, `usd`, `eur`) et
 * l'écart entre elles n'est pas un détail sur un épisode de dix-sept mois :
 * mesuré le 2026-10-10 sur 2022, RIO fait **−7,44 % en natif** et **+8,28 % en
 * euros** — le signe CHANGE avec la devise de mesure. La vue de compte est
 * donc affichée en premier, et la vue native à côté d'elle quand la ligne ne
 * cote pas déjà dans la devise de compte (même test d'égalité que
 * `lineVolatilityView`, et pour la même raison : afficher deux fois la même
 * valeur suggérerait un défaut là où il y a une identité).
 *
 * `covered: false` donne un rendement `null` qui s'affiche comme une ABSENCE
 * NOMMÉE, jamais « 0,00 % ».
 */
function lineView(line, accountCurrency) {
  const lineCurrency = line.currency ?? null;
  const showNative =
    lineCurrency != null && accountCurrency != null && lineCurrency !== accountCurrency;
  const returns = line.return_pct ?? {};
  const reason = line.reason ?? null;
  return {
    key: line.ticker,
    ticker: line.ticker ?? null,
    quoteTicker: line.quote_ticker ?? null,
    currency: lineCurrency,
    weight: line.weight ?? null,
    weightText: weightPct(line.weight),
    weightEurText: weightPct(line.weight_eur),
    firstSessionText: formatDateShort(line.first_session),
    sessionsText: count(line.sessions),
    covered: line.covered === true,
    accountReturnText: signedPct(returns.eur),
    accountReturn: returns.eur ?? null,
    nativeReturnText: showNative ? signedPct(returns.native) : null,
    nativeReturn: showNative ? returns.native ?? null : null,
    showNative,
    peakSessionText: formatDateShort(line.peak_session),
    troughSessionText: formatDateShort(line.trough_session),
    // `sessions_aligned: false` dit que la ligne n'a pas de séance aux dates
    // exactes de l'épisode et que la clôture retenue est la précédente. Pas un
    // défaut : une information de calendrier, et le tri-état est lu avec `??`.
    sessionsAligned: line.sessions_aligned ?? null,
    fxPeakText: isMissing(line.fx?.peak) ? '—' : formatNumber(line.fx.peak, 4),
    fxTroughText: isMissing(line.fx?.trough) ? '—' : formatNumber(line.fx.trough, 4),
    fxReason: stressReasonLabel(line.fx?.reason ?? null),
    reason: stressReasonLabel(reason),
    reasonKey: reason,
  };
}

/** La référence : la série, ses dates MESURÉES, son drawdown de prix. */
function referenceView(reference) {
  const reason = reference?.reason ?? null;
  return {
    series: reference?.series ?? null,
    name: reference?.name ?? null,
    priceSeries: stressPriceSeriesLabel(reference?.price_series),
    sessionsText: count(reference?.sessions_in_window),
    peakDateText: formatDateShort(reference?.peak_date),
    troughDateText: formatDateShort(reference?.trough_date),
    peakCloseText: isMissing(reference?.peak_close)
      ? '—'
      : formatNumber(reference.peak_close, 2),
    troughCloseText: isMissing(reference?.trough_close)
      ? '—'
      : formatNumber(reference.trough_close, 2),
    drawdownText: signedPct(reference?.drawdown_pct),
    // `true` dirait que le pic est sur le BORD de la fenêtre, donc que
    // l'épisode commence peut-être avant elle. Tri-état lu avec `??`.
    peakOnWindowEdge: reference?.peak_on_window_edge ?? null,
    reason: stressReasonLabel(reason),
    reasonKey: reason,
    dated: !isMissing(reference?.peak_date) && !isMissing(reference?.trough_date),
  };
}

/**
 * Un épisode complet.
 *
 * **Le bloc de devise affiché est celui du COMPTE** (`portfolio_eur`), comme
 * `RiskSection` depuis la forme v5 et comme toute cette page : c'est l'impact
 * que subit le porteur. Le bloc en devise de base reste servi et son existence
 * est dite à l'écran — mais ce n'est pas lui qu'on lit, et les deux diffèrent
 * assez pour que le choix compte (2022 : +32,77 % en base contre +51,27 % en
 * devise de compte).
 */
function episodeView(episode, accountCurrency) {
  const lines = (episode.lines ?? []).map((line) => lineView(line, accountCurrency));
  const block = episode.portfolio_eur ?? null;
  const baseBlock = episode.portfolio ?? null;
  return {
    key: episode.key ?? null,
    label: episode.label ?? null,
    searchWindow: {
      startText: formatDateShort(episode.search_window?.start),
      endText: formatDateShort(episode.search_window?.end),
      note: episode.search_window?.note ?? null,
    },
    reference: referenceView(episode.reference),
    coverage: coverageView(episode.coverage, lines),
    currency: block?.currency ?? null,
    baseCurrency: baseBlock?.currency ?? null,
    priceSeries: stressPriceSeriesLabel(block?.price_series),
    whole: impactView(block?.impact_pct),
    onCovered: impactView(block?.impact_on_covered_part_pct),
    // Le même impact dans l'autre bloc servi. Jamais un écart calculé : un
    // chiffre servi, avec sa devise.
    baseWhole: impactView(baseBlock?.impact_pct),
    baseOnCovered: impactView(baseBlock?.impact_on_covered_part_pct),
    linesWithoutReturn: Array.isArray(block?.lines_without_return)
      ? block.lines_without_return
      : [],
    lines,
  };
}

/**
 * Vue complète de la route.
 *
 * Trois états, dans l'ordre maison : `unavailable` (portefeuille vide,
 * intercepté dans `api.js` — une valeur, pas une panne), `content`, et `null`
 * quand le payload n'est pas lisible du tout.
 */
export function historicalStressView(payload) {
  if (!payload) return null;
  if (payload.unavailable) {
    return { state: 'unavailable', detail: payload.detail ?? null };
  }
  const episodes = Array.isArray(payload.episodes) ? payload.episodes : null;
  if (!episodes) return null;

  const accountCurrency = payload.account_currency ?? null;
  const measure = payload.measure ?? {};

  return {
    state: 'content',
    asOf: payload.as_of ?? null,
    asOfText: formatDateShort(payload.as_of),
    computedAt: payload.computed_at ?? null,
    accountCurrency,
    baseCurrency: payload.base_currency ?? null,
    measure: {
      kind: stressMeasureKindLabel(measure.kind),
      kindKey: measure.kind ?? null,
      // L'étiquette du back est rendue VERBATIM : c'est elle qui dit ce que la
      // mesure est et ce qu'elle n'est pas.
      label: measure.label ?? null,
      weightsPricedAt: stressWeightsPricedAtLabel(measure.weights_priced_at),
      weightsRenormalized: measure.weights_renormalized ?? null,
      realHistoryServedBy: measure.real_history_served_by ?? null,
      reconciliation: measure.reconciliation ?? null,
    },
    fx: payload.fx ?? null,
    priceSeries: {
      lines: stressPriceSeriesLabel(payload.price_series?.lines),
      reference: stressPriceSeriesLabel(payload.price_series?.reference),
      note: payload.price_series?.note ?? null,
    },
    weightsCaveat: payload.weights?.caveat ?? null,
    sessionLines: sessionCloseLines(payload.session_check, 'Poids calculés'),
    note: payload.note ?? null,
    episodes: episodes.map((episode) => episodeView(episode, accountCurrency)),
  };
}
