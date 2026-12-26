/**
 * LECTURE DE `/api/v1/screener/global` — logique PURE, zéro rendu.
 *
 * Même forme que `benchmarkComposition.js`, `nonUsCoverage.js` et
 * `discovery.js` : le dépôt n'a pas de lanceur de tests React, donc tout ce qui
 * se vérifie vit ici en fonctions pures et `check:screener-global` les rejoue
 * sur les payloads RÉELS figés dans `scripts/fixtures/`.
 *
 * LES CINQ RÈGLES DE CET ÉCRAN, ET ELLES SONT TOUTES ICI PLUTÔT QUE DANS LE JSX
 * ----------------------------------------------------------------------------
 * 1. AUCUNE COLONNE DE CRITÈRE. `criterion_values_served` vaut `false` sur
 *    chaque réponse et le vaudra toujours : la clé `fields` du corps POST est
 *    ignorée par la source (3 champs demandés, 1 présent, et ce 1 est
 *    `symbol`). Ce module ne construit donc aucune ligne de valeur de critère ;
 *    il construit `filtersAppliedView` — « voilà ce que j'ai DEMANDÉ » — et
 *    `coverageView` — « voilà combien de lignes portaient la question ».
 * 2. DEUX UNITÉS, JAMAIS UNE. Le prix porte `price_unit` (qui peut être une
 *    SOUS-UNITÉ : `GBp`, `ZAc`, `ILA`, `KWF`), la capitalisation porte
 *    `market_cap_unit`, qui est l'unité MAJEURE de la même devise. Et
 *    `reporting_currency` n'est l'unité de RIEN : c'est la devise des comptes,
 *    `SHEL.L` cotant en `GBp`, capitalisé en `GBP` et publiant en `USD`.
 *    `aggregateSymbol` de `format.js` n'est PAS utilisé ici, et c'est le point :
 *    il rend une chaîne vide sur une cotation en sous-unité parce que le reste
 *    du dépôt n'a pas l'unité de l'agrégat. Cette route la SERT.
 * 3. JAMAIS `0` POUR UN `null`. Chaque champ absent porte sa raison dans
 *    `unavailable_reasons`, et `reasonFor` la rend disponible à la cellule —
 *    donc aucun tiret nu, contrairement aux trois lignes de `ValuationTab.jsx`
 *    qui en affichent sans raison faute d'une prop pour la porter.
 * 4. UNE LISTE VIDE N'EST PAS UN VERDICT. `zeroView` lit `zero_reason` et ne
 *    conclut rien par défaut.
 * 5. LA COUVERTURE S'AFFICHE TOUJOURS, pas seulement à zéro.
 *
 * Et une règle de méthode : on teste la VALEUR D'ÉCHEC, jamais l'inégalité au
 * chemin heureux. Front #65 a payé l'inverse.
 */

import { formatLargeNumber, formatNumber, formatCurrency } from './format.js';
import {
  capUnitRuleLabel,
  capUnitRuleShort,
  criterionUnitHint,
  criterionUnitLabel,
  fieldUnavailableLabel,
  operatorLabel,
  referentialLabel,
  refusalReasonLabel,
  regionLabel,
  routeUnavailableLabel,
  sourceKindLabel,
  yahooSectorLabel,
  zeroReasonLabel,
  zeroReasonLever,
  RETRYABLE_UNAVAILABLE,
} from '../components/screener/globalScreenerLabels.js';

/** Les quatre champs de périmètre, dans l'ordre où le back les sert. */
export const SCOPE_FIELDS = ['region', 'exchange', 'sector', 'industry'];

export const SCOPE_FIELD_LABELS = {
  region: 'Région de cotation',
  exchange: 'Place',
  sector: 'Secteur',
  industry: 'Industrie',
};

/** Un tiret, et il ne sort jamais seul : la raison l'accompagne toujours. */
const DASH = '—';

function isNumber(value) {
  return typeof value === 'number' && !Number.isNaN(value);
}

/**
 * LA RAISON D'UN CHAMP ABSENT, PAR SON NOM DE CHAMP.
 *
 * `unavailable_reasons` est un dictionnaire `{champ: raison}` servi par ligne.
 * Un champ qui n'y figure pas n'a pas de raison parce qu'il n'en a pas besoin.
 */
