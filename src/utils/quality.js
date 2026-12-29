/**
 * Onglet Qualité — vues PURES de `GET /ticker/{s}/quality?years=N` (back
 * PR #103, décisions : `finterminal-back/docs/quality-scores.md`).
 *
 * ## `status` AVANT `value`, partout
 *
 * Cinq statuts : `computed`, `partial` (Piotroski seul), `missing_inputs`,
 * `undefined` (garde de signe), `not_applicable`. Une valeur n'est affichée
 * que sous `computed` ou `partial` ; sinon « — », le statut et la raison.
 * `scoreView` est le seul endroit qui lit `value`.
 *
 * ## Les ratios sont des FRACTIONS
 *
 * `0.25` = 25 %. Seuls Altman et Beneish sont des scores sans unité, et le
 * DuPont mêle des fractions (marges) et des multiples (rotation, levier).
 *
 * ## Valeurs extrêmes : affichées, jamais écrêtées
 *
 * Mesuré en production : GGBY 2023, Z″ = −5 000 576,79 et accruals de Sloan
 * = −68 636 (soit −6 863 600 %). Le back les sert sans heuristique
 * d'absurdité ; l'écran les garde, en notation compacte (« −5,00 M ») avec la
 * valeur complète en infobulle — une cellule de dix chiffres casserait la
 * grille sans rien apprendre de plus au lecteur.
 */

import { formatLargeAmount } from './analysts.js';
import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import { missingInputsText } from './missingInputs.js';
import { reconstructedNote, reconstructionRuleText } from './reconstructedInputs.js';
import {
  currencyBasisView,
  depthView,
  provenanceView,
  refusalView,
} from './nonUsCoverage.js';
import {
  balanceSheetLabel,
  BENEISH_ORDER,
  BENEISH_VARIABLES,
  currentDebtBasisLabel,
  marketDataReasonLabel,
  PIOTROSKI_CRITERIA,
  positionLabel,
  qualityPriceSeriesLabel,
  qualityReasonLabel,
  shareBasisLabel,
  statusLabel,
  taxonomyLabel,
} from '../components/quality/labels.js';

export const isMissing = (value) =>
  value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value));

// --- Nombres ----------------------------------------------------------------------

// Au-delà de 10 000 en valeur absolue, notation compacte.
export const COMPACT_FROM = 1e4;

const COMPACT_STEPS = [
  [1e12, 'Bn'],
  [1e9, 'Md'],
  [1e6, 'M'],
  [1e3, 'K'],
];

/**
 * `{text, full, compact}` : `text` pour la cellule, `full` pour l'infobulle.
 * Sous le seuil, `full` est `null` — rien à déplier.
 */
export function compactNumber(value, decimals = 2) {
  if (isMissing(value)) return { text: '—', full: null, compact: false };
  const abs = Math.abs(value);
  if (abs < COMPACT_FROM) {
    return { text: formatNumber(value, decimals), full: null, compact: false };
  }
  const [unit, suffix] = COMPACT_STEPS.find(([u]) => abs >= u);
  return {
    text: `${formatNumber(value / unit, 2)} ${suffix}`,
    full: formatNumber(value, decimals),
    compact: true,
  };
}

/**
 * Formate une valeur selon son unité.
 *   fraction  0,2691 → « 26,92 % »       (compact au-delà de 10 000 %)
 *   multiple  4,872  → « 4,87× »
 *   score     10,197 → « 10,20 »         (compact au-delà de 10 000)
 *   index     0,0015 → « 0,001 »          (variables d'Altman et de Beneish)
 *   count     8      → « 8 »
 *   delta     0,026  → « +0,026 »
 */
