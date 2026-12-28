/**
 * Lecture de `GET /ticker/{symbol}/implied-volatility` (back #156).
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : la logique vit en
 * fonctions PURES, et `scripts/check-cones-iv.mjs` les rejoue sur les payloads
 * de PRODUCTION figés sous `scripts/fixtures/`. Les composants ne sont qu'un
 * rendu au-dessus. Même découpage que `riskMetrics.js` et `benchmarkComposition.js`.
 *
 * ## CE QUE CET ÉCRAN NE DOIT JAMAIS LAISSER CROIRE
 *
 * La volatilité implicite est un **PRIX**. Elle sort du prix auquel un contrat
 * se négocie aujourd'hui. La volatilité réalisée et le GARCH de `/volatility`,
 * juste à côté sur le même onglet, sont calculés sur des clôtures **déjà
 * observées**. Les deux s'écrivent en pourcentage annualisé et ne mesurent pas
 * la même chose : le bloc `comparison` les sert avec **chaque base étiquetée**
 * par le back, et `comparable` y vaut **toujours** faux sur `horizon_mismatch`
 * — la jambe implicite court jusqu'à l'échéance, la jambe modèle prévoit la
 * séance suivante. On relaie l'étiquette du back, on n'en écrit pas une
 * deuxième qui divergerait.
 *
 * ## L'UNITÉ : DEUX UNITÉS DANS LE MÊME PAYLOAD, ET C'EST MESURÉ
 *
 * Mesuré le 2026-10-10 sur les six cotations du panel, en production :
 *
 *   `comparison.implied.value`                 15,406119384765626   POURCENTAGE
 *   `comparison.implied.value_source_fraction`  0,15406119384765626 FRACTION
 *   `term_structure.points[0].call_at_the_money.implied_volatility`
 *                                               0,15406119384765626 FRACTION
 *
 * Le rapport des deux premiers vaut exactement **100,0**, et le troisième est
 * le MÊME contrat que la jambe implicite (`AAPL261012C00337500`). Le back ne
 * convertit donc **que dans `comparison`** : chaque point de la structure par
 * terme et du skew est servi en FRACTION brute de la source.
 *
 * D'où deux chemins de rendu distincts, et un seul endroit où ils vivent :
 *
 *   un point       → `pointIvText`  → `formatPercent(fraction)`
 *   une jambe      → `legValueText` → `formatPercent(pct, { alreadyPercent: true })`
 *
 * `check:cones-iv` vérifie que les deux rendent la MÊME chaîne sur ce contrat
 * commun. Un facteur 100 sur l'un des deux chemins y rougit immédiatement —
 * c'est la classe de défaut des cotations en pence et du ratio de frais d'ISDW.
 *
 * ## ET UNE FRACTION D'IV N'EST PAS BORNÉE PAR 1
 *
 * Mesuré sur les 201 points servis des six cotations : la plus haute vaut
 * **1,4589870800781248**, soit 145,90 %. Aucune jauge dont la largeur serait
 * cette valeur, aucun plafonnement — garde de front #67, où 6,35 avait été
 * mesuré sur la rotation d'ISDW.
 *
 * ## L'ÂGE EST LE DÉFAUT DE CETTE SOURCE, ET IL EST SERVI
 *
 * `age_days` et `as_of` datent le **dernier échange du contrat**, pas la
 * lecture. Chaque point les porte, et **aucun n'est nullé** : un échange qui a
 * eu lieu est un fait. Mesuré en production sur AAPL : `stale_rate` 29,46 %,
 * `age_days_max` **645,08 jours**, et `term_structure.points_all_fresh` vaut
 * **false**. Une structure par terme affichée sans son âge affirmerait un prix
 * d'aujourd'hui avec des données de l'an dernier : `termFreshness` et
 * `pointAgeText` sont donc servis AVEC le chiffre, jamais en note de bas de
 * page. Le seuil qui décide de `stale` est lu dans
 * `params.stale_after_days` — jamais recopié ici.
 *
 * Trois états et non deux pour `points_all_fresh`, parce que le back en sert
 * trois : `true`, `false`, et **`null` quand aucun point n'existe** (mesuré sur
 * RIO.L, SAP.DE et AIXA.DE, qui ne listent aucune option).
 *
 * ## LA SENTINELLE EST UN COMPTE, PAS UN POINT — ET C'EST STRUCTUREL
 *
 * `impliedVolatility == 0.0` n'existe pas chez la source (0 ligne sur 4 907
 * mesurées côté back) ; sa sentinelle d'absence vaut `1,0000000000000003e-5`,
 * et le back la sort en `null` avec sa raison nommée.
 *
 * **Mais elle n'atteint jamais un point de cet écran.** `at_the_money_point` et
 * `skew_block` du back ÉCARTENT les lignes sans IV de la recherche au lieu de
 * les servir à `null`. Mesuré sur les six cotations : **0 point `null` sur 201
 * points servis et 0 jambe `null` sur 84**, tandis que `coverage
 * .implied_volatility_sentinel` en compte 94 sur les 2 573 lignes de la chaîne
 * d'AAPL (3,65 %). Le refus est donc un **compte de chaîne**, et c'est à
 * cet endroit qu'il est nommé (`sentinelText`). Le chemin « un point dont l'IV
 * est refusée » reste écrit — le contrat back le prévoit — et il rend `'—'`
 * avec sa raison, **jamais un zéro**.
 */

