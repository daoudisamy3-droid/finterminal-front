/**
 * Vérification de l'onglet Analystes — la logique pure de `src/utils/analysts.js`
 * et le normalizer `extractAnalystEstimatesV2`.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les composants ne
 * sont qu'un rendu au-dessus de ces fonctions. Même découpage que
 * `check-shown-routes.mjs`.
 *
 * Entrées : payloads RÉELS relevés en production le 2026-09-17, en LECTURE
 * SEULE (GET), dans `scripts/fixtures/` :
 *
 *   analyst_estimates_2026_09_17.json        AAPL (fmp, 10 exercices), RIO.L et
 *                                            AIXA.DE (yfinance), AIXA (503)
 *   estimate_revisions_aapl_2026_09_17.json  10 séries fmp, 11 captures
 *   estimate_revisions_aixa_de_2026_09_17.json  4 séries : AIXA ×2, AIXA.DE ×2
 *   estimate_revisions_others_2026_09_17.json   AIXA (mêmes 4 séries), RIO.L (vide)
 *   analyst_actions_aapl_trimmed_2026_09_17.json 30 premières lignes sur 200
 *                                            servies (fenêtre 24 mois, tronquée)
 *   analyst_actions_none_2026_09_17.json     RIO.L, AIXA.DE, AIXA : `source: none`
 *   growth_estimates_2026_09_17.json         AAPL, RIO.L, AIXA.DE (SP5), AIXA (none)
 *   price_target_2026_09_17.json             AAPL (fmp), RIO.L (GBp), AIXA.DE, AIXA (404)
 *
 * Construit à la main, faute d'exemple en production ce jour-là : la réponse
 * `store_unreachable` (forme de `store_unreachable_payload` côté back) et la
 * réponse yfinance à zéro ligne dans la fenêtre (forme de `window_actions`).
 *
 *     node scripts/check-analysts.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  actionsView,
  changeText,
  estimatesCurrencyNote,
  estimatesUnavailableReason,
  formatAmount,
  formatAxisValue,
  formatLargeAmount,
  forwardEstimatesView,
  growthIndexNote,
  growthTone,
  growthView,
  priceTargetFromResponse,
  revisionChart,
  revisionsView,
} from '../src/utils/analysts.js';
import {
  computeBeatRate,
  extractAnalystEstimatesV2,
  extractEarningsSurprises,
  surprisesCoverage,
} from '../src/utils/tickerData.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) =>
  JSON.parse(readFileSync(join(HERE, 'fixtures', `${name}_2026_09_17.json`), 'utf-8'));

const ESTIMATES = load('analyst_estimates');
const REV_AAPL = load('estimate_revisions_aapl');
const REV_AIXA_DE = load('estimate_revisions_aixa_de');
const REV_OTHERS = load('estimate_revisions_others');
const ACTIONS_AAPL = load('analyst_actions_aapl_trimmed');
const ACTIONS_NONE = load('analyst_actions_none');
const GROWTH = load('growth_estimates');
// Corps du 2026-12-25, avec `earningsCurrency` et `revenueCurrency` (F163-2).
const DEVISES = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'analyst_estimates_devises_2026_12_25.json'), 'utf-8')
);
const TARGETS = load('price_target');

// Jour figé : celui des fixtures. Les vues qui lisent la date du jour
// (exercices à venir, période par défaut) ne cassent pas l'an prochain.
const TODAY = new Date('2026-09-17T12:00:00Z');
const REV_AAPL_VIEW = revisionsView(REV_AAPL, { today: TODAY });

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok
        ? ''
        : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

// `api.js` lit `import.meta.env`, qui n'existe pas hors de Vite : on vérifie
// sa déclaration dans le texte plutôt que de l'importer.
console.log('\nFamilles déclarées');
const API_SOURCE = readFileSync(join(HERE, '..', 'src', 'lib', 'api.js'), 'utf-8');
for (const [key, value] of [
  ['ESTIMATE_REVISIONS', 'estimate-revisions'],
  ['ANALYST_ACTIONS', 'analyst-actions'],
  ['GROWTH_ESTIMATES', 'growth-estimates'],
]) {
  check(`TICKER_FAMILIES.${key}`, API_SOURCE.includes(`${key}: '${value}'`), true);
}

// =============================================================================
// 1. /analyst-estimates
// =============================================================================

console.log('\n/analyst-estimates — normalizer');

const rio = extractAnalystEstimatesV2(ESTIMATES['RIO.L']);
check('RIO.L : source gardée', rio.source, 'yfinance');
check('RIO.L : deux exercices, triés', rio.rows.map((r) => r.year), ['2026', '2027']);
check(
  'RIO.L : clés additives conservées',
  (({ periodLabel, sourcePeriodEnd, yearAgoEps, reportedCurrency }) => ({
    periodLabel,
    sourcePeriodEnd,
    yearAgoEps,
    reportedCurrency,
  }))(rio.rows[0]),
  { periodLabel: '0y', sourcePeriodEnd: '2026-12-31', yearAgoEps: 6.692, reportedCurrency: 'USD' }
);
check('RIO.L : EBITDA null (absence de concept)', rio.rows[0].ebitdaAvg, null);

const aapl = extractAnalystEstimatesV2(ESTIMATES.AAPL);
check('AAPL : source fmp', aapl.source, 'fmp');
check('AAPL : dix exercices', aapl.rows.length, 10);
check('AAPL : pas de clé additive chez FMP', aapl.rows[0].reportedCurrency, null);

console.log('\n/analyst-estimates — vue');

// Le défaut corrigé : la devise du profil de RIO.L est GBp, les prévisions USD.
// F163-2 : la vue lit `earningsCurrency` / `revenueCurrency` (corps du
// 2026-12-25) ; le gel du 17/09, d'avant ces deux clés, n'en porte pas.
const rioView = forwardEstimatesView(extractAnalystEstimatesV2(DEVISES['RIO.L']), { today: TODAY });
check('RIO.L : devise du CA = revenueCurrency, pas le profil', rioView.rows.map((r) => r.revenueCurrency), [
  'USD',
  'USD',
]);
check('RIO.L : CA formaté en dollars', formatLargeAmount(rioView.rows[0].revenueAvg, rioView.rows[0].revenueCurrency), '62,20 Md $');
check('RIO.L : colonne BPA N-1 affichée', rioView.showYearAgo, true);
check('RIO.L : ni EBITDA ni résultat net', [rioView.showEbitda, rioView.showNetIncome], [false, false]);
check('RIO.L : libellés de période', rioView.rows.map((r) => r.periodText), [
  'Exercice en cours',
  'Exercice suivant',
]);
check('RIO.L : BPA N-1 de l’exercice suivant = consensus 0y', rioView.rows[1].yearAgoEps, rioView.rows[0].epsAvg);
check(
  'RIO.L : note de devise',
  estimatesCurrencyNote(rioView),
  "BPA et chiffre d'affaires en USD, devise servie avec le consensus."
);

const aaplView = forwardEstimatesView(aapl, { today: TODAY });
check('AAPL : exercices clos écartés (2021-2025)', aaplView.rows.map((r) => r.year), [
  '2026',
  '2027',
  '2028',
  '2029',
  '2030',
]);
check('AAPL (FMP) : aucune devise servie, aucune supposée', [aaplView.epsCurrencies, aaplView.revenueCurrencies], [[], []]);
check(
  'AAPL : note de devise absente',
  estimatesCurrencyNote(aaplView),
  'Devise non servie par la source : montants affichés sans symbole.'
);
check('AAPL : CA nu, sans « $ »', formatLargeAmount(aaplView.rows[0].revenueAvg, aaplView.rows[0].revenueCurrency).includes('$'), false);
check('AAPL : EBITDA présent chez FMP', aaplView.showEbitda, true);
check('AAPL : pas de BPA N-1 chez FMP', aaplView.showYearAgo, false);
check('AAPL : libellé de source', aaplView.sourceLabel, 'FMP');

const aixaDe = forwardEstimatesView(extractAnalystEstimatesV2(ESTIMATES['AIXA.DE']), { today: TODAY });
// Le gel du 17/09 n'a que `reportedCurrency` : sans les deux clés d'aujourd'hui,
// la vue ne déduit RIEN de la devise de publication (« ne pas en supposer une »).
check('AIXA.DE (gel du 17/09) : aucune devise déduite de reportedCurrency', [aixaDe.epsCurrencies, aixaDe.revenueCurrencies], [[], []]);
check('AIXA.DE : CA en euros', formatLargeAmount(aixaDe.rows[0].revenueAvg, 'EUR'), '576,03 M €');

// Une ligne yfinance reste affichée même si son année est passée (janvier).
const january = forwardEstimatesView(rio, { today: new Date('2027-01-15T12:00:00Z') });
check('yfinance : exercice « en cours » gardé en janvier suivant', january.rows.length, 2);

console.log('\n/analyst-estimates — indisponible');

// Même traduction que `fetchTickerAnalystEstimates` sur le 503 d'AIXA.
const degraded = {
  unavailable: true,
  degraded: true,
  detail: ESTIMATES.AIXA.body.detail,
};
check('AIXA : 503 relevé', ESTIMATES.AIXA.http_status, 503);
check('503 : l’état traverse le normalizer', extractAnalystEstimatesV2(degraded), degraded);
check(
  '503 : raison « pas une absence »',
  estimatesUnavailableReason(degraded).startsWith("Aucune source d'estimations n'a répondu"),
  true
);
check(
  '503 : detail du back cité',
  estimatesUnavailableReason(degraded).includes('toutes les sources ont échoué'),
  true
);
check('503 : ne parle plus de FMP seul', /Pas d'estimations FMP/.test(estimatesUnavailableReason(degraded)), false);
const notCovered = { unavailable: true, degraded: false, detail: null };
check(
  '404 sans detail : les deux sources nommées',
  estimatesUnavailableReason(notCovered).startsWith('Ni FMP ni Yahoo Finance'),
  true
);

// =============================================================================
// 2. /price-target
// =============================================================================

console.log('\n/price-target');

const tRio = priceTargetFromResponse(TARGETS['RIO.L']);
check('RIO.L : médiane servie par yfinance', tRio.priceTargetMedian, 7489.9346);
check('RIO.L : 21 analystes', tRio.analystCount, 21);
check('RIO.L : montant en pence, jamais en dollars', formatAmount(tRio.priceTargetAvg, 'GBp'), '7 622,90 GBp'); // espace fine insécable de fr-FR
const tAapl = priceTargetFromResponse(TARGETS.AAPL);
check('AAPL : médiane FMP', tAapl.priceTargetMedian, 360);
check('AAPL : pas de compte chez FMP', tAapl.analystCount, null);
check('AAPL : source', tAapl.source, 'fmp');
check('AAPL : dollars', formatAmount(tAapl.priceTargetMedian, 'USD'), '$ 360,00');
check('AIXA.DE : euros', formatAmount(priceTargetFromResponse(TARGETS['AIXA.DE']).priceTargetMedian, 'EUR'), '44,00 €');
check('devise inconnue : nombre nu', formatAmount(12.5, null), '12,50');
check('absence : tiret', formatAmount(null, 'USD'), '—');

// =============================================================================
// 3. /analyst-actions
// =============================================================================

console.log('\n/analyst-actions');

const actions = actionsView(ACTIONS_AAPL, { symbol: 'AAPL' });
check('AAPL : contenu', actions.state, 'content');
check('AAPL : source', actions.sourceLabel, 'Yahoo Finance');
check('AAPL : 30 lignes de la fixture', actions.rows.length, 30);
check('AAPL : tronqué annoncé', actions.truncation !== null, true);
check(
  'AAPL : chiffres de troncature du back',
  actions.truncation.startsWith('Liste tronquée : 200 changements servis sur 249'),
  true
);
check(
  'AAPL : profondeur de la source',
  actions.depth,
  'Historique connu de la source : 969 changements depuis le 12/09/2012.'
);
check('AAPL : comptes', actions.counts, { total: 30, upgrades: 2, downgrades: 4, initiations: 0 });

const boa = actions.rows[2];
check('B of A : jour sans fuseau', boa.day, '2026-09-10');
check('B of A : maintien de note', [boa.action.label, boa.gradeChanged], ['Maintien', false]);
check('B of A : objectif abaissé 380 → 370', [boa.priorPriceTarget, boa.priceTarget, boa.targetChanged, boa.targetAction.label], [
  380,
  370,
  true,
  'abaissé',
]);
const up = actions.rows.find((r) => r.action?.label === 'Relèvement');
check('premier relèvement : note Neutral → Buy', [up.fromGrade, up.toGrade, up.gradeChanged], ['Neutral', 'Buy', true]);
const noTargetAction = actions.rows.find((r) => r.targetAction === null);
check('objectif sans mouvement publié : null, pas un libellé', noTargetAction.targetAction, null);

// Code inconnu relayé par le back : rien d'affiché plutôt qu'un code machine.
const unknown = actionsView(
  { ...ACTIONS_AAPL, data: { ...ACTIONS_AAPL.data, items: [{ ...ACTIONS_AAPL.data.items[0], action: 'xyz' }] } },
  { symbol: 'AAPL' }
);
check('action inconnue : aucun libellé', unknown.rows[0].action, null);

for (const sym of ['RIO.L', 'AIXA.DE']) {
  const v = actionsView(ACTIONS_NONE[sym], { symbol: sym });
  check(`${sym} : source none → indisponible`, v.state, 'unavailable');
  check(`${sym} : refus hors US dit`, v.reason.includes('hors des États-Unis'), true);
}
const aixaActions = actionsView(ACTIONS_NONE.AIXA, { symbol: 'AIXA' });
check('AIXA : indisponible, sans parler de cotation étrangère', [aixaActions.state, aixaActions.reason.includes('hors des États-Unis')], [
  'unavailable',
  false,
]);

const emptyWindow = actionsView(
  {
    source: 'yfinance',
    data: {
      items: [],
      window: {
        months: 6,
        since: '2026-03-17',
        limit: 500,
        rows_in_window: 0,
        rows_served: 0,
        truncated: false,
        rows_available: 115,
        oldest_available: '2012-07-30',
      },
    },
  },
  { symbol: 'RIO' }
);
check('fenêtre vide chez yfinance : état vide, pas indisponible', emptyWindow.state, 'empty');
check('fenêtre vide : message daté', emptyWindow.message, 'Aucun changement de note ou d\'objectif publié depuis le 17/03/2026.');
check('fenêtre vide : pas de troncature', emptyWindow.truncation, null);

// =============================================================================
// 4. /estimate-revisions
// =============================================================================

console.log('\n/estimate-revisions');

const revAixa = revisionsView(REV_AIXA_DE, { today: TODAY });
check('AIXA.DE : contenu', revAixa.state, 'content');
check('AIXA.DE : deux périodes', revAixa.periods.map((p) => p.periodEnd), ['2026-12-31', '2027-12-31']);
check('AIXA.DE : période par défaut = exercice en cours (0y)', revAixa.defaultPeriodKey, 'annual|2026-12-31');
check('AIXA.DE : deux symboles stockés dits', revAixa.duplicateStoredNote !== null, true);
check('AIXA.DE : 19 captures sur 11 jours, toutes réussies', [revAixa.captures.total, revAixa.captures.days, revAixa.captures.notOk.length], [
  19,
  11,
  0,
]);

const chartAixa = revisionChart(revAixa, 'annual|2026-12-31', 'eps_avg');
check(
  'AIXA.DE : une courbe par symbole stocké, jamais fusionnées',
  chartAixa.lines.map((l) => l.label),
  ['Yahoo Finance · AIXA', 'Yahoo Finance · AIXA.DE']
);
check('AIXA.DE : 11 et 8 points', chartAixa.lines.map((l) => l.points), [11, 8]);
check('AIXA.DE : axe = union des dates', chartAixa.rows.length, 11);
check(
  'AIXA.DE : AIXA.DE absent avant le 09/09 (null, pas 0)',
  chartAixa.rows.slice(0, 4).map((r) => r.s1),
  [null, null, null, 0.73555]
);
check('AIXA.DE : seconde courbe en pointillé', chartAixa.lines.map((l) => l.dash), [undefined, '6 4']);
check('AIXA.DE : couleurs distinctes et stables', chartAixa.lines.map((l) => l.colorIndex), [0, 1]);
const chartAixaNext = revisionChart(revAixa, 'annual|2027-12-31', 'eps_avg');
check('AIXA.DE : même couleur par entité sur l’autre période', chartAixaNext.lines.map((l) => l.colorIndex), [0, 1]);
check('AIXA.DE : variation du back relayée', changeText(chartAixa.lines[0].change, 'per_share'), '0,7356 → 0,7356 (06/09/2026 → 16/09/2026) · 0,00 %');

const chartRev = revisionChart(revAixa, 'annual|2026-12-31', 'revenue_avg');
check('indicateur CA : libellé', chartRev.metricLabel, "Chiffre d'affaires moyen");
check('indicateur CA : montant sans symbole', formatLargeAmount(chartRev.rows[0].s0, null), '576,03 M');
check('série plate : domaine ouvert de ±5 %, arrondi', chartRev.yDomain.map((v) => Math.round(v)), [540000000, 610000000]);
check('série plate BPA : 0,73555 → [0,69 ; 0,78]', chartAixa.yDomain.map((v) => Math.round(v * 100) / 100), [0.69, 0.78]);
check('série qui bouge (AAPL) : domaine laissé à recharts', revisionChart(REV_AAPL_VIEW, 'annual|2026-09-27', 'eps_avg').yDomain, ['auto', 'auto']);
check('graduation CA : décimales selon l’étendue', formatAxisValue(477_261_000_000, 'amount', 12_000_000), '477,2610 Md');
check('graduation CA : étendue nulle', formatAxisValue(576_034_280, 'amount', 0), '576,03 M');
check('graduation BPA : deux graduations voisines distinctes', [formatAxisValue(8.8286, 'per_share', 0.0004), formatAxisValue(8.829, 'per_share', 0.0004)], ['8,82860', '8,82900']);
check('indicateur inconnu : rien', revisionChart(revAixa, 'annual|2026-12-31', 'ebitda_avg'), null);

const revAixaPortfolio = revisionsView(REV_OTHERS.AIXA, { today: TODAY });
check(
  'AIXA (forme portefeuille) : mêmes séries que AIXA.DE',
  revAixaPortfolio.periods.map((p) => p.series.length),
  revAixa.periods.map((p) => p.series.length)
);
check('AIXA : symboles cherchés dans les deux sens', revAixaPortfolio.coverage.searched_symbols, ['AIXA', 'AIXA.DE']);

const revAapl = revisionsView(REV_AAPL, { today: TODAY });
check('AAPL : dix périodes FMP', revAapl.periods.length, 10);
// FMP ne sert pas d'étiquette relative : la période par défaut est le premier
// exercice non clos au jour des fixtures (clôture le 27/09/2026).
check('AAPL : période par défaut = FY2026', revAapl.defaultPeriodKey, 'annual|2026-09-27');
check('AAPL : une seule entité, pas de note de doublon', revAapl.duplicateStoredNote, null);
const chartAapl = revisionChart(revAapl, revAapl.defaultPeriodKey, 'eps_avg');
check('AAPL : libellé de courbe', chartAapl.lines.map((l) => l.label), ['FMP · AAPL']);
check('AAPL : 11 captures, points visibles', [chartAapl.rows.length, chartAapl.showAllDots], [11, true]);
check('AAPL : libellé d’un exercice clos', revAapl.periods[0].label, 'Exercice 2021 · clos le 25/09/2021');
check('AAPL : libellé de l’exercice courant', revAapl.periods[5].label, 'Exercice 2026 · clôture le 27/09/2026');
// F168-3 (Z1-15) : +0,0046 % s'arrondit à zéro, et un zéro affiché ne porte
// plus de signe (même règle que `formatSignedCurrency`). Le sens de la révision
// reste lisible dans les deux montants à quatre décimales juste avant.
check(
  'AAPL : variation 0,00 % (8,82861 → 8,82902), sans signe sur un zéro arrondi',
  changeText(chartAapl.lines[0].change, 'per_share'),
  '8,8286 → 8,8290 (06/09/2026 → 16/09/2026) · 0,00 %'
);

const revRio = revisionsView(REV_OTHERS['RIO.L'], { today: TODAY });
check('RIO.L : état vide', revRio.state, 'empty');
check('RIO.L : raison traduite', revRio.reason.startsWith("Ce titre n'est pas dans le périmètre"), true);
check('RIO.L : aucune tentative', revRio.captures.total, 0);

const unreachable = revisionsView(
  {
    source: 'none',
    data: { ...REV_OTHERS['RIO.L'].data, unavailable_reason: 'store_unreachable' },
  },
  { today: TODAY }
);
check('base injoignable : indisponible, pas vide', unreachable.state, 'unavailable');
check('base injoignable : « pas une absence »', unreachable.reason.includes("Ce n'est pas une absence"), true);

// Un refus FMP (EOG, 402) est listé avec son code.
const refused = revisionsView(
  {
    ...REV_AIXA_DE,
    data: {
      ...REV_AIXA_DE.data,
      captures: [
        ...REV_AIXA_DE.data.captures,
        {
          source: 'fmp',
          symbol: 'AIXA.DE',
          snapshot_date: '2026-09-16',
          status: 'refused',
          rows_written: 0,
          http_status: 402,
          error_message: 'x',
          symbol_returned: null,
          fetched_at: null,
        },
      ],
    },
  },
  { today: TODAY }
);
check('refus listé', refused.captures.notOk, [
  { key: '2026-09-16|fmp|AIXA.DE', day: '2026-09-16', source: 'FMP', symbol: 'AIXA.DE', status: 'refusée par la source', httpStatus: 402 },
]);

// =============================================================================
// 5. /growth-estimates
// =============================================================================

console.log('\n/growth-estimates');

const gAixa = growthView(GROWTH['AIXA.DE']);
check('AIXA.DE : contenu', gAixa.state, 'content');
check('AIXA.DE : index servi tel quel', gAixa.indexSymbol, 'SP5');
check('AIXA.DE : nom lisible', gAixa.indexName, 'S&P 500');
check('AIXA.DE : ordre des périodes', gAixa.rows.map((r) => r.period), ['0q', '+1q', '0y', '+1y', 'LTG']);
check('AIXA.DE : fraction → pourcentage à l’affichage', gAixa.rows[0].stock, 1.8358);
check(
  'AIXA.DE : note sur la référence américaine',
  growthIndexNote(gAixa, 'AIXA.DE').includes('hors des États-Unis'),
  true
);
check('AIXA.DE : seules les colonnes servies', [gAixa.showIndex, gAixa.showIndustry, gAixa.showSector], [true, false, false]);
check('AIXA.DE : LTG du titre absent (null)', gAixa.rows[4].stock, null);

const gAapl = growthView(GROWTH.AAPL);
check('AAPL : pas de note « hors US »', growthIndexNote(gAapl, 'AAPL').includes('hors des États-Unis'), false);
const gRio = growthView(GROWTH['RIO.L']);
check('RIO.L : trimestres sans estimation → null', [gRio.rows[0].stock, gRio.rows[1].stock], [null, null]);
check('RIO.L : fin de période servie', gRio.rows[2].periodEnd, '2026-12-31');
check('AIXA : source none → indisponible', growthView(GROWTH.AIXA).state, 'unavailable');
check('teinte : signe seul', [growthTone(-0.0186), growthTone(0), growthTone(null), growthTone(0.26)], [
  'negative',
  'neutral',
  'neutral',
  'positive',
]);

// F73 : une croissance partie d'une perte ou de zéro n'est pas un pourcentage.
const PERTE = JSON.parse(readFileSync(join(HERE, 'fixtures', 'growth_perte_2026_12_05.json'), 'utf-8'));
const pNavn = growthView(PERTE.NAVN);
const pArdx = growthView(PERTE.ARDX);
const line = (view, period) => view.rows.find((r) => r.period === period);
check('NAVN : seul l’exercice en cours part d’une perte', pNavn.rows.map((r) => r.lossBase !== null), [false, false, true, false, false]);
check('NAVN 0y : base, prévision et devise servies', line(pNavn, '0y').lossBase.amounts, '$ -0,0034 → $ 0,2622');
check('NAVN 0y : la phrase dit l’exercice précédent', line(pNavn, '0y').lossBase.reason, 'L’exercice précédent était en perte : un pourcentage n’a pas de sens.');
check('ARDX +1y : la base est l’exercice en cours, encore attendu', line(pArdx, '+1y').lossBase.reason, 'L’exercice en cours est attendu en perte : un pourcentage n’a pas de sens.');
check('ARDX 0q : une base nulle n’est pas dite « perte »', line(pArdx, '0q').lossBase.reason, 'Le même trimestre un an plus tôt avait un BPA nul : un pourcentage n’a pas de sens.');
check('AIXA.DE +1q : devise servie', growthView(PERTE['AIXA.DE']).rows[1].lossBase.amounts, '-0,1900 € → 0,3234 €');
check('AAPL : aucune ligne signalée', growthView(PERTE.AAPL).rows.every((r) => r.lossBase === null), true);
check('serveur d’avant la base : aucune ligne signalée', gRio.rows.every((r) => r.lossBase === null), true);
const sansDevise = growthView({
  source: 'yfinance',
  data: { periods: [{ ...PERTE.NAVN.data.periods[2], eps_currency: null }] },
});
check('sans devise : montants nus', sansDevise.rows[0].lossBase.amounts, '-0,0034 → 0,2622');

// F39 : période couverte, et publications trop anciennes pour un taux.
const OLD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'surprises_anciennes_2026_11_28.json'), 'utf-8'));
const NOW = new Date('2026-11-28T15:00:00Z');
const couverture = (symbol) => surprisesCoverage(extractEarningsSurprises(OLD[symbol].body), NOW);
const sRio = couverture('RIO');
check('RIO : onze publications', sRio.count, 11);
check('RIO : période', [sRio.oldest.slice(0, 10), sRio.newest.slice(0, 10)], ['2002-01-31', '2008-08-26']);
check('RIO : trop ancien', sRio.stale, true);
check('RIO : le calcul donnait 2 sur 11', computeBeatRate(extractEarningsSurprises(OLD.RIO.body)), 2 / 11);
check('RIO.L : trop ancien', couverture('RIO.L').stale, true);
check('EOG : à jour, douze publications', [couverture('EOG').stale, couverture('EOG').count], [false, 12]);
check('aucune ligne → null', surprisesCoverage([], NOW), null);
const aLaDate = (date) => surprisesCoverage([{ date }], NOW).stale;
check('dix-huit mois : de part et d’autre', [aLaDate('2025-05-29'), aLaDate('2025-05-27')], [false, true]);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