export function formatQuality(value, unit = 'score') {
  if (isMissing(value)) return { text: '—', full: null, compact: false };
  switch (unit) {
    case 'fraction': {
      const c = compactNumber(value * 100, 2);
      return {
        text: `${c.text} %`,
        full: c.full ? `${c.full} %` : null,
        compact: c.compact,
      };
    }
    case 'multiple': {
      const c = compactNumber(value, 2);
      return { text: `${c.text}×`, full: c.full ? `${c.full}×` : null, compact: c.compact };
    }
    case 'index':
      return compactNumber(value, 3);
    case 'count':
      return { text: formatNumber(value, 0), full: null, compact: false };
    case 'delta': {
      const c = compactNumber(value, 3);
      const sign = value > 0 ? '+' : '';
      return { text: `${sign}${c.text}`, full: c.full ? `${sign}${c.full}` : null, compact: c.compact };
    }
    default:
      return compactNumber(value, 2);
  }
}

// --- Un bloc de score ------------------------------------------------------------

/**
 * Lecture unique d'un bloc `{value, status, reason, missing_inputs}`.
 *
 * `shown` : la valeur est affichable. Un statut inconnu n'affiche rien — le
 * contrat du back n'en connaît que cinq.
 */
export function scoreView(block, unit = 'score') {
  if (!block) {
    return { status: null, shown: false, text: '—', full: null, statusText: null, reason: null, missing: null };
  }
  const status = block.status ?? null;
  const shown = (status === 'computed' || status === 'partial') && !isMissing(block.value);
  const f = shown ? formatQuality(block.value, unit) : { text: '—', full: null, compact: false };
  return {
    status,
    shown,
    value: shown ? block.value : null,
    text: f.text,
    full: f.full,
    compact: f.compact,
    statusText: statusLabel(status),
    reason: qualityReasonLabel(block.reason),
    missing: missingInputsText(block.missing_inputs),
  };
}

// --- DuPont -----------------------------------------------------------------------

const DUPONT_3 = [
  { key: 'net_margin', label: 'Marge nette', formula: 'NI / CA', unit: 'fraction' },
  { key: 'asset_turnover', label: 'Rotation de l’actif', formula: 'CA / actif', unit: 'multiple' },
  { key: 'equity_multiplier', label: 'Levier', formula: 'actif / fonds propres', unit: 'multiple' },
];

const DUPONT_5 = [
  { key: 'tax_burden', label: 'Charge fiscale', formula: 'NI / EBT', unit: 'fraction' },
  { key: 'interest_burden', label: 'Charge d’intérêts', formula: 'EBT / EBIT', unit: 'fraction' },
  { key: 'operating_margin', label: 'Marge opérationnelle', formula: 'EBIT / CA', unit: 'fraction' },
  { key: 'asset_turnover', label: 'Rotation de l’actif', formula: 'CA / actif', unit: 'multiple' },
  { key: 'equity_multiplier', label: 'Levier', formula: 'actif / fonds propres', unit: 'multiple' },
];

/**
 * Décomposition DuPont. `recomposed` est le PRODUIT des facteurs servis — un
 * contrôle d'affichage, pas un nouveau chiffre : il doit retomber sur le ROE
 * servi (le back le garantit à 1e-12). `recomposes` le dit.
 */
function dupontOne(block, defs) {
  const score = scoreView(block, 'fraction');
  const factors = defs.map((d) => {
    const v = score.shown ? block?.[d.key] ?? null : null;
    return { ...d, value: v, ...formatQuality(v, d.unit) };
  });
  let recomposed = null;
  if (score.shown && factors.every((f) => !isMissing(f.value))) {
    recomposed = factors.reduce((acc, f) => acc * f.value, 1);
  }
  const recomposes =
    recomposed !== null &&
    Math.abs(recomposed - score.value) <= 1e-9 * Math.max(1, Math.abs(score.value));
  return {
    ...score,
    factors,
    recomposed,
    recomposedText: recomposed === null ? null : formatQuality(recomposed, 'fraction').text,
    recomposes,
  };
}

export function dupontView(year) {
  return {
    three: dupontOne(year?.dupont?.three_factor ?? null, DUPONT_3),
    five: dupontOne(year?.dupont?.five_factor ?? null, DUPONT_5),
  };
}

// --- ROIC -------------------------------------------------------------------------