export function reasonFor(item, field) {
  const reasons = item && item.unavailable_reasons;
  if (!reasons || typeof reasons !== 'object') return null;
  const code = reasons[field];
  if (!code) return null;
  return { code, label: fieldUnavailableLabel(code) };
}

/**
 * LE CONTRAT SERVI SUR CHAQUE RÉPONSE — construit, jamais écrit en dur.
 *
 * `criterionValuesServed` vaut `false` partout, et la phrase d'écran se bâtit
 * depuis `criterion_values_reason`. Si un jour la source servait les valeurs,
 * cet écran changerait de lui-même au lieu de mentir dans un sens ou l'autre.
 */
export function contractView(payload) {
  if (!payload) {
    return {
      served: false,
      criterionValuesServed: null,
      criterionValuesReason: null,
      criterionValuesLabel: null,
      sourceKind: null,
      sourceKindLabel: null,
      referential: null,
      referentialLabel: null,
      yearRangeBasis: null,
      yearRangeBasisReason: null,
      source: null,
      note: null,
    };
  }
  const reason = payload.criterion_values_reason ?? null;
  return {
    served: true,
    criterionValuesServed: payload.criterion_values_served ?? null,
    criterionValuesReason: reason,
    criterionValuesLabel: reason ? fieldUnavailableLabel(reason) : null,
    sourceKind: payload.source_kind ?? null,
    sourceKindLabel: sourceKindLabel(payload.source_kind),
    referential: payload.referential ?? null,
    referentialLabel: referentialLabel(payload.referential),
    yearRangeBasis: payload.high_low_52w_basis ?? null,
    yearRangeBasisReason: payload.high_low_52w_basis_unavailable_reason ?? null,
    source: payload.source ?? null,
    note: payload.note ?? null,
  };
}

/**
 * LE PÉRIMÈTRE DEMANDÉ, TEL QUE LE BACK LE RELAIE.
 *
 * Il le sert en retour (`scope`) plutôt que de laisser le front supposer que sa
 * requête est bien celle qui a tourné. `scope_total` est le nombre de lignes du
 * périmètre AVANT toute borne : c'est le dénominateur de toute la couverture, et
 * il peut valoir `null` quand le comptage lui-même n'a pas abouti.
 */
export function scopeView(payload) {
  const scope = (payload && payload.scope) || {};
  const entries = SCOPE_FIELDS.filter((field) => scope[field]).map((field) => ({
    field,
    fieldLabel: SCOPE_FIELD_LABELS[field],
    value: scope[field],
    display:
      field === 'region'
        ? regionLabel(scope[field])
        : field === 'sector'
          ? yahooSectorLabel(scope[field])
          : scope[field],
  }));
  const scopeTotal = payload && isNumber(payload.scope_total) ? payload.scope_total : null;
  const total = payload && isNumber(payload.total) ? payload.total : null;
  return {
    entries,
    count: entries.length,
    scopeTotal,
    scopeTotalDisplay: scopeTotal === null ? DASH : formatNumber(scopeTotal, 0),
    total,
    totalDisplay: total === null ? DASH : formatNumber(total, 0),
    // Sans borne, le total du filtre est celui du périmètre. L'écrire comme un
    // CONSTAT servi, pas comme un invariant : les deux comptes viennent de deux
    // requêtes et la source peut bouger entre les deux.
    totalEqualsScope: total !== null && scopeTotal !== null && total === scopeTotal,
  };
}

/**
 * CE QUI A ÉTÉ DEMANDÉ — et jamais « ce que ça vaut ».
 *
 * `filters_applied` ne porte pas de libellé : il porte `criterion`,
 * `yahoo_field`, `operator`, `value` et `unit`. Le libellé vient de
 * `/options`, seule autorité, passé ici en second argument. Sans lui la ligne
 * s'affiche sous son identifiant de paramètre — qui est exactement ce que
 * l'utilisateur a saisi dans le formulaire, donc pas une clé opaque.
 */
