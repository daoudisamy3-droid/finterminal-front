/**
 * Vérification de l'onglet Valorisation et des alertes de dépôt — la logique
 * pure de `src/utils/valuation.js` et `src/utils/filingAlerts.js`.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les composants ne
 * sont qu'un rendu au-dessus de ces fonctions. Même découpage que
 * `check-risk-quality.mjs`.
 *
 * Entrées : payloads RÉELS relevés en production le 2026-09-18, en LECTURE
 * SEULE (GET), dans `scripts/fixtures/` :
 *
 *   valuation_dcf_2026_09_18.json              AAPL, MO, HD, RIO, JPM, QMCO — entiers
 *                                              (`history_comparison` est porteuse) ;
 *                                              AIXA.DE : 404 out_of_coverage, corps plat
 *   valuation_dcf_params_2026_09_18.json       AAPL à horizon 5 ans, et AAPL avec une
 *                                              prime imposée à 5,5 % et une croissance
 *                                              perpétuelle à 2,5 %
 *   valuation_bands_trimmed_2026_09_18.json    `history` tronqué aux 8 exercices les plus
 *                                              récents ; `bands`, `current` et `coverage`
 *                                              intacts — la distribution ne dépend pas de
 *                                              l'historique affiché, et c'est justement ce
 *                                              qu'on vérifie
 *   shareholder_returns_trimmed_2026_09_18.json `years` tronqué aux 6 exercices les plus récents
 *   relative_valuation_2026_09_18.json          entiers
 *   filing_alerts_2026_09_18.json               entiers, fenêtre 24 mois, limite 200
 *
 * Ce que le panel couvre, émetteur par émetteur :
 *
 *   AAPL  DCF complet, percentile 100 sur les quatre multiples, pairs qui
 *         retombent sur des micro-capitalisations, repli d'exercice du coût de
 *         la dette (2023 pour une référence 2025)
 *
 * ATTENTION — `relative_valuation_2026_09_18.json` est ANTÉRIEURE à la PR back
 * #123, qui a remplacé l'ordre alphabétique des pairs par un classement en
 * proximité de capitalisation borné à un ordre de grandeur. Les attendus de la
 * section 8 décrivent donc l'état d'AVANT, et c'est ce qui leur donne leur
 * valeur : ils verrouillent le fait que `relativeValuationView` lit ce payload
 * sans broncher. La sélection servie AUJOURD'HUI est mesurée et vérifiée
 * séparément par `scripts/check-peers-selection.mjs`, sur des payloads relevés
 * le 2026-09-19.
 *   MO    dividende, P/B non défini sur fonds propres négatifs, décote sur les
 *         pairs, dette non publiée
 *   HD    LA grille qui contredit la valeur seule : 288,49 $ contre un cours de
 *         302,51 $, pour une grille de 224,03 $ à 406,40 $
 *   RIO   refus ADR sur tout ce qui demande un cours, distribution servie
 *   JPM   « sans objet » sur le coût du capital et le DCF, multiples servis
 *   QMCO  six types d'alertes réelles ; taux d'impôt non défini
 *   AIXA.DE 404 hors couverture, sur les cinq routes
 *
 * Aucun cas n'est construit à la main : les sept émetteurs produisaient déjà
 * en production tous les statuts que ce chantier doit rendre.
 *
 *     node scripts/check-valuation.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  dcfView,
  formatValuation,
  relativeValuationView,
  sensitivityGrid,
  shareholderReturnsView,
  valuationBandsView,
  valueView,
  coverageLine,
} from '../src/utils/valuation.js';
import { depthLine, filingAlertsView, truncations } from '../src/utils/filingAlerts.js';
import * as labels from '../src/components/valuation/labels.js';
import * as alertLabels from '../src/components/filings/alertLabels.js';
import { NAV } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(HERE, 'fixtures', `${name}_2026_09_18.json`), 'utf-8'));

const DCF = load('valuation_dcf');
const DCF_PARAMS = load('valuation_dcf_params');
const BANDS = load('valuation_bands_trimmed');
const RETURNS = load('shareholder_returns_trimmed');
const RELATIVE = load('relative_valuation');
const ALERTS = load('filing_alerts');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  // `fr-FR` groupe les milliers par une espace fine insécable (U+202F) : les
  // attendus s'écrivent avec une espace simple, la comparaison les confond.
  const norm = (v) => JSON.stringify(v)?.replace(/[  ]/g, ' ');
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
  entry?.http_status === 404 && entry.body?.error === 'out_of_coverage'
    ? { unavailable: true, detail: entry.body.detail ?? null, symbol: entry.body.symbol }
    : entry;

// =============================================================================
// 0. Familles déclarées, routes, onglets
// =============================================================================

console.log('\nFamilles et routes déclarées');
const API_SOURCE = readFileSync(join(HERE, '..', 'src', 'lib', 'api.js'), 'utf-8');
for (const [name, path] of [
  ['FILING_ALERTS', 'filing-alerts'],
  ['SHAREHOLDER_RETURNS', 'shareholder-returns'],
  ['VALUATION_BANDS', 'valuation-bands'],
  ['RELATIVE_VALUATION', 'relative-valuation'],
  ['COST_OF_CAPITAL', 'cost-of-capital'],
  ['DCF', 'dcf'],
]) {
  check(`TICKER_FAMILIES.${name}`, API_SOURCE.includes(`${name}: '${path}'`), true);
}

// UN SEUL APPEL pour le WACC et le DCF : `/dcf` embarque `/cost-of-capital`.
// Un hook sur `COST_OF_CAPITAL` doublerait la requête pour le même contenu, et
// ferait courir le risque de deux `price_date` de part et d'autre du TTL.
const HOOK_SOURCES = [
  'useTickerDcf.js',
  'useTickerValuationBands.js',
  'useTickerRelativeValuation.js',
  'useTickerShareholderReturns.js',
  'useTickerFilingAlerts.js',
]
  .map((f) => readFileSync(join(HERE, '..', 'src', 'hooks', f), 'utf-8'))
  .join('\n');
check('aucun hook n’appelle /cost-of-capital', HOOK_SOURCES.includes('COST_OF_CAPITAL'), false);
check('le DCF lit bien la famille dcf', HOOK_SOURCES.includes('TICKER_FAMILIES.DCF'), true);

// F1-e : `TickerTabs` est supprimée, la garde se lit dans le manifeste (migrée,
// pas retirée) : aucun sous-onglet de fiche ajouté par ce chantier.
const ACTIONS = NAV.find((t) => t.key === 'actions');
check('huit sous-onglets de fiche : aucun ajouté par ce chantier', ACTIONS.tickerSubs.map((s) => s.key), [
  'synthese',
  'cours',
  'financiers',
  'valorisation',
  'risque',
  'analystes',
  'detention',
  'evenements',
]);

// Le bandeau d'alertes est en Vue d'ensemble, le détail dans Événements.
const OVERVIEW_SOURCE = readFileSync(join(HERE, '..', 'src', 'pages', 'ticker-tabs', 'OverviewTab.jsx'), 'utf-8');
const NEWS_SOURCE = readFileSync(join(HERE, '..', 'src', 'pages', 'ticker-tabs', 'NewsTab.jsx'), 'utf-8');
const BANNER_SOURCE = readFileSync(join(HERE, '..', 'src', 'components', 'overview', 'FilingAlertsBanner.jsx'), 'utf-8');
check('bandeau d’alertes en Vue d’ensemble', OVERVIEW_SOURCE.includes('<FilingAlertsBanner'), true);
check('détail des alertes dans l’écran des actualités de la fiche', NEWS_SOURCE.includes('<FilingAlertsPane'), true);
const EVENEMENTS = ACTIONS.tickerSubs.find((s) => s.key === 'evenements');
// F129 : « reactions » est une vue de l'écran Calendrier, rangée à côté de lui ;
// l'écran des actualités garde ses trois vues, dans le même ordre.
check('cinq vues sous Événements (calendrier et réactions, puis les trois de l’écran)', EVENEMENTS.views.map((v) => v.key), [
  'calendrier',
  'reactions',
  'actualites',
  'alertes',
  'depots-sec',
]);
check('l’écran choisit son panneau par la clé de vue de l’adresse',
  NEWS_SOURCE.includes("view === 'alertes'") && NEWS_SOURCE.includes("view === 'depots-sec'"), true);
check('aucun état local de vue ne double la barre de la coquille', NEWS_SOURCE.includes('useState'), false);
check('le lien du bandeau mène à la vue Alertes, sans détour par une ancienne adresse',
  BANNER_SOURCE.includes('/evenements/alertes`'), true);

// Les blocs lourds ne partent qu'au défilement : leur hook reçoit `visible`.
const TAB_SOURCE = readFileSync(join(HERE, '..', 'src', 'pages', 'ticker-tabs', 'ValuationTab.jsx'), 'utf-8');
check('l’onglet monte ses blocs lourds en LazySection', TAB_SOURCE.includes('<LazySection'), true);
for (const hook of [
  'useTickerValuationBands(symbol, years, visible)',
  'useTickerRelativeValuation(symbol, visible)',
  'useTickerShareholderReturns(symbol, years, visible)',
]) {
  check(`bloc différé : ${hook.split('(')[0]}`, TAB_SOURCE.includes(hook), true);
}

// =============================================================================
// 1. Formatage — l'unité décide, jamais la série voisine
// =============================================================================

console.log('\nFormatage : l’unité décide du formateur');
check('taux : fraction → % sans signe', formatValuation(0.09484061801891605, 'rate'), '9,48 %');
check('croissance : fraction → % signé', formatValuation(0.1850386016521952, 'growth'), '+18,50 %');
check('déjà en % : signé', formatValuation(-51.660251835687255, 'percent'), '-51,66 %');
check('percentile : déjà en %, non signé', formatValuation(100.0, 'percentile'), '100,0 %');
check('multiple', formatValuation(43.991369222715406, 'multiple'), '43,99×');
check('bêta : nombre nu à trois décimales', formatValuation(1.1219604263369165, 'ratio'), '1,122');
check('prix dans sa devise', formatValuation(288.4898062277655, 'price', 'USD'), '$ 288,49');
check('prix sans devise servie : montant nu', formatValuation(288.4898062277655, 'price', null), '288,49');
check('montant abrégé', formatValuation(111263891892.50276, 'amount', 'USD'), '111,26 Md $');
check('nombre d’actions : jamais une devise', formatValuation(15004697000, 'shares'), '15,00 Md');
check('absent', formatValuation(null, 'rate'), '—');
// LE PIÈGE : `gaps_in_points` est une FRACTION qui exprime des POINTS.
check(
  'gaps_in_points : 0,052393 se lit +5,24 pt, ni 5,24 % ni 0,05',
  formatValuation(0.052393, 'points'),
  '+5,24 pt'
);
check('un gap passé en taux mentirait', formatValuation(0.052393, 'rate'), '5,24 %');

console.log('\n`status` avant `value` — six statuts');
check(
  'une valeur servie sous missing_inputs est ignorée',
  valueView({ value: 3, status: 'missing_inputs' }, 'rate').text,
  '—'
);
check('un statut inconnu n’affiche rien', valueView({ value: 3, status: 'bizarre' }).shown, false);
check('not_applicable : « sans objet »', valueView({ value: null, status: 'not_applicable' }).statusText, 'sans objet');
const assumption = valueView({ value: 0.0409, status: 'assumption' }, 'rate');
check('assumption : la valeur SE MONTRE, et se nomme hypothèse', [
  assumption.shown,
  assumption.text,
  assumption.statusText,
  assumption.isAssumption,
], [true, '4,09 %', 'hypothèse', true]);
check('computed n’est pas une hypothèse', valueView({ value: 1, status: 'computed' }).isAssumption, false);

// =============================================================================
// 2. /dcf — AAPL
// =============================================================================

console.log('\n/dcf — AAPL (DCF complet)');
const aapl = dcfView(DCF.AAPL);
check('contenu, US GAAP, USD', [aapl.state, aapl.taxonomy, aapl.currency], ['content', 'US GAAP', 'USD']);
check('le DCF inversé est AVANT le DCF direct dans le payload', aapl.reverseBeforeDirect, true);
check('ordre des blocs servis', aapl.blockOrder, ['reverse_dcf', 'dcf_fcff']);
check('exercice de référence', [aapl.fiscalYear, aapl.fiscalPeriodEnd], [2025, '2025-09-27']);
check('notice du serveur rendue telle quelle', aapl.notice.startsWith('Modèle sous hypothèses SERVIES'), true);

console.log('\n/dcf — AAPL : le coût du capital, terme par terme');
const c = aapl.costOfCapital;
check('WACC', c.wacc.text, '9,48 %');
check('WACC : deux bornes de prime servies', [c.wacc.sensitivity.minus1ppText, c.wacc.sensitivity.plus1ppText], [
  '8,38 %',
  '10,59 %',
]);
check('poids', [c.wacc.weightEquityText, c.wacc.weightDebtText], ['98,24 %', '1,76 %']);
check('taux sans risque : valeur, série, source, date', [
  c.riskFree.text,
  c.riskFree.seriesId,
  c.riskFree.source,
  c.riskFree.observationDate,
], ['5,01 %', 'DGS10', 'fred', '2026-09-16']);
check('taux sans risque : la règle est servie', c.riskFree.rule.includes('devise de présentation'), true);
// LA PRIME N'EST JAMAIS NUE : valeur, date, auteur, âge.
check('prime de risque : hypothèse, pas mesure', [c.equityRiskPremium.statusText, c.equityRiskPremium.text], [
  'hypothèse',
  '4,09 %',
]);
check('prime : auteur et date', [c.equityRiskPremium.author, c.equityRiskPremium.asOf], [
  'Aswath Damodaran (NYU Stern)',
  '2026-09-01',
]);
check('prime : âge servi, et le seuil avec', [
  c.equityRiskPremium.ageDays,
  c.equityRiskPremium.stale,
  c.equityRiskPremium.staleAfterDays,
], [17, false, 45]);
check('prime : méthode servie', c.equityRiskPremium.method.startsWith('prime de risque IMPLICITE'), true);
check('prime : non surchargée ici', c.equityRiskPremium.overridden, false);
check('bêta : ajusté de Blume, brut à côté', [c.beta.text, c.beta.retained, c.beta.rawText], [
  '1,122',
  'blume',
  '1,182',
]);
check('bêta : R² et observations', [c.beta.rSquaredText, c.beta.observations], ['0,516', 1254]);
check('bêta : indice nommé', [c.beta.benchmark.symbol, c.beta.benchmark.name], ['^GSPC', 'S&P 500']);
check('bêta : pas recalculé ici', c.beta.source, 'finterminal:ticker/risk-metrics');
check('coût des fonds propres', [c.costOfEquity.text, c.costOfEquity.formula], [
  '9,60 %',
  'capm: risk_free_rate + beta * equity_risk_premium',
]);
// LE REPLI D'EXERCICE : AAPL a cessé de taguer sa charge d'intérêts après 2023.
check('coût de la dette : taux effectif', c.costOfDebt.text, '3,66 %');
check('coût de la dette : exercice utilisé et son âge', [
  c.costOfDebt.effective.fiscalYearUsed,
  c.costOfDebt.effective.yearsBeforeReference,
  c.costOfDebt.effective.lookbackLimitYears,
], [2023, 2, 3]);
check('coût de la dette : la note du serveur explique le repli', c.costOfDebt.effective.note.includes('exercice 2023'), true);
check('coût de la dette : base de dette nommée', c.costOfDebt.effective.debtBasis.startsWith('dette moyenne'), true);
check('coût de la dette : position dans la fourchette Moody’s', c.costOfDebt.effective.position, 'sous le rendement de référence Aaa');
check('coût de la dette : les repères ne remplacent rien', [
  c.costOfDebt.marketReference.aaa.text,
  c.costOfDebt.marketReference.baa.text,
], ['6,00 %', '6,44 %']);
check('impôt : brut, appliqué, bornes, écrêtage', [
  c.taxRate.effectiveText,
  c.taxRate.appliedText,
  c.taxRate.bounded,
  c.taxRate.boundsText,
], ['15,61 %', '15,61 %', false, '[0,00 % ; 50,00 %]']);
check('capitalisation à la valeur de marché', c.capital.marketValueOfEquity.text, '5,06 Bn $');
check('capitalisation : cours, date, base d’actions', [
  c.capital.marketValueOfEquity.detail.priceText,
  c.capital.marketValueOfEquity.detail.priceDate,
  c.capital.marketValueOfEquity.detail.sharesBasis,
], ['$ 337,00', '2026-09-17', 'moyenne pondérée diluée — le dénominateur du BPA, donc tous les porteurs à venir']);
check('dette à la valeur comptable', [c.capital.bookValueOfDebt.text, c.capital.bookValueOfDebt.currentDebtBasis], [
  '90,68 Md $',
  'part courante de la dette LT seule — borne basse',
]);
check('trésorerie et dette nette', [c.capital.cash.text, c.capital.netDebt.text], ['35,93 Md $', '54,74 Md $']);

console.log('\n/dcf — AAPL : le flux libre et le trou nommé');
check('flux libre d’entreprise', aapl.freeCashFlow.text, '111,26 Md $');
check('ΔBFR : sans objet, et le motif est nommé', [
  aapl.freeCashFlow.components.workingCapitalStatusText,
  aapl.freeCashFlow.components.workingCapitalReason.startsWith('La variation du besoin en fonds de roulement'),
], ['sans objet', true]);
check('le sens du biais est servi par la note du serveur', aapl.freeCashFlow.note.includes('SURESTIME'), true);
check('cohérence de l’investissement : au-dessus des amortissements', [
  aapl.freeCashFlow.capexCoherence.ratioText,
  aapl.freeCashFlow.capexCoherence.flagged,
], ['1,09×', false]);

console.log('\n/dcf — AAPL : le DCF inversé, en tête');
const r = aapl.reverse;
check('croissance implicite', r.impliedGrowth.text, '+18,50 %');
check('question posée', r.question.startsWith('Quelle croissance annuelle'), true);
check('valeur d’entreprise de marché', r.marketEnterpriseValue.text, '5,11 Bn $');
check('flux libre de départ', r.baseFreeCashFlowText, '111,26 Md $');
check('19 exercices publiés, référence 2025', [r.history.yearsAvailable, r.history.referenceYear], [19, 2025]);
check('CAGR du CA à 3 / 5 / 10 ans', r.history.rows.map((x) => x.revenueText), ['+1,81 %', '+8,68 %', '+5,94 %']);
check('CAGR du flux libre à 3 / 5 / 10 ans', r.history.rows.map((x) => x.freeCashFlowText), [
  '+3,21 %',
  '+13,26 %',
  '+6,72 %',
]);
check('écarts à l’implicite, EN POINTS', r.history.rows.map((x) => x.freeCashFlowGapText), [
  '+15,29 pt',
  '+5,24 pt',
  '+11,78 pt',
]);
check('phrase de lecture du serveur, verbatim', r.history.reading.startsWith('La croissance implicite se lit CONTRE'), true);

console.log('\n/dcf — AAPL : la grille 3×3');
const g = aapl.direct.grid;
check('neuf cellules, grille complète', [g.present, g.complete, g.cells.length], [true, true, 9]);
check('trois lignes de prime, trois colonnes de croissance', [g.rows.length, g.columns], [3, [-1, 0, 1]]);
check('pas de sensibilité, pas de valeur : le drapeau est FAUX', aapl.direct.valueWithoutGrid, false);
check('primes de la grille, de la plus basse à la plus haute', g.rows.map((x) => x.equityRiskPremium), [
  0.0309, 0.0409, 0.0509,
]);
check('WACC par ligne', g.rows.map((x) => formatValuation(x.wacc, 'rate')), ['8,38 %', '9,48 %', '10,59 %']);
// LA CELLULE CENTRALE REPRODUIT EXACTEMENT LES VALEURS SERVIES, sinon la
// grille parlerait d'un autre modèle que celui affiché à côté.
// LE SERVEUR ARRONDIT LES CELLULES À QUATRE DÉCIMALES et sert les scénarios en
// flottant complet : 162,905 contre 162,90495131373393, soit « 162,91 $ »
// contre « 162,90 $ » au centime. Un centime d'écart entre la grille et la
// carte qu'elle encadre se lirait comme deux modèles. La cellule centrale
// reprend donc la valeur servie, et le drapeau dit que l'écart tenait bien
// dans l'arrondi.
check('cellule centrale = scénario central servi, au bit près', g.central.valuePerShare, aapl.direct.central.valuePerShare);
check('cellule centrale et carte : même texte au centime', [
  formatValuation(g.central.valuePerShare, 'price', 'USD'),
  aapl.direct.central.text,
], ['$ 162,90', '$ 162,90']);
check('l’écart tenait dans l’arrondi du serveur', g.centralAgreesWithServed, true);
check('la grille du DCF inversé porte la même croissance implicite que le bloc', [
  aapl.reverse.grid.central.impliedGrowth,
  aapl.reverse.impliedGrowth.value,
], [0.1850386016521952, 0.1850386016521952]);
check('et la même cohérence', aapl.reverse.grid.centralAgreesWithServed, true);
check('la grille encadre la valeur : bornes', [
  formatValuation(g.range.min, 'price', 'USD'),
  formatValuation(g.range.max, 'price', 'USD'),
], ['$ 130,65', '$ 219,44']);

console.log('\n/dcf — AAPL : les trois scénarios');
check('valeurs par action', aapl.direct.scenarios.map((s) => s.text), ['$ 116,53', '$ 162,90', '$ 224,99']);
check('cours servi dans chaque scénario', aapl.direct.central.priceText, '$ 337,00');
check('écart arithmétique, jamais un verdict', aapl.direct.central.gapToPriceText, '-51,66 %');
check('hypothèses du scénario central', aapl.direct.central.assumptions.map((a) => a.text), [
  '+8,68 %',
  '31,97 %',
  '2,82 %',
  '2,81 %',
  '+2,00 %',
]);
check('aucune hypothèse imposée ici', aapl.direct.central.overriddenByCaller, []);
check('les règles de fabrication sont servies', aapl.direct.assumptionRules.revenue_growth.startsWith("CAGR du chiffre d'affaires sur 5 exercices"), true);
check('croissance perpétuelle : hypothèse, non plafonnée', [
  aapl.params.terminalGrowth.statusText,
  aapl.params.terminalGrowth.text,
  aapl.params.terminalGrowth.cappedByRiskFree,
], ['hypothèse', '+2,00 %', false]);
check('horizon par défaut, et la liste fermée', [aapl.params.horizonYears, aapl.params.horizonsAllowed], [10, [5, 10]]);

// =============================================================================
// 3. /dcf — HD : LA GRILLE QUI CONTREDIT LA VALEUR SEULE
// =============================================================================

console.log('\n/dcf — HD : la grille contredit la valeur seule');
const hd = dcfView(DCF.HD);
check('valeur centrale et cours', [hd.direct.central.text, hd.direct.central.priceText], ['$ 288,49', '$ 302,51']);
check('écart arithmétique : -4,63 %', hd.direct.central.gapToPriceText, '-4,63 %');
check('la grille va de 224,03 $ à 406,40 $', [
  formatValuation(hd.direct.grid.range.min, 'price', 'USD'),
  formatValuation(hd.direct.grid.range.max, 'price', 'USD'),
], ['$ 224,03', '$ 406,40']);
// La borne basse est SOUS le cours, la borne haute AU-DESSUS : à ±1 point
// d'hypothèse, la lecture change de sens. C'est ce que la valeur seule cacherait.
check(
  'le cours tombe DANS la grille : la valeur seule se lirait comme une conclusion',
  hd.direct.grid.range.min < hd.direct.central.price && hd.direct.central.price < hd.direct.grid.range.max,
  true
);
check('grille complète, drapeau faux', [hd.direct.grid.complete, hd.direct.valueWithoutGrid], [true, false]);
check('croissance implicite de HD', hd.reverse.impliedGrowth.text, '+5,28 %');
check('HD : WACC', hd.costOfCapital.wacc.text, '7,85 %');

// =============================================================================
// 4. /dcf — JPM : « sans objet » partout, jamais un chiffre
// =============================================================================

console.log('\n/dcf — JPM : bilan non classé');
const jpm = dcfView(DCF.JPM);
check('statut et raison', [jpm.statusText, jpm.notApplicable], ['sans objet', true]);
check('la raison est traduite', jpm.reason.startsWith('Bilan non classé'), true);
check('la note d’applicabilité du serveur est servie', jpm.applicabilityNote.includes('FCFF y serait un chiffre sans référent'), true);
check('ni coût du capital, ni flux libre, ni DCF', [
  jpm.costOfCapital.status,
  jpm.costOfCapital.wacc,
  jpm.freeCashFlow,
  jpm.reverse,
  jpm.direct,
], ['not_applicable', null, null, null, null]);

// =============================================================================
// 5. /dcf — RIO, MO, QMCO : trois refus, trois raisons différentes
// =============================================================================

console.log('\n/dcf — RIO : refus ADR sur la capitalisation, le reste servi');
const rio = dcfView(DCF.RIO);
check('statut global', [rio.statusText, rio.reason.startsWith('Le coût moyen pondéré')], ['poste manquant', true]);
check('capitalisation refusée, raison ADR', [
  rio.costOfCapital.capital.marketValueOfEquity.statusText,
  rio.costOfCapital.capital.marketValueOfEquity.reason.startsWith('Déposant privé étranger'),
], ['non défini', true]);
check('le refus ADR n’est ni une panne ni une absence', rio.costOfCapital.capital.marketValueOfEquity.reason.includes('ni une panne ni une donnée absente'), true);
check('coût de la dette : aucune charge d’intérêts taguée', [
  rio.costOfCapital.costOfDebt.statusText,
  rio.costOfCapital.costOfDebt.reason.startsWith('Aucune charge d’intérêts taguée'),
], ['poste manquant', true]);
check('mais le bêta et le coût des fonds propres restent servis', [
  rio.costOfCapital.beta.text,
  rio.costOfCapital.costOfEquity.text,
], ['0,967', '8,96 %']);
check('et le flux libre aussi', rio.freeCashFlow.text, '4,75 Md $');
check('la grille est vide, et le drapeau reste faux (aucune valeur affichée)', [
  rio.direct.grid.complete,
  rio.direct.scenarios.every((s) => !s.shown),
  rio.direct.valueWithoutGrid,
], [false, true, false]);

console.log('\n/dcf — MO : dette non publiée');
const mo = dcfView(DCF.MO);
check('coût de la dette : dette non publiée', [
  mo.costOfCapital.costOfDebt.statusText,
  mo.costOfCapital.costOfDebt.reason,
], ['poste manquant', 'Aucune dette publiée sous les concepts suivis : ne rien publier n’est pas publier zéro.']);
check('l’investissement sous les amortissements est SIGNALÉ, pas corrigé', [
  mo.freeCashFlow.capexCoherence.ratioText,
  mo.freeCashFlow.capexCoherence.flagged,
], ['0,81×', true]);
check('le DCF inversé refuse, et nomme le terme manquant', mo.reverse.impliedGrowth.reason.startsWith('Un des trois termes'), true);

console.log('\n/dcf — QMCO : taux d’impôt non défini');
const qmco = dcfView(DCF.QMCO);
check('impôt non défini sur un résultat avant impôt négatif', [
  qmco.costOfCapital.taxRate.statusText,
  qmco.costOfCapital.taxRate.reason.startsWith('Résultat avant impôt nul ou négatif'),
], ['non défini', true]);
check('sans WACC, rien n’est actualisé', qmco.reverse.impliedGrowth.reason.startsWith('Le coût moyen pondéré'), true);

// =============================================================================
// 6. /dcf — les paramètres traversent jusqu'au payload
// =============================================================================

console.log('\n/dcf — les sélecteurs traversent jusqu’au modèle');
const h5 = dcfView(DCF_PARAMS.AAPL_horizon_5);
check('horizon 5 ans servi', h5.params.horizonYears, 5);
check('à 5 ans, la croissance implicite monte', [h5.reverse.impliedGrowth.text, aapl.reverse.impliedGrowth.text], [
  '+33,36 %',
  '+18,50 %',
]);
check('et la valeur centrale descend', [h5.direct.central.text, aapl.direct.central.text], ['$ 131,21', '$ 162,90']);
check('la grille suit le paramètre', h5.direct.grid.central.valuePerShare, h5.direct.central.valuePerShare);

const over = dcfView(DCF_PARAMS.AAPL_erp_0055_tg_0025);
check('prime imposée : valeur et drapeau', [over.costOfCapital.equityRiskPremium.text, over.costOfCapital.equityRiskPremium.overridden], [
  '5,50 %',
  true,
]);
// LA PROVENANCE PAR DÉFAUT RESTE LISIBLE : une réponse doit rester relisible
// par quelqu'un qui ne connaît pas l'appel qui l'a produite.
check('la constante du serveur reste servie à côté', [
  over.costOfCapital.equityRiskPremium.defaultText,
  over.costOfCapital.equityRiskPremium.author,
  over.costOfCapital.equityRiskPremium.asOf,
], ['4,09 %', 'Aswath Damodaran (NYU Stern)', '2026-09-01']);
check('croissance perpétuelle imposée : la source le dit', [
  over.params.terminalGrowth.text,
  over.params.terminalGrowth.source,
  over.params.terminalGrowth.default,
], ['+2,50 %', 'caller', 0.02]);
check('une prime plus haute fait monter le WACC', over.costOfCapital.wacc.value > aapl.costOfCapital.wacc.value, true);

// ASSERTION RÉÉCRITE, pas retirée : le contrat a changé de place.
//
// La phrase « ce n'est pas un incident » est passée de `reason` à `frame`, et
// `reason` porte maintenant le `detail` du serveur. La raison est mesurable :
// depuis `feat/non-us-coverage`, `/dcf` ne dit plus « couverture SEC limitée »
// hors US mais « ces blocs exigent dix exercices au moins… `/fundamentals/long`
// et `/quality`, eux, répondent sur cette cotation ». Le cadre maison qui
// invoquait la couverture SEC contredisait donc ce `detail` sur le même écran.
// Ce payload-ci est HISTORIQUE (figé le 2026-09-18, ancien message) et il reste :
// il vérifie ce que le front fait d'un refus, quel qu'en soit le texte.
// `check:non-us` rejoue les cinq refus dans leur formulation d'aujourd'hui.
console.log('\n/dcf — un refus, et SA raison');
const aixaDcf = dcfView(asFetched(DCF['AIXA.DE']));
check(
  '404 : le cadre dit que ce n’est pas un incident, et ne nomme AUCUNE cause',
  [aixaDcf.state, aixaDcf.frame.includes('Ce n’est pas un incident'), /SEC|couverture/.test(aixaDcf.frame)],
  ['unavailable', true, false]
);
check('la raison affichée EST le detail du serveur', aixaDcf.reason === aixaDcf.detail, true);
check('detail du serveur cité', aixaDcf.detail.includes('couverture SEC limitée aux émetteurs US'), true);

console.log('\nGrille : cas dégénérés');
check('aucune cellule : rien n’est présent', sensitivityGrid(null), {
  present: false,
  complete: false,
  rows: [],
  cells: [],
  range: null,
  impliedRange: null,
  centralAgreesWithServed: null,
});
// Une vraie divergence n'est PAS absorbée : au-delà de l'arrondi, le drapeau
// tombe et la cellule garde sa propre valeur.
const diverging = sensitivityGrid(
  { cells: [{ equity_risk_premium_delta_pp: 0, terminal_growth_delta_pp: 0, value_per_share: 100 }] },
  { valuePerShare: 120, impliedGrowth: null }
);
check('divergence au-delà de l’arrondi : signalée, pas absorbée', [
  diverging.centralAgreesWithServed,
  diverging.central.valuePerShare,
], [false, 100]);
check('cellules vides : présent mais incomplet', sensitivityGrid({ cells: [] }).present, false);

// =============================================================================
// 7. /valuation-bands
// =============================================================================

console.log('\n/valuation-bands — AAPL (percentile 100 sur les quatre)');
const aaplBands = valuationBandsView(BANDS.AAPL);
check('contenu, USD', [aaplBands.state, aaplBands.currency], ['content', 'USD']);
check('quatre multiples, dans l’ordre', aaplBands.bands.map((b) => b.key), ['pe', 'pfcf', 'pb', 'ev_ebitda']);
check('multiples courants', aaplBands.bands.map((b) => b.currentText), ['43,99×', '49,89×', '66,83×', '34,42×']);
check('percentile courant : 100 sur les quatre', aaplBands.bands.map((b) => b.distribution.currentPercentileText), [
  '100,0 %',
  '100,0 %',
  '100,0 %',
  '100,0 %',
]);
// LA PROFONDEUR N'EST PAS LA MÊME D'UN MULTIPLE À L'AUTRE.
check('n par multiple : 18, 18, 18, 14', aaplBands.bands.map((b) => b.distribution.n), [18, 18, 18, 14]);
check('médianes', aaplBands.bands.map((b) => b.distribution.medianText), ['18,32×', '16,32×', '5,75×', '13,73×']);
check('quartiles du P/E', [aaplBands.bands[0].distribution.q1Text, aaplBands.bands[0].distribution.q3Text], [
  '14,97×',
  '25,13×',
]);
check('bornes du P/E', [aaplBands.bands[0].distribution.minText, aaplBands.bands[0].distribution.maxText], [
  '11,72×',
  '36,74×',
]);
// `years` COUPE L'HISTORIQUE, JAMAIS LA DISTRIBUTION : la fixture est tronquée
// à 8 exercices et `n` vaut toujours 18.
check(
  'l’historique tronqué à 8 exercices ne change pas n = 18',
  [aaplBands.history.length, aaplBands.bands[0].distribution.n],
  [8, 18]
);
check('série du graphique : du plus ancien au plus récent', [aaplBands.chart[0].year, aaplBands.chart.at(-1).year], [
  2018,
  2025,
]);
check('base d’actions de la capitalisation nommée', aaplBands.marketValueShareBasis, 'actions en circulation à la clôture');
check('cours courant daté', [aaplBands.currentMarketValue.priceDate, aaplBands.asOf], ['2026-09-17', '2026-09-17']);

console.log('\n/valuation-bands — MO (P/B non défini sur fonds propres négatifs)');
const moBands = valuationBandsView(BANDS.MO);
const moPb = moBands.bands.find((b) => b.key === 'pb');
check('P/B : non défini, garde de signe', [moPb.currentText, moPb.statusText, moPb.shown], ['—', 'non défini', false]);
check('la raison nomme les fonds propres négatifs', moPb.reason.startsWith('Fonds propres nuls ou négatifs'), true);
// LA DISTRIBUTION HISTORIQUE SURVIT : les fonds propres n'ont pas toujours été
// négatifs, et 14 exercices portent bien un P/B.
check('mais la distribution des 14 exercices reste servie', [moPb.distribution.n, moPb.distribution.medianText], [
  14,
  '12,94×',
]);
check('percentile courant : non défini, pas zéro', moPb.distribution.currentPercentile, null);
check('les trois autres multiples sont servis', moBands.bands.filter((b) => b.shown).map((b) => b.key), [
  'pe',
  'pfcf',
  'ev_ebitda',
]);
check('percentiles de MO', moBands.bands.filter((b) => b.shown).map((b) => b.distribution.currentPercentileText), [
  '66,7 %',
  '52,6 %',
  '77,8 %',
]);
check('dette courante : composantes sans total, la raison est dite', moBands.bands.find((b) => b.key === 'ev_ebitda').currentDebtReason.startsWith('Deux composantes de dette courante'), true);

console.log('\n/valuation-bands — RIO (refus ADR) et JPM (postes manquants)');
const rioBands = valuationBandsView(BANDS.RIO);
check('aucune base de prix utilisable', [rioBands.priceBasis.usable, rioBands.priceBasis.annualReportForm], [false, '20-F']);
check('la raison est une phrase, pas un code', rioBands.priceBasis.reason.startsWith('Déposant privé étranger'), true);
check('les quatre multiples refusés pour la MÊME raison', rioBands.bands.map((b) => b.statusText), [
  'non défini',
  'non défini',
  'non défini',
  'non défini',
]);
check('aucune distribution', rioBands.bands.map((b) => b.distribution.n), [0, 0, 0, 0]);
check('devise de présentation servie, jamais convertie', [rioBands.currency, rioBands.priceBasis.presentationCurrency], [
  'USD',
  'USD',
]);
const jpmBands = valuationBandsView(BANDS.JPM);
// UN POSTE MANQUANT N'EST PAS UNE BASE NÉGATIVE : le P/FCF de JPM tombe parce
// que l'investissement n'est pas tagué, pas parce qu'il perdrait de l'argent.
check('JPM : P/E et P/B servis malgré le bilan non classé', [
  jpmBands.bands.find((b) => b.key === 'pe').currentText,
  jpmBands.bands.find((b) => b.key === 'pb').currentText,
], ['16,51×', '2,60×']);
check('JPM : P/FCF manquant, et le poste est nommé', [
  jpmBands.bands.find((b) => b.key === 'pfcf').statusText,
  jpmBands.bands.find((b) => b.key === 'pfcf').missing,
], ['poste manquant', 'investissement (2025)']);
check('JPM : P/E au 94,4ᵉ percentile de son propre historique', jpmBands.bands[0].distribution.currentPercentileText, '94,4 %');

const aixaBands = valuationBandsView(asFetched(BANDS['AIXA.DE']));
check('AIXA.DE : hors couverture', aixaBands.state, 'unavailable');

// =============================================================================
// 8. /relative-valuation
// =============================================================================

// Payload du 2026-09-18, donc AVANT la PR back #123 : à cette date les pairs
// ignoraient la taille. Le régime servi aujourd'hui est vérifié par
// `check-peers-selection.mjs` — ne pas « corriger » ces attendus, ils datent.
console.log('\n/relative-valuation — AAPL (payload pré-#123 : les pairs ignoraient la taille)');
const aaplRel = relativeValuationView(RELATIVE.AAPL);
check('pairs : statut partiel', aaplRel.peers.statusText, 'partiel');
check('10 pairs interrogés, 7 comparables', [aaplRel.peers.requested.length, aaplRel.peers.comparable.length], [10, 7]);
// `peers_used` SE LIT AVANT LA PRIME. À cette date la sélection ignorait la
// taille ; depuis la PR #123 elle la borne, et AAPL ne sert plus aucun pair.
check('P/B : 7 pairs retenus, tous de très petite taille', aaplRel.peers.multiples.find((m) => m.key === 'pb').peersUsed, [
  'APH',
  'ARW',
  'ATER',
  'AVT',
  'BHE',
  'BKSY',
  'BNC',
]);
check('P/B : écart de +3 816,40 % — illisible sans savoir sur quoi il porte', aaplRel.peers.multiples.find((m) => m.key === 'pb').premiumText, '+3 816,40 %');
check('P/E : écart plus sage, sur 4 pairs', [
  aaplRel.peers.multiples.find((m) => m.key === 'pe').premiumText,
  aaplRel.peers.multiples.find((m) => m.key === 'pe').peersUsedCount,
], ['+28,90 %', 4]);
check('P/FCF : moins de trois pairs, aucune médiane servie', [
  aaplRel.peers.multiples.find((m) => m.key === 'pfcf').shown,
  aaplRel.peers.multiples.find((m) => m.key === 'pfcf').peersUsedCount,
  aaplRel.peers.multiples.find((m) => m.key === 'pfcf').reason,
], [false, 2, 'Moins de trois pairs calculables : une « médiane » de deux points est une moyenne déguisée.']);
check('secteur : Information Technology', [aaplRel.sector.statusText, aaplRel.sector.name], ['calculé', 'Information Technology']);
// `n` SE LIT AVANT LE PERCENTILE.
check('trois métriques sectorielles, chacune avec son n', aaplRel.sector.metrics.map((m) => [m.key, m.n]), [
  ['payout_ratio', 116],
  ['fcf_dividend_coverage', 120],
  ['shares_change_pct', 527],
]);
check('les unités diffèrent d’une métrique à l’autre', aaplRel.sector.metrics.map((m) => m.valueText), [
  '13,77 %',
  '6,40×',
  '-2,62 %',
]);
check('percentiles sectoriels', aaplRel.sector.metrics.map((m) => m.percentileText), ['16,4 %', '74,2 %', '16,5 %']);
check('cadre annuel encore en cours de remplissage', [aaplRel.sector.issuersInFrames, aaplRel.sector.issuersWithSector], [
  6563,
  4083,
]);

console.log('\n/relative-valuation — MO (décote) et RIO (frames us-gaap seulement)');
const moRel = relativeValuationView(RELATIVE.MO);
check('MO : décote sur le P/E et le P/FCF', moRel.peers.multiples.filter((m) => m.shown).map((m) => [m.key, m.premiumText]), [
  ['pe', '-35,80 %'],
  ['pfcf', '-53,80 %'],
]);
check('MO : pairs retenus, vraiment comparables cette fois', moRel.peers.multiples[0].peersUsed, ['PM', 'TPB', 'UVV']);
check('MO : secteur Consumer Staples', moRel.sector.name, 'Consumer Staples');
const rioRel = relativeValuationView(RELATIVE.RIO);
check('RIO : secteur sans objet, et ce n’est pas un trou de couverture', [
  rioRel.sector.statusText,
  rioRel.sector.reason.startsWith('L’index sectoriel de la SEC'),
  rioRel.sector.metrics.length,
], ['sans objet', true, 0]);
check('RIO : aucun pair comparable', [rioRel.peers.comparable.length, rioRel.peers.anyShown], [0, false]);
check('payload sans `target_reason` : aucune phrase fabriquée', rioRel.peers.multiples.map((m) => m.targetReason), [
  null, null, null, null,
]);

// La case de l'émetteur vide dit pourquoi (back #870). Payloads de la vraie
// route, `gen_relative_valuation_2026_12_05.py`.
console.log('\n/relative-valuation — la case vide de l’émetteur (TTAN, MPWR, RIO)');
const OWN = JSON.parse(readFileSync(join(HERE, 'fixtures', 'relative_valuation_2026_12_05.json'), 'utf-8'));
const ownReasons = (symbol) =>
  relativeValuationView(OWN[symbol].body).peers.multiples.map((m) => [m.key, m.targetText, m.targetReason]);
check('TTAN : P/E et EV/EBITDA vides, chacun avec sa raison ; les deux servis se taisent', ownReasons('TTAN'), [
  ['pe', '—', 'résultat net nul ou négatif'],
  ['pfcf', '67,54×', null],
  ['pb', '4,67×', null],
  ['ev_ebitda', '—', 'EBITDA nul ou négatif'],
]);
check('MPWR : un poste non lu se dit', ownReasons('MPWR')[3], ['ev_ebitda', '—', 'poste comptable non publié ou non lu']);
check(
  'RIO : les quatre cases disent le ratio ADR inconnu',
  ownReasons('RIO').map((r) => r[2]),
  Array(4).fill('déposant étranger : ratio entre l’action et l’ADR coté à New York non publié'),
);
// Tous les codes que le back sait servir à cet endroit ont une phrase.
for (const code of [
  'non_positive_earnings', 'non_positive_free_cash_flow', 'non_positive_equity', 'non_positive_ebitda',
  'non_positive_enterprise_value', 'missing_inputs', 'foreign_private_issuer_adr_ratio_unknown',
  'quote_currency_differs_from_presentation_currency', 'no_period_end_share_count', 'market_data_not_loaded',
  'no_price_history', 'price_source_unavailable', 'no_close_at_or_before_the_last_closed_session',
  'issuer_data_unavailable',
]) {
  check(`${code} : une phrase`, typeof labels.ownMultipleReasonLabel?.(code), 'string');
}
check('code inconnu : rien, jamais le code machine', labels.ownMultipleReasonLabel?.('xyz'), null);
const BLOCKS = readFileSync(join(HERE, '..', 'src', 'components', 'valuation', 'RelativeValuationBlocks.jsx'), 'utf-8');
check('le tableau rend la raison sous la case de l’émetteur', BLOCKS.includes('{m.targetReason}'), true);

// F124 — sans nombre d'actions de clôture, le multiple courant est refusé et le
// dit (`BSX`). Le MÊME code est un simple repli de base chez `KO` : rien à dire.
// Payloads de la vraie route, `gen_bands_sans_nombre_cloture_2026_12_13.py`.
console.log('\n/valuation-bands — sans nombre d’actions de clôture (BSX, KO)');
const SANS = JSON.parse(readFileSync(join(HERE, 'fixtures', 'bands_sans_nombre_cloture_2026_12_13.json'), 'utf-8'));
const bsxBands = valuationBandsView(SANS.BSX);
const koBands = valuationBandsView(SANS.KO);
const SANS_NOMBRE =
  'La société ne publie plus de nombre d’actions de fin d’exercice sous une forme lisible pour le bilan 2025 : ni capitalisation ni multiple.';
check('BSX : la phrase, et le dernier exercice chiffré', bsxBands.currentReason, `${SANS_NOMBRE} Dernier exercice chiffré : 2019.`);
check(
  'BSX : sans exercice chiffré dans l’historique servi, aucune année n’est inventée',
  valuationBandsView({ ...SANS.BSX, data: { ...SANS.BSX.data, history: SANS.BSX.data.history.slice(0, 3) } }).currentReason,
  SANS_NOMBRE.replace('ne publie plus', 'ne publie pas'),
);
check('KO : le code n’y est qu’un repli de base', [SANS.KO.data.market_value_share_basis_reason, koBands.currentReason, koBands.marketValueShareBasisReason], [
  'no_period_end_share_count',
  null,
  null,
]);

// F125 — depuis D166, `BSX` retrouve ses multiples sur la moyenne diluée : la
// base qui change doit le dire. `GMED`, sans confirmation, garde la phrase de
// F124. Payloads de la vraie route, `gen_bands_moyenne_diluee_2026_12_13.py`.
console.log('\n/valuation-bands — moyenne diluée confirmée (BSX), toujours refusé (GMED)');
const DILUE = JSON.parse(readFileSync(join(HERE, 'fixtures', 'bands_moyenne_diluee_2026_12_13.json'), 'utf-8'));
const bsxDilue = valuationBandsView(DILUE.BSX);
const gmedDilue = valuationBandsView(DILUE.GMED);
check('BSX : la base est la moyenne diluée, et le courant est servi', [bsxDilue.marketValueShareBasis, bsxDilue.currentReason], [
  'moyenne pondérée diluée',
  null,
]);
check(
  'BSX : la phrase dit pourquoi la base change',
  bsxDilue.marketValueShareBasisReason,
  'La société ne publie plus son nombre d’actions de fin d’exercice sous une forme lisible : la capitalisation est comptée sur la moyenne pondérée diluée, que la page de garde de son dernier rapport annuel et les exercices où les deux étaient publiés confirment à 10 % près.',
);
check('GMED : aucune phrase de base, et le refus de F124 reste', [gmedDilue.marketValueShareBasisReason, gmedDilue.currentReason?.startsWith('La société ne publie')], [
  null,
  true,
]);

// =============================================================================
// 9. /shareholder-returns
// =============================================================================

console.log('\n/shareholder-returns — AAPL');
const aaplRet = shareholderReturnsView(RETURNS.AAPL);
check('contenu, USD', [aaplRet.state, aaplRet.currency], ['content', 'USD']);
check('concept d’actions : la moyenne diluée dilue l’actionnaire', aaplRet.sharesConcept, 'moyenne pondérée diluée');
check('base de capitalisation : autre concept, et il est nommé', aaplRet.marketValueShareBasis, 'actions en circulation à la clôture');
const a25 = aaplRet.years[0];
check('exercice 2025', [a25.year, a25.periodEnd], [2025, '2025-09-27']);
check('dividendes et rachats bruts', [a25.dividendsPaidText, a25.repurchasesGrossText], ['15,42 Md $', '90,71 Md $']);
// LE RACHAT « NET » NE L'EST PAS : aucun produit d'émission tagué.
check('aucun produit d’émission tagué', a25.issuanceProceedsText, '—');
check('le « net » vaut le brut, et la base le dit', [a25.netBuybacks.text, a25.netBuybacks.grossOnly], [
  '90,71 Md $',
  true,
]);
check('la base est une phrase qui dit la surestimation', a25.netBuybacks.basis.includes('SURESTIMÉS'), true);
check('six exercices affichés, QUATRE sur base brute', [aaplRet.years.length, aaplRet.grossOnlyYears], [6, 4]);
// 2021 et 2020 taguent bien un produit d'émission : le « net » y est un vrai
// net, et la base le dit aussi. Les deux cas cohabitent dans une seule série.
check('2021 : produit d’émission tagué, le net est un vrai net', [
  aaplRet.years[4].year,
  aaplRet.years[4].issuanceProceedsText,
  aaplRet.years[4].netBuybacks.grossOnly,
  aaplRet.years[4].netBuybacks.basis,
], [2021, '1,11 Md $', false, 'rachats bruts moins le produit d’émission d’actions tagué par l’émetteur']);
check('rendement actionnaire, dividende, rachats', [
  a25.shareholderYield.text,
  a25.dividendYield.text,
  a25.buybackYield.text,
], ['2,81 %', '0,41 %', '2,40 %']);
check('taux de distribution', a25.payoutRatio.text, '13,77 %');
check('couverture par le flux libre : un MULTIPLE, pas un pourcentage', [
  a25.fcfCoverage.text,
  a25.fcfCoverage.freeCashFlowText,
], ['6,40×', '98,77 Md $']);
// VARIATION DU NOMBRE D'ACTIONS : déjà en pourcentage, et le sens est nommé.
check('relution de 2,62 %', [a25.shares.changeText, a25.shares.directionText], ['-2,62 %', 'relution']);
check('nombres d’actions, sans devise', [a25.shares.valueText, a25.shares.previousText], ['15,00 Md', '15,41 Md']);

console.log('\n/shareholder-returns — RIO : le refus ADR ne coupe pas tout');
const rioRet = shareholderReturnsView(RETURNS.RIO);
check('base de prix inutilisable', rioRet.priceBasis.usable, false);
const r25 = rioRet.years[0];
// CE QUI DEMANDE UN COURS TOMBE, LE RESTE EST SERVI.
check('rendement du dividende : non défini, raison ADR', [
  r25.dividendYield.statusText,
  r25.dividendYield.reason.startsWith('Déposant privé étranger'),
], ['non défini', true]);
check('rendement actionnaire : poste manquant, et le poste est nommé', [
  r25.shareholderYield.statusText,
  r25.shareholderYield.missing,
], ['poste manquant', 'total versé aux actionnaires (2025)']);
check('MAIS le taux de distribution est servi', r25.payoutRatio.text, '64,32 %');
check('MAIS la couverture par le flux libre est servie', r25.fcfCoverage.text, '0,70×');
check('MAIS la dilution est servie', [r25.shares.changeText, r25.shares.directionText], ['+0,28 %', 'dilution']);
check('dividendes en dollars, devise de présentation', r25.dividendsPaidText, '6,41 Md $');

console.log('\n/shareholder-returns — JPM et QMCO');
const jpmRet = shareholderReturnsView(RETURNS.JPM);
check('JPM : servi malgré le bilan non classé', [jpmRet.state, jpmRet.years[0].shareholderYield.text], ['content', '5,55 %']);
check('JPM : rachat net sur base brute lui aussi', jpmRet.years[0].netBuybacks.grossOnly, true);
const qmcoRet = shareholderReturnsView(RETURNS.QMCO);
// QMCO ne tague NI dividende NI rachat : c'est un poste manquant, pas une
// garde de signe. Les deux ne se confondent pas, et les postes sont nommés.
check('QMCO : couverture non calculable, et les postes absents sont nommés', [
  qmcoRet.years[0].fcfCoverage.statusText,
  qmcoRet.years[0].fcfCoverage.missing,
], ['poste manquant', 'dividendes versés (2026), rachats d\'actions (2026)']);
// MAIS l'émetteur tague un produit d'émission d'actions sans rachat en face :
// le rachat net n'existe pas, et sa base non plus. Rien n'est inventé.
check('QMCO : émission sans rachat — aucun net, aucune base', [
  qmcoRet.years[0].issuanceProceedsText,
  qmcoRet.years[0].netBuybacks.text,
  qmcoRet.years[0].netBuybacks.basisCode,
  qmcoRet.years[0].netBuybacks.grossOnly,
], ['80,0 K $', '—', null, false]);
check('QMCO : dilution servie malgré tout', qmcoRet.years[0].shares.directionText !== null, true);
// DEUX COMPTEURS DISTINCTS, et les fondre donnait une phrase contradictoire :
// `years_served` suit le paramètre d'affichage, `years_with_shareholder_yield`
// et l'intervalle décrivent l'historique COMPLET. Mesuré sur HD en production :
// `years=10` sert 10 exercices à côté de 18 exercices à rendement calculable.
console.log('\n/shareholder-returns — la couverture dit DEUX choses, pas une');
check('la ligne sépare l’affiché de l’historique complet', coverageLine({
  years_served: 10,
  years_min: 2008,
  years_max: 2026,
  years_with_shareholder_yield: 18,
  inputs_missing: [],
}), '10 exercice(s) affiché(s) · historique complet 2008-2026 · 18 exercice(s) y portent un rendement actionnaire calculable.');
check('un millésime n’est jamais groupé par milliers', coverageLine({ years_min: 2008, years_max: 2026 }).includes('2 008'), false);
check('postes absents nommés quand il y en a', coverageLine({ years_served: 3, inputs_missing: ['capex'] }), '3 exercice(s) affiché(s) · postes absents du dépôt : investissement.');
check('aucune couverture : aucune ligne', coverageLine(null), null);
check('la ligne est portée par la vue', aaplRet.coverageLine.startsWith('19 exercice(s) affiché(s)'), true);

const aixaRet = shareholderReturnsView(asFetched(RETURNS['AIXA.DE']));
check('AIXA.DE : hors couverture', aixaRet.state, 'unavailable');

// =============================================================================
// 10. /filing-alerts
// =============================================================================

console.log('\n/filing-alerts — QMCO (six types réels)');
const qmcoAlerts = filingAlertsView(ALERTS.QMCO);
check('contenu', qmcoAlerts.state, 'content');
check('20 alertes dans la fenêtre, 20 servies, 0 cachée', [
  qmcoAlerts.window.alertsInWindow,
  qmcoAlerts.window.alertsServed,
  qmcoAlerts.window.alertsHidden,
], [20, 20, 0]);
// L'ORDRE VIENT DU SERVEUR : neuf types, dans l'ordre de `definitions`.
check('neuf types déclarés, dans l’ordre servi', qmcoAlerts.order, [
  'accounts_declared_unreliable',
  'late_financial_report',
  'annual_report_amended',
  'quarterly_report_amended',
  'auditor_change',
  'cybersecurity_incident',
  'asset_acquisition_or_disposition',
  'material_agreement',
  'officer_or_director_change',
]);
check('les types présents gardent CET ordre, pas celui des dates', qmcoAlerts.present.map((t) => t.type), [
  'accounts_declared_unreliable',
  'late_financial_report',
  'quarterly_report_amended',
  'auditor_change',
  'material_agreement',
  'officer_or_director_change',
]);
check('comptes par type', qmcoAlerts.present.map((t) => t.count), [1, 3, 1, 1, 4, 10]);
check('les types à zéro sont gardés : le périmètre se lit en entier', qmcoAlerts.byType.length, 9);
check('la première alerte du bandeau est le fait le plus lourd du périmètre', [
  qmcoAlerts.alerts[0].type,
  qmcoAlerts.alerts[0].label,
  qmcoAlerts.alerts[0].filedDate,
], ['accounts_declared_unreliable', "comptes publiés déclarés non utilisables par l'émetteur", '2025-08-08']);
check('lien EDGAR par alerte : page d’index du dépôt', qmcoAlerts.alerts[0].url.endsWith('-index.htm'), true);
check('la forme et l’item sont servis', [qmcoAlerts.alerts[0].form, qmcoAlerts.alerts[0].item], ['8-K', '4.02']);
check('les avis de retard n’ont pas d’item', qmcoAlerts.byType.find((t) => t.type === 'late_financial_report').alerts.map((a) => [a.form, a.item]), [
  ['NT 10-K', null],
  ['NT 10-Q', null],
  ['NT 10-K', null],
]);
check('lecture chronologique disponible à côté', qmcoAlerts.byDate[0].filedDate, '2026-09-01');
check('cinq items 8-K écartés, avec leur motif', qmcoAlerts.excludedItems.map((e) => e.item), [
  '2.02',
  '9.01',
  '5.07',
  '7.01',
  '8.01',
]);
check('la phrase du serveur est rendue telle quelle', qmcoAlerts.disclaimer.includes("L'absence d'alerte n'est pas une absence de risque"), true);

console.log('\n/filing-alerts — profondeur et troncatures');
// QMCO : l'index couvre 159,4 mois pour 24 demandés. Rien n'est tronqué.
check('QMCO : profondeur bien au-delà de la fenêtre', [
  qmcoAlerts.coverage.depthExaminedMonths,
  qmcoAlerts.coverage.windowFullyCovered,
], [159.4, true]);
check('QMCO : aucune troncature', qmcoAlerts.truncations, []);
check('QMCO : la profondeur est dite quand même', qmcoAlerts.depthLine, 'Profondeur réellement examinée : 159,4 mois (l’index remonte au 07/06/2013), pour une fenêtre demandée de 24 mois.');

// JPM : LE CAS QUI FAIT LE CHANTIER. 26 149 dépôts couvrant 12,0 mois pour une
// fenêtre de 24, 70 pages et 140 952 dépôts jamais lus.
const jpmAlerts = filingAlertsView(ALERTS.JPM);
check('JPM : l’index ne couvre que 12 mois sur 24 demandés', [
  jpmAlerts.coverage.depthExaminedMonths,
  jpmAlerts.coverage.windowFullyCovered,
  jpmAlerts.window.monthsRequested,
], [12.0, false, 24]);
check('JPM : 26 149 dépôts parcourus, 140 952 jamais lus sur 70 pages', [
  jpmAlerts.coverage.filingsScanned,
  jpmAlerts.coverage.extraPagesNotFetched,
  jpmAlerts.coverage.filingsInExtraPages,
], [26149, 70, 140952]);
// LES DEUX TRONCATURES NE SE CONFONDENT JAMAIS.
check('JPM : une seule troncature, celle de l’index', jpmAlerts.truncations.map((t) => t.kind), ['index']);
check('JPM : le texte dit que monter la limite n’y changerait rien', jpmAlerts.truncations[0].text.includes('monter la limite n’y changerait rien'), true);
check('JPM : le plafond d’affichage n’a PAS mordu', jpmAlerts.window.truncated, false);
check('JPM : trois alertes seulement, et ce n’est pas une absence de risque', [
  jpmAlerts.window.alertsInWindow,
  jpmAlerts.present.map((t) => t.type),
], [3, ['officer_or_director_change']]);

// Le plafond d'affichage, construit à partir d'un payload réel : aucun des
// sept émetteurs n'atteignait 200 alertes le 2026-09-18.
const capped = filingAlertsView({
  data: {
    ...ALERTS.QMCO.data,
    window: { ...ALERTS.QMCO.data.window, limit: 10, alerts_served: 10, alerts_hidden: 10, truncated: true },
  },
});
check('plafond atteint : une seule troncature, celle de la limite', capped.truncations.map((t) => t.kind), ['limit']);
check('plafond : le texte dit que les alertes cachées ONT été examinées', capped.truncations[0].text.includes('elles ont bien été examinées'), true);

// Les deux à la fois : deux entrées, deux `kind`, jamais fondues en une.
const both = filingAlertsView({
  data: {
    ...ALERTS.JPM.data,
    window: { ...ALERTS.JPM.data.window, limit: 2, alerts_served: 2, alerts_hidden: 1, truncated: true },
  },
});
check('les deux troncatures cohabitent sans se confondre', both.truncations.map((t) => t.kind), ['limit', 'index']);
check('deux textes distincts', both.truncations[0].text !== both.truncations[1].text, true);

console.log('\n/filing-alerts — les absences, et leurs trois causes');
const rioAlerts = filingAlertsView(ALERTS.RIO);
// RIO : zéro 8-K sur 1 001 dépôts. Déposant étranger, il publie des 6-K.
check('RIO : aucune alerte, aucun 8-K parcouru', [
  rioAlerts.empty,
  rioAlerts.coverage.eightKScanned,
  rioAlerts.coverage.filingsScanned,
], [true, 0, 1001]);
check('RIO : la fenêtre est pourtant entièrement couverte', [
  rioAlerts.coverage.windowFullyCovered,
  rioAlerts.truncations,
], [true, []]);
check('RIO : la profondeur est de 223,4 mois', rioAlerts.coverage.depthExaminedMonths, 223.4);
const aaplAlerts = filingAlertsView(ALERTS.AAPL);
check('AAPL : sept alertes, toutes du même type', [
  aaplAlerts.window.alertsInWindow,
  aaplAlerts.present.map((t) => t.type),
], [7, ['officer_or_director_change']]);
check('AAPL : 105 8-K parcourus, tous avec leur liste d’items', [
  aaplAlerts.coverage.eightKScanned,
  aaplAlerts.coverage.eightKWithoutItems,
], [105, 0]);
const moAlerts = filingAlertsView(ALERTS.MO);
check('MO : rapport annuel modifié, ordre de lecture respecté', moAlerts.present.map((t) => [t.type, t.count]), [
  ['annual_report_amended', 2],
  ['material_agreement', 1],
  ['officer_or_director_change', 7],
]);
const aixaAlerts = filingAlertsView(asFetched(ALERTS['AIXA.DE']));
check('AIXA.DE : hors couverture, pas un incident, la raison est le detail servi', [
  aixaAlerts.state,
  aixaAlerts.frame.includes('Ce n’est pas un incident'),
  aixaAlerts.reason === ALERTS['AIXA.DE'].body.detail,
], ['unavailable', true, true]);
// F171 (Z1-8) : NOVO-B.CO dépose des 20-F ; aucune cause maison n'est affirmée.
check('refus des alertes : aucune phrase « il ne dépose pas »', /ne dépose pas/.test(JSON.stringify(aixaAlerts)), false);

console.log('\n/filing-alerts — fonctions nues');
check('aucune couverture : pas de ligne de profondeur', depthLine(null, null), null);
check('aucune troncature sur des entrées vides', truncations(null, null), []);
check('clé inconnue : rien', alertLabels.alertShortLabel('xyz'), null);

// =============================================================================
// 11. Vocabulaire : aucun mot de verdict ni de recommandation
// =============================================================================

console.log('\nVocabulaire : frontière de MOT, jamais sous-chaîne');

/**
 * Frontière de mot au sens Unicode. `\b` de JavaScript s'appuie sur `\w`, qui
 * ignore les lettres accentuées : « sous-évalué » ne s'y borne pas. On encadre
 * donc par une absence de lettre et de chiffre.
 *
 * C'EST LA RAISON D'ÊTRE DE CE TEST : la méthode de la prime de risque, servie
 * verbatim, parle de « rachats » d'actions, et tout l'écran du rendement
 * actionnaire aussi. Une recherche par sous-chaîne y verrait « achat » et
 * pousserait à réécrire une phrase exacte pour contenter un test.
 */