import { formatNumber, formatPercent } from './format.js';

const isMissing = (v) => v === null || v === undefined || Number.isNaN(v);

/** Espace insécable, comme `riskMetrics.js` et `benchmarkComposition.js`. */
const NB = ' ';

/**
 * LES TROIS SORTIES DU BACK, ET DEUX D'ENTRE ELLES SONT INDISCERNABLES CHEZ LA
 * SOURCE.
 *
 * Une cotation connue SANS options listées et un symbole qui n'existe pas
 * rendent tous deux un tuple d'échéances VIDE chez yfinance. Le back les
 * sépare, et l'écran doit garder la séparation :
 *
 *   `options_served`              200, la chaîne est là
 *   `known_without_listed_options` 200, tout à `null`, raison nommée
 *   (symbole inconnu)              404 NU, hors payload (cf. `symbolUnknown`)
 *
 * Mesuré le 2026-10-10 : `SAP` sert **15** échéances sur sa cotation de New
 * York quand `SAP.DE` n'en sert **aucune** — c'est la même entreprise. Le texte
 * ne dit donc JAMAIS que le titre n'a pas de volatilité implicite : il dit que
 * CETTE cotation ne liste pas d'options.
 */
export const CLASS_SERVED = 'options_served';
export const CLASS_NO_LISTED = 'known_without_listed_options';

export const UNAVAILABLE_REASONS = {
  no_listed_options_on_this_quotation:
    'Cette cotation ne liste aucune option chez la source : il n’y a donc ni ' +
    'structure par terme ni skew à servir. Ce n’est pas une propriété du titre ' +
    'mais de la cotation — une autre place du même émetteur peut en lister.',
};

/** La raison machine d'une IV refusée, telle que le back la nomme. */
export const IV_REFUSED_REASONS = {
  source_sentinel_not_a_volatility:
    'la source a servi sa valeur d’absence à cet endroit, pas une volatilité',
  not_served_by_source: 'la source n’a servi aucune valeur pour cette ligne',
};

export function ivRefusedLabel(reason) {
  if (!reason) return null;
  return IV_REFUSED_REASONS[reason] ?? reason;
}

export function unavailableReasonLabel(reason) {
  if (!reason) return null;
  return UNAVAILABLE_REASONS[reason] ?? reason;
}

// --- Unités -----------------------------------------------------------------

/**
 * L'IV D'UN POINT — servie en FRACTION, rendue en pourcentage.
 *
 * `formatPercent` sans `alreadyPercent` multiplie par cent : c'est le seul
 * endroit du front où ce facteur s'applique à cette grandeur, et il s'applique
 * au chemin POINT uniquement. Voir `legValueText` pour l'autre chemin.
 *
 * Un point dont l'IV est refusée rend `'—'`. Il ne rend jamais `0` : un zéro
 * s'additionne, se compare et se trace, et aucune de ces trois choses n'est
 * vraie d'une absence.
 */