export function roicView(year, currency) {
  const b = year?.roic ?? null;
  const score = scoreView(b, 'fraction');
  const amount = (v) => (isMissing(v) ? '—' : formatLargeAmount(v, currency));
  return {
    ...score,
    nopatText: amount(b?.nopat),
    investedCapitalText: amount(b?.invested_capital),
    taxEffectiveText: formatQuality(b?.tax_rate_effective ?? null, 'fraction').text,
    taxAppliedText: formatQuality(b?.tax_rate_applied ?? null, 'fraction').text,
    // Tri-état : `null` = pas de taux (résultat avant impôt ≤ 0), pas « non borné ».
    taxBounded: b?.tax_rate_bounded ?? null,
    debtBasis: currentDebtBasisLabel(b?.current_debt_basis),
  };
}

// --- Piotroski --------------------------------------------------------------------

/**
 * `marketReason` : la raison servie de l'absence de cours. Le plan de splits
 * vient de la même lecture : `split_plan_unavailable` seul tairait la cause.
 */
export function piotroskiView(year, marketReason = null) {
  const b = year?.piotroski ?? null;
  const score = scoreView(b, 'count');
  const evaluated = b?.criteria_evaluated ?? null;
  const total = b?.criteria_total ?? null;
  const criteria = PIOTROSKI_CRITERIA.map((def) => {
    const c = b?.criteria?.[def.key] ?? null;
    const cv = scoreView(c, def.unit);
    return {
      ...def,
      ...cv,
      reason:
        c?.reason === 'split_plan_unavailable'
          ? [cv.reason, qualityReasonLabel(marketReason)].filter(Boolean).join(' ')
          : cv.reason,
      // Tri-état : `passed: null` = non évalué, jamais « échoué ».
      passed: cv.shown ? c.passed ?? null : null,
    };
  });
  return {
    ...score,
    evaluated,
    total,
    complete: b?.complete ?? null,
    // « 4 / 7 » : le dénominateur est le nombre de critères ÉVALUÉS — un
    // critère non calculable n'est jamais compté zéro.
    scoreLine:
      score.shown && !isMissing(evaluated)
        ? `${formatNumber(score.value, 0)} / ${formatNumber(evaluated, 0)}`
        : null,
    evaluatedLine:
      !isMissing(evaluated) && !isMissing(total)
        ? `${formatNumber(evaluated, 0)} critère${evaluated > 1 ? 's' : ''} évalué${
            evaluated > 1 ? 's' : ''
          } sur ${formatNumber(total, 0)}`
        : null,
    criteria,
  };
}

// --- Altman -----------------------------------------------------------------------

function thresholdsText(def) {
  const t = Array.isArray(def?.reference_thresholds) ? def.reference_thresholds : [];
  if (t.length === 0) return null;
  return t.map((v) => formatNumber(v, 2)).join(' / ');
}