function containsWord(haystack, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(haystack);
}

check('« rachats » ne contient pas le mot « achat »', containsWord('les rachats nets', 'achat'), false);
check('« achat » isolé est bien vu', containsWord('un achat de titres', 'achat'), true);
check('« recherche » ne contient pas le mot « cher »', containsWord('intervalle de recherche', 'cher'), false);
check('« cher » isolé est bien vu', containsWord('le titre est cher', 'cher'), true);
check('« inventaire » ne contient pas le mot « vente »', containsWord('un inventaire', 'vente'), false);
check('un mot accentué se borne aussi', containsWord('le titre est sous-évalué aujourd’hui', 'sous-évalué'), true);

const VOCAB = JSON.stringify([
  labels.STATUS_LABELS,
  labels.VALUATION_REASONS,
  labels.OWN_MULTIPLE_REASONS,
  labels.SHARE_BASIS_LABELS,
  labels.DEBT_BASIS_LABELS,
  labels.CURRENT_DEBT_BASIS,
  labels.NET_BUYBACK_BASIS,
  labels.SHARES_DIRECTION,
  labels.DEBT_POSITION_LABELS,
  labels.CAPEX_COHERENCE_LABELS,
  labels.MARKET_DATA_REASONS,
  labels.MULTIPLE_LABELS,
  labels.SECTOR_METRIC_LABELS,
  labels.HORIZON_OPTIONS,
  labels.TERMINAL_GROWTH_OPTIONS,
  labels.EQUITY_RISK_PREMIUM_OPTIONS,
  labels.VALUATION_YEAR_OPTIONS,
  alertLabels.ALERT_SHORT_LABELS,
  alertLabels.TRUNCATION_KINDS,
  alertLabels.INDEX_SOURCE_LABELS,
]);