export function pointIvText(point, { decimals = 2 } = {}) {
  if (!point || isMissing(point.impliedVolatility)) return '—';
  return formatPercent(point.impliedVolatility, { decimals, withSign: false });
}

/**
 * LA VALEUR D'UNE JAMBE DE `comparison` — déjà servie en POURCENTAGE.
 *
 * `alreadyPercent: true`, et le contrôle vérifie que cette fonction et
 * `pointIvText` rendent la même chaîne sur le contrat qu'elles partagent.
 */
export function legValueText(value, { decimals = 2 } = {}) {
  if (isMissing(value)) return '—';
  return formatPercent(value, { alreadyPercent: true, decimals, withSign: false });
}

// --- Âge --------------------------------------------------------------------

/** « 0,9 j », « 18,1 j » — l'âge du DERNIER ÉCHANGE, jamais celui de la lecture. */
export function ageText(ageDays, { decimals = 1 } = {}) {
  if (isMissing(ageDays)) return '—';
  return `${formatNumber(ageDays, decimals)}${NB}j`;
}

/**
 * Ce que `stale` veut dire, avec le seuil LU DANS LE PAYLOAD.
 *
 * Le seuil n'est pas recopié ici : `params.stale_after_days` vaut 7 en
 * production aujourd'hui, et le jour où le back le bouge, cette phrase bouge
 * avec lui.
 */
export function staleThresholdText(staleAfterDays) {
  if (isMissing(staleAfterDays)) return null;
  return `au-delà de ${formatNumber(staleAfterDays, 0)}${NB}j sans échange, le point est marqué`;
}

/**
 * LES TROIS ÉTATS DE `points_all_fresh`, et la phrase de chacun.
 *
 * `false` n'est pas un incident : c'est le fait que la courbe n'est pas datée
 * d'un seul marché. `null` n'est pas `false` : il n'y a aucun point à dater.
 */
export function termFreshness(termStructure) {
  if (!termStructure) return { state: 'unknown', text: null, served: null, stale: null };
  const { pointsAllFresh: fresh, pointsServed: served, pointsStale: stale } = termStructure;
  if (fresh === null || fresh === undefined) {
    return {
      state: 'unknown',
      served,
      stale,
      text: 'Aucun point de structure par terme : il n’y a rien à dater.',
    };
  }
  if (fresh === true) {
    return {
      state: 'all_fresh',
      served,
      stale,
      text: `Les ${formatNumber(served, 0)} échéances servies ont toutes traité dans la fenêtre d’âge du back.`,
    };
  }
  return {
    state: 'some_stale',
    served,
    stale,
    text:
      `${formatNumber(stale, 0)} des ${formatNumber(served, 0)} échéances servies ` +
      'portent un dernier échange hors de la fenêtre d’âge du back : la courbe ' +
      'n’est pas datée d’un seul et même marché.',
  };
}

/**
 * LE COMPTE DES LIGNES QUE LA SOURCE N'A PAS SU INVERSER, nommé.
 *
 * Mesuré sur AAPL le 2026-10-10 : 94 lignes sur 2 573. Le taux est servi par le
 * back (`implied_volatility_sentinel_rate`) et n'est pas recalculé ici — un
 * taux recalculé sur un dénominateur mal choisi est la façon la plus discrète
 * de servir deux chiffres pour une seule mesure.
 */
export function sentinelText(coverage) {
  if (!coverage || isMissing(coverage.sentinel) || isMissing(coverage.contracts)) return null;
  if (coverage.contracts === 0) return null;
  const rate = isMissing(coverage.sentinelRate)
    ? ''
    : ` (${formatPercent(coverage.sentinelRate, { withSign: false })})`;
  return (
    `${formatNumber(coverage.sentinel, 0)} des ${formatNumber(coverage.contracts, 0)} ` +
    `lignes de la chaîne${rate} portent la valeur d’absence de la source à la place ` +
    'd’une volatilité. Le back les sort en vide, pas en zéro, et garde la valeur ' +
    'brute pour que le refus reste auditable. Ces lignes sont écartées des points ' +
    'affichés ci-dessus, pas servies à vide.'
  );
}

