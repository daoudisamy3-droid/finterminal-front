/**
 * Onglet Valorisation — vues PURES de cinq routes du back :
 *
 *   GET /ticker/{s}/dcf?horizon_years=&terminal_growth=&equity_risk_premium=
 *   GET /ticker/{s}/valuation-bands?years=
 *   GET /ticker/{s}/relative-valuation
 *   GET /ticker/{s}/shareholder-returns?years=
 *
 * Décisions : `finterminal-back/docs/reverse-dcf-wacc.md` et
 * `docs/relative-valuation.md`. Aucun composant ne lit un champ brut : tout
 * passe par ces fonctions, que `scripts/check-valuation.mjs` rejoue sur les
 * payloads réels relevés en production.
 *
 * ## `status` AVANT `value`, partout
 *
 * SIX statuts ici, un de plus que sur `/quality` : `computed`, `partial`,
 * `missing_inputs`, `undefined`, `not_applicable`, et **`assumption`**. Le
 * dernier est réservé aux valeurs POSÉES — la prime de risque, la croissance
 * perpétuelle. Il s'affiche, comme `computed`, mais il est nommé autrement :
 * ranger une hypothèse sous « calculé » la ferait passer pour une mesure, et
 * c'est exactement la confusion que le back interdit.
 *
 * ## Le DCF inversé passe devant le DCF direct
 *
 * `reverseBeforeDirect` le vérifie sur le payload lui-même (`reverse_dcf` est
 * avant `dcf_fcff` dans l'objet servi) et l'écran suit le même ordre. Le DCF
 * inversé n'affirme aucune valeur : il dit quelle croissance le cours suppose.
 *
 * ## Aucune valeur sans sa sensibilité
 *
 * `sensitivityGrid` rend une grille 3×3 (±1 pt de prime × ±1 pt de croissance
 * perpétuelle) avec ses bornes. `grid.complete` dit si les neuf cellules
 * portent une valeur par action, et `direct.valueWithoutGrid` est le drapeau
 * que le script de vérification exige FAUX partout : mesuré sur HD, la valeur
 * centrale sort à 288,49 $ contre un cours de 302,51 $ quand la grille va de
 * 224,03 $ à 406,40 $ — la valeur seule se lirait comme une conclusion.
 *
 * ## LES UNITÉS DIFFÈRENT À L'INTÉRIEUR D'UN MÊME PAYLOAD
 *
 * Fractions : taux, croissances, poids, rendements, taux de distribution.
 * Déjà en pourcentage : `current_percentile`, `premium_pct`, `percentile`,
 * `shares.change_pct`, `margin_of_safety_pct`. Multiples : P/E, P/FCF, P/B,
 * EV/EBITDA, couverture du dividende, cohérence de l'investissement.
 *
 * Et le piège : **`gaps_in_points` est une FRACTION** malgré son nom. Mesuré
 * sur AAPL, `implied_minus_free_cash_flow_cagr_5y` vaut `0.052393` pour un
 * écart de 5,24 points entre 18,50 % et 13,26 %. Le passer à un formateur de
 * pourcentage rendrait « 5,24 % » là où il faut lire « +5,24 pt » ; le passer
 * tel quel rendrait « 0,05 ». `formatValuation(v, 'points')` tranche.
 */

import { formatLargeAmount } from './analysts.js';
import {
  MINOR_UNIT_CURRENCIES,
  currencySymbol,
  formatCurrency,
  formatNumber,
  formatPercent,
} from './format.js';
import { missingInputsText } from './missingInputs.js';
import { refusalView } from './nonUsCoverage.js';
import { peersSelectionView } from './peersSelection.js';
import {
  betaReasonLabel,
  capexCoherenceLabel,
  currentDebtBasisLabel,
  DCF_FILING_LABELS,
  DCF_TERM_LABELS,
  dcfTermQualifier,
  debtBasisLabel,
  debtPositionLabel,
  marketDataReasonLabel,
  MULTIPLE_LABELS,
  MULTIPLE_ORDER,
  netBuybackBasisLabel,
  priceSeriesLabel,
  SECTOR_METRIC_LABELS,
  SECTOR_METRIC_ORDER,
  SECTOR_METRIC_UNITS,
  shareBasisLabel,
  sharesDirectionLabel,
  spreadBasisLabel,
  spreadLegLabel,
  spreadPositionLabel,
  spreadReasonLabel,
  statusLabel,
  taxonomyLabel,
  valuationReasonLabel,
  ownMultipleReasonLabel,
  sectorReasonLabel,
  TTM_NO_FLOW,
  earningsCheckReasonLabel,
  ttmReasonLabel,
  ttmTargetReasonLabel,
} from '../components/valuation/labels.js';

export const isMissing = (value) =>
  value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value));

// --- Formatage --------------------------------------------------------------
//
// `unit` et rien d'autre décide du formateur. Jamais la série voisine.
export function formatValuation(value, unit = 'number', currency = null) {
  if (isMissing(value)) return '—';
  switch (unit) {
    // Fraction → pourcentage, sans signe (un taux n'a pas de sens directionnel).
    case 'rate':
      return formatPercent(value, { alreadyPercent: false, withSign: false, decimals: 2 });
    // Fraction → pourcentage AVEC signe (une croissance, un écart).
    case 'growth':
      return formatPercent(value, { alreadyPercent: false, withSign: true, decimals: 2 });
    // Déjà un pourcentage, signé.
    case 'percent':
      return formatPercent(value, { alreadyPercent: true, withSign: true, decimals: 2 });
    // Déjà un pourcentage, non signé (un percentile).
    case 'percentile':
      return formatPercent(value, { alreadyPercent: true, withSign: false, decimals: 1 });
    // Une FRACTION qui exprime des POINTS. Cf. l'en-tête : `gaps_in_points`.
    case 'points':
      return `${value > 0 ? '+' : ''}${formatNumber(value * 100, 2)} pt`;
    case 'multiple':
      return `${formatNumber(value, 2)}×`;
    case 'ratio':
      return formatNumber(value, 3);
    case 'amount':
      return formatLargeAmount(value, currency);
    case 'price':
      return formatCurrency(value, currency);
    case 'shares':
      return formatLargeAmount(value, null);
    case 'count':
      return formatNumber(value, 0);
    case 'months':
      return `${formatNumber(value, 1)} mois`;
    default:
      return formatNumber(value, 2);
  }
}

/**
 * Lecture unique d'un bloc `{value, status, reason, missing_inputs}`.
 *
 * `shown` : la valeur est affichable. `assumption` en fait partie — une
 * hypothèse SE MONTRE, avec sa provenance. Un statut inconnu n'affiche rien :
 * le contrat du back n'en connaît que six.
 */
export const SHOWN_STATUSES = new Set(['computed', 'partial', 'assumption']);

export function valueView(block, unit = 'number', currency = null) {
  if (!block) {
    return {
      status: null,
      shown: false,
      value: null,
      text: '—',
      statusText: null,
      reason: null,
      missing: null,
      isAssumption: false,
    };
  }
  const status = block.status ?? null;
  const shown = SHOWN_STATUSES.has(status) && !isMissing(block.value);
  return {
    status,
    shown,
    value: shown ? block.value : null,
    text: shown ? formatValuation(block.value, unit, currency) : '—',
    statusText: statusLabel(status),
    reason: valuationReasonLabel(block.reason),
    missing: missingInputsText(block.missing_inputs),
    isAssumption: status === 'assumption',
  };
}

/**
 * Les `missing_inputs` de `/dcf`, en français et séparés : `missing` pour les
 * lignes de comptes absentes du dépôt, `missingTerms` pour les termes que le
 * modèle calcule, chacun avec ce que son propre bloc (`terms`) en dit. Un code
 * sans libellé reste écrit tel quel : le taire cacherait un terme manquant.
 */
function dcfMissing(block, terms) {
  const filing = [];
  const computed = [];
  for (const raw of block?.missing_inputs ?? []) {
    const [, code, year] = String(raw).match(/^(.+?)(?:\[(.+)\])?$/);
    const isFiling = code in DCF_FILING_LABELS;
    const notes = [year, isFiling ? null : dcfTermQualifier(terms?.[code])].filter(Boolean);
    const label = DCF_FILING_LABELS[code] ?? DCF_TERM_LABELS[code] ?? code;
    (isFiling ? filing : computed).push(notes.length ? `${label} (${notes.join(', ')})` : label);
  }
  return { missing: filing.join(', ') || null, missingTerms: computed.join(', ') || null };
}