export function filtersAppliedView(payload, criteria) {
  const applied = (payload && payload.filters_applied) || [];
  const byName = criteriaIndex(criteria);
  const rows = applied.map((filter) => {
    const known = byName[filter.criterion] || null;
    const unit = filter.unit ?? null;
    return {
      criterion: filter.criterion,
      label: known ? known.label : null,
      yahooField: filter.yahoo_field ?? null,
      operator: filter.operator ?? null,
      operatorLabel: operatorLabel(filter.operator),
      value: isNumber(filter.value) ? filter.value : null,
      unit,
      unitLabel: criterionUnitLabel(unit),
      display: filterDisplay(filter),
    };
  });
  return { count: rows.length, rows, any: rows.length > 0 };
}

/** « plafond 3 » / « plancher 10 % » — l'unité est SERVIE, jamais supposée. */
export function filterDisplay(filter) {
  if (!filter) return null;
  const bound = operatorLabel(filter.operator);
  const unit = criterionUnitLabel(filter.unit);
  const value = isNumber(filter.value) ? formatNumber(filter.value, 2) : DASH;
  const tail = unit === '%' ? `${value} %` : value;
  return bound ? `${bound} ${tail}` : tail;
}

/** Les critères de `/options`, indexés par leur nom de paramètre. */
export function criteriaIndex(criteria) {
  const list = Array.isArray(criteria) ? criteria : [];
  const out = {};
  list.forEach((criterion) => {
    if (criterion && criterion.criterion) out[criterion.criterion] = criterion;
  });
  return out;
}

/**
 * LA COUVERTURE DU CRITÈRE — SERVIE TOUJOURS, PAS SEULEMENT À ZÉRO.
 *
 * C'est l'équivalent exact de la barre de couverture du sous-onglet Benchmark,
 * et pour la même raison : dire qu'une absence arrive sans dire à quel point
 * laisse lire « le critère est rare » là où il faut lire « la question n'a pas
 * pu être posée ». Mesuré sur `JPX` : 3 433 des 3 834 lignes portent la dette
 * nette/EBITDA, donc 401 sortent de la liste sans qu'aucune valeur ne soit
 * fausse.
 *
 * Aucun de ces nombres n'est écrit ici : ils sont servis, et la part manquante
 * est hachurée plutôt que coloriée — une hachure est une absence, pas une
 * donnée.
 */
export function coverageView(payload, criteria) {
  const coverage = (payload && payload.criteria_coverage) || [];
  const byName = criteriaIndex(criteria);
  const scope = scopeView(payload);
  const rows = coverage.map((entry) => {
    const known = byName[entry.criterion] || null;
    const withCount = isNumber(entry.rows_with_criterion) ? entry.rows_with_criterion : null;
    const withoutCount = isNumber(entry.rows_without_criterion)
      ? entry.rows_without_criterion
      : null;
    const base = scope.scopeTotal;
    const share = withCount !== null && base !== null && base > 0 ? withCount / base : null;
    return {
      criterion: entry.criterion,
      label: known ? known.label : null,
      yahooField: entry.yahoo_field ?? null,
      withCount,
      withoutCount,
      withDisplay: withCount === null ? DASH : formatNumber(withCount, 0),
      withoutDisplay: withoutCount === null ? DASH : formatNumber(withoutCount, 0),
      scopeTotal: base,
      share,
      // La largeur de la barre PORTANTE, bornée au segment [0, 1] parce que
      // c'est une part d'un dénominateur servi — et jamais un plafonnement de
      // valeur, qui masquerait une donnée.
      barPct: share === null ? null : Math.max(0, Math.min(1, share)),
      shareDisplay: share === null ? DASH : `${formatNumber(share * 100, 2)} %`,
      line: coverageLine(entry, base),
      // Le cas qui dit « la question n'a pas pu être posée » plutôt que
      // « le critère est rare » : AUCUNE ligne du périmètre ne le porte.
      noRowCarriesIt: withCount === 0,
      countsServed: withCount !== null,
    };
  });
  // Le maillon faible : le critère que le moins de lignes portent. C'est lui
  // qui explique la chute du total, et le seul levier de l'utilisateur.
  const counted = rows.filter((row) => row.countsServed);
  const weakest = counted.length
    ? counted.reduce((worst, row) => (row.withCount < worst.withCount ? row : worst))
    : null;
  return {
    shown: rows.length > 0,
    count: rows.length,
    rows,
    weakest,
    anyExcluded: rows.some((row) => isNumber(row.withoutCount) && row.withoutCount > 0),
  };
}