/**
 * Strike d'une ligne de la structure par terme (F171, Z1-9).
 *
 * Le back choisit la jambe call et la jambe put À LA MONNAIE SÉPARÉMENT, après
 * retrait des sentinelles qui ne frappent qu'une jambe. Mesuré au MCP le
 * 28/12/2026 sur EOG : les QUINZE échéances servent deux strikes différents
 * (31/12 : call 148, put 147 ; 17/12/2027 : call 150, put 135). Un seul
 * strike en colonne faisait lire l'IV du put à 135 comme celle du strike 150.
 * Deux strikes égaux (ou une seule jambe) : un nombre ; deux strikes
 * différents : les deux, chacun nommé par sa jambe.
 */
export function strikeCellText(point) {
  const call = point?.call?.strike ?? null;
  const put = point?.put?.strike ?? null;
  if (call != null && put != null && call !== put) {
    return `call ${formatNumber(call, 2)} · put ${formatNumber(put, 2)}`;
  }
  return formatNumber(call ?? put, 2);
}

// --- Lecture du payload -----------------------------------------------------

/** Un contrat servi — même forme pour une jambe à la monnaie et un point de skew. */
function contractPoint(raw) {
  if (!raw) return null;
  return {
    contract: raw.contract ?? null,
    side: raw.side ?? null,
    strike: raw.strike ?? null,
    moneyness: raw.moneyness ?? null,
    impliedVolatility: raw.implied_volatility ?? null,
    impliedVolatilityRefusedReason: raw.implied_volatility_unavailable_reason ?? null,
    impliedVolatilitySource: raw.implied_volatility_source ?? null,
    inTheMoney: raw.in_the_money ?? null,
    bid: raw.bid ?? null,
    ask: raw.ask ?? null,
    lastPrice: raw.last_price ?? null,
    volume: raw.volume ?? null,
    openInterest: raw.open_interest ?? null,
    currency: raw.currency ?? null,
    contractSize: raw.contract_size ?? null,
    asOf: raw.as_of ?? null,
    ageDays: raw.age_days ?? null,
    stale: raw.stale ?? null,
  };
}

function chainCoverage(raw) {
  const c = raw ?? {};
  return {
    contracts: c.contracts ?? null,
    sentinel: c.implied_volatility_sentinel ?? null,
    sentinelRate: c.implied_volatility_sentinel_rate ?? null,
    missing: c.implied_volatility_missing ?? null,
    staleContracts: c.stale_contracts ?? null,
    staleRate: c.stale_rate ?? null,
    ageDaysMax: c.age_days_max ?? null,
    ageMeasurable: c.age_measurable ?? null,
  };
}

/** Une jambe de `comparison`, avec sa BASE et son HORIZON servis par le back. */
function comparisonLeg(raw, { fractionKey = null } = {}) {
  if (!raw) return null;
  return {
    basis: raw.basis ?? null,
    value: raw.value ?? null,
    unit: raw.unit ?? null,
    valueSourceFraction: fractionKey ? (raw[fractionKey] ?? null) : null,
    unitNote: raw.unit_note ?? null,
    horizon: raw.horizon ?? null,
    legSelection: raw.leg_selection ?? null,
    expiration: raw.expiration ?? null,
    daysToExpiry: raw.days_to_expiry ?? null,
    asOf: raw.as_of ?? null,
    ageDays: raw.age_days ?? null,
    stale: raw.stale ?? null,
    refusedReason: raw.unavailable_reason ?? null,
    source: raw.source ?? null,
  };
}

/**
 * LE PAYLOAD → CE QUE L'ÉCRAN LIT. Une seule forme, tous les cas.
 *
 * On ne rend pas une forme par classification : le back sert ses blocs de
 * STRUCTURE même vides, et un champ qui apparaît et disparaît force le
 * composant à tester la présence avant la valeur — c'est là que naissent
 * les replis à zéro.
 *
 * Deux états sortent du payload et sont rendus à part, parce qu'ils ne sont pas
 * des payloads :
 *
 *   `symbolUnknown` — 404 NU posé par `fetchTickerImpliedVolatility`
 *   `null`          — rien n'est encore arrivé
 */