export function altmanView(year, definitions, currency = null, reconstruction = null) {
  const z = year?.altman?.z ?? null;
  const z2 = year?.altman?.z_double_prime ?? null;
  const mv = z?.market_value_of_equity ?? null;
  const xs = (b, keys) =>
    keys.map((k) => ({ key: k, label: k.toUpperCase(), ...formatQuality(b?.[k] ?? null, 'index') }));
  const zView = scoreView(z, 'score');
  const z2View = scoreView(z2, 'score');
  // F178 : dit seulement sous un score AFFICHÉ — un « — » ne lit aucun total.
  const zRebuilt = zView.shown ? reconstructedNote(z.reconstructed_inputs) : null;
  const z2Rebuilt = z2View.shown ? reconstructedNote(z2.reconstructed_inputs) : null;
  return {
    // La règle est servie pour tout le corps (AAPL compris) : elle ne s'écrit
    // que lorsqu'un score de l'exercice lit vraiment un total reconstruit.
    reconstructionRule: zRebuilt || z2Rebuilt ? reconstructionRuleText(reconstruction) : null,
    z: {
      ...zView,
      reconstructed: zRebuilt,
      position: zView.shown ? positionLabel(z.position) : null,
      thresholds: thresholdsText(definitions?.altman_z),
      population: definitions?.altman_z?.calibration_population ?? null,
      reference: definitions?.altman_z?.reference ?? null,
      formula: definitions?.altman_z?.formula ?? null,
      variables: zView.shown ? xs(z, ['x1', 'x2', 'x3', 'x4', 'x5']) : [],
      price: mv
        ? {
            marketValueText: isMissing(mv.value) ? "—" : formatLargeAmount(mv.value, currency),
            currency,
            priceText: isMissing(mv.price) ? '—' : formatNumber(mv.price, 2),
            adjustedText: isMissing(mv.price_close_split_adjusted)
              ? '—'
              : formatNumber(mv.price_close_split_adjusted, 2),
            splitFactor: mv.split_factor_since_filing ?? null,
            priceDate: mv.price_date ?? null,
            sharesText: isMissing(mv.shares) ? '—' : formatNumber(mv.shares, 0),
            sharesFiled: mv.shares_filed ?? null,
            source: mv.price_source ?? null,
            series: qualityPriceSeriesLabel(mv.price_series),
          }
        : null,
    },
    z2: {
      ...z2View,
      reconstructed: z2Rebuilt,
      position: z2View.shown ? positionLabel(z2.position) : null,
      thresholds: thresholdsText(definitions?.altman_z2),
      population: definitions?.altman_z2?.calibration_population ?? null,
      reference: definitions?.altman_z2?.reference ?? null,
      formula: definitions?.altman_z2?.formula ?? null,
      variables: z2View.shown ? xs(z2, ['x1', 'x2', 'x3', 'x4']) : [],
    },
  };
}

/** « clôture du 26/09/2025 × 1 (splits depuis le dépôt) », pour la carte. */
export function priceProvenanceText(price) {
  if (!price) return null;
  const factor =
    isMissing(price.splitFactor) || price.splitFactor === 1
      ? ''
      : ` × ${formatNumber(price.splitFactor, 0)} (splits postérieurs au dépôt)`;
  return `Clôture du ${formatDateShort(price.priceDate)} : ${price.adjustedText}${factor} = ${price.priceText}, source ${
    price.source ?? '—'
  }`;
}

// --- Beneish et Sloan -------------------------------------------------------------

export function beneishView(year, definitions) {
  const b = year?.beneish ?? null;
  const score = scoreView(b, 'score');
  const missingVars = new Set(Array.isArray(b?.missing_variables) ? b.missing_variables : []);
  return {
    ...score,
    position: score.shown ? positionLabel(b.position) : null,
    thresholds: thresholdsText(definitions?.beneish),
    reference: definitions?.beneish?.reference ?? null,
    formula: definitions?.beneish?.formula ?? null,
    // Les variables calculables restent servies une à une, même sans score.
    variables: BENEISH_ORDER.map((k) => {
      const v = b?.variables?.[k] ?? null;
      return {
        key: k,
        ...BENEISH_VARIABLES[k],
        missing: missingVars.has(k) || isMissing(v),
        ...formatQuality(v, 'index'),
      };
    }),
  };
}

export function sloanView(year) {
  const cf = year?.sloan?.cash_flow ?? null;
  const bs = year?.sloan?.balance_sheet ?? null;
  return {
    cashFlow: scoreView(cf, 'fraction'),
    balanceSheet: { ...scoreView(bs, 'fraction'), debtBasis: currentDebtBasisLabel(bs?.current_debt_basis) },
  };
}

// --- Historique -------------------------------------------------------------------