/** La phrase de couverture, entièrement construite depuis les comptes servis. */
export function coverageLine(entry, scopeTotal) {
  if (!entry) return null;
  const withCount = isNumber(entry.rows_with_criterion) ? entry.rows_with_criterion : null;
  const withoutCount = isNumber(entry.rows_without_criterion)
    ? entry.rows_without_criterion
    : null;
  if (withCount === null) {
    return 'Le compte des lignes qui portent ce critère n’est pas servi pour ce périmètre.';
  }
  const base = isNumber(scopeTotal) ? scopeTotal : null;
  const head =
    base === null
      ? `${formatNumber(withCount, 0)} lignes du périmètre portent ce critère.`
      : `${formatNumber(withCount, 0)} des ${formatNumber(base, 0)} lignes du périmètre portent ce critère.`;
  if (withoutCount === null) return head;
  if (withoutCount === 0) {
    return `${head} Aucune ligne n’en est dépourvue : la borne ne retire personne pour absence de donnée.`;
  }
  return `${head} ${formatNumber(withoutCount, 0)} n’en portent pas et sortent de la liste sans qu’aucune de leurs valeurs ne soit fausse.`;
}

/**
 * POURQUOI LA LISTE EST VIDE — et surtout, laquelle des sept raisons.
 *
 * Aucune valeur par défaut : une raison inconnue est rendue sans libellé et
 * sans levier, exactement comme la sixième valeur d'indisponibilité du
 * sous-onglet Benchmark. Conclure « bornes trop étroites » faute de mieux
 * renverrait chercher la cause au mauvais endroit.
 */
export function zeroView(payload) {
  const items = (payload && payload.items) || [];
  const reason = (payload && payload.zero_reason) || null;
  return {
    isEmpty: items.length === 0,
    reason,
    label: zeroReasonLabel(reason),
    lever: zeroReasonLever(reason),
    // La distinction que back #132 a payée : « la question n'a pas pu être
    // posée » n'est pas « rien ne correspond ».
    questionCouldNotBeAsked: reason === 'aucune_ligne_du_perimetre_ne_porte_le_critere',
    // Une liste vide SANS raison servie n'est jamais présentée comme un verdict.
    unexplained: items.length === 0 && !reason,
  };
}

/**
 * UNE PANNE DE SOURCE N'EST PAS UN ZÉRO DE PRÉSÉLECTION.
 *
 * Le back les sépare dans le payload (`unavailable_reason` d'un côté,
 * `zero_reason` de l'autre, jamais les deux) et l'écran doit les séparer aussi :
 * les confondre ferait croire qu'aucune société ne passe les bornes.
 */
export function unavailableView(payload) {
  const reason = (payload && payload.unavailable_reason) || null;
  if (!reason) return { available: true, reason: null, label: null, retryable: false };
  return {
    available: false,
    reason,
    label: routeUnavailableLabel(reason),
    retryable: RETRYABLE_UNAVAILABLE.has(reason),
  };
}

/**
 * UN REFUS EN 422 — ET IL ARRIVE SOUS DEUX FORMES, MESURÉES.
 *
 * `detail` est une CHAÎNE quand c'est la route qui refuse (borne monétaire,
 * place morte, tri inconnu, périmètre absent) et une LISTE d'erreurs pydantic
 * quand c'est la validation de FastAPI (`limit=251`, `order=xxx`). Ne lire que
 * la première laisserait l'écran muet sur la seconde, qui est exactement celle
 * qu'un utilisateur déclenche en tapant un nombre.
 */
export function refusalView(error) {
  const detail = error && (error.refusedDetail ?? error.detail ?? null);
  if (detail === null || detail === undefined) {
    return { refused: false, messages: [], kind: null };
  }
  if (typeof detail === 'string') {
    return { refused: true, messages: [detail], kind: 'route' };
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const field = Array.isArray(entry.loc) ? entry.loc[entry.loc.length - 1] : null;
        const message = entry.msg || null;
        if (!message) return null;
        return field ? `${field} : ${message}` : message;
      })
      .filter(Boolean);
    return { refused: true, messages, kind: 'validation' };
  }
  return { refused: true, messages: [], kind: null };
}