export function impliedVolatilityView(response) {
  if (!response) return null;
  if (response.symbolUnknown) {
    return { state: 'symbol_unknown', detail: response.detail ?? null };
  }
  const d = response.data;
  if (!d) return null;

  const ts = d.term_structure ?? {};
  const sk = d.skew ?? null;
  const cmp = d.comparison ?? {};

  return {
    state: 'payload',
    symbol: d.symbol ?? null,
    resolvedSymbol: d.resolved_symbol ?? null,
    classification: d.classification ?? null,
    unavailableReason: d.unavailable_reason ?? null,
    shapeVersion: d.shape_version ?? null,
    computedAt: d.computed_at ?? null,
    underlying: {
      price: d.underlying?.price ?? null,
      priceSource: d.underlying?.price_source ?? null,
      currency: d.underlying?.currency ?? null,
      exchange: d.underlying?.exchange ?? null,
      quoteType: d.underlying?.quote_type ?? null,
      exchangeTimezone: d.underlying?.exchange_timezone ?? null,
    },
    expirations: {
      available: d.expirations?.available ?? [],
      availableCount: d.expirations?.available_count ?? null,
      measured: d.expirations?.measured ?? [],
      measuredCount: d.expirations?.measured_count ?? null,
      maxMeasured: d.expirations?.max_measured ?? null,
      gapsDays: d.expirations?.gaps_days ?? [],
    },
    termStructure: {
      points: (ts.points ?? []).map((p) => ({
        expiration: p.expiration ?? null,
        daysToExpiry: p.days_to_expiry ?? null,
        call: contractPoint(p.call_at_the_money),
        put: contractPoint(p.put_at_the_money),
        stale: p.stale ?? null,
        coverage: chainCoverage(p.coverage),
      })),
      pointsServed: ts.points_served ?? null,
      pointsStale: ts.points_stale ?? null,
      pointsAllFresh: ts.points_all_fresh ?? null,
    },
    skew: sk
      ? {
          expiration: sk.expiration ?? null,
          moneynessBand: sk.moneyness_band ?? [],
          points: (sk.points ?? []).map(contractPoint),
          pointsServed: sk.points_served ?? null,
          pointsStale: sk.points_stale ?? null,
          pointsStaleRate: sk.points_stale_rate ?? null,
          measure: sk.skew_measure ?? null,
          measureRefusedReason: sk.skew_measure_unavailable_reason ?? null,
        }
      : null,
    comparison: {
      implied: comparisonLeg(cmp.implied, { fractionKey: 'value_source_fraction' }),
      realizedModel: comparisonLeg(cmp.realized_model),
      differencePoints: cmp.difference_points ?? null,
      differenceUnit: cmp.difference_unit ?? null,
      // Servie TELLE QUELLE. Le back sert `interpretation: null` et dit
      // pourquoi dans `interpretation_note` : on relaie, on ne comble pas.
      interpretation: cmp.interpretation ?? null,
      interpretationNote: cmp.interpretation_note ?? null,
      comparable: cmp.comparable ?? null,
      mismatches: cmp.mismatches ?? [],
      mismatchNote: cmp.mismatch_note ?? null,
    },
    coverage: chainCoverage(d.coverage),
    params: {
      staleAfterDays: d.params?.stale_after_days ?? null,
      sentinelCeiling: d.params?.sentinel_ceiling ?? null,
      sentinelMeasured: d.params?.sentinel_measured ?? null,
      moneynessBand: d.params?.moneyness_band ?? [],
      maxExpirationsMeasured: d.params?.max_expirations_measured ?? null,
      annualization: d.params?.implied_volatility_annualization ?? null,
    },
    // Les trois notes et les cinq champs refusés sont servis VERBATIM : les
    // reformuler ferait diverger deux descriptions du même compromis (même
    // règle que les hypothèses de `/risk-metrics` et que `fx.approximation`).
    notes: Object.entries(d.notes ?? {}).map(([key, text]) => ({ key, text })),
    refused: Object.entries(d.refused ?? {}).map(([key, text]) => ({ key, text })),
  };
}