// Une ligne par score, une colonne par exercice. `pick` lit le bloc de
// l'exercice ; la cellule passe par `scoreView`, donc par le statut.
export const HISTORY_ROWS = [
  { key: 'dupont_3', label: 'ROE (DuPont 3)', unit: 'fraction', pick: (y) => y?.dupont?.three_factor },
  { key: 'dupont_5', label: 'ROE (DuPont 5)', unit: 'fraction', pick: (y) => y?.dupont?.five_factor },
  { key: 'roic', label: 'ROIC', unit: 'fraction', pick: (y) => y?.roic },
  { key: 'piotroski', label: 'Piotroski', unit: 'piotroski', pick: (y) => y?.piotroski },
  { key: 'altman_z', label: 'Altman Z', unit: 'score', pick: (y) => y?.altman?.z },
  { key: 'altman_z2', label: 'Altman Z″', unit: 'score', pick: (y) => y?.altman?.z_double_prime },
  { key: 'beneish', label: 'Beneish M', unit: 'score', pick: (y) => y?.beneish },
  { key: 'sloan_cf', label: 'Sloan (flux)', unit: 'fraction', pick: (y) => y?.sloan?.cash_flow },
  { key: 'sloan_bs', label: 'Sloan (bilan)', unit: 'fraction', pick: (y) => y?.sloan?.balance_sheet },
];

function historyCell(row, year) {
  const block = row.pick(year) ?? null;
  if (row.unit === 'piotroski') {
    const s = scoreView(block, 'count');
    const ev = block?.criteria_evaluated;
    return {
      ...s,
      // « 8/9 », « 4/7 » : le dénominateur est le nombre de critères ÉVALUÉS.
      text: s.shown && !isMissing(ev) ? `${formatNumber(s.value, 0)}/${formatNumber(ev, 0)}` : '—',
    };
  }
  return scoreView(block, row.unit);
}

export function historyTable(years) {
  const list = Array.isArray(years) ? years : [];
  const columns = list.map((y) => ({ key: String(y.fiscal_year), fiscalYear: y.fiscal_year, periodEnd: y.fiscal_period_end }));
  const rows = HISTORY_ROWS.map((row) => ({
    key: row.key,
    label: row.label,
    cells: list.map((y) => ({ key: `${row.key}|${y.fiscal_year}`, ...historyCell(row, y) })),
  }));
  return { columns, rows };
}

// --- Vue d'ensemble ---------------------------------------------------------------

/** La mention d'origine des cartes de score, lue dans le payload. */
export const SEC_SOURCE_LINE = 'SEC EDGAR (XBRL), calcul FinTerminal';

export function sourceLine(response) {
  const provenance = provenanceView(response);
  if (!provenance?.shown) return SEC_SOURCE_LINE;
  // « Yahoo Finance, états annuels normalisés — calcul FinTerminal ». Le calcul
  // reste le nôtre : ce sont les MÊMES neuf scores, le même code, les mêmes
  // gardes de signe. Seule la série d'entrée change de main.
  return `${provenance.line ?? 'source non précisée'} — calcul FinTerminal`;
}

/**
 * États :
 * - `unavailable` : 404 `out_of_coverage`. **La phrase maison est partie.**
 *   Elle affirmait « les scores sont calculés depuis les comptes XBRL déposés à
 *   la SEC : seuls les émetteurs américains sont couverts », ce qui est faux
 *   depuis que le back sert cette famille hors US : le refus qui reste sur ce
 *   chemin est un symbole que la SOURCE ne connaît pas, pas une frontière. Le
 *   `detail` du serveur est donc la raison, et `refusalView` est l'unique site
 *   de cette traduction ;
 * - `empty` : 200 sans exercice servi ;
 * - `content`.
 */