/**
 * Traduction d'un 404 `out_of_coverage` déjà converti en valeur par
 * `fetchTickerData`.
 *
 * ## LE REFUS DIT SA PROPRE RAISON, ET ELLE A CHANGÉ
 *
 * Ces cinq familles sont restées fermées hors US, mais **plus pour la même
 * raison** : depuis `feat/non-us-coverage`, elles passent un `reason` explicite
 * à la gate du back, et `/fundamentals/long` comme `/quality` RÉPONDENT sur la
 * même cotation. Le `detail` d'ASML.AS le dit noir sur blanc — « ces blocs
 * exigent dix exercices au moins… `/fundamentals/long` et `/quality`, eux,
 * répondent sur cette cotation ».
 *
 * La phrase maison qui coiffait ce refus — « Cet émetteur est hors de la
 * couverture SEC : la ressource n'existe pas » — **contredisait donc le `detail`
 * affiché deux lignes plus bas**, sur le même écran, mesuré le 2026-09-19 sur
 * l'onglet Valorisation d'ASML.AS. Elle est remplacée par `refusalView`, qui ne
 * nomme aucune cause et rend celle du serveur.
 */
function unavailableView(payload) {
  return refusalView(payload);
}

/** En-tête commun aux cinq payloads : identité, taxonomie, devise. */
function identity(d) {
  return {
    symbol: d.symbol ?? null,
    entityName: d.entity_name ?? null,
    cik: d.cik ?? null,
    taxonomy: taxonomyLabel(d.taxonomy),
    taxonomyCode: d.taxonomy ?? null,
    // DEVISE SERVIE, telle quelle. Les montants de ces écrans sont dans la
    // devise de PRÉSENTATION des comptes, et rien n'est jamais converti.
    currency: d.currency ?? null,
    currencySymbol: currencySymbol(d.currency ?? null),
    computedAt: d.computed_at ?? null,
  };
}

function priceBasisView(pb) {
  if (!pb) return null;
  return {
    usable: pb.usable === true,
    reasonCode: pb.reason ?? null,
    reason: valuationReasonLabel(pb.reason),
    presentationCurrency: pb.presentation_currency ?? null,
    quoteCurrency: pb.quote_currency ?? null,
    annualReportForm: pb.annual_report_form ?? null,
    priceSource: pb.price_source ?? null,
    priceSeries: priceSeriesLabel(pb.price_series),
  };
}

/**
 * DEUX FORMES POUR UNE MÊME CAPITALISATION, et il faut les reconnaître.
 *
 * `/dcf` imbrique le nombre d'actions dans un bloc à statut
 * (`shares: {value, basis, filed, form, split_factor_since_filing}`), parce
 * qu'il peut refuser ce terme seul ; `/valuation-bands` et
 * `/shareholder-returns` l'aplatissent (`shares`, `shares_basis`,
 * `shares_filed`) parce que chez eux la capitalisation tombe en entier ou pas
 * du tout. Lire une seule des deux formes rendrait « — » sur la base d'actions
 * de l'autre — mesuré : la base disparaissait du coût du capital.
 */
function marketValueView(mv, currency) {
  if (!mv) return null;
  const nested = mv.shares !== null && typeof mv.shares === 'object';
  const sharesValue = nested ? mv.shares.value ?? null : mv.shares ?? null;
  const sharesBasis = nested ? mv.shares.basis ?? null : mv.shares_basis ?? null;
  const sharesFiled = nested ? mv.shares.filed ?? null : mv.shares_filed ?? null;
  const splitFactor = nested
    ? mv.shares.split_factor_since_filing ?? null
    : mv.split_factor_since_filing ?? null;
  return {
    value: mv.value ?? null,
    text: formatValuation(mv.value, 'amount', currency),
    price: mv.price ?? null,
    priceText: formatValuation(mv.price, 'price', mv.quote_currency ?? currency),
    priceDate: mv.price_date ?? null,
    priceSource: mv.price_source ?? null,
    priceSeries: priceSeriesLabel(mv.price_series),
    splitFactor,
    shares: sharesValue,
    sharesText: formatValuation(sharesValue, 'shares'),
    sharesBasis: shareBasisLabel(sharesBasis),
    sharesBasisCode: sharesBasis,
    sharesFiled,
    sharesForm: nested ? mv.shares.form ?? null : null,
  };
}

// =============================================================================
// 1. /dcf — le WACC, le DCF inversé, le DCF direct
// =============================================================================

/**
 * La grille 3×3 de sensibilité : ±1 point de prime de risque × ±1 point de
 * croissance perpétuelle.
 *
 * Elle est RANGÉE, pas recalculée : chaque cellule est le modèle complet refait
 * par le back. Les lignes sont les primes (de la plus basse à la plus haute),
 * les colonnes les croissances perpétuelles.
 *
 * `range` est la lecture qui compte — les deux bornes de la valeur par action.
 * `complete` dit si les neuf cellules en portent une : une grille trouée ne
 * peut pas encadrer la valeur, et l'écran doit alors le dire au lieu de servir
 * un chiffre nu.
 *
 * ## LA CELLULE CENTRALE AFFICHE LA VALEUR SERVIE, PAS SA VERSION ARRONDIE
 *
 * Le back arrondit les cellules à QUATRE décimales et sert les scénarios en
 * flottant complet. Mesuré sur AAPL le 2026-09-18 : la cellule centrale vaut
 * 162,905 et le scénario central 162,90495131373393 — deux écritures du même
 * nombre, qui donnent « 162,91 $ » et « 162,90 $ » une fois formatées au
 * centime. Un centime d'écart entre la grille et la carte qu'elle encadre se
 * lirait comme DEUX modèles, ce qui est exactement ce que la grille existe
 * pour éviter. La cellule centrale reprend donc les valeurs servies quand
 * l'écart reste dans l'arrondi, et `centralAgreesWithServed` porte le
 * constat : `false` signalerait une vraie divergence, pas un arrondi.
 */
export const CENTRAL_CELL_TOLERANCE = 1e-3;

export function sensitivityGrid(block, served = null) {
  if (!block || !Array.isArray(block.cells) || block.cells.length === 0) {
    return {
      present: false,
      complete: false,
      rows: [],
      cells: [],
      range: null,
      impliedRange: null,
      centralAgreesWithServed: null,
    };
  }
  const cells = block.cells.map((c) => ({
    erpDeltaPp: c.equity_risk_premium_delta_pp ?? null,
    tgDeltaPp: c.terminal_growth_delta_pp ?? null,
    equityRiskPremium: c.equity_risk_premium ?? null,
    terminalGrowth: c.terminal_growth ?? null,
    wacc: c.wacc ?? null,
    impliedGrowth: c.implied_growth ?? null,
    valuePerShare: c.value_per_share ?? null,
    isCentral: c.equity_risk_premium_delta_pp === 0 && c.terminal_growth_delta_pp === 0,
  }));

  const erpDeltas = [...new Set(cells.map((c) => c.erpDeltaPp))].sort((a, b) => a - b);
  const tgDeltas = [...new Set(cells.map((c) => c.tgDeltaPp))].sort((a, b) => a - b);
  const rows = erpDeltas.map((erpDeltaPp) => {
    const row = cells.filter((c) => c.erpDeltaPp === erpDeltaPp).sort((a, b) => a.tgDeltaPp - b.tgDeltaPp);
    return {
      erpDeltaPp,
      equityRiskPremium: row[0]?.equityRiskPremium ?? null,
      wacc: row[0]?.wacc ?? null,
      cells: row,
    };
  });

  const values = cells.map((c) => c.valuePerShare).filter((v) => !isMissing(v));
  const implied = cells.map((c) => c.impliedGrowth).filter((v) => !isMissing(v));
  const complete = values.length === cells.length && cells.length === erpDeltas.length * tgDeltas.length;

  const central = cells.find((c) => c.isCentral) ?? null;
  let centralAgreesWithServed = null;
  if (central && served) {
    const near = (a, b) => !isMissing(a) && !isMissing(b) && Math.abs(a - b) < CENTRAL_CELL_TOLERANCE;
    const valueOk = isMissing(served.valuePerShare) ? null : near(central.valuePerShare, served.valuePerShare);
    const growthOk = isMissing(served.impliedGrowth) ? null : near(central.impliedGrowth, served.impliedGrowth);
    const both = [valueOk, growthOk].filter((x) => x !== null);
    centralAgreesWithServed = both.length === 0 ? null : both.every(Boolean);
    if (valueOk) central.valuePerShare = served.valuePerShare;
    if (growthOk) central.impliedGrowth = served.impliedGrowth;
  }

  return {
    present: true,
    complete,
    centralAgreesWithServed,
    stepPp: block.step_pp ?? null,
    axes: block.axes ?? [],
    scenario: block.scenario ?? null,
    // Phrase du back rendue telle quelle.
    note: block.note ?? null,
    columns: tgDeltas,
    rows,
    cells,
    central,
    range:
      values.length > 0 ? { min: Math.min(...values), max: Math.max(...values), n: values.length } : null,
    impliedRange:
      implied.length > 0
        ? { min: Math.min(...implied), max: Math.max(...implied), n: implied.length }
        : null,
  };
}

function assumptionBlock(block, unit = 'rate') {
  if (!block) return null;
  const view = valueView(block, unit);
  return {
    ...view,
    source: block.source ?? null,
    overridden: block.overridden === true,
    requested: block.requested ?? null,
    default: block.default ?? null,
    defaultText: formatValuation(block.default, unit),
    cappedByRiskFree: block.capped_by_risk_free === true,
    riskFreeCap: block.risk_free_cap ?? null,
    riskFreeCapText: formatValuation(block.risk_free_cap, unit),
    // Phrases du back, verbatim.
    rule: block.rule ?? null,
    note: block.note ?? null,
  };
}

