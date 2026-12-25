// Lecture de `/ticker/{s}/equity-valuation` (back #342, R36-2) — logique pure.
//
// DDM (Gordon inversé, grille de Gordon, deux étapes) et résultat résiduel.
// Règles tranchées au back (`docs/phase0/ddm-residual-income.md` §5) que
// l'écran doit garder :
//
// 1. **Le Gordon inversé passe devant** : ±1 point de croissance déplace la
//    valeur de Gordon d'un tiers en médiane (34,6 % sur la Phase 0). La
//    valeur directe ne s'affiche donc jamais seule : les trois colonnes 1, 2
//    et 3 % ensemble, ou rien.
// 2. **Le statut avant la valeur** ; un `null` porte sa raison servie, jamais
//    un tiret nu ; une raison inconnue garde son code.
// 3. **Une valeur négative du résultat résiduel est servie avec son signe**
//    (ARDX : −2,12 $ pour 2,99 $ le 2026-11-20) : rien n'est borné à zéro.
// 4. Rien n'est recalculé ici : chaque nombre affiché est un champ servi.

import { refusalView } from './nonUsCoverage.js';
import { STATUS_LABELS, VALUATION_REASONS } from '../components/valuation/labels.js';
import {
  BALANCE_SHEET_LABELS,
  D0_BASIS_LABELS,
  DIVIDEND_STATUS_LABELS,
  EQUITY_REASONS,
  MISSING_INPUT_LABELS,
  SHARES_BASIS_LABELS,
  STAGE_ONE_SOURCE_LABELS,
  TERMINAL_GROWTH_SOURCE_LABELS,
  YIELD_CHECK_LABELS,
} from '../components/valuation/equityValuationLabels.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v) => (isNum(v) ? v : null);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

/** Raison servie → `{code, text}` ; texte `null` si la raison n'a pas de libellé. */
export function reasonOf(code) {
  if (!code) return null;
  return { code, text: EQUITY_REASONS[code] ?? VALUATION_REASONS[code] ?? null };
}

/** Statut servi → `{code, text}` ; un statut inconnu garde son code. */
export function statusOf(code) {
  if (!code) return null;
  return { code, text: STATUS_LABELS[code] ?? null };
}

function missingOf(list) {
  if (!Array.isArray(list)) return [];
  return list.map((code) => ({ code, text: MISSING_INPUT_LABELS[code] ?? null }));
}

function termOf(block) {
  const b = obj(block) ?? {};
  return {
    status: statusOf(b.status),
    reason: reasonOf(b.reason),
    missing: missingOf(b.missing_inputs),
  };
}

function costOfEquityView(ke) {
  const k = obj(ke);
  if (!k) return null;
  const rf = obj(k.risk_free_rate) ?? {};
  const erp = obj(k.equity_risk_premium) ?? {};
  const beta = obj(k.beta) ?? {};
  return {
    ...termOf(k),
    value: num(k.value),
    riskFree: {
      ...termOf(rf),
      value: num(rf.value),
      date: rf.observation_date ?? null,
      label: rf.label ?? null,
      seriesId: rf.series_id ?? null,
      source: rf.source ?? null,
    },
    premium: {
      ...termOf(erp),
      value: num(erp.value),
      asOf: erp.as_of ?? null,
      author: erp.author ?? null,
      ageDays: num(erp.age_days),
      staleAfterDays: num(erp.stale_after_days),
      // Tri-état : seul `true` dit « périmée », seul `false` dit « à jour ».
      stale: erp.stale === true ? true : erp.stale === false ? false : null,
      overridden: erp.overridden === true,
    },
    beta: {
      ...termOf(beta),
      value: num(beta.value),
      observations: num(beta.observations),
      benchmark: obj(beta.benchmark)?.name ?? null,
    },
    balanceSheetNote: k.balance_sheet_note ?? null,
  };
}

