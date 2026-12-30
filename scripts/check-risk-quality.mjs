/**
 * Vérification des onglets Risque et Qualité et de la carte Performance —
 * la logique pure de `src/utils/riskMetrics.js`, `src/utils/quality.js` et
 * `src/utils/portfolioPerformance.js`.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les composants ne
 * sont qu'un rendu au-dessus de ces fonctions. Même découpage que
 * `check-analysts.mjs`.
 *
 * Entrées : payloads RÉELS relevés en production le 2026-09-17, en LECTURE
 * SEULE (GET), dans `scripts/fixtures/` :
 *
 *   risk_metrics_2026_09_17.json          AAPL, RIO.L, AIXA.DE, JPM, RIO — complets
 *   quality_2026_09_17.json               AAPL, JPM, RIO (years=10) ; RIO.L et
 *                                         AIXA.DE : 404 out_of_coverage, corps plat
 *   quality_ggby_trimmed_2026_09_17.json  GGBY (years=40), exercices 2020-2023
 *                                         seuls, `input_tags` vidé : les valeurs
 *                                         extrêmes (Z″ −5 000 576,79)
 *   portfolio_performance_2026_09_17.json le portefeuille réel, 134 observations
 *
 * Construit à la main, faute d'exemple en production ce jour-là, en suivant les
 * formes du back : régression suspendue (`benchmark_unavailable`), VaR sous le
 * seuil, taux d'impôt borné, performance `incomplete_valuation`, Beneish
 * `non_positive_denominator:…`.
 *
 *     node scripts/check-risk-quality.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  benchmarkView,
  formatByKind,
  metricView,
  observationsText,
  pendingText,
  regressionView,
  riskMetricsView,
  trailingRows,
  underwaterDomain,
  varRows,
} from '../src/utils/riskMetrics.js';
import {
  compactNumber,
  formatQuality,
  historyTable,
  qualityView,
  roicView,
  scoreView,
  yearDetail,
} from '../src/utils/quality.js';
import { horizonWarningText, portfolioPerformanceView } from '../src/utils/portfolioPerformance.js';
import * as qualityLabels from '../src/components/quality/labels.js';
import * as riskLabels from '../src/components/risk/labels.js';
import { NAV } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(HERE, 'fixtures', `${name}_2026_09_17.json`), 'utf-8'));

const RISK = load('risk_metrics');
const QUALITY = load('quality');
const GGBY = load('quality_ggby_trimmed');
const PERF = load('portfolio_performance');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  // `fr-FR` groupe les milliers par une espace fine insécable (U+202F) : les
  // attendus s'écrivent avec une espace simple, la comparaison les confond.
  const norm = (v) => JSON.stringify(v)?.replace(/[\u202f\u00a0]/g, ' ');
  const ok = norm(actual) === norm(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

// Même traduction que `fetchTickerData` sur un 404 `out_of_coverage`.
const asFetched = (entry) =>
  entry.http_status === 404 && entry.body?.error === 'out_of_coverage'
    ? { unavailable: true, detail: entry.body.detail ?? null, symbol: entry.body.symbol }
    : entry;

console.log('\nFamilles et routes déclarées');
const API_SOURCE = readFileSync(join(HERE, '..', 'src', 'lib', 'api.js'), 'utf-8');
check('TICKER_FAMILIES.RISK_METRICS', API_SOURCE.includes("RISK_METRICS: 'risk-metrics'"), true);
check('TICKER_FAMILIES.QUALITY', API_SOURCE.includes("QUALITY: 'quality'"), true);
check('fetchPortfolioPerformance', API_SOURCE.includes("'/api/v1/portfolio/performance'"), true);
// F1-e : la barre `TickerTabs` est supprimée ; l'ordre de la fiche se lit dans
// le manifeste, seule description de l'arborescence. Migré, pas retiré : la
// garde « Risque et Qualité ont leur place » porte sur ses sous-onglets et vues.
const ACTIONS = NAV.find((t) => t.key === 'actions');
check('huit sous-onglets de fiche, Risque juste après Valorisation', ACTIONS.tickerSubs.map((s) => s.key), [
  'synthese',
  'cours',
  'financiers',
  'valorisation',
  'risque',
  'analystes',
  'detention',
  'evenements',
]);
const FINANCIERS = ACTIONS.tickerSubs.find((s) => s.key === 'financiers');
// R2-3 (2026-11-23) ajoute « Trimestres 10-Q », une vue de PLUS de l'écran
// Fondamentaux : elle se range avec les deux autres vues des comptes publiés,
// donc avant Qualité, qui reste la dernière vue de Financiers. La garde
// (Qualité a sa place dans Financiers, après les comptes) est inchangée.
check('Qualité est la vue qui suit les comptes publiés, dans Financiers', FINANCIERS.views.map((v) => v.key), [
  'etats',
  'historique-long',
  'trimestres',
  // R34-2 : les comptes tels que publiés, avant Qualité qui reste la dernière.
  'publies',
  // R35-2 : le chiffre d'affaires par segment et par zone.
  'segments',
  // F188 : les comptes tels que connus à une date, encore des comptes publiés.
  'a-une-date',
  'qualite',
]);
// Les douze écrans de fiche d'avant ont chacun une place : aucun n'est perdu.
const tickerScreens = new Set(
  ACTIONS.tickerSubs.flatMap((s) => [...(s.screens ?? []).map((x) => x.path), ...(s.views ?? []).map((v) => v.screen)])
);
const slugs = [...tickerScreens].map((p) => p.replace('/ticker/:symbol/', '')).sort();
check('les douze écrans de fiche sont montés par une place', slugs, [
  'analysts',
  'calendar',
  'fundamentals',
  'governance',
  'halal',
  'news',
  'overview',
  'prices',
  'quality',
  'risk',
  'smart-money',
  'valuation',
]);
// Chaque écran est au registre de main.jsx (les adresses viennent du manifeste).
const MAIN_SOURCE = readFileSync(join(HERE, '..', 'src', 'main.jsx'), 'utf-8');
for (const slug of slugs) {
  check(`écran ${slug}`, MAIN_SOURCE.includes(`'/ticker/:symbol/${slug}':`), true);
}
const PRICES_SOURCE = readFileSync(join(HERE, '..', 'src', 'pages', 'ticker-tabs', 'PricesTab.jsx'), 'utf-8');
check('la carte GARCH a quitté l’onglet Prix', PRICES_SOURCE.includes('<VolatilityCard'), false);

// Aucun rendement recalculé depuis /history dans la carte Performance.
const CARD_SOURCE = readFileSync(join(HERE, '..', 'src', 'components', 'portfolio', 'PerformanceCard.jsx'), 'utf-8');
check('carte Performance : pas de lecture de /history', /usePortfolioHistory|fetchPortfolioHistory/.test(CARD_SOURCE), false);

// =============================================================================
// 1. /risk-metrics
// =============================================================================

console.log('\n/risk-metrics — formatage');
check('pct déjà en % : +5,91 %', formatByKind(5.913915658536089, 'pct'), '+5,91 %');
check('bêta : pas un pourcentage', formatByKind(1.1831522475085712, 'ratio'), '1,183');
check('VaR : perte positive, sans signe', formatByKind(2.720522151763771, 'loss_pct'), '2,72 %');
check('écart en points, pas en %', formatByKind(25.2758084159979, 'points'), '+25,28 pt');
check('XIRR en fraction', formatByKind(0.14884045075700303, 'fraction'), '+14,88 %');
check('sous le seuil : N / requis', observationsText(134, 756), '134 / 756 observations');
check('au-dessus : N (seuil)', observationsText(1254, 378), '1 254 observations (seuil 378)');
check('compteur absent : rien', observationsText(null, 756), null);

const aapl = riskMetricsView(RISK.AAPL);
console.log('\n/risk-metrics — AAPL');
check('contenu', aapl.state, 'content');
check('source', aapl.source, 'yfinance');
check('indice ^GSPC par règle de marché', [aapl.benchmark.symbol, aapl.benchmark.rule], [
  '^GSPC',
  'règle par place de cotation (marché américain)',
]);
check('aucun drapeau de décalage', aapl.benchmark.notes, []);
check('drawdown max', aapl.drawdown.maxText, '-38,52 %');
check('pic / creux', [aapl.drawdown.peakDate, aapl.drawdown.troughDate], ['2018-10-03', '2019-01-03']);
check(
  'récupération datée',
  aapl.drawdown.recovery,
  'récupéré le 10/10/2019 (194 séances après le creux, 372 jours après le pic)'
);
check('drawdown courant', aapl.drawdown.currentText, '-2,17 %');
check('courbe hebdomadaire : 522 points', aapl.underwater.length, 522);
check(
  'la courbe atteint exactement le drawdown max servi',
  Math.min(...aapl.underwater.map((r) => r.dd)),
  RISK.AAPL.data.drawdown.max_drawdown_pct
);
check('axe : plancher arrondi à −40', underwaterDomain(aapl.underwater), [-40, 0]);
check('VaR 95 / 99', aapl.var.map((r) => [r.label, r.varText, r.cvarText]), [
  ['95 %', '2,72 %', '3,98 %'],
  ['99 %', '4,82 %', '5,91 %'],
]);
check('VaR : compteur et queue', [aapl.var[1].count, aapl.var[1].tail], ['1 254 observations (seuil 504)', 13]);
check('VaR 10 jours : non servie, note verbatim', [
  aapl.varMeta.tenDayReason !== null,
  aapl.varMeta.tenDayNote.startsWith('Pas de VaR 10 jours'),
], [true, true]);
const beta = aapl.regression.rows.find((r) => r.key === 'beta');
check('bêta quotidien / hebdomadaire', [beta.daily.text, beta.weekly.text], ['1,183', '1,143']);
const alpha = aapl.regression.rows.find((r) => r.key === 'alpha_annualized_pct');
check('ordonnée à l’origine, jamais « alpha de Jensen »', [alpha.label, alpha.hint.includes('Pas un alpha de Jensen')], [
  'Ordonnée à l’origine annualisée',
  true,
]);
check('ordonnée à l’origine ± erreur-type', [alpha.daily.text, aapl.regression.rows.at(-1).daily.text], [
  '+5,91 %',
  '8,77 %',
]);
check('Blume servi', aapl.regression.rows.find((r) => r.key === 'beta_blume').daily.text, '1,123');
check('R² quotidien', aapl.regression.rows.find((r) => r.key === 'r_squared').daily.text, '0,516');
check('rendements 1/3/5 ans (total)', aapl.trailing.map((r) => r.total.text), ['+40,10 %', '+92,51 %', '+129,05 %']);
check('5 ans annualisé', aapl.trailing[2].totalAnnualized.text, '+18,02 %');
check('force relative 1 an', aapl.trailing[0].relative.text, '+22,11 %');
check('écart 1 an en points', aapl.trailing[0].excess.text, '+25,28 pt');
check('hypothèses verbatim', aapl.assumptions.length, 4);
check('hypothèse alpha rendue telle quelle', aapl.assumptions[1].startsWith('Alpha = ordonnée à l'), true);

console.log('\n/risk-metrics — RIO (NYSE contre ^FTSE)');
const rio = riskMetricsView(RISK.RIO);
check('indice choisi par la table du portefeuille', rio.benchmark.rule, 'table indice ↔ ligne du portefeuille (ligne RIO)');
check('place du titre dite', rio.benchmark.symbolMarket, 'marché américain');
check('deux drapeaux levés, deux phrases', [rio.benchmark.currencyMismatch, rio.benchmark.closeTimeMismatch, rio.benchmark.notes.length], [
  true,
  true,
  2,
]);
check('devises nommées', rio.benchmark.notes[0].includes('USD') && rio.benchmark.notes[0].includes('GBP'), true);
check('fuseaux nommés', rio.benchmark.notes[1].includes('America/New_York contre Europe/London'), true);
const rioBeta = rio.regression.rows.find((r) => r.key === 'beta');
check('bêta quotidien écrasé, hebdomadaire servi à côté', [rioBeta.daily.text, rioBeta.weekly.text], ['0,951', '1,107']);
check('séances écartées des deux côtés', [rio.regression.alignment.droppedSymbol, rio.regression.alignment.droppedBenchmark], [26, 33]);
check('hypothèses : 6 avec les deux drapeaux', rio.assumptions.length, 6);

console.log('\n/risk-metrics — RIO.L, AIXA.DE, JPM');
const rioL = riskMetricsView(RISK['RIO.L']);
check('RIO.L : devise GBp servie telle quelle', rioL.currency, 'GBp');
check('RIO.L : ^FTSE, marché britannique', [rioL.benchmark.symbol, rioL.benchmark.rule], [
  '^FTSE',
  'règle par place de cotation (marché britannique)',
]);
check('RIO.L : pas de faux drapeau GBp/GBP', rioL.benchmark.notes, []);
check('RIO.L : rendement total ≠ prix seul sur 5 ans', [rioL.trailing[2].total.text, rioL.trailing[2].price.text], [
  '+102,92 %',
  '+43,75 %',
]);
check('RIO.L : force relative négative sur 5 ans', rioL.trailing[2].relative.text, '-5,49 %');
const aixa = riskMetricsView(RISK['AIXA.DE']);
check('AIXA.DE : DAX par la table du portefeuille', [aixa.benchmark.symbol, aixa.benchmark.selection], ['^GDAXI', 'portfolio_mapping']);
check('AIXA.DE : drawdown −75,94 % récupéré', [aixa.drawdown.maxText, aixa.drawdown.recovered], ['-75,94 %', true]);
check('AIXA.DE : drawdown courant', aixa.drawdown.currentText, '-43,50 %');
check('AIXA.DE : axe à −80', underwaterDomain(aixa.underwater), [-80, 0]);
const jpm = riskMetricsView(RISK.JPM);
check('JPM : bêta hebdo ≈ 1', jpm.regression.rows[0].weekly.text, '1,004');

console.log('\n/risk-metrics — cas construits');
check('404 out_of_coverage traduit', riskMetricsView({ unavailable: true, detail: 'moins de deux séances' }), {
  state: 'unavailable',
  reason: 'moins de deux séances',
});
const suspended = regressionView({
  price_series: 'close_split_adjusted_only',
  alignment: null,
  daily: null,
  weekly: null,
  unavailable_reason: 'benchmark_unavailable',
});
check('régression suspendue : raison traduite', [suspended.state, suspended.reason.startsWith('L’indice de référence n’a pas servi')], [
  'unavailable',
  true,
]);
check(
  'aucune règle d’indice : dit',
  benchmarkView({ benchmark: { symbol: null, selection: null, unavailable_reason: 'no_benchmark_rule' } }).unavailable,
  'Aucun indice de référence n’est tabulé pour la place de cotation de ce titre'
);
check(
  'relative absente (indice muet) : tiret, pas de NaN',
  trailingRows({ '1y': { total_return: RISK.AAPL.data.trailing_returns['1y'].total_return, relative: null } })[0].relative.text,
  '—'
);
const young = varRows({
  levels: {
    95: { level: 0.95, observations: 150, observations_required: 189, var_pct: null, cvar_pct: null, tail_observations: 8, unavailable_reason: 'insufficient_history' },
  },
});
check('VaR sous le seuil : quand elle arrivera', young[0].pending, 'disponible à partir de 189 observations — 150 aujourd’hui');
check('mesure dégénérée : pas de « disponible à partir de »', pendingText({ unavailable_reason: 'degenerate_series', observations: 900, observations_required: 378 }), null);
const degenerate = metricView({ value: null, unavailable_reason: 'degenerate_series', observations: 900, observations_required: 378 }, 'ratio');
check('mesure dégénérée : raison et compteur', [degenerate.text, degenerate.reason !== null, degenerate.count], [
  '—',
  true,
  '900 observations (seuil 378)',
]);
check('clé inconnue : rien', riskLabels.riskReasonLabel('xyz'), null);

// =============================================================================
// 2. /portfolio/performance
// =============================================================================

console.log('\n/portfolio/performance');
const perf = portfolioPerformanceView(PERF);
check('contenu', perf.state, 'content');
check('TWR cumulé / annualisé', [perf.twr.cumulativeText, perf.twr.annualizedText], ['+23,30 %', '+47,42 %']);
check('avertissement d’horizon levé (197 j < 365)', [perf.twr.horizonWarning, perf.twr.windowDays], [true, 197]);
check('avertissement rédigé', horizonWarningText(perf.twr).startsWith('Fenêtre de 197 jours, sous le seuil de 365 jours'), true);
check('XIRR en FRACTION : +14,88 %, pas +0,15 %', perf.moneyWeighted.text, '+14,88 %');
check('note XIRR verbatim', perf.moneyWeighted.note.startsWith('XIRR = rendement PONDÉRÉ PAR L'), true);
check('variation de valeur, versements compris', [perf.valueChange.changeText, perf.valueChange.firstText, perf.valueChange.lastText], [
  '+314,22 %',
  '71,29 €',
  '295,29 €',
]);
// F47 : `value_change.note` cite `twr`, l'écran a sa propre phrase.
check('la note de valeur n’est plus recopiée', perf.valueChange.note, undefined);
check('drawdown portefeuille non récupéré', [perf.portfolio.drawdown.maxText, perf.portfolio.drawdown.recovery], [
  '-20,66 %',
  'pas encore récupéré',
]);
check('drawdown ISDW', [perf.benchmark.symbol, perf.benchmark.drawdown.maxText], ['ISDW.L', '-6,99 %']);
check('€STR', [perf.riskFree.name, perf.riskFree.meanText, perf.riskFree.unavailable], ['€STR', '2,05 %', null]);
const sharpe = perf.portfolio.rows.find((r) => r.key === 'sharpe');
check('Sharpe en attente, affiché avec son compteur', [sharpe.text, sharpe.pending], [
  '—',
  'disponible à partir de 756 observations — 134 aujourd’hui',
]);
check('lignes portefeuille : volatilité, VaR ×2, 3 ratios', perf.portfolio.rows.map((r) => r.key), [
  'volatility_annualized_pct',
  'var_95',
  'var_99',
  'sharpe',
  'sortino',
  'calmar',
]);
check('VaR 99 en attente de 504', perf.portfolio.rows[2].pending, 'disponible à partir de 504 observations — 134 aujourd’hui');
check('bêta relatif en attente (131 / 378)', perf.relative.rows[0].pending, 'disponible à partir de 378 observations — 131 aujourd’hui');
check('huit mesures relatives, toutes en attente', [perf.relative.rows.length, perf.relative.rows.every((r) => r.missing)], [8, true]);
check('Jensen présent côté portefeuille (et pas côté titre)', perf.relative.rows.some((r) => r.key === 'jensen_alpha_pct'), true);
// F47 : les hypothèses servies citent des champs et des chemins ; liste de l'écran.
check('hypothèses de l’écran, sans nom de champ', [perf.assumptions.length, perf.assumptions.some((a) => /`|docs\/|\/portfolio\//.test(a))], [11, false]);

const incomplete = portfolioPerformanceView({
  ...PERF,
  unavailable_reason: 'incomplete_valuation',
  incomplete_dates: ['2026-09-15', '2026-09-16'],
});
check('incomplete_valuation : état et dates', [incomplete.state, incomplete.incompleteDates.length], ['unavailable', 2]);
check('incomplete_valuation : raison', incomplete.reason.startsWith('Au moins une séance'), true);
check('raison inconnue : phrase générique, pas le code', portfolioPerformanceView({ unavailable_reason: 'zzz' }).reason.includes('zzz'), false);
const noBench = portfolioPerformanceView({
  ...PERF,
  benchmark: { symbol: 'ISDW.L', unavailable_reason: 'benchmark_unavailable' },
  relative: { unavailable_reason: 'benchmark_unavailable' },
});
check('benchmark muet : TWR vit, relatif suspendu', [noBench.twr.cumulativeText, noBench.relative.rows.length, noBench.relative.unavailable !== null], [
  '+23,30 %',
  0,
  true,
]);

// =============================================================================
// 3. /quality
// =============================================================================

console.log('\n/quality — formatage');
check('fraction → %', formatQuality(0.2691506412181824, 'fraction').text, '26,92 %');
check('multiple', formatQuality(4.8721874872852045, 'multiple').text, '4,87×');
check('compact : −5 000 576,79 → −5,00 M', compactNumber(-5000576.789129688), {
  text: '-5,00 M',
  full: '-5 000 576,79',
  compact: true,
});
check('sous 10 000 : pas compact', compactNumber(-1176.2811365530195).text, '-1 176,28');
check('Sloan −68 636 → −6,86 M %', formatQuality(-68636, 'fraction').text, '-6,86 M %');

console.log('\n/quality — AAPL');
const qa = qualityView(QUALITY.AAPL);
check('contenu, US GAAP, USD', [qa.state, qa.taxonomy, qa.currency], ['content', 'US GAAP', 'USD']);
check('bilan classé', qa.unclassified, false);
check('10 exercices sur 19', [qa.coverage.served, qa.coverage.available], [10, 19]);
check('notice verbatim', qa.notice.startsWith('Scores de la littérature, pas des verdicts'), true);
check('cours chargés', [qa.marketData.loaded, qa.marketData.quoteCurrency], [true, 'USD']);
const a25 = yearDetail(qa, 2025);
check('DuPont 3 : ROE 151,91 %', a25.dupont.three.text, '151,91 %');
check('DuPont 3 : facteurs', a25.dupont.three.factors.map((f) => f.text), ['26,92 %', '1,16×', '4,87×']);
check('DuPont 3 se recompose au ROE', a25.dupont.three.recomposes, true);
check('DuPont 5 se recompose au ROE', [a25.dupont.five.recomposes, a25.dupont.five.factors.length], [true, 5]);
check('ROIC et taux', [a25.roic.text, a25.roic.taxEffectiveText, a25.roic.taxAppliedText, a25.roic.taxBounded], [
  '87,39 %',
  '15,61 %',
  '15,61 %',
  false,
]);
check('ROIC : montants en devise de présentation', [a25.roic.nopatText, a25.roic.investedCapitalText], ['112,28 Md $', '128,48 Md $']);
check('ROIC : base de dette courante nommée', a25.roic.debtBasis, 'part courante de la dette LT seule — borne basse');
check('Piotroski 8 / 9', [a25.piotroski.scoreLine, a25.piotroski.evaluatedLine], ['8 / 9', '9 critères évalués sur 9']);
check('Piotroski : critère non rempli dit', a25.piotroski.criteria.find((c) => c.key === 'cfo_exceeds_net_income').passed, false);
check('Altman Z : valeur et position', [a25.altman.z.text, a25.altman.z.position], ['10,20', 'au-dessus du seuil haut de référence']);
check('Altman Z : seuils de référence', a25.altman.z.thresholds, '1,81 / 2,99');
check('Altman Z : provenance du prix', [a25.altman.z.price.priceDate, a25.altman.z.price.source, a25.altman.z.price.priceText], [
  '2025-09-26',
  'yfinance',
  '255,46',
]);
check('Altman Z : capitalisation en USD', a25.altman.z.price.marketValueText, '3,77 Bn $');
check('Z″ entre les seuils', [a25.altman.z2.text, a25.altman.z2.position, a25.altman.z2.thresholds], [
  '2,31',
  'entre les deux seuils de référence',
  '1,10 / 2,60',
]);
check('Beneish et position', [a25.beneish.text, a25.beneish.position, a25.beneish.thresholds], [
  '-2,29',
  'au seuil de référence ou en dessous',
  '-1,78',
]);
check('Sloan flux / bilan', [a25.sloan.cashFlow.text, a25.sloan.balanceSheet.text], ['0,15 %', '-6,66 %']);
const a18 = yearDetail(qa, 2018);
check('AAPL 2018 : facteur de split ×4 servi', a18.altman.z.price.splitFactor, 4);
check('AAPL 2018 : Sloan bilan poste manquant', [a18.sloan.balanceSheet.shown, a18.sloan.balanceSheet.statusText], [false, 'poste manquant']);
const hist = historyTable(qa.years);
check('historique : 10 colonnes, du plus récent', [hist.columns.length, hist.columns[0].fiscalYear, hist.columns[9].fiscalYear], [10, 2025, 2016]);
check('historique : Piotroski score/évalués', hist.rows.find((r) => r.key === 'piotroski').cells[0].text, '8/9');

console.log('\n/quality — JPM (bilan non classé)');
const qj = qualityView(QUALITY.JPM);
check('non classé', [qj.unclassified, qj.balanceSheetText], [true, 'Bilan non classé (ni actif ni passif courant publié)']);
check('cours non demandés, raison dite', qj.marketData.reason, 'non demandés : bilan non classé, aucun score calculable ne lit de cours');
const j25 = yearDetail(qj, 2025);
check('DuPont 3 servi : 15,74 %', [j25.dupont.three.text, j25.dupont.three.recomposes], ['15,74 %', true]);
check('DuPont 5 sans objet, expliqué', [j25.dupont.five.shown, j25.dupont.five.statusText, j25.dupont.five.reason.startsWith('Bilan non classé')], [
  false,
  'sans objet',
  true,
]);
for (const [label, s] of [
  ['ROIC', j25.roic],
  ['Piotroski', j25.piotroski],
  ['Altman Z', j25.altman.z],
  ['Z″', j25.altman.z2],
  ['Beneish', j25.beneish],
  ['Sloan flux', j25.sloan.cashFlow],
]) {
  check(`JPM ${label} : sans objet, jamais un chiffre`, [s.shown, s.text, s.status], [false, '—', 'not_applicable']);
}
check('JPM Piotroski : 0 critère évalué dit', j25.piotroski.evaluatedLine, '0 critère évalué sur 9');
check('JPM Beneish : aucune variable', j25.beneish.variables.every((v) => v.missing), true);

console.log('\n/quality — RIO (IFRS, 20-F)');
const qr = qualityView(QUALITY.RIO);
check('IFRS, USD', [qr.taxonomy, qr.currency], ['IFRS', 'USD']);
check('cours non demandés : déposant étranger', qr.marketData.reason.startsWith('non demandés : déposant étranger'), true);
const r25 = yearDetail(qr, 2025);
check('Piotroski partiel 4 / 7', [r25.piotroski.status, r25.piotroski.scoreLine, r25.piotroski.evaluatedLine], [
  'partial',
  '4 / 7',
  '7 critères évalués sur 9',
]);
const shares = r25.piotroski.criteria.find((c) => c.key === 'no_share_issuance');
check('critère non évalué : passed null, pas « échoué »', [shares.passed, shares.statusText, shares.text], [null, 'poste manquant', '—']);
check('critère non évalué : postes nommés', shares.missing, "actions en circulation (fin d'exercice, 2025), actions en circulation (fin d'exercice, 2024)");
check('Altman Z hors population, renvoie au Z″', [r25.altman.z.status, r25.altman.z.reason.includes('Z″')], ['not_applicable', true]);
check('Z″ servi', [r25.altman.z2.text, r25.altman.z2.position], ['3,38', 'au-dessus du seuil haut de référence']);
check('Beneish manquant, variables partielles gardées', [
  r25.beneish.shown,
  r25.beneish.variables.filter((v) => !v.missing).map((v) => v.short),
], [false, ['DSRI', 'AQI', 'SGI', 'DEPI', 'LVGI', 'TATA']]);
check('ROIC : emprunts CT seuls', r25.roic.debtBasis, 'emprunts à court terme seuls — borne basse');
check('RIO 2022 : Z″ poste manquant (status avant value)', yearDetail(qr, 2022).altman.z2.statusText, 'poste manquant');

// CES DEUX PAYLOADS SONT DÉSORMAIS HISTORIQUES, ET ILS RESTENT.
//
// Figés le 2026-09-17, ils portent le 404 que `/quality` rendait alors sur
// RIO.L et AIXA.DE. Depuis `feat/non-us-coverage` la même route répond **200**
// sur ces deux cotations (vérifié en production le 2026-09-19 : RIO.L sert
// 4 exercices et 8 familles de scores sur 9). On ne les supprime pas — ils
// vérifient toujours ce que le front fait d'un refus, et le refus existe encore
// sur toute cotation que la source ne connaît pas.
//
// Deux assertions RÉÉCRITES, pas retirées : le contrat a changé de place. La
// phrase « ce n'est pas un incident » est passée de `reason` à `frame`, et
// `reason` porte maintenant le `detail` du serveur — parce qu'une phrase maison
// invoquant la couverture SEC contredisait, sur les cinq familles de
// profondeur, le `detail` affiché juste en dessous. Cf. `refusalView` dans
// `src/utils/nonUsCoverage.js`.
console.log('\n/quality — un refus, et SA raison');
for (const sym of ['RIO.L', 'AIXA.DE']) {
  const v = qualityView(asFetched(QUALITY[sym]));
  check(
    `${sym} : le cadre dit que ce n’est pas un incident, et ne nomme AUCUNE cause`,
    [v.state, v.frame.includes('Ce n’est pas un incident'), /SEC|couverture/.test(v.frame)],
    ['unavailable', true, false]
  );
  check(`${sym} : la raison affichée EST le detail du serveur`, v.reason === v.detail, true);
  check(`${sym} : detail du back cité`, v.detail.includes('couverture SEC limitée aux émetteurs US'), true);
}

console.log('\n/quality — valeurs extrêmes (GGBY)');
const qg = qualityView(GGBY);
const g23 = yearDetail(qg, 2023);
check('Z″ −5 000 576,79 : compact, valeur exacte gardée', [g23.altman.z2.text, g23.altman.z2.full, g23.altman.z2.compact], [
  '-5,00 M',
  '-5 000 576,79',
  true,
]);
check('Sloan −68 636 : affiché, pas écrêté', [g23.sloan.cashFlow.text, g23.sloan.cashFlow.full], ['-6,86 M %', '-6 863 600,00 %']);
check('cours indisponibles : raison', qg.marketData.reason.startsWith('source de prix indisponible'), true);
const g21 = yearDetail(qg, 2021);
check('garde de signe : non défini, raison', [g21.dupont.three.statusText, g21.dupont.three.reason.startsWith('Fonds propres nuls')], [
  'non défini',
  true,
]);
check('Z″ 2022 non défini', yearDetail(qg, 2022).altman.z2.statusText, 'non défini');
const gh = historyTable(qg.years);
check('historique : cellules compactes', gh.rows.find((r) => r.key === 'altman_z2').cells.map((c) => c.text), [
  '-5,00 M',
  '—',
  '-49,93 K',
  '-20,33',
]);
check('ROIC : dette courante non publiée', yearDetail(qg, 2020).roic.reason, 'Aucune dette courante publiée — ne rien publier n’est pas publier zéro.');

console.log('\n/quality — cas construits');
check('statut inconnu : rien affiché', scoreView({ value: 3, status: 'bizarre' }).shown, false);
check('valeur servie sous missing_inputs : ignorée', scoreView({ value: 3, status: 'missing_inputs' }).text, '—');
const bounded = roicView(
  { roic: { value: 0.1, status: 'computed', nopat: 5e8, invested_capital: 5e9, tax_rate_effective: 2.1, tax_rate_applied: 0.5, tax_rate_bounded: true } },
  'EUR'
);
check('taux borné : brut et appliqué distincts', [bounded.taxEffectiveText, bounded.taxAppliedText, bounded.taxBounded], [
  '210,00 %',
  '50,00 %',
  true,
]);
check('montant en euros', bounded.nopatText, '500,00 M €');
check(
  'Beneish dénominateur négatif : variables nommées',
  qualityLabels.qualityReasonLabel('non_positive_denominator:gmi,depi'),
  'Dénominateur nul ou négatif pour GMI, DEPI : le score n’est pas défini.'
);
check('raison inconnue : rien', qualityLabels.qualityReasonLabel('xyz'), null);
// D169 : trois causes distinctes d'un cours non demandé faute de nombre d'actions,
// servies dans `market_data.reason` et dans `altman.z.reason`.
for (const [code, depositor] of [
  ['no_domestic_share_count', 'déposant étranger (20-F / 40-F)'],
  ['no_period_end_share_count', 'déposant américain (10-K)'],
  ['share_count_filed_is_issued_shares', 'déposant américain (10-K)'],
]) {
  check(
    `${code} : en-tête, non demandés et le déposant`,
    qualityLabels.marketDataReasonLabel(code)?.startsWith(`non demandés : ${depositor}`),
    true
  );
  check(`${code} : phrase sous le Z`, qualityLabels.qualityReasonLabel(code)?.endsWith('.'), true);
}
check('200 sans exercice : état vide', qualityView({ source: 'edgar', data: { ...QUALITY.AAPL.data, years: [] } }).state, 'empty');

console.log('\nVocabulaire : aucun mot de verdict');
const vocab = JSON.stringify([
  qualityLabels.QUALITY_REASONS,
  qualityLabels.POSITION_LABELS,
  qualityLabels.STATUS_LABELS,
  qualityLabels.MARKET_DATA_REASONS,
  qualityLabels.BENEISH_VARIABLES,
  qualityLabels.PIOTROSKI_CRITERIA,
]).toLowerCase();
const QUALITY_SOURCES = ['QualityBlocks.jsx']
  .map((f) => readFileSync(join(HERE, '..', 'src', 'components', 'quality', f), 'utf-8'))
  .concat(readFileSync(join(HERE, '..', 'src', 'pages', 'ticker-tabs', 'QualityTab.jsx'), 'utf-8'))
  .join('\n')
  .toLowerCase();
for (const word of qualityLabels.FORBIDDEN_VERDICT_WORDS) {
  check(`« ${word} » absent des libellés et composants`, vocab.includes(word) || QUALITY_SOURCES.includes(word), false);
}

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