/**
 * La prime de risque n'est JAMAIS affichée nue : sa valeur, sa date, son
 * auteur, sa méthode ET son âge. Une prime périmée se voit (`stale`,
 * `age_days`, `stale_after_days`) ; c'est ce qui rend le risque de la constante
 * visible dans la réponse.
 */
function equityRiskPremiumView(block) {
  if (!block) return null;
  const view = valueView(block, 'rate');
  const fallback = block.default_assumption ?? null;
  const provenance = fallback ?? block;
  return {
    ...view,
    source: block.source ?? null,
    overridden: block.overridden === true,
    note: block.note ?? null,
    // Quand l'appelant surcharge, la provenance affichée reste celle de la
    // constante servie : une réponse doit rester relisible par quelqu'un qui
    // ne connaît pas l'appel qui l'a produite.
    defaultValue: fallback?.value ?? (block.overridden ? null : block.value ?? null),
    defaultText: formatValuation(fallback?.value ?? (block.overridden ? null : block.value), 'rate'),
    asOf: provenance.as_of ?? null,
    author: provenance.author ?? null,
    method: provenance.method ?? null,
    referenceUrl: provenance.reference_url ?? null,
    referencePage: provenance.reference_page ?? null,
    measuredOn: provenance.measured_on ?? null,
    updateProcedure: provenance.update_procedure ?? null,
    ageDays: provenance.age_days ?? null,
    stale: provenance.stale === true,
    staleAfterDays: provenance.stale_after_days ?? null,
    context: provenance.context ?? null,
  };
}

/**
 * L'écart ROIC − WACC — `value_creation_spread` du back (#150).
 *
 * ## L'UNITÉ VIENT DU BACK, ELLE N'EST PAS DEVINÉE ICI
 *
 * `value` est une FRACTION qui compte des POINTS DE POURCENTAGE, et le back le
 * dit dans `unit` (`percentage_points`). C'est la convention déjà en place pour
 * `gaps_in_points`, et `formatValuation(v, 'points')` la rend : « +77,91 pt ».
 * Rendre cette fraction avec l'unité `rate` écrirait « 77,91 % », c'est-à-dire
 * un taux qui ne rapporte rien à rien — la classe de défaut du taux de rotation
 * (back #146) et de la capitalisation en sous-unité.
 *
 * ## AUCUN VERDICT, ET LA POSITION PORTE LE SIGNE
 *
 * `position` est une COORDONNÉE (`above_zero` / `below_zero` / `at_zero`), pas
 * un jugement. Aucune teinte sémantique, aucune flèche : une seule teinte de
 * part et d'autre de zéro, comme front #66 pour les écarts sectoriels.
 * `scripts/check-roic-wacc-spread.mjs` le vérifie mécaniquement.
 *
 * ## LES DEUX EXERCICES SONT SERVIS, ET LE BLOC LES COMPARE
 *
 * Le back sert `fiscal_year` (celui du WACC) ET `roic_fiscal_year`. Ils sont
 * égaux aujourd'hui par construction, mais les deux endpoints ont des caches
 * indépendants : `fiscalYearsDiverge` est donc calculé, jamais supposé faux.
 */
function valueCreationSpreadView(spread, currency) {
  if (!spread) return null;
  const value = spread.value ?? null;
  const roic = spread.roic ?? null;
  const bases = spread.bases ?? null;
  const sensitivity = spread.sensitivity ?? null;
  const legs = Array.isArray(spread.missing_legs) ? spread.missing_legs : [];

  const cell = (key) => {
    const c = sensitivity?.[key] ?? null;
    if (!c) return null;
    return {
      wacc: c.wacc ?? null,
      waccText: formatValuation(c.wacc, 'rate'),
      roic: c.roic ?? null,
      value: c.value ?? null,
      valueText: formatValuation(c.value, 'points'),
    };
  };

  return {
    status: spread.status ?? null,
    statusText: statusLabel(spread.status),
    reasonCode: spread.reason ?? null,
    reason: spreadReasonLabel(spread.reason),
    // `shown` se lit AVANT `value` : `null` n'est jamais zéro, et un écart de
    // zéro point est une mesure parfaitement valide qu'il ne faut pas confondre
    // avec un refus.
    shown: value !== null && value !== undefined,
    value,
    // L'unité SERVIE, telle quelle — jamais réécrite ici.
    unit: spread.unit ?? null,
    valueText: formatValuation(value, 'points'),
    // Phrases du back rendues telles quelles.
    unitBasis: spread.unit_basis ?? null,
    note: spread.note ?? null,
    formula: spread.formula ?? null,
    reasonPrecedence: spread.reason_precedence ?? null,

    // La POSITION, pas un jugement.
    position:
      value === null || value === undefined
        ? null
        : value > 0
          ? 'above_zero'
          : value < 0
            ? 'below_zero'
            : 'at_zero',
    positionText:
      value === null || value === undefined
        ? null
        : spreadPositionLabel(value > 0 ? 'above_zero' : value < 0 ? 'below_zero' : 'at_zero'),

    // Les DEUX jambes manquantes, parce que `reason` n'en nomme qu'une.
    missingLegs: legs,
    missingLegsText: legs.map((leg) => spreadLegLabel(leg)).filter(Boolean).join(' et ') || null,

    fiscalYear: spread.fiscal_year ?? null,
    roicFiscalYear: spread.roic_fiscal_year ?? null,
    fiscalYearsDiverge:
      spread.fiscal_year !== null &&
      spread.fiscal_year !== undefined &&
      spread.roic_fiscal_year !== null &&
      spread.roic_fiscal_year !== undefined &&
      spread.fiscal_year !== spread.roic_fiscal_year,
    currency: spread.currency ?? currency ?? null,

    roic: roic && {
      value: roic.value ?? null,
      text: formatValuation(roic.value, 'rate'),
      status: roic.status ?? null,
      statusText: statusLabel(roic.status),
      reason: valuationReasonLabel(roic.reason),
      reasonCode: roic.reason ?? null,
      nopatText: formatValuation(roic.nopat, 'amount', currency),
      investedCapitalText: formatValuation(roic.invested_capital, 'amount', currency),
      taxAppliedText: formatValuation(roic.tax_rate_applied, 'rate'),
      taxBounded: roic.tax_rate_bounded ?? null,
      fiscalYear: roic.fiscal_year ?? null,
    },
    wacc: spread.wacc ?? null,
    waccText: formatValuation(spread.wacc, 'rate'),

    bases: bases && {
      roicCapital: spreadBasisLabel(bases.roic?.capital_base),
      roicCapitalCode: bases.roic?.capital_base ?? null,
      roicNumerator: spreadBasisLabel(bases.roic?.numerator),
      roicCapitalFormula: bases.roic?.capital_formula ?? null,
      roicTime: spreadBasisLabel(bases.roic?.time_basis),
      waccEquity: spreadBasisLabel(bases.wacc?.equity_weight_base),
      waccEquityCode: bases.wacc?.equity_weight_base ?? null,
      waccDebt: spreadBasisLabel(bases.wacc?.debt_weight_base),
      waccTime: spreadBasisLabel(bases.wacc?.time_basis),
      sharedTaxRate: spreadBasisLabel(bases.shared?.tax_rate),
      sharedFiscalYear: bases.shared?.fiscal_year ?? null,
      sharedCurrency: bases.shared?.currency ?? null,
      // Phrases du back rendues telles quelles.
      asymmetry: bases.asymmetry ?? null,
      asymmetryHandling: spreadBasisLabel(bases.asymmetry_handling),
      convention: bases.convention ?? null,
    },

    sensitivity: sensitivity && {
      stepPp: sensitivity.step_pp ?? null,
      axis: sensitivity.axis ?? null,
      // Le fait qui compte : le ROIC ne bouge pas avec la prime.
      roicInvariant: sensitivity.roic_invariant_to_premium === true,
      note: sensitivity.note ?? null,
      minus1pp: cell('equity_risk_premium_minus_1pp'),
      plus1pp: cell('equity_risk_premium_plus_1pp'),
    },
  };
}