const RENDERED = [
  ['src/components/valuation', 'IntrinsicValueBlocks.jsx'],
  ['src/components/valuation', 'RelativeValuationBlocks.jsx'],
  ['src/components/valuation', 'ShareholderReturnsBlock.jsx'],
  ['src/components/valuation', 'ValuationSelectors.jsx'],
  ['src/components/filings', 'FilingAlertsPane.jsx'],
  ['src/components/overview', 'FilingAlertsBanner.jsx'],
  ['src/pages/ticker-tabs', 'ValuationTab.jsx'],
]
  .map(([dir, file]) => readFileSync(join(HERE, '..', ...dir.split('/'), file), 'utf-8'))
  .join('\n');

const SURFACE = `${VOCAB}\n${RENDERED}`;
const ALL_FORBIDDEN = [...new Set([...labels.FORBIDDEN_VALUATION_WORDS, ...alertLabels.FORBIDDEN_ALERT_WORDS])];
for (const word of ALL_FORBIDDEN) {
  check(`« ${word} » absent des libellés et des composants`, containsWord(SURFACE, word), false);
}
// Et la garde de la garde : le mot « rachats » DOIT être présent, sinon le
// test ci-dessus passerait pour une raison sans rapport.
check('« rachats » est bien à l’écran, et passe la frontière de mot', containsWord(SURFACE, 'rachats'), true);
check('« rachat » aussi', containsWord(SURFACE, 'rachat'), true);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