export function qualityView(response) {
  if (!response) return null;
  if (response.unavailable) {
    return refusalView(response);
  }
  const d = response.data;
  if (!d) return null;
  const years = Array.isArray(d.years) ? d.years : [];
  const md = d.market_data ?? {};
  const base = {
    source: response.source ?? null,
    // Étagères d'émission (R13-2, back #291) : le bloc est sur l'ENVELOPPE,
    // à côté de `data`. `shelfServed` dit si la clé est là (un serveur d'avant
    // #291 ne la sert pas : rien n'est rendu) ; `shelfView` fait le reste.
    shelfServed: 'shelf_registration' in response,
    shelf: response.shelf_registration ?? null,
    shelfUnavailableReason: response.shelf_registration_unavailable_reason ?? null,
    // Auditeur et contrôle interne (R12-2, back #500) : même modèle, sur
    // l'enveloppe ; `auditorView` fait le reste.
    auditorServed: 'auditor' in response,
    auditor: response.auditor ?? null,
    auditorUnavailableReason: response.auditor_unavailable_reason ?? null,
    // Programme de vente au fil du marché (R13-3, back #504) : même modèle,
    // sur l'enveloppe ; `atmView` fait le reste.
    atmServed: 'atm_program' in response,
    atm: response.atm_program ?? null,
    atmUnavailableReason: response.atm_program_unavailable_reason ?? null,
    // Provenance, profondeur et relation de devise — muettes sur le chemin SEC.
    // `fundamentals_coverage` porte ici ce que `coverage` porte sur
    // `/fundamentals/long` : `depthView` lit donc une enveloppe reconstruite,
    // parce que `coverage` de `/quality` compte des EXERCICES DE SCORE et non
    // des concepts. Confondre les deux afficherait « 37 concepts » sous un
    // payload qui n'en sert aucun.
    provenance: provenanceView(response),
    depth: depthView({ source: response.source, data: { ...d, coverage: d.fundamentals_coverage } }),
    currencyBasis: currencyBasisView(response),
    // LA MENTION D'ORIGINE DES SEPT CARTES, MESURÉE ET NON ÉCRITE EN DUR.
    // Elle valait « SEC EDGAR (XBRL), calcul FinTerminal » sur les sept, donc
    // aussi sur ASML.AS, dont aucun chiffre ne vient de la SEC. Sur le chemin
    // SEC la chaîne est celle d'avant, octet pour octet.
    sourceLine: sourceLine(response),
    entityName: d.entity_name ?? null,
    cik: d.cik ?? null,
    taxonomy: taxonomyLabel(d.taxonomy),
    currency: d.currency ?? null,
    balanceSheet: d.balance_sheet ?? null,
    balanceSheetText: balanceSheetLabel(d.balance_sheet),
    unclassified: d.balance_sheet === 'unclassified',
    sic: d.issuer?.sic ?? null,
    sicDescription: d.issuer?.sic_description ?? null,
    notice: d.notice ?? null,
    computedAt: d.computed_at ?? null,
    marketData: {
      status: md.status ?? null,
      loaded: md.status === 'loaded',
      reasonCode: md.reason ?? null,
      reason: marketDataReasonLabel(md.reason),
      source: md.source ?? null,
      quoteCurrency: md.quote_currency ?? null,
      series: qualityPriceSeriesLabel(md.price_series),
      historyStart: md.history_start ?? null,
      historyEnd: md.history_end ?? null,
      // Base du nombre d'actions, DÉCLARÉE par le back — absente du chemin
      // XBRL, où elle reste donc `null` et n'est pas rendue.
      shareBasis: shareBasisLabel(md.share_basis),
    },
    coverage: {
      available: d.coverage?.years_available ?? null,
      served: d.coverage?.years_served ?? years.length,
      computed: d.coverage?.scores_computed ?? {},
    },
    definitions: d.definitions ?? {},
    liabilitiesReconstruction: d.liabilities_reconstruction ?? null,
  };
  if (years.length === 0) {
    return { ...base, state: 'empty', years: [] };
  }
  return { ...base, state: 'content', years };
}

/** Tous les blocs d'un exercice, prêts à rendre. */
export function yearDetail(view, fiscalYear) {
  if (!view || view.state !== 'content') return null;
  const year = view.years.find((y) => y.fiscal_year === fiscalYear) ?? view.years[0];
  return {
    fiscalYear: year.fiscal_year,
    periodEnd: year.fiscal_period_end ?? null,
    dupont: dupontView(year),
    roic: roicView(year, view.currency),
    piotroski: piotroskiView(year, view.marketData.reasonCode),
    altman: altmanView(year, view.definitions, view.currency, view.liabilitiesReconstruction),
    beneish: beneishView(year, view.definitions),
    sloan: sloanView(year),
  };
}