function costOfCapitalView(coc) {
  if (!coc) return null;
  const currency = coc.currency ?? null;
  const rf = coc.risk_free_rate ?? null;
  const beta = coc.beta ?? null;
  const kd = coc.cost_of_debt ?? null;
  const eff = kd?.effective ?? null;
  const mref = kd?.market_reference ?? null;
  const tax = coc.tax_rate ?? null;
  const cs = coc.capital_structure ?? null;
  const wacc = coc.wacc ?? null;

  return {
    status: coc.status ?? null,
    statusText: statusLabel(coc.status),
    reason: valuationReasonLabel(coc.reason),
    reasonCode: coc.reason ?? null,
    // Phrase du back rendue telle quelle.
    applicabilityNote: coc.applicability_note ?? null,
    balanceSheet: coc.balance_sheet ?? null,
    unclassified: coc.balance_sheet === 'unclassified',
    fiscalYear: coc.fiscal_year ?? null,
    fiscalPeriodEnd: coc.fiscal_period_end ?? null,
    asOfSession: coc.as_of_session ?? null,

    riskFree: rf && {
      ...valueView(rf, 'rate'),
      seriesId: rf.series_id ?? null,
      label: rf.label ?? null,
      source: rf.source ?? null,
      frequency: rf.frequency ?? null,
      observationDate: rf.observation_date ?? null,
      rule: rf.rule ?? null,
      currency: rf.currency ?? null,
    },

    equityRiskPremium: equityRiskPremiumView(coc.equity_risk_premium),

    beta: beta && {
      ...valueView(beta, 'ratio'),
      reason: betaReasonLabel(beta.reason, beta.observations, beta.observations_required),
      raw: beta.raw ?? null,
      rawText: formatValuation(beta.raw, 'ratio'),
      blume: beta.blume ?? null,
      weekly: beta.weekly ?? null,
      weeklyText: formatValuation(beta.weekly, 'ratio'),
      retained: beta.retained ?? null,
      rSquared: beta.r_squared ?? null,
      rSquaredText: formatValuation(beta.r_squared, 'ratio'),
      standardError: beta.standard_error ?? null,
      standardErrorText: formatValuation(beta.standard_error, 'ratio'),
      observations: beta.observations ?? null,
      observationsRequired: beta.observations_required ?? null,
      method: beta.method ?? null,
      // AUCUN bêta n'est recalculé ici : il vient de /risk-metrics, module
      // unique. Deux régressions du même titre divergeraient un jour sans
      // qu'aucun test ne casse.
      source: beta.source ?? null,
      benchmark: beta.benchmark
        ? {
            symbol: beta.benchmark.symbol ?? null,
            name: beta.benchmark.name ?? null,
            selection: beta.benchmark.selection ?? null,
            currency: beta.benchmark.currency ?? null,
            currencyMismatch: beta.benchmark.currency_mismatch === true,
            closeTimeMismatch: beta.benchmark.close_time_mismatch === true,
          }
        : null,
    },

    costOfEquity: coc.cost_of_equity && {
      ...valueView(coc.cost_of_equity, 'rate'),
      ...dcfMissing(coc.cost_of_equity, coc),
      formula: coc.cost_of_equity.formula ?? null,
    },

    costOfDebt: kd && {
      ...valueView(kd, 'rate'),
      source: kd.source ?? null,
      retained: kd.retained ?? null,
      note: kd.note ?? null,
      effective: eff && {
        ...valueView(eff, 'rate'),
        interestExpense: eff.interest_expense ?? null,
        interestExpenseText: formatValuation(eff.interest_expense, 'amount', currency),
        averageDebt: eff.average_debt ?? null,
        averageDebtText: formatValuation(eff.average_debt, 'amount', currency),
        debtBasis: debtBasisLabel(eff.debt_basis),
        currentDebtBasis: currentDebtBasisLabel(eff.debt_end_detail?.current_debt_basis),
        formula: eff.formula ?? null,
        // Servis seulement quand le quotient est refusé (back D224).
        rejectedRateText: isMissing(eff.rejected_rate) ? null : formatValuation(eff.rejected_rate, 'rate'),
        ceilingText: formatValuation(eff.ceiling, 'rate'),
        // L'ÂGE DU TAUX EST SERVI, jamais masqué : AAPL a cessé de taguer sa
        // charge d'intérêts après 2023 alors que sa dette dépasse 85 Md$.
        fiscalYearUsed: eff.fiscal_year_used ?? null,
        yearsBeforeReference: eff.years_before_reference ?? null,
        lookbackLimitYears: eff.lookback_limit_years ?? null,
        note: eff.note ?? null,
        position: debtPositionLabel(eff.position_vs_reference),
      },
      marketReference: mref && {
        note: mref.note ?? null,
        source: mref.source ?? null,
        baa: mref.moodys_baa
          ? {
              value: mref.moodys_baa.value ?? null,
              text: formatValuation(mref.moodys_baa.value, 'rate'),
              label: mref.moodys_baa.label ?? null,
              seriesId: mref.moodys_baa.series_id ?? null,
              observationDate: mref.moodys_baa.observation_date ?? null,
            }
          : null,
        aaa: mref.moodys_aaa
          ? {
              value: mref.moodys_aaa.value ?? null,
              text: formatValuation(mref.moodys_aaa.value, 'rate'),
              label: mref.moodys_aaa.label ?? null,
              seriesId: mref.moodys_aaa.series_id ?? null,
              observationDate: mref.moodys_aaa.observation_date ?? null,
            }
          : null,
      },
    },

    taxRate: tax && {
      ...valueView(tax, 'rate'),
      effective: tax.effective ?? null,
      effectiveText: formatValuation(tax.effective, 'rate'),
      applied: tax.applied ?? null,
      appliedText: formatValuation(tax.applied, 'rate'),
      // Tri-état : `null` = le back n'a pas tranché, ce n'est pas « non borné ».
      bounded: tax.bounded ?? null,
      bounds: tax.bounds ?? null,
      boundsText: Array.isArray(tax.bounds)
        ? `[${formatValuation(tax.bounds[0], 'rate')} ; ${formatValuation(tax.bounds[1], 'rate')}]`
        : null,
    },

    capital: cs && {
      marketValueOfEquity: {
        ...valueView(cs.market_value_of_equity, 'amount', currency),
        detail: marketValueView(cs.market_value_of_equity, currency),
      },
      bookValueOfDebt: {
        ...valueView(cs.book_value_of_debt, 'amount', currency),
        basis: debtBasisLabel(cs.book_value_of_debt?.basis),
        longTermDebt: cs.book_value_of_debt?.long_term_debt ?? null,
        longTermDebtText: formatValuation(cs.book_value_of_debt?.long_term_debt, 'amount', currency),
        currentDebt: cs.book_value_of_debt?.current_debt ?? null,
        currentDebtText: formatValuation(cs.book_value_of_debt?.current_debt, 'amount', currency),
        currentDebtBasis: currentDebtBasisLabel(cs.book_value_of_debt?.current_debt_basis),
        currentDebtReason: valuationReasonLabel(cs.book_value_of_debt?.current_debt_reason),
      },
      cash: valueView(cs.cash_and_equivalents, 'amount', currency),
      netDebt: {
        ...valueView(cs.net_debt, 'amount', currency),
        formula: cs.net_debt?.formula ?? null,
      },
      enterpriseCapital: cs.enterprise_capital ?? null,
      enterpriseCapitalText: formatValuation(cs.enterprise_capital, 'amount', currency),
      weightsRule: cs.weights_rule ?? null,
      interestExpense: cs.interest_expense ?? null,
    },

    wacc: wacc && {
      ...valueView(wacc, 'rate'),
      ...dcfMissing(wacc, coc),
      formula: wacc.formula ?? null,
      weightEquity: wacc.weight_equity ?? null,
      weightEquityText: formatValuation(wacc.weight_equity, 'rate'),
      weightDebt: wacc.weight_debt ?? null,
      weightDebtText: formatValuation(wacc.weight_debt, 'rate'),
      // Le WACC servi seul porte ses DEUX bornes de prime : un taux
      // d'actualisation sans son intervalle se lirait comme une mesure.
      sensitivity: wacc.sensitivity
        ? {
            minus1pp: wacc.sensitivity.equity_risk_premium_minus_1pp ?? null,
            minus1ppText: formatValuation(wacc.sensitivity.equity_risk_premium_minus_1pp, 'rate'),
            plus1pp: wacc.sensitivity.equity_risk_premium_plus_1pp ?? null,
            plus1ppText: formatValuation(wacc.sensitivity.equity_risk_premium_plus_1pp, 'rate'),
          }
        : null,
    },

    // L'écart ROIC − WACC (back #150). Il vit dans le payload du coût du
    // capital parce que c'est là que les deux jambes se rencontrent : le ROIC
    // y est APPELÉ depuis `quality_scores`, pas recopié, donc l'onglet Qualité
    // et celui-ci affichent le même chiffre au dernier bit.
    valueCreationSpread: valueCreationSpreadView(coc.value_creation_spread, currency),
  };
}

const CAGR_HORIZONS = [
  { key: '3y', label: '3 ans' },
  { key: '5y', label: '5 ans' },
  { key: '10y', label: '10 ans' },
];

/**
 * `history_comparison` est la MOITIÉ UTILE du DCF inversé : une croissance
 * implicite de 18,50 % ne dit rien seule ; à côté des 13,26 % de croissance
 * réelle du flux libre sur cinq ans, elle dit quelque chose.
 */