/**
 * UNE LIGNE DE COTATION — ET RIEN D'AUTRE.
 *
 * Chaque champ numérique sort par `formatCurrency` ou `formatNumber` de
 * `format.js`, l'unique site de format du dépôt, et chaque absence sort avec sa
 * raison. Deux unités distinctes par ligne, plus une devise de publication qui
 * n'est l'unité de rien.
 */
export function itemsView(payload) {
  const items = (payload && payload.items) || [];
  const rows = items.map((item) => {
    const priceUnit = item.price_unit ?? null;
    const capUnit = item.market_cap_unit ?? null;
    const capRule = item.market_cap_unit_rule ?? null;
    const price = isNumber(item.price) ? item.price : null;
    const marketCap = isNumber(item.market_cap) ? item.market_cap : null;
    return {
      symbol: item.symbol ?? null,
      name: item.name ?? null,
      exchange: item.exchange ?? null,
      exchangeName: item.exchange_name ?? null,
      market: item.market ?? null,
      quoteType: item.quote_type ?? null,
      metricsSource: item.metrics_source ?? null,

      price,
      priceUnit,
      // Le prix porte SON unité, qui peut être une sous-unité. `formatCurrency`
      // rend un code servi tel quel après le montant (« 3 596,50 GBp ») et ne
      // convertit rien.
      priceDisplay: price === null ? DASH : formatCurrency(price, priceUnit, 2),
      priceReason: reasonFor(item, 'price'),
      priceUnitReason: reasonFor(item, 'price_unit'),
      priceIsSubUnit: capRule === 'unite_majeure_mesuree',

      marketCap,
      marketCapUnit: capUnit,
      // La capitalisation porte l'AUTRE unité. Jamais `aggregateSymbol`, qui
      // rendrait une chaîne vide sur une cotation en sous-unité : cette route
      // sert l'unité, donc on la sert.
      marketCapDisplay:
        marketCap === null ? DASH : formatLargeNumber(marketCap, capUnit || ''),
      marketCapReason: reasonFor(item, 'market_cap'),
      marketCapUnitReason: reasonFor(item, 'market_cap_unit'),
      capUnitRule: capRule,
      capUnitRuleLabel: capUnitRuleLabel(capRule),
      capUnitRuleShort: capUnitRuleShort(capRule),
      // La règle qui dit que l'unité MAJEURE n'a pas été mesurée pour cette
      // devise : l'unité servie est alors la devise de cotation, reprise telle
      // quelle. Ce n'est pas un défaut de la ligne, c'est l'état de la mesure.
      capUnitMeasured: capRule === 'unite_majeure_mesuree',

      reportingCurrency: item.reporting_currency ?? null,
      // `reporting_currency` n'est l'unité de RIEN. On ne la signale que
      // lorsqu'elle DIFFÈRE de l'unité de la capitalisation : l'identité
      // n'enseigne rien, et c'est la règle du `currency_basis` de la couverture
      // hors US.
      reportingDiffers: Boolean(
        item.reporting_currency && capUnit && item.reporting_currency !== capUnit
      ),

      peTrailing: numberCell(item, 'pe_trailing', 2),
      forwardPe: numberCell(item, 'forward_pe', 2),
      priceToBook: numberCell(item, 'price_to_book', 2),
      // F164-2 : BPA et actif net par action sont dans l'unité MAJEURE de la
      // cotation, jamais dans sa sous-unité. Mesuré sur les 14 lignes à
      // sous-unité de la fixture (LSE, JNB) : cours / 100 ÷ BPA = le P/E servi
      // et cours / 100 ÷ actif net = le P/B servi, à la 6e décimale (SHEL.L :
      // 10,547 ; BHG.JO : 21,932). Écrire « GBp » à côté d'un BPA en livres le
      // faussait d'un facteur 100. L'unité majeure est celle que la source sert
      // pour la capitalisation ; si elle ne la sert pas, montant nu.
      epsTrailing12m: currencyCell(item, 'eps_trailing_12m', perShareUnit(priceUnit, capUnit, capRule)),
      bookValuePerShare: currencyCell(item, 'book_value_per_share', perShareUnit(priceUnit, capUnit, capRule)),
      dividendYieldPct: percentCell(item, 'dividend_yield_pct'),
      volume: numberCell(item, 'volume', 0),
      averageVolume3m: numberCell(item, 'average_volume_3m', 0),
      fiftyTwoWeekLow: currencyCell(item, 'fifty_two_week_low', priceUnit),
      fiftyTwoWeekHigh: currencyCell(item, 'fifty_two_week_high', priceUnit),
    };
  });
  return {
    count: rows.length,
    rows,
    // Combien de lignes servent une capitalisation dont l'unité majeure n'a pas
    // été mesurée. Compté et dit, plutôt que signalé ligne à ligne en silence.
    unmeasuredCapUnits: rows.filter(
      (row) => row.marketCap !== null && row.capUnitRule === 'devise_de_cotation'
    ).length,
    subUnitQuotes: rows.filter((row) => row.capUnitMeasured).length,
  };
}