function dividendsView(div) {
  const d = obj(div);
  if (!d) return null;
  const y = obj(d.yield_check);
  return {
    statusCode: d.status ?? null,
    statusText: DIVIDEND_STATUS_LABELS[d.status] ?? null,
    d0Ttm: num(d.d0_ttm),
    d0Regular: num(d.d0_regular),
    nTtm: num(d.n_ttm),
    frequency: num(d.frequency),
    lastAmount: num(d.last_amount),
    lastExDate: d.last_ex_date ?? null,
    growth5y: num(d.dps_growth_5y),
    growth5yYears: Array.isArray(d.dps_growth_5y_years) ? d.dps_growth_5y_years : null,
    growth5yNote: d.dps_growth_5y_note ?? null,
    futureExcluded: num(d.future_rows_excluded),
    source: d.source ?? null,
    yieldCheck: y
      ? {
          code: y.check ?? null,
          text: YIELD_CHECK_LABELS[y.check] ?? null,
          computedRegular: num(y.computed_regular),
          served: num(y.served),
          gap: num(y.relative_gap),
          max: num(y.max_relative_gap),
        }
      : null,
  };
}

// Les trois colonnes de la grille, dans l'ordre SERVI de `growth_rates`.
function gridView(grid) {
  const g = obj(grid);
  if (!g) return null;
  const rates = Array.isArray(g.growth_rates) ? g.growth_rates : [];
  const values = obj(g.values);
  const over = obj(g.value_over_price);
  const cells = values
    ? rates.map((rate) => {
        const key = isNum(rate) ? rate.toFixed(2) : String(rate);
        return { rate: num(rate), value: num(values[key]), overPrice: num(over?.[key]) };
      })
    : [];
  // Une colonne sans valeur fait tomber la grille entière : jamais une colonne seule.
  const complete = cells.length === 3 && cells.every((c) => c.value !== null);
  return {
    ...termOf(g),
    cells: complete ? cells : [],
    complete,
    swing: num(g.swing),
  };
}

function twoStageView(stage) {
  const s = obj(stage);
  if (!s) return null;
  const g2 = obj(s.terminal_growth) ?? {};
  return {
    ...termOf(s),
    value: num(s.value),
    overPrice: num(s.value_over_price),
    pvStageOne: num(s.present_value_stage_one),
    pvTerminal: num(s.present_value_terminal),
    terminalShare: num(s.terminal_share),
    stageOneGrowth: num(s.stage_one_growth),
    stageOneSource: s.stage_one_growth_source
      ? STAGE_ONE_SOURCE_LABELS[s.stage_one_growth_source] ?? s.stage_one_growth_source
      : null,
    stageOneYears: num(s.stage_one_years),
    terminalGrowth: num(g2.value),
    terminalGrowthStatus: statusOf(g2.status),
    terminalGrowthSource: g2.source
      ? TERMINAL_GROWTH_SOURCE_LABELS[g2.source] ?? g2.source
      : null,
    terminalGrowthCapped: g2.capped_by_risk_free === true,
  };
}

function ddmView(ddm) {
  const d = obj(ddm);
  if (!d) return null;
  const keys = Object.keys(d);
  const rev = obj(d.reverse_gordon);
  return {
    ...termOf(d),
    d0Basis: d.d0_basis ?? null,
    d0BasisText: D0_BASIS_LABELS[d.d0_basis] ?? null,
    d0: num(d.d0),
    // L'ordre des clés servi EST l'ordre de lecture (back, C2) : on le relit.
    orderServed:
      !rev || (keys.indexOf('reverse_gordon') < keys.indexOf('gordon_grid')
        && keys.indexOf('gordon_grid') < keys.indexOf('two_stage')),
    reverse: rev
      ? {
          value: num(rev.value),
          status: statusOf(rev.status),
          formula: rev.formula ?? null,
          minusCostOfEquityPp: num(rev.minus_cost_of_equity_pp),
          growth5y: num(rev.dps_growth_5y),
          minusGrowth5yPp: num(rev.minus_dps_growth_5y_pp),
        }
      : null,
    grid: gridView(d.gordon_grid),
    twoStage: twoStageView(d.two_stage),
  };
}