function historyComparisonView(hc) {
  if (!hc) return null;
  const gaps = hc.gaps_in_points ?? {};
  const row = (key, label) => ({
    key,
    label,
    revenue: hc.revenue_cagr?.[key] ?? null,
    revenueText: formatValuation(hc.revenue_cagr?.[key], 'growth'),
    // ATTENTION : `gaps_in_points` est une FRACTION qui exprime des POINTS.
    revenueGap: gaps[`implied_minus_revenue_cagr_${key}`] ?? null,
    revenueGapText: formatValuation(gaps[`implied_minus_revenue_cagr_${key}`], 'points'),
    freeCashFlow: hc.free_cash_flow_cagr?.[key] ?? null,
    freeCashFlowText: formatValuation(hc.free_cash_flow_cagr?.[key], 'growth'),
    freeCashFlowGap: gaps[`implied_minus_free_cash_flow_cagr_${key}`] ?? null,
    freeCashFlowGapText: formatValuation(gaps[`implied_minus_free_cash_flow_cagr_${key}`], 'points'),
  });
  return {
    referenceYear: hc.reference_year ?? null,
    yearsAvailable: hc.years_available ?? null,
    rows: CAGR_HORIZONS.map((h) => row(h.key, h.label)),
    taxRateApplied: hc.tax_rate_applied_to_history ?? null,
    taxRateAppliedText: formatValuation(hc.tax_rate_applied_to_history, 'rate'),
    // Phrases du back, verbatim.
    note: hc.note ?? null,
    reading: hc.reading ?? null,
    revenues: hc.revenues ?? null,
    freeCashFlow: hc.free_cash_flow ?? null,
  };
}

const SCENARIOS = [
  { key: 'low', label: 'Bas' },
  { key: 'central', label: 'Central' },
  { key: 'high', label: 'Haut' },
];

const ASSUMPTION_ROWS = [
  { key: 'revenue_growth', label: 'Croissance du chiffre d’affaires', unit: 'growth' },
  { key: 'operating_margin', label: 'Marge opérationnelle', unit: 'rate' },
  { key: 'capex_pct_of_revenue', label: 'Investissement / chiffre d’affaires', unit: 'rate' },
  { key: 'da_pct_of_revenue', label: 'Amortissements / chiffre d’affaires', unit: 'rate' },
  { key: 'terminal_growth', label: 'Croissance perpétuelle', unit: 'growth' },
];

function scenarioView(block, key, label, currency) {
  const view = valueView(block, 'price', currency);
  const a = block?.assumptions ?? null;
  return {
    key,
    label,
    ...view,
    ...dcfMissing(block),
    valuePerShare: block?.value_per_share ?? null,
    enterpriseValue: block?.enterprise_value ?? null,
    enterpriseValueText: formatValuation(block?.enterprise_value, 'amount', currency),
    equityValue: block?.equity_value ?? null,
    equityValueText: formatValuation(block?.equity_value, 'amount', currency),
    price: block?.price ?? null,
    priceText: formatValuation(block?.price, 'price', currency),
    // ÉCART ARITHMÉTIQUE entre la valeur du modèle et le cours. Rien d'autre :
    // le back le dit en toutes lettres, et cet écran ne lui ajoute rien.
    gapToPricePct: block?.margin_of_safety_pct ?? null,
    gapToPriceText: formatValuation(block?.margin_of_safety_pct, 'percent'),
    baseFreeCashFlow: block?.base_free_cash_flow ?? null,
    baseFreeCashFlowText: formatValuation(block?.base_free_cash_flow, 'amount', currency),
    assumptions: a
      ? ASSUMPTION_ROWS.map((r) => ({
          ...r,
          value: a[r.key] ?? null,
          text: formatValuation(a[r.key], r.unit),
          overridden: Array.isArray(a.overridden_by_caller) && a.overridden_by_caller.includes(r.key),
        }))
      : [],
    baseRevenue: a?.base_revenue ?? null,
    baseRevenueText: formatValuation(a?.base_revenue, 'amount', currency),
    baseFiscalYear: a?.base_fiscal_year ?? null,
    taxRateApplied: a?.tax_rate_applied ?? null,
    taxRateAppliedText: formatValuation(a?.tax_rate_applied, 'rate'),
    overriddenByCaller: a?.overridden_by_caller ?? [],
  };
}

function capexCoherenceView(cc, currency) {
  if (!cc) return null;
  return {
    ratio: cc.ratio ?? null,
    ratioText: formatValuation(cc.ratio, 'multiple'),
    position: capexCoherenceLabel(cc.position),
    positionCode: cc.position ?? null,
    flagged: cc.position === 'capex_below_depreciation',
    capex: cc.capex ?? null,
    capexText: formatValuation(cc.capex, 'amount', currency),
    depreciation: cc.depreciation_amortization ?? null,
    depreciationText: formatValuation(cc.depreciation_amortization, 'amount', currency),
    // Phrase du back rendue telle quelle : elle nomme le cas mesuré.
    note: cc.note ?? null,
  };
}

/**
 * Vue complète de `/dcf`. `reverse` avant `direct`, ici comme à l'écran.
 */
export function dcfView(payload) {
  const unavailable = unavailableView(payload);
  if (unavailable) return unavailable;
  const d = payload?.data;
  if (!d) return { state: 'error' };

  const currency = d.currency ?? null;
  const coc = costOfCapitalView(d.cost_of_capital);
  const rd = d.reverse_dcf ?? null;
  const dd = d.dcf_fcff ?? null;
  const fcf = d.free_cash_flow ?? null;

  const scenarios = SCENARIOS.map((s) => scenarioView(dd?.scenarios?.[s.key], s.key, s.label, currency));
  // Les valeurs SERVIES, passées aux deux grilles pour que la cellule centrale
  // ne diverge jamais d'un centime de la carte qu'elle encadre.
  const served = {
    valuePerShare: scenarios.find((s) => s.key === 'central')?.valuePerShare ?? null,
    impliedGrowth: rd?.implied_growth?.value ?? null,
  };
  const reverseGrid = sensitivityGrid(rd?.sensitivity, served);
  const directGrid = sensitivityGrid(dd?.sensitivity, served);

  return {
    state: 'content',
    ...identity(d),
    // ORDRE DES BLOCS, vérifié sur le payload lui-même : le back garantit
    // `reverse_dcf` avant `dcf_fcff`, et l'écran suit.
    blockOrder: Object.keys(d).filter((k) => k === 'reverse_dcf' || k === 'dcf_fcff'),
    reverseBeforeDirect:
      Object.keys(d).indexOf('reverse_dcf') >= 0 &&
      Object.keys(d).indexOf('reverse_dcf') < Object.keys(d).indexOf('dcf_fcff'),

    status: d.status ?? null,
    statusText: statusLabel(d.status),
    reason: valuationReasonLabel(d.reason),
    reasonCode: d.reason ?? null,
    notApplicable: d.status === 'not_applicable',
    applicabilityNote: d.applicability_note ?? null,
    // Phrase du back rendue telle quelle.
    notice: d.notice ?? null,
    balanceSheet: d.balance_sheet ?? null,
    unclassified: d.balance_sheet === 'unclassified',
    fiscalYear: d.fiscal_year ?? null,
    fiscalPeriodEnd: d.fiscal_period_end ?? null,
    asOfSession: d.as_of_session ?? null,

    params: {
      horizonYears: d.params?.horizon_years ?? null,
      horizonsAllowed: d.params?.horizons_allowed ?? [],
      growthPattern: d.params?.growth_pattern ?? null,
      terminalGrowth: assumptionBlock(d.params?.terminal_growth, 'growth'),
      flow: d.params?.flow ?? null,
      discountRate: d.params?.discount_rate ?? null,
    },

    costOfCapital: coc,

    freeCashFlow: fcf && {
      ...valueView(fcf, 'amount', currency),
      ...dcfMissing(fcf, d.cost_of_capital),
      formula: fcf.formula ?? null,
      fiscalYear: fcf.fiscal_year ?? null,
      note: fcf.note ?? null,
      components: fcf.components
        ? {
            operatingIncome: formatValuation(fcf.components.operating_income, 'amount', currency),
            nopat: formatValuation(fcf.components.nopat, 'amount', currency),
            depreciation: formatValuation(fcf.components.depreciation_amortization, 'amount', currency),
            capex: formatValuation(fcf.components.capex, 'amount', currency),
            taxRateApplied: formatValuation(fcf.components.tax_rate_applied, 'rate'),
            // Le ΔBFR n'est ni calculé ni approximé, et le SENS DU BIAIS est
            // servi : l'exclure surestime le flux libre d'une société en
            // croissance, donc surestime le DCF direct et sous-estime la
            // croissance implicite du DCF inversé.
            workingCapitalStatus: fcf.components.working_capital_status ?? null,
            workingCapitalStatusText: statusLabel(fcf.components.working_capital_status),
            workingCapitalReason: valuationReasonLabel(fcf.components.working_capital_reason),
          }
        : null,
      capexCoherence: capexCoherenceView(fcf.capex_coherence, currency),
    },

    reverse: rd && {
      question: rd.question ?? null,
      marketEnterpriseValue: {
        ...valueView(rd.market_enterprise_value, 'amount', currency),
        formula: rd.market_enterprise_value?.formula ?? null,
        marketValueOfEquity: formatValuation(
          rd.market_enterprise_value?.market_value_of_equity,
          'amount',
          currency
        ),
        bookValueOfDebt: formatValuation(
          rd.market_enterprise_value?.book_value_of_debt,
          'amount',
          currency
        ),
        cash: formatValuation(rd.market_enterprise_value?.cash_and_equivalents, 'amount', currency),
      },
      baseFreeCashFlow: rd.base_free_cash_flow ?? null,
      baseFreeCashFlowText: formatValuation(rd.base_free_cash_flow, 'amount', currency),
      impliedGrowth: {
        ...valueView(rd.implied_growth, 'growth'),
        method: rd.implied_growth?.method ?? null,
        searchBracket: rd.implied_growth?.search_bracket ?? null,
        growthPattern: rd.implied_growth?.growth_pattern ?? null,
      },
      history: historyComparisonView(rd.history_comparison),
      grid: reverseGrid,
    },

    direct: dd && {
      scenarios,
      central: scenarios.find((s) => s.key === 'central') ?? null,
      grid: directGrid,
      // LE DRAPEAU DE LA RÈGLE 4 : une valeur par action affichée sans sa
      // grille complète. Doit être FAUX partout — le script le vérifie.
      valueWithoutGrid: scenarios.some((s) => s.shown) && !directGrid.complete,
      assumptionRules: dd.assumption_rules ?? null,
      overridable: dd.assumption_rules?.overridable ?? [],
      capexCoherence: capexCoherenceView(dd.capex_coherence, currency),
    },
  };
}