/**
 * LES DEUX JAMBES, CÔTE À CÔTE, CHACUNE AVEC SON ÉTIQUETTE DE BASE.
 *
 * L'ordre est celui du payload, et il n'ordonne rien : la jambe
 * implicite d'abord parce que c'est la case, la jambe modèle ensuite parce
 * qu'elle est le point de comparaison servi avec elle.
 *
 * Aucune des deux ne sort sans sa base ni son horizon. C'est la seule chose
 * qui empêche de lire deux lignes de pourcentages comme deux versions du même
 * chiffre.
 */
export function comparisonRows(view) {
  const c = view?.comparison;
  if (!c) return [];
  const rows = [];
  if (c.implied) {
    rows.push({
      key: 'implied',
      basis: c.implied.basis,
      text: legValueText(c.implied.value),
      // `missing` est posé sur la VALEUR, jamais sur la chaîne rendue : tester
      // `text === '—'` ferait dépendre un état de la sortie d'un formateur.
      missing: isMissing(c.implied.value),
      unit: c.implied.unit,
      horizon: c.implied.horizon,
      expiration: c.implied.expiration,
      daysToExpiry: c.implied.daysToExpiry,
      asOf: c.implied.asOf,
      ageDays: c.implied.ageDays,
      stale: c.implied.stale,
      legSelection: c.implied.legSelection,
      refusedReason: c.implied.refusedReason,
      source: c.implied.source,
    });
  }
  if (c.realizedModel) {
    rows.push({
      key: 'realized_model',
      basis: c.realizedModel.basis,
      text: legValueText(c.realizedModel.value),
      missing: isMissing(c.realizedModel.value),
      unit: c.realizedModel.unit,
      horizon: c.realizedModel.horizon,
      expiration: null,
      daysToExpiry: null,
      asOf: c.realizedModel.asOf,
      ageDays: null,
      stale: null,
      legSelection: null,
      refusedReason: c.realizedModel.refusedReason,
      source: c.realizedModel.source,
    });
  }
  return rows;
}

/**
 * L'ÉCART, EN POINTS, SANS LECTURE.
 *
 * Le back sert `interpretation: null` et son unité en clair. On rend la
 * soustraction et l'unité servie, et rien de plus. Pas de signe ajouté par le
 * front au-delà de celui du nombre, pas de teinte, pas de flèche : ce serait
 * une lecture là où le back refuse d'en servir une.
 */
export function differenceText(view) {
  const c = view?.comparison;
  if (!c || isMissing(c.differencePoints)) return null;
  return `${formatNumber(c.differencePoints, 2)}`;
}

/**
 * CE QUI EMPÊCHE DE RAPPROCHER LES DEUX JAMBES, servi par le back.
 *
 * `comparable` vaut faux sur les six cotations mesurées, et l'unique décalage
 * servi est `horizon_mismatch`. On rend la liste des décalages et la phrase du
 * back ; on n'écrit pas de seconde explication à côté de la sienne.
 */
export function mismatchView(view) {
  const c = view?.comparison;
  if (!c) return null;
  return {
    comparable: c.comparable,
    mismatches: c.mismatches ?? [],
    note: c.mismatchNote,
    interpretationNote: c.interpretationNote,
  };
}

/**
 * UN REFUS D'UNE MOITIÉ N'EFFACE JAMAIS L'AUTRE.
 *
 * Mesuré le 2026-10-10 : `RIO.L` et `AIXA.DE` ne listent aucune option — leur
 * jambe implicite est entièrement vide — et servent pourtant leur GARCH
 * (**23,14 %** et **57,07 %**) dans la MÊME réponse. Un écran qui masquerait la
 * carte entière sur l'absence d'options jetterait un chiffre qui est là.
 *
 * Cette fonction dit donc ce qui reste à montrer, et jamais « rien ».
 */
export function halvesView(view) {
  const c = view?.comparison;
  const implied = !isMissing(c?.implied?.value);
  const realized = !isMissing(c?.realizedModel?.value);
  return {
    implied,
    realized,
    both: implied && realized,
    none: !implied && !realized,
  };
}