function cell(item, field, display) {
  const value = isNumber(item[field]) ? item[field] : null;
  const reason = reasonFor(item, field);
  return {
    value,
    display: value === null ? DASH : display(value),
    reason,
    // Un tiret ne sort JAMAIS sans sa raison. Quand le back n'en nomme aucune,
    // le drapeau le dit plutôt que de laisser l'écran muet — c'est le défaut
    // des trois lignes de `ValuationTab.jsx` qu'on ne refait pas ici.
    dashWithoutReason: value === null && reason === null,
  };
}

function numberCell(item, field, decimals) {
  return cell(item, field, (value) => formatNumber(value, decimals));
}

/**
 * Unité d'un montant par action. Cotation en sous-unité (la règle servie
 * `unite_majeure_mesuree` le dit) : l'unité majeure servie pour la
 * capitalisation. Toute autre cotation : son propre code.
 */
export function perShareUnit(priceUnit, capUnit, capRule) {
  // La règle SERVIE dit si la cotation est en sous-unité (aucune table ici).
  if (capRule === 'unite_majeure_mesuree') return capUnit ?? null;
  return priceUnit ?? null;
}

function currencyCell(item, field, unit) {
  return cell(item, field, (value) => formatCurrency(value, unit, 2));
}

/**
 * Le rendement du dividende est servi DÉJÀ en pourcentage (`dividendYield`
 * vaut 3.22 pour 3,22 %), et sans signe : un rendement n'est pas une variation.
 */
function percentCell(item, field) {
  return cell(item, field, (value) => `${formatNumber(value, 2)} %`);
}

/**
 * LA PAGINATION — bornée par le `page_size_max` SERVI, jamais par un 250 écrit
 * ici. La source refuse 251 en « size is too large » et le back borne avant
 * d'appeler ; recopier le plafond dans le front en ferait une troisième
 * autorité.
 */
export function paginationView(payload) {
  const total = payload && isNumber(payload.total) ? payload.total : null;
  const limit = payload && isNumber(payload.limit) ? payload.limit : null;
  const offset = payload && isNumber(payload.offset) ? payload.offset : null;
  const pageSizeMax = payload && isNumber(payload.page_size_max) ? payload.page_size_max : null;
  const served = ((payload && payload.items) || []).length;
  const from = offset === null || served === 0 ? null : offset + 1;
  const to = offset === null || served === 0 ? null : offset + served;
  return {
    total,
    limit,
    offset,
    pageSizeMax,
    served,
    from,
    to,
    hasPrevious: offset !== null && limit !== null && offset > 0,
    hasNext: total !== null && offset !== null && limit !== null && offset + limit < total,
    line:
      from === null || to === null
        ? null
        : total === null
          ? `Lignes ${formatNumber(from, 0)} à ${formatNumber(to, 0)}`
          : `Lignes ${formatNumber(from, 0)} à ${formatNumber(to, 0)} sur ${formatNumber(total, 0)}`,
  };
}