// =============================================================================
// 2. /valuation-bands — les bandes historiques et le percentile courant
// =============================================================================

function distributionView(dist) {
  if (!dist) return null;
  const f = (v) => formatValuation(v, 'multiple');
  return {
    n: dist.n ?? 0,
    longHistory: dist.long_history === true,
    min: dist.min ?? null,
    minText: f(dist.min),
    q1: dist.q1 ?? null,
    q1Text: f(dist.q1),
    median: dist.median ?? null,
    medianText: f(dist.median),
    q3: dist.q3 ?? null,
    q3Text: f(dist.q3),
    max: dist.max ?? null,
    maxText: f(dist.max),
    // Déjà un POURCENTAGE, non signé.
    currentPercentile: dist.current_percentile ?? null,
    currentPercentileText: formatValuation(dist.current_percentile, 'percentile'),
  };
}

/**
 * Pourquoi le multiple courant manque. `no_period_end_share_count` est un refus
 * ICI seulement (D165, `BSX`) : ailleurs le même code dit un simple repli de base
 * (`KO`), donc la phrase reste hors de `VALUATION_REASONS`.
 */
function currentReasonText(d) {
  const current = d.current;
  if (current?.reason !== 'no_period_end_share_count') return valuationReasonLabel(current?.reason);
  // L'historique est servi du plus récent au plus ancien.
  const last = (d.history ?? []).find((h) => h.market_value_of_equity);
  const phrase = `La société ne publie ${last ? 'plus' : 'pas'} de nombre d’actions de fin d’exercice sous une forme lisible pour le bilan ${current.year} : ni capitalisation ni multiple.`;
  return last ? `${phrase} Dernier exercice chiffré : ${last.year}.` : phrase;
}

/**
 * Le second point courant (D228) : mêmes cours et capitalisation, flux des douze
 * derniers mois déposés. `null` pour le P/B, qui n'a pas de flux, et pour un
 * serveur d'avant D228 : l'écran n'annonce pas une absence qui n'en est pas une.
 * `null` aussi sans capitalisation : aucun multiple n'existe, le point de
 * l'exercice en dit la cause, et `ttm_reason` accuserait alors un poste comptable.
 */
function trailingPointView(band, current, windowEnd) {
  if (!band || band.ttm === undefined || band.ttm_reason === TTM_NO_FLOW) return null;
  if (!current?.market_value_of_equity) return null;
  const shown = !isMissing(band.ttm);
  return {
    windowEnd: windowEnd ?? null,
    shown,
    text: formatValuation(band.ttm, 'multiple'),
    percentileText: isMissing(band.distribution?.ttm_percentile)
      ? null
      : formatValuation(band.distribution.ttm_percentile, 'percentile'),
    reason: shown ? null : ttmReasonLabel(band.ttm_reason),
  };
}

/**
 * F155 (back D228-3) : le bénéfice que divise ce P/E dépasse-t-il le résultat
 * d'exploitation ? `true` : les deux montants servis. `false` : rien. `null` n'est
 * pas « rien à signaler » : la raison. Rien non plus sans P/E (une perte a déjà sa
 * raison sur le multiple) ni pour un serveur d'avant D228-3.
 */
function earningsCheckText(check, peShown, currency) {
  if (!check || !peShown || check.net_exceeds_operating === false) return null;
  if (check.net_exceeds_operating !== true) {
    return `Origine du bénéfice non vérifiée. ${earningsCheckReasonLabel(check.reason)}`;
  }
  const net = formatValuation(check.net_income, 'amount', currency);
  const operating = formatValuation(check.operating_income, 'amount', currency);
  return `Bénéfice net de ${net} pour un résultat d’exploitation de ${operating} : une part du bénéfice vient d’ailleurs que de l’exploitation. Le P/E n’en est pas corrigé.`;
}

/**
 * Le même contrôle face aux pairs, sur douze mois : l'émetteur avec ses montants,
 * puis les seuls pairs que la médiane du P/E a gardés. Un pair signalé y reste.
 */
function peerEarningsView(ttm, currency) {
  const checks = ttm.earnings_checks;
  const pe = ttm.multiples.pe;
  if (!checks || !pe) return null;
  const target = earningsCheckText(checks.target, !isMissing(pe.target), currency);
  const used = (pe.peers_used ?? []).filter((symbol) => checks.peers?.[symbol]);
  const exceeding = used.filter((s) => checks.peers[s].net_exceeds_operating === true);
  const unverified = used
    .filter((s) => isMissing(checks.peers[s].net_exceeds_operating))
    .map((symbol) => ({ symbol, reason: earningsCheckReasonLabel(checks.peers[symbol].reason) }));
  if (!target && exceeding.length === 0 && unverified.length === 0) return null;
  return { target, exceeding, unverified };
}

export function valuationBandsView(payload) {
  const unavailable = unavailableView(payload);
  if (unavailable) return unavailable;
  const d = payload?.data;
  if (!d) return { state: 'error' };

  const currentMultiples = d.current?.multiples ?? {};

  const bands = MULTIPLE_ORDER.map((key) => {
    const b = d.bands?.[key] ?? null;
    const cur = currentMultiples[key] ?? null;
    const curView = valueView(cur, 'multiple');
    return {
      key,
      label: MULTIPLE_LABELS[key],
      definition: b?.definition ?? cur?.definition ?? null,
      current: b?.current ?? null,
      currentText: curView.text,
      // `status` AVANT `value` : le point courant se lit dans `current`, pas
      // dans `bands`, parce que c'est lui qui porte le statut et la raison.
      status: curView.status,
      statusText: curView.statusText,
      reason: curView.reason,
      missing: curView.missing,
      shown: curView.shown,
      ttm: trailingPointView(b, d.current, d.current_ttm?.window_end),
      earningsCheck:
        key === 'pe' ? earningsCheckText(d.current?.earnings_check, curView.shown, d.currency) : null,
      ttmEarningsCheck:
        key === 'pe'
          ? earningsCheckText(d.current_ttm?.earnings_check, !isMissing(b?.ttm), d.currency)
          : null,
      distribution: distributionView(b?.distribution),
      // L'absence de capitalisation et la base négative sont DEUX refus
      // distincts, et le second ne doit jamais masquer le premier.
      enterpriseValue: cur?.enterprise_value ?? null,
      ebitda: cur?.ebitda ?? null,
      currentDebtBasis: currentDebtBasisLabel(cur?.current_debt_basis),
      currentDebtReason: valuationReasonLabel(cur?.current_debt_reason),
    };
  });

  const history = (d.history ?? []).map((h) => ({
    year: h.year ?? null,
    periodEnd: h.period_end ?? null,
    marketValue: marketValueView(h.market_value_of_equity, d.currency ?? null),
    marketValueReason: valuationReasonLabel(h.market_value_reason),
    multiples: Object.fromEntries(
      MULTIPLE_ORDER.map((key) => [key, valueView(h.multiples?.[key], 'multiple')])
    ),
  }));

  // Série pour le graphique : un point par exercice, du plus ANCIEN au plus
  // récent (le back sert l'inverse). `null` reste `null` — un multiple non
  // défini n'est pas un zéro, et recharts coupe la courbe tout seul.
  const chart = [...history]
    .reverse()
    .map((h) => ({
      year: h.year,
      ...Object.fromEntries(MULTIPLE_ORDER.map((key) => [key, h.multiples[key].shown ? h.multiples[key].value : null])),
    }));

  return {
    state: 'content',
    ...identity(d),
    status: d.status ?? null,
    statusText: statusLabel(d.status),
    asOf: d.as_of ?? null,
    priceBasis: priceBasisView(d.price_basis),
    marketValueShareBasis: shareBasisLabel(d.market_value_share_basis),
    marketValueShareBasisCode: d.market_value_share_basis ?? null,
    marketValueShareBasisReason: valuationReasonLabel(d.market_value_share_basis_reason),
    marketData: {
      loaded: d.market_data?.status === 'loaded',
      reason: marketDataReasonLabel(d.market_data?.reason),
      source: d.market_data?.source ?? null,
      series: priceSeriesLabel(d.market_data?.price_series),
      quoteCurrency: d.market_data?.quote_currency ?? null,
      historyStart: d.market_data?.history_start ?? null,
      historyEnd: d.market_data?.history_end ?? null,
    },
    currentYear: d.current?.year ?? null,
    currentMarketValue: marketValueView(d.current?.market_value_of_equity, d.currency ?? null),
    marketCapCheck: marketCapCheckView(d.current?.market_cap_check, d.currency ?? null),
    currentReason: currentReasonText(d),
    bands,
    history,
    chart,
    coverage: d.coverage ?? null,
    definitions: d.definitions ?? null,
    hasAnyBand: bands.some((b) => (b.distribution?.n ?? 0) > 0),
  };
}