function residualIncomeView(ri) {
  const r = obj(ri);
  if (!r) return null;
  const ccy = obj(r.currencies) ?? {};
  return {
    ...termOf(r),
    value: num(r.value),
    overPrice: num(r.value_over_price),
    negative: r.negative_value === true,
    bookValuePerShare: num(r.book_value_per_share),
    bookYear: num(r.book_fiscal_year),
    bookWeight: num(r.book_weight),
    form: r.form ?? null,
    sharesBasis: r.shares_basis ? SHARES_BASIS_LABELS[r.shares_basis] ?? r.shares_basis : null,
    epsNext: num(r.eps_next),
    epsPeriodEnd: r.eps_next_period_end ?? null,
    epsSource: r.eps_source ?? null,
    epsAnalysts: num(r.eps_analysts),
    roeNext: num(r.roe_next),
    roeMinusCostOfEquityPp: num(r.roe_next_minus_cost_of_equity_pp),
    currencyUnverified: r.currency_unverified === true,
    currencies: { accounts: ccy.accounts ?? null, estimate: ccy.estimate ?? null, quote: ccy.quote ?? null },
    // F163 : chaque grandeur porte SA devise. B₀ est dans celle des comptes, le
    // BPA prévu dans celle de sa prévision (absente chez FMP : montant nu). Sur
    // NVO (mesuré le 2026-12-25), 43,66 et 23,76 sont des couronnes, et l'écran
    // les écrivait en dollars, devise du cours. La valeur, elle, n'est calculée
    // que si les trois devises sont égales (garde du back) : celle du cours.
    bookCurrency: ccy.accounts ?? null,
    epsCurrency: ccy.estimate ?? null,
    formula: r.formula ?? null,
  };
}

/**
 * Corps servi (ou `{unavailable, detail}` de `fetchTickerData`) → vue.
 * `null` en entrée → `null` (chargement).
 */
export function equityValuationView(body) {
  if (body === null || body === undefined) return null;
  if (body.unavailable) return { state: 'refused', refusal: refusalView(body) };
  const d = obj(body.data);
  if (!d || !obj(d.ddm) || !obj(d.residual_income) || !obj(d.cost_of_equity)) {
    return { state: 'malformed' };
  }
  return {
    state: 'content',
    symbol: d.symbol ?? null,
    price: num(d.price),
    priceDate: d.price_date ?? null,
    priceUnavailableReason: reasonOf(d.price_unavailable_reason),
    quoteCurrency: d.quote_currency ?? null,
    currency: d.currency ?? null,
    balanceSheet: d.balance_sheet ? BALANCE_SHEET_LABELS[d.balance_sheet] ?? d.balance_sheet : null,
    notice: d.notice ?? null,
    limits: Array.isArray(d.limits) ? d.limits.filter((x) => typeof x === 'string') : [],
    asOfSession: d.as_of_session ?? null,
    computedAt: d.computed_at ?? null,
    cik: d.cik ?? null,
    params: obj(d.params) ?? {},
    costOfEquity: costOfEquityView(d.cost_of_equity),
    dividends: dividendsView(d.dividends),
    ddm: ddmView(d.ddm),
    residualIncome: residualIncomeView(d.residual_income),
    // R38-2 : le bloc des multiples justifiés passe brut, lu par
    // `justifiedView` (utils/justifiedMultiples.js) dans la vue Pairs ;
    // `undefined` = serveur d'avant #348.
    justifiedRaw: d.justified_multiples,
  };
}

/** Écart en points servi → « −2,88 pt » ; `null` → `null`. */
export function pointsText(pp, formatNumber) {
  if (!isNum(pp)) return null;
  const sign = pp > 0 ? '+' : pp < 0 ? '−' : '';
  return `${sign}${formatNumber(Math.abs(pp), 2)} pt`;
}