/**
 * LE VOCABULAIRE SERVI PAR `/options` — ET LES LISTES MORTES COMME MORTES.
 *
 * Une région déclarée par la bibliothèque qui rend zéro EN SILENCE doit être
 * distinguable d'une région qui n'existe pas. C'est tout l'objet des trois
 * champs `*_declared_but_empty`, et c'est pour ça que les valeurs mortes sont
 * rendues — désactivées, jamais escamotées.
 */
export function optionsView(options) {
  if (!options) {
    return {
      served: false,
      regions: [],
      exchanges: [],
      sectors: [],
      industries: [],
      criteria: [],
      refused: [],
      pageSizeMax: null,
      deadCounts: { regions: 0, exchanges: 0, industries: 0 },
      note: null,
    };
  }
  const list = (value) => (Array.isArray(value) ? value : []);
  const dead = {
    regions: new Set(list(options.regions_declared_but_empty)),
    exchanges: new Set(list(options.exchanges_declared_but_empty)),
    industries: new Set(list(options.industries_declared_but_empty)),
  };
  const choices = (values, deadSet, display) => [
    ...list(values).map((value) => ({
      value,
      label: display(value),
      dead: false,
    })),
    ...[...deadSet].map((value) => ({
      value,
      label: display(value),
      dead: true,
    })),
  ];
  return {
    served: true,
    regions: choices(options.regions, dead.regions, regionLabel),
    exchanges: choices(options.exchanges, dead.exchanges, (code) => code),
    // Les onze secteurs sont tous vivants : le back ne sert aucune liste morte
    // pour eux, et un ensemble vide en dur serait une affirmation gratuite —
    // on lit le champ absent comme un ensemble vide, ce qu'il est.
    sectors: choices(options.sectors, new Set(), yahooSectorLabel),
    industries: choices(options.industries, dead.industries, (label) => label),
    criteria: list(options.criteria).map((criterion) => ({
      criterion: criterion.criterion,
      label: criterion.label ?? null,
      yahooField: criterion.yahoo_field ?? null,
      operator: criterion.operator ?? null,
      operatorLabel: operatorLabel(criterion.operator),
      unit: criterion.unit ?? null,
      unitLabel: criterionUnitLabel(criterion.unit),
      unitHint: criterionUnitHint(criterion.unit),
    })),
    refused: list(options.criteria_refused).map((refusal) => ({
      criterion: refusal.criterion,
      reason: refusal.unavailable_reason ?? null,
      label: refusalReasonLabel(refusal.unavailable_reason),
    })),
    pageSizeMax: isNumber(options.page_size_max) ? options.page_size_max : null,
    deadCounts: {
      regions: dead.regions.size,
      exchanges: dead.exchanges.size,
      industries: dead.industries.size,
    },
    note: options.note ?? null,
  };
}

/**
 * LA PHRASE QUI DIT CE QU'EST UNE VALEUR MORTE — construite depuis les comptes
 * servis, et jamais depuis un nombre écrit ici.
 */
export function deadValuesLine(view) {
  if (!view || !view.served) return null;
  const { regions, exchanges, industries } = view.deadCounts;
  const parts = [];
  if (regions) parts.push(`${formatNumber(regions, 0)} régions`);
  if (exchanges) parts.push(`${formatNumber(exchanges, 0)} places`);
  if (industries) parts.push(`${formatNumber(industries, 0)} libellés d’industrie`);
  if (parts.length === 0) return null;
  return `${parts.join(', ')} sont DÉCLARÉS par la bibliothèque amont et rendent zéro ligne en silence chez la source. Ils sont affichés, désactivés : une valeur muette n’est pas une valeur qui n’existe pas.`;
}

/** Les critères REFUSÉS, groupés par raison : six raisons, dix-neuf bornes. */
export function refusedGroups(view) {
  const refused = (view && view.refused) || [];
  const groups = new Map();
  refused.forEach((entry) => {
    const key = entry.reason;
    if (!groups.has(key)) {
      groups.set(key, { reason: key, label: entry.label, criteria: [] });
    }
    groups.get(key).criteria.push(entry.criterion);
  });
  return [...groups.values()];
}

export const GLOBAL_SCREENER_DASH = DASH;