const MARKET_CAP_REASONS = {
  no_served_market_value: 'aucune valeur en bourse n’est calculée ici',
  quote_unreadable: 'la cotation n’a pas été lue',
  quote_without_market_cap: 'la cotation ne publie pas de capitalisation',
  quote_currency_differs: 'la cotation est dans une autre devise que les comptes',
};

/** `{ratio, reason}` servi (D163) : un rapport, ou sa raison — jamais les deux vides. */
function ratioView(check) {
  const ratioText = isMissing(check.ratio) ? null : formatNumber(check.ratio, 2);
  return {
    ratioText,
    reason: ratioText ? null : MARKET_CAP_REASONS[check.reason] ?? 'raison non précisée',
  };
}

/**
 * F122 — notre valeur en bourse et celle de la cotation. Le rapport est SERVI,
 * au même cours : le front ne divise rien. Un agrégat coté en sous-unité (GBp)
 * n'a pas d'unité connue. Champ absent (serveur d'avant D163) : `null`.
 */
function marketCapCheckView(check, currency) {
  if (!check) return null;
  const quoted = check.quoted ?? {};
  const unit = MINOR_UNIT_CURRENCIES.has(quoted.currency) ? null : quoted.currency ?? null;
  return {
    servedText: formatValuation(check.served_value, 'amount', currency),
    quotedText: formatValuation(quoted.value, 'amount', unit),
    quotedSource: quoted.source ?? null,
    quotedAt: quoted.priced_at ?? null,
    ...ratioView(check),
  };
}

/** L'émetteur puis chaque pair, dans l'ordre servi. */
function peerCapChecksView(checks) {
  if (!checks?.target) return null;
  return [
    { label: 'Émetteur', ...ratioView(checks.target) },
    ...Object.entries(checks.peers ?? {}).map(([symbol, c]) => ({ label: symbol, ...ratioView(c) })),
  ];
}

// =============================================================================
// 3. /relative-valuation — pairs et percentiles sectoriels
// =============================================================================

/**
 * Les pairs sans aucun multiple, donc hors des médianes (`peers_not_comparable`,
 * back D136), dans l'ordre servi. Une raison commune aux quatre multiples se dit
 * une fois ; sinon chacune nomme les siens. Clé absente (serveur d'avant) : rien.
 */
function peersNotComparable(served) {
  return Object.entries(served ?? {}).map(([symbol, reasons]) => {
    const byText = new Map();
    for (const key of MULTIPLE_ORDER.filter((k) => k in (reasons ?? {}))) {
      const text = ownMultipleReasonLabel(reasons[key]) ?? 'raison non précisée';
      byText.set(text, [...(byText.get(text) ?? []), MULTIPLE_LABELS[key]]);
    }
    const groups = [...byText];
    return {
      symbol,
      reason:
        groups.length > 1
          ? groups.map(([text, names]) => `${names.join(', ')} : ${text}`).join(' ; ')
          : groups[0]?.[0] ?? 'raison non précisée',
    };
  });
}

/**
 * La comparaison sur douze mois (`peers.ttm`, back D228-2) : la cible ET ses pairs
 * sur leurs douze derniers mois déposés, jamais mélangés avec l'exercice. `null`
 * pour un serveur d'avant D228-2 : l'écran n'annonce pas une absence qui n'en est
 * pas une. Le P/B n'y est pas : il n'a pas de flux. Les lignes passent par
 * `peerRow`, le même constructeur que celles de l'exercice.
 *
 * Les comptes des pairs ne s'arrêtent pas à la même date (PEP mars, MMED juillet) :
 * l'étendue ne porte que les pairs que la médiane a gardés.
 */
function trailingPeersView(ttm, peerRow, currency) {
  if (!ttm?.multiples) return null;
  const rows = MULTIPLE_ORDER.filter((k) => ttm.multiples[k]).map((k) =>
    peerRow(k, ttm.multiples[k], true),
  );
  if (rows.length === 0) return null;
  const used = new Set(rows.flatMap((r) => r.peersUsed));
  const ends = Object.entries(ttm.window_ends?.peers ?? {})
    .filter(([symbol, end]) => used.has(symbol) && end)
    .map(([, end]) => end)
    .sort();
  return {
    targetWindowEnd: ttm.window_ends?.target ?? null,
    peersFirstEnd: ends[0] ?? null,
    peersLastEnd: ends[ends.length - 1] ?? null,
    multiples: rows,
    anyShown: rows.some((r) => r.shown),
    anyLeftOut: rows.some((r) => r.leftOut.length > 0),
    earnings: peerEarningsView(ttm, currency),
  };
}

export function relativeValuationView(payload) {
  const unavailable = unavailableView(payload);
  if (unavailable) return unavailable;
  const d = payload?.data;
  if (!d) return { state: 'error' };

  const p = d.peers ?? null;
  const s = d.sector ?? null;

  // Une ligne du tableau des pairs. `ttm` (F154) : la même ligne sur douze mois,
  // dont les raisons sont celles de cette fenêtre et dont les pairs sortis de la
  // médiane sont nommés.
  const peerRow = (key, m, ttm = false) => {
    return {
      key,
      label: MULTIPLE_LABELS[key],
      definition: m?.definition ?? null,
      target: m?.target ?? null,
      targetText: formatValuation(m?.target, 'multiple'),
      // `reason` ci-dessous parle des PAIRS ; celle-ci de la seule case vide
      // de l'émetteur.
      targetReason: isMissing(m?.target)
        ? ttm
          ? ttmTargetReasonLabel(m?.target_reason)
          : ownMultipleReasonLabel(m?.target_reason)
        : null,
      peerMedian:m?.peer_median ?? null,
      peerMedianText: formatValuation(m?.peer_median, 'multiple'),
      peerQ1: m?.peer_q1 ?? null,
      peerQ1Text: formatValuation(m?.peer_q1, 'multiple'),
      peerQ3: m?.peer_q3 ?? null,
      peerQ3Text: formatValuation(m?.peer_q3, 'multiple'),
      // `peers_used` SE LIT APRÈS la sélection et AVANT la prime — trois
      // niveaux, et les confondre est exactement ce que la PR back #123 a
      // rendu évitable :
      //
      //   `selection`   la RÈGLE (proximité de capitalisation bornée à un ordre
      //                 de grandeur, ou repli nommé) et les effectifs qu'elle a
      //                 écartés ;
      //   `peers_used`  ceux dont CE multiple-ci est calculable ;
      //   `premium_pct` l'écart à leur médiane.
      //
      // Jusqu'à la PR #123 la liste était une découverte par industrie et par
      // pays, sans aucun égard à la taille : sur AAPL elle retombait sur des
      // micro-capitalisations et servait un P/B à +3 816 %, chiffre réel et
      // illisible. Elle est désormais bornée, et le prix en est une liste VIDE
      // sur 3,5 % des émetteurs — mesuré le 2026-09-19 : AAPL sert 0 pair et
      // des primes `null`. C'est `selection` qui dit pourquoi, et un `null` muet
      // à la place serait le défaut que ce dépôt combat.
      peersUsed: m?.peers_used ?? [],
      peersUsedCount: (m?.peers_used ?? []).length,
      // Déjà un POURCENTAGE, signé : positif = prime, négatif = décote.
      premiumPct: m?.premium_pct ?? null,
      premiumText: formatValuation(m?.premium_pct, 'percent'),
      reasonCode: m?.reason ?? null,
      reason: ttm
        ? valuationReasonLabel(m?.reason) ?? (m?.reason ? `Raison servie : ${m.reason}` : null)
        : valuationReasonLabel(m?.reason),
      shown: !isMissing(m?.premium_pct),
      // Les pairs de la médiane de l'exercice absents de celle-ci : leur nom et
      // pourquoi. Vide hors douze mois.
      leftOut: ttm
        ? Object.entries(m?.peers_left_out ?? {}).map(([symbol, code]) => ({
            symbol,
            reason: ttmReasonLabel(code) ?? 'raison non précisée',
          }))
        : [],
    };
  };
  const peerMultiples = MULTIPLE_ORDER.map((key) => peerRow(key, p?.multiples?.[key] ?? null));
  const trailing = trailingPeersView(p?.ttm, peerRow, d.currency ?? null);

  const sectorMetrics = SECTOR_METRIC_ORDER.map((key) => {
    const m = s?.metrics?.[key] ?? null;
    const unit = SECTOR_METRIC_UNITS[key];
    return {
      key,
      label: SECTOR_METRIC_LABELS[key],
      unit,
      definition: m?.definition ?? null,
      value: m?.value ?? null,
      valueText: formatValuation(m?.value, unit),
      // `n` SE LIT AVANT le percentile : un cadre annuel se remplit pendant
      // un an, et la profondeur n'est pas la même d'une métrique à l'autre.
      n: m?.n ?? null,
      nText: formatValuation(m?.n, 'count'),
      q1: m?.q1 ?? null,
      q1Text: formatValuation(m?.q1, unit),
      median: m?.median ?? null,
      medianText: formatValuation(m?.median, unit),
      q3: m?.q3 ?? null,
      q3Text: formatValuation(m?.q3, unit),
      percentile: m?.percentile ?? null,
      percentileText: formatValuation(m?.percentile, 'percentile'),
      reason: sectorReasonLabel(m?.reason),
      shown: !isMissing(m?.percentile),
    };
  }).filter((m) => s?.metrics && Object.keys(s.metrics).length > 0);

  return {
    state: 'content',
    ...identity(d),
    priceBasis: priceBasisView(d.price_basis),
    peers: {
      status: p?.status ?? null,
      statusText: statusLabel(p?.status),
      requested: p?.peers_requested ?? [],
      comparable: p?.peers_comparable ?? [],
      notComparable: peersNotComparable(p?.peers_not_comparable),
      marketCapChecks: peerCapChecksView(p?.market_cap_checks),
      // Le MÊME bloc que celui de l'enveloppe de `/peers`, recopié par le back
      // et jamais recalculé — donc lu par le MÊME module ici
      // (`utils/peersSelection.js`). Deux lecteurs diraient deux choses d'une
      // seule sélection sans qu'aucune vérification ne casse.
      selection: peersSelectionView(p?.selection),
      multiples: peerMultiples,
      anyShown: peerMultiples.some((m) => m.shown),
      ttm: trailing,
    },
    sector: {
      status: s?.status ?? null,
      statusText: statusLabel(s?.status),
      name: s?.sector ?? null,
      reasonCode: s?.reason ?? null,
      reason: valuationReasonLabel(s?.reason),
      taxonomy: taxonomyLabel(s?.taxonomy),
      year: s?.year ?? null,
      periodAnnual: s?.period_annual ?? null,
      periodInstant: s?.period_instant ?? null,
      framesRequested: s?.frames_requested ?? null,
      issuersInFrames: s?.issuers_in_frames ?? null,
      issuersWithSector: s?.issuers_with_sector ?? null,
      metrics: sectorMetrics,
      anyShown: sectorMetrics.some((m) => m.shown),
    },
    definitions: d.definitions ?? null,
  };
}

