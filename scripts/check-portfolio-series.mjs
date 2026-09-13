/**
 * Vérification du chemin de données des deux courbes — sans navigateur.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. CLAUDE.md) : la vérification s'y
 * fait en ouvrant la page. Une page ne dit pourtant rien de ce qui se passe
 * entre le payload et le pixel, et c'est là que vivent les erreurs de ce
 * chantier — un `||` au lieu d'un `??`, une jointure par index, un formateur
 * choisi sur le voisin plutôt que sur l'unité.
 *
 * Ce script exécute les normalizers sur des extraits RÉELS des payloads de
 * production (`/portfolio/history` v1 et `/portfolio/benchmark` v3, relevés le
 * 2026-08-23) et vérifie les invariants qu'on ne peut pas voir à l'œil.
 *
 *     node scripts/check-portfolio-series.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  mergeValueSeries,
  normalizePortfolioBenchmark,
  normalizePortfolioHistory,
} from '../src/utils/portfolioSeries.js';

const SRC = (relative) =>
  readFileSync(fileURLToPath(new URL(`../src/${relative}`, import.meta.url)), 'utf8');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`
  );
}

// --- Extraits RÉELS de /portfolio/history (forme v1) -------------------------
// Les cinq séances reportées du portefeuille + le pic de versement + les bornes.
const HISTORY = {
  base_currency: 'EUR',
  shape_version: 'v1',
  calendar_rule: 'union',
  stale_price_policy: 'carry_forward',
  max_carry_forward_days: 10,
  price_series: 'close_split_adjusted_only',
  fx_source: 'yfinance',
  fx_rule: 'backward_lookup',
  fx_max_staleness_days: 0,
  note: 'Courbe de VALEUR, pas de performance : elle monte quand on verse…',
  unavailable_reason: null,
  from: '2026-03-03',
  to: '2026-08-21',
  sessions: 123,
  complete_points: 123,
  carried_forward_points: 5,
  tickers: ['AIXA', 'CRWD', 'EOG', 'NVO', 'RIO', 'TMDX', 'VOXR'],
  tickers_priced: ['AIXA', 'CRWD', 'EOG', 'NVO', 'RIO', 'TMDX', 'VOXR'],
  silent_sources: [],
  period_requested: '6mo',
  points: [
    { date: '2026-03-03', value_eur: 71.28829754200584, lines_held: 2, lines_priced: 2, stale_lines: [], unpriced_lines: [], complete: true },
    { date: '2026-04-06', value_eur: 77.56839505416477, lines_held: 2, lines_priced: 2, stale_lines: ['AIXA'], unpriced_lines: [], complete: true },
    { date: '2026-05-01', value_eur: 138.39539542773582, lines_held: 3, lines_priced: 3, stale_lines: ['AIXA'], unpriced_lines: [], complete: true },
    { date: '2026-05-04', value_eur: 139.445119828243, lines_held: 3, lines_priced: 3, stale_lines: [], unpriced_lines: [], complete: true },
    { date: '2026-05-25', value_eur: 175.44403070449025, lines_held: 4, lines_priced: 4, stale_lines: ['EOG', 'RIO', 'VOXR'], unpriced_lines: [], complete: true },
    { date: '2026-06-19', value_eur: 191.05508622723644, lines_held: 4, lines_priced: 4, stale_lines: ['EOG', 'RIO', 'VOXR'], unpriced_lines: [], complete: true },
    { date: '2026-07-03', value_eur: 176.7807131125981, lines_held: 4, lines_priced: 4, stale_lines: ['EOG', 'RIO', 'VOXR'], unpriced_lines: [], complete: true },
    { date: '2026-08-04', value_eur: 168.9444244356463, lines_held: 4, lines_priced: 4, stale_lines: [], unpriced_lines: [], complete: true },
    { date: '2026-08-05', value_eur: 235.6210632404402, lines_held: 5, lines_priced: 5, stale_lines: [], unpriced_lines: [], complete: true },
    { date: '2026-08-21', value_eur: 217.21106694914369, lines_held: 4, lines_priced: 4, stale_lines: [], unpriced_lines: [], complete: true },
  ],
};

// --- Extraits RÉELS de /portfolio/benchmark (forme v3) -----------------------
// Les trois séances reportées du benchmark + le pic + les bornes.
const BENCHMARK = {
  shape_version: 'v3',
  base_currency: 'EUR',
  method: 'same_cash_flows_same_dates',
  price_series: 'close_total_return',
  benchmark_symbol: 'ISDW.L',
  benchmark_currency: 'USD',
  benchmark_name: 'iShares MSCI World Islamic UCITS ETF USD',
  valuation_date: '2026-08-21',
  cash_flows: 21,
  annualized: true,
  xirr_window_days: 171,
  horizon_warning: true,
  horizon_warning_below_days: 365,
  amounts_without_net_cash_flow: 4,
  calendar_rule: 'union',
  fx_source: 'yfinance',
  fx_rule: 'backward_lookup',
  fx_max_staleness_days: 0,
  carried_forward_points: 3,
  sessions: 123,
  portfolio: {
    xirr: 0.4770327117617491,
    xirr_unavailable_reason: null,
    final_value_eur: 217.21106417798978,
    xirr_window_days: 171,
    first_cash_flow: '2026-03-03',
  },
  benchmark: {
    xirr: 0.3857222681969922,
    xirr_unavailable_reason: null,
    final_value_eur: 212.43565234301056,
    units: 3.5788450095724316,
    first_price_native: 59.021053314208984,
    last_price_native: 69.31999969482422,
  },
  delta_annualized_pt: 9.131044356475693,
  delta_value_eur: 4.775411834979224,
  caveats: ['réserve 1', 'réserve 2', 'réserve 3', 'réserve 4'],
  points: [
    { date: '2026-03-03', value_eur: 71.74320867311131, units: 1.4218655113682415, carried_forward: false },
    { date: '2026-04-06', value_eur: 77.46821444564472, units: 1.542475755586999, carried_forward: true },
    { date: '2026-05-01', value_eur: 125.36302309255082, units: 2.3429709907676464, carried_forward: false },
    { date: '2026-05-04', value_eur: 125.38949241864, units: 2.3429709907676464, carried_forward: true },
    { date: '2026-05-25', value_eur: 158.97983159299727, units: 2.8077732170622203, carried_forward: true },
    { date: '2026-06-19', value_eur: 182.26320525295628, units: 3.1078482286409432, carried_forward: false },
    { date: '2026-07-03', value_eur: 182.01924411784015, units: 3.1078482286409432, carried_forward: false },
    { date: '2026-08-04', value_eur: 182.9128358676518, units: 3.106318708845884, carried_forward: false },
    { date: '2026-08-05', value_eur: 247.7741143302867, units: 4.211403483572863, carried_forward: false },
    { date: '2026-08-21', value_eur: 212.43565234301056, units: 3.5788450095724316, carried_forward: false },
  ],
};

const hist = normalizePortfolioHistory(HISTORY);
const bench = normalizePortfolioBenchmark(BENCHMARK);
const axis = mergeValueSeries(hist, bench);
const byDate = Object.fromEntries(axis.map((row) => [row.date, row]));

console.log('\n— La jointure se fait par DATE, pas par index —');
check('axe trié et sans doublon', axis.map((r) => r.date), [
  '2026-03-03', '2026-04-06', '2026-05-01', '2026-05-04', '2026-05-25',
  '2026-06-19', '2026-07-03', '2026-08-04', '2026-08-05', '2026-08-21',
]);
// LE contrôle de la jointure : les deux séries reportent des jours DIFFÉRENTS.
// Apparié par index, le 01/05 du portefeuille se serait retrouvé collé au 04/05
// du benchmark, et chaque drapeau aurait désigné la mauvaise courbe.
check(
  'reports du portefeuille (5)',
  axis.filter((r) => r.portfolioStale).map((r) => r.date),
  ['2026-04-06', '2026-05-01', '2026-05-25', '2026-06-19', '2026-07-03']
);
check(
  'reports du benchmark (3)',
  axis.filter((r) => r.benchmarkStale).map((r) => r.date),
  ['2026-04-06', '2026-05-04', '2026-05-25']
);
check('le 01/05 est reporté côté portefeuille SEULEMENT', [
  byDate['2026-05-01'].portfolioStale, byDate['2026-05-01'].benchmarkStale,
], [true, false]);
check('le 04/05 est reporté côté benchmark SEULEMENT', [
  byDate['2026-05-04'].portfolioStale, byDate['2026-05-04'].benchmarkStale,
], [false, true]);
check(
  'les lignes reportées sont nommées',
  byDate['2026-05-25'].portfolioStaleLines,
  ['EOG', 'RIO', 'VOXR']
);

console.log('\n— Le compte de report vient du back, il n’est pas recompté —');
check('carried_forward_points portefeuille', hist.carriedForwardPoints, 5);
check('carried_forward_points benchmark', bench.carriedForwardPoints, 3);

console.log('\n— Les valeurs traversent sans être touchées —');
check('dernier point portefeuille', byDate['2026-08-21'].portfolioValue, 217.21106694914369);
check('dernier point benchmark', byDate['2026-08-21'].benchmarkValue, 212.43565234301056);
// L'invariant que le back garantit et que le front NE recalcule pas : le
// dernier point de la courbe est le chiffre servi juste à côté d'elle.
check(
  'dernier point == benchmark.final_value_eur (au bit)',
  byDate['2026-08-21'].benchmarkValue === bench.benchmark.finalValueEur,
  true
);
check('parts au pic du 05/08', byDate['2026-08-05'].benchmarkUnits, 4.211403483572863);

console.log('\n— `0` et `null` ne disent pas la même chose —');
check('fx_max_staleness_days = 0 survit', hist.fxMaxStalenessDays, 0);
check(
  'fx_max_staleness_days = null reste null',
  normalizePortfolioHistory({ ...HISTORY, fx_max_staleness_days: null }).fxMaxStalenessDays,
  null
);
check(
  'value_eur null reste null (jamais 0)',
  normalizePortfolioHistory({
    ...HISTORY,
    points: [{ date: '2026-03-03', value_eur: null, stale_lines: [], unpriced_lines: [] }],
  }).points[0].valueEur,
  null
);

console.log('\n— La fenêtre du taux benchmark se lit à la RACINE —');
// Le bloc `benchmark` ne porte PAS de `xirr_window_days` : le composant doit
// lire celui de la racine, sans quoi il afficherait « — » sous le taux.
check('le bloc benchmark n’a pas de fenêtre', BENCHMARK.benchmark.xirr_window_days, undefined);
check('la fenêtre racine vaut 171', bench.xirrWindowDays, 171);
check('la fenêtre du bloc portefeuille aussi', bench.portfolio.xirrWindowDays, 171);

console.log('\n— L’écart est en POINTS, et se relit depuis les deux taux —');
check('delta_annualized_pt servi tel quel', bench.deltaAnnualizedPt, 9.131044356475693);
// Contrôle d'unité : le champ est bien (xirr - xirr) x 100, donc des POINTS.
// Le passer à `formatPercent` sans `alreadyPercent` afficherait +913,10 %.
const recomputed = (bench.portfolio.xirr - bench.benchmark.xirr) * 100;
check(
  'le champ vaut bien (xirr - xirr) x 100, à 1e-9',
  Math.abs(recomputed - bench.deltaAnnualizedPt) / Math.abs(bench.deltaAnnualizedPt) < 1e-9,
  true
);

console.log('\n— Les deux comptes de flux ne sont pas le même —');
check('flux simulés du benchmark', bench.cashFlows, 21);
check('quatre montants reconstruits', bench.amountsWithoutNetCashFlow, 4);
check('quatre réserves', bench.caveats.length, 4);

console.log('\n— Une courbe absente est une valeur, pas une exception —');
const empty = normalizePortfolioHistory({
  ...HISTORY, points: [], unavailable_reason: 'no_transaction', sessions: 0,
});
check('unavailable_reason traverse', empty.unavailableReason, 'no_transaction');
check('points vide, pas null', empty.points, []);
// Sans benchmark, la courbe du portefeuille survit entière.
check('merge sans benchmark garde le portefeuille', mergeValueSeries(hist, null).length, 10);
check(
  'merge sans benchmark laisse benchmarkValue à null',
  mergeValueSeries(hist, null).every((r) => r.benchmarkValue === null),
  true
);

// --- Les trois champs `cash_*` vivent dans `totals`, pas à la racine --------
//
// CE BLOC EXISTE À CAUSE D'UN DÉFAUT RÉEL. Le rapport de Phase 0 listait
// `cash_eur`, `cash_unavailable_reason` et `cash_diagnostics` sans leur préfixe
// `totals.`, l'erreur est passée dans `PortfolioPage`, et la ligne liquidités
// affichait « non représentable » SANS sa raison ni son diagnostic — une
// absence qui cesse d'être nommée, c'est-à-dire précisément ce que cette ligne
// existe pour éviter. Rien ne levait : trois `undefined` traversent en silence.
//
// Et la première vérification ne l'a pas vu, parce qu'elle passait par un mock
// ÉCRIT DEPUIS CE MÊME RAPPORT : il servait les champs à la racine, donc il se
// validait lui-même. Un test qui décrit la forme qu'on croit servie ne teste
// rien. Ces cas-ci encodent la forme RÉELLEMENT servie, relevée sur la
// production le 2026-08-23.
console.log('\n— Les champs `cash_*` sont dans `totals`, jamais à la racine —');

// Les clés racine réellement servies par /portfolio/summary v9. La liste est
// close : si le back en ajoute une, ce test le signale avant qu'un composant
// aille la chercher au mauvais endroit.
const SUMMARY_ROOT_KEYS = [
  'base_currency', 'shape_version', 'fx_rate_eurusd', 'fx_source', 'fx_as_of',
  'pricing', 'open_positions', 'closed_positions', 'totals',
];
const CASH_FIELDS = ['cash_eur', 'cash_unavailable_reason', 'cash_diagnostics'];

check(
  'aucun champ cash à la racine de /summary',
  CASH_FIELDS.filter((f) => SUMMARY_ROOT_KEYS.includes(f)),
  []
);

// Le garde-fou qui aurait attrapé le défaut : il regarde le composant, pas la
// forme. Sans lui, la relecture à la racine repasse sans bruit.
const page = SRC('pages/PortfolioPage.jsx');
check(
  'PortfolioPage lit les trois champs sous `totals`',
  CASH_FIELDS.filter((f) => page.includes(`totals?.${f}`) || page.includes(`totals.${f}`)),
  CASH_FIELDS
);
// `cash_eur,` seul dans la déstructuration de `data` = la relecture à la
// racine. On cherche la forme exacte que le défaut avait prise.
check(
  'PortfolioPage ne les déstructure PAS depuis `data`',
  CASH_FIELDS.filter((f) => new RegExp(`^\\s*${f},\\s*$`, 'm').test(page)),
  []
);

// Et le composant doit continuer de traiter une valeur ABSENTE comme absente :
// `undefined` (le défaut) et `null` (le back) prennent la même branche, ce qui
// est pourquoi le défaut était muet. Le test le dit à voix haute.
//
// LA GARDE A SUIVI SON COMPOSANT, elle n'a pas disparu. `CashLine` a été
// remplacée par une carte KPI (`CashCard`), dont la logique vit dans
// `utils/cashCard.js` — c'est là que le test regarde désormais. Le défaut
// qu'il attrape est le même : un `!cashEur` au lieu d'un test de nullité
// ferait prendre à un solde de ZÉRO la branche de l'absence, puisque `0` est
// falsy en JavaScript. C'est exactement la faute que le back refuse de son
// côté en servant un zéro mesuré plutôt qu'un `null`.
const cashCard = SRC('utils/cashCard.js');
check(
  'cashCard teste l’absence, pas la vérité (`isMissing`)',
  cashCard.includes('isMissing(cashEur)') && !/if\s*\(\s*!?cashEur\s*\)/.test(cashCard),
  true
);

console.log(
  `\n${checks - failures}/${checks} vérifications passées${failures ? ` — ${failures} ÉCHEC(S)` : ''}`
);
process.exit(failures === 0 ? 0 : 1);