// =============================================================================
// 4. /shareholder-returns — dividendes, rachats nets, dilution
// =============================================================================

export function shareholderReturnsView(payload) {
  const unavailable = unavailableView(payload);
  if (unavailable) return unavailable;
  const d = payload?.data;
  if (!d) return { state: 'error' };

  const currency = d.currency ?? null;

  const years = (d.years ?? []).map((y) => {
    const nb = y.net_buybacks ?? null;
    const sh = y.shares ?? null;
    return {
      year: y.year ?? null,
      periodEnd: y.period_end ?? null,
      dividendsPaid: y.dividends_paid ?? null,
      dividendsPaidText: formatValuation(y.dividends_paid, 'amount', currency),
      repurchasesGross: y.share_repurchases_gross ?? null,
      repurchasesGrossText: formatValuation(y.share_repurchases_gross, 'amount', currency),
      issuanceProceeds: y.share_issuance_proceeds ?? null,
      issuanceProceedsText: formatValuation(y.share_issuance_proceeds, 'amount', currency),
      netBuybacks: {
        value: nb?.value ?? null,
        text: formatValuation(nb?.value, 'amount', currency),
        basisCode: nb?.basis ?? null,
        basis: netBuybackBasisLabel(nb?.basis),
        // LA nuance du bloc : quand le tag d'émission manque, le « net » vaut
        // le brut et le rendement est une borne haute.
        grossOnly: nb?.basis === 'gross_repurchases_only',
      },
      cashReturned: y.cash_returned_to_shareholders ?? null,
      cashReturnedText: formatValuation(y.cash_returned_to_shareholders, 'amount', currency),
      marketValue: marketValueView(y.market_value_of_equity, currency),
      shareholderYield: valueView(y.shareholder_yield, 'rate'),
      dividendYield: valueView(y.dividend_yield, 'rate'),
      buybackYield: valueView(y.buyback_yield, 'rate'),
      payoutRatio: valueView(y.payout_ratio, 'rate'),
      fcfCoverage: {
        ...valueView(y.fcf_dividend_coverage, 'multiple'),
        // Le flux libre reste servi même quand le quotient ne l'est pas : il
        // est connu. C'est le dividende nul qui rend le quotient inexistant.
        freeCashFlow: y.fcf_dividend_coverage?.free_cash_flow ?? null,
        freeCashFlowText: formatValuation(y.fcf_dividend_coverage?.free_cash_flow, 'amount', currency),
      },
      shares: sh && {
        concept: shareBasisLabel(sh.concept),
        value: sh.value ?? null,
        valueText: formatValuation(sh.value, 'shares'),
        previous: sh.previous ?? null,
        previousText: formatValuation(sh.previous, 'shares'),
        // Déjà un POURCENTAGE, signé.
        changePct: sh.change_pct ?? null,
        changeText: formatValuation(sh.change_pct, 'percent'),
        direction: sh.direction ?? null,
        directionText: sharesDirectionLabel(sh.direction),
      },
    };
  });

  const grossOnlyYears = years.filter((y) => y.netBuybacks.grossOnly).length;
  const yearsWithBuybacks = years.filter((y) => !isMissing(y.netBuybacks.value)).length;
  const coverage = d.coverage ?? null;

  return {
    state: 'content',
    ...identity(d),
    status: d.status ?? null,
    statusText: statusLabel(d.status),
    sharesConcept: shareBasisLabel(d.shares_concept),
    sharesConceptCode: d.shares_concept ?? null,
    sharesConceptReason: valuationReasonLabel(d.shares_concept_reason),
    marketValueShareBasis: shareBasisLabel(d.market_value_share_basis),
    marketValueShareBasisReason: valuationReasonLabel(d.market_value_share_basis_reason),
    priceBasis: priceBasisView(d.price_basis),
    years,
    // Combien d'exercices servent un rachat « net » qui vaut le brut. Zéro
    // exercice concerné = aucune phrase à afficher.
    grossOnlyYears,
    yearsWithBuybacks,
    coverage,
    coverageLine: coverageLine(coverage),
    definitions: d.definitions ?? null,
    empty: years.length === 0,
  };
}

/**
 * DEUX COMPTEURS QUI NE PARLENT PAS DE LA MÊME CHOSE, et les fondre donnait
 * une phrase contradictoire.
 *
 * `years_served` suit le paramètre `years` — c'est le nombre d'exercices
 * AFFICHÉS. `years_min`, `years_max` et `years_with_shareholder_yield`
 * décrivent l'HISTORIQUE COMPLET et ne bougent pas avec lui : mesuré sur HD le
 * 2026-09-18, `years=10` rend `years_served: 10` à côté de
 * `years_with_shareholder_yield: 18` sur 2008-2026. « 10 exercices servis,
 * dont 18 avec un rendement calculable » se lisait comme une erreur de calcul
 * là où ce sont deux mesures différentes.
 */
export function coverageLine(coverage) {
  if (!coverage) return null;
  const served = coverage.years_served ?? null;
  const min = coverage.years_min ?? null;
  const max = coverage.years_max ?? null;
  const withYield = coverage.years_with_shareholder_yield ?? null;
  const missing = missingInputsText(coverage.inputs_missing);
  const parts = [];
  if (!isMissing(served)) parts.push(`${formatNumber(served, 0)} exercice(s) affiché(s)`);
  // Une ANNÉE n'est pas un nombre à grouper : `formatNumber(2008)` rend
  // « 2 008 » en fr-FR. Les millésimes sortent donc bruts, ici comme partout
  // ailleurs sur ces écrans.
  if (!isMissing(min) && !isMissing(max)) parts.push(`historique complet ${min}-${max}`);
  if (!isMissing(withYield)) {
    parts.push(
      `${formatNumber(withYield, 0)} exercice(s) y portent un rendement actionnaire calculable`
    );
  }
  if (missing) parts.push(`postes absents du dépôt : ${missing}`);
  return parts.length > 0 ? `${parts.join(' · ')}.` : null;
}
