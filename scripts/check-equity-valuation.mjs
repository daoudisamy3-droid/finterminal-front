/**
 * Vérification du bloc « Modèles de fonds propres » de Valorisation ›
 * Intrinsèque (R36-2), sur `/ticker/{s}/equity-valuation` (back #342).
 *
 * Entrée : `scripts/fixtures/equity_valuation_2026_11_23.json`, sorti de la
 * VRAIE route du back, application montée dans le processus, vrais
 * `EDGARService` (contact SEC du poste) et `YFinanceService` ; le lecteur FRED
 * est remplacé par l'export public de la MÊME série (`DGS10`), le poste
 * n'ayant pas la clé — `gen_equity_valuation_2026_11_23.py`, nommé dans la
 * provenance. EOG y est recoupé au corps de PRODUCTION lu au MCP le
 * 2026-11-23 à 09:51 UTC (chiffres recopiés ci-dessous, section 1).
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue,
 * grille incomplète, ordre inversé, corps illisible) sont DÉRIVÉS d'un corps
 * réel par une seule modification nommée.
 *
 *     node scripts/check-equity-valuation.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { equityValuationView, pointsText, reasonOf } from '../src/utils/equityValuation.js';
import { EQUITY_REASONS } from '../src/components/valuation/equityValuationLabels.js';
import { FORBIDDEN_VALUATION_WORDS, VALUATION_REASONS } from '../src/components/valuation/labels.js';
import { formatNumber } from '../src/utils/format.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'equity_valuation_2026_11_23.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// `fetchTickerData` traduit le 404 `out_of_coverage` en valeur : même règle ici.
const fetched = (body) =>
  body._http_status === 404 && body.error === 'out_of_coverage'
    ? { unavailable: true, detail: body.detail ?? null, symbol: body.symbol ?? null }
    : body;
const view = (body) => equityValuationView(fetched(body));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);

// =============================================================================
section('Les fixtures sont celles qu’on croit');

const CASES = ['KO', 'JPM', 'EOG', 'KO_REGULAR', 'EOG_DIX_ANS', 'MPWR', 'ARDX', 'RIO', 'AIXA.DE'];
check('neuf cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')), CASES);
check('la provenance nomme le lecteur FRED remplacé', /REMPLACE/.test(FX._provenance) && /fredgraph/.test(FX._provenance), true);
check('huit corps 200, un 404', CASES.map((k) => FX[k]._http_status), [200, 200, 200, 200, 200, 200, 200, 200, 404]);
check('forme v2 servie', FX.EOG.data.shape_version, 'v2');

// EOG lu au MCP en PRODUCTION le 2026-11-23 à 09:51 UTC, champs recopiés.
const E = FX.EOG.data;
check('EOG = production : cours et date', [E.price, E.price_date], [148.6, '2026-11-20']);
check('EOG = production : r', E.cost_of_equity.value, 0.07617753334212643);
check('EOG = production : taux sans risque et sa date', [E.cost_of_equity.risk_free_rate.value, E.cost_of_equity.risk_free_rate.observation_date], [0.0504, '2026-11-19']);
check('EOG = production : g*', E.ddm.reverse_gordon.value, 0.047419);
check('EOG = production : grille', E.ddm.gordon_grid.values, { '0.01': 62.2689, '0.02': 74.0794, '0.03': 91.0053 });
check('EOG = production : deux étapes', E.ddm.two_stage.value, 174.1148);
check('EOG = production : résultat résiduel et poids du bilan', [E.residual_income.value, E.residual_income.book_weight], [247.2153, 0.221]);

// =============================================================================
section('Ordre de lecture : le Gordon inversé d’abord');

const e = view(FX.EOG);
check('EOG : contenu', e.state, 'content');
check('ordre servi relu : inversé, grille, deux étapes', e.ddm.orderServed, true);
const swapped = clone(FX.EOG);
const { reverse_gordon: rg, ...rest } = swapped.data.ddm;
swapped.data.ddm = { ...rest, reverse_gordon: rg };
check('ordre servi inversé → détecté', view(swapped).ddm.orderServed, false);
check('g* lu tel quel', e.ddm.reverse.value, 0.047419);
check('g* − r en points, signé', pointsText(e.ddm.reverse.minusCostOfEquityPp, formatNumber), '−2,88 pt');
check('g* − croissance sur 5 ans', pointsText(e.ddm.reverse.minusGrowth5yPp, formatNumber), '−18,05 pt');
check('croissance sur 5 ans datée 2020-2025, note servie', [e.dividends.growth5y, e.dividends.growth5yYears, /extraordinaires/.test(e.dividends.growth5yNote)], [0.227951, [2020, 2025], true]);

// =============================================================================
section('La grille : trois colonnes ensemble, ou aucune');

check('EOG : trois colonnes dans l’ordre servi', e.ddm.grid.cells.map((c) => [c.rate, c.value, c.overPrice]),
  [[0.01, 62.2689, 0.419], [0.02, 74.0794, 0.4985], [0.03, 91.0053, 0.6124]]);
check('sensibilité servie', e.ddm.grid.swing, 0.3879);
const holed = clone(FX.EOG);
holed.data.ddm.gordon_grid.values['0.03'] = null;
check('une colonne absente → aucune colonne (jamais 2 % seul)', [view(holed).ddm.grid.complete, view(holed).ddm.grid.cells], [false, []]);
const below = clone(FX.EOG);
below.data.ddm.gordon_grid = { value: null, status: 'undefined', reason: 'cost_of_equity_at_or_below_grid', growth_rates: [0.01, 0.02, 0.03], values: null };
const bv = view(below).ddm.grid;
check('r ≤ 3 % : statut et raison servie', [bv.status.code, bv.reason.text, bv.complete], ['undefined', EQUITY_REASONS.cost_of_equity_at_or_below_grid, false]);

// =============================================================================
section('Deux étapes et bases de D₀ : chaque hypothèse nommée');

check('EOG : étape 1 à la croissance sur 5 ans, 5 ans', [e.ddm.twoStage.stageOneGrowth, e.ddm.twoStage.stageOneYears, e.ddm.twoStage.stageOneSource], [0.227951, 5, 'croissance du dividende sur 5 ans servie']);
check('EOG : étape 2 au défaut servi de 2 %', [e.ddm.twoStage.terminalGrowth, e.ddm.twoStage.terminalGrowthSource, e.ddm.twoStage.terminalGrowthStatus.text], [0.02, 'défaut servi', 'hypothèse']);
check('EOG : part de la valeur terminale', e.ddm.twoStage.terminalShare, 0.8229);
const ten = view(FX.EOG_DIX_ANS);
check('EOG sur 10 ans : autre valeur, paramètre servi', [ten.ddm.twoStage.value, ten.ddm.twoStage.stageOneYears, ten.params.stage_one_years], [367.5963, 10, 10]);
const ko = view(FX.KO);
const kr = view(FX.KO_REGULAR);
check('KO : deux bases de D₀ servies toutes deux', [ko.dividends.d0Ttm, ko.dividends.d0Regular], [2.1, 2.12]);
check('KO : D₀ retenu suit la base choisie', [ko.ddm.d0, ko.ddm.d0Basis, kr.ddm.d0, kr.ddm.d0Basis], [2.1, 'ttm', 2.12, 'regular']);
check('KO : la base change g*', ko.ddm.reverse.value !== kr.ddm.reverse.value, true);
check('contrôle du rendement passé, chiffres servis', [e.dividends.yieldCheck.code, e.dividends.yieldCheck.gap, e.dividends.yieldCheck.max], ['passes', -0.0724, 0.2]);

// =============================================================================
section('Banque, non-distributeur, 20-F, hors US');

const j = view(FX.JPM);
check('JPM : r servi sur un bilan non classé', [j.costOfEquity.status.code, j.balanceSheet, j.ddm.status.code], ['computed', 'bilan non classé', 'computed']);
check('JPM : la note du bilan non classé est servie et rendue', typeof j.costOfEquity.balanceSheetNote === 'string' && /non classé/.test(j.costOfEquity.balanceSheetNote), true);
check('JPM : la limite des actions de préférence est servie', j.limits.some((l) => /préférence/.test(l)), true);
const a = view(FX.ARDX);
check('ARDX : aucun versement ≠ dividende nul', [a.ddm.status.code, a.ddm.reason.code, a.ddm.reason.text], ['undefined', 'no_dividend_rows', EQUITY_REASONS.no_dividend_rows]);
check('ARDX : aucune grille, aucun g*', [a.ddm.reverse, a.ddm.grid, a.ddm.twoStage], [null, null, null]);
check('ARDX : D₀ absent, jamais zéro', [a.dividends.d0Ttm, a.dividends.statusText], [null, 'aucun versement dans l’historique servi']);
check('ARDX : résultat résiduel NÉGATIF servi avec son signe', [a.residualIncome.status.code, a.residualIncome.value, a.residualIncome.negative], ['computed', -2.1168, true]);
const r = view(FX.RIO);
check('RIO : 20-F → raison partagée avec /dcf', [r.residualIncome.status.code, r.residualIncome.reason.code, r.residualIncome.reason.text],
  ['undefined', 'foreign_private_issuer_adr_ratio_unknown', VALUATION_REASONS.foreign_private_issuer_adr_ratio_unknown]);
check('RIO : le DDM reste servi', r.ddm.status.code, 'computed');
const x = view(FX['AIXA.DE']);
check('AIXA.DE : refus, avec la phrase du serveur', [x.state, x.refusal.detail], ['refused', FX['AIXA.DE'].detail]);

// =============================================================================
section('Raisons, statuts, états');

check('raison inconnue : aucune phrase inventée, code gardé', reasonOf('raison_future'), { code: 'raison_future', text: null });
const unk = clone(FX.ARDX);
unk.data.ddm.reason = 'raison_future';
check('raison inconnue dans un corps réel', view(unk).ddm.reason, { code: 'raison_future', text: null });
const st = clone(FX.EOG);
st.data.cost_of_equity.status = 'statut_futur';
check('statut inconnu : code gardé', view(st).costOfEquity.status, { code: 'statut_futur', text: null });
check('prime à jour (tri-état false)', e.costOfEquity.premium.stale, false);
const ns = clone(FX.EOG);
delete ns.data.cost_of_equity.equity_risk_premium.stale;
check('fraîcheur de la prime absente → null, jamais « à jour »', view(ns).costOfEquity.premium.stale, null);
check('prime : auteur, date, âge servis', [e.costOfEquity.premium.author, e.costOfEquity.premium.asOf, e.costOfEquity.premium.ageDays, e.costOfEquity.premium.staleAfterDays],
  ['Aswath Damodaran (NYU Stern)', '2026-11-01', 22, 45]);
const missing = clone(FX.EOG);
missing.data.cost_of_equity = { ...missing.data.cost_of_equity, value: null, status: 'missing_inputs', missing_inputs: ['risk_free_rate'] };
check('terme manquant traduit', view(missing).costOfEquity.missing, [{ code: 'risk_free_rate', text: 'taux sans risque' }]);
const bad = clone(FX.EOG);
bad.data.ddm = null;
check('`ddm` illisible → illisible', view(bad).state, 'malformed');
check('rien → null (chargement)', equityValuationView(null), null);
check('chaque raison du module back a son libellé',
  ['no_dividend_rows', 'no_payment_in_window', 'dividend_source_unavailable', 'cost_of_equity_unavailable', 'dividend_yield_check_failed',
    'cost_of_equity_at_or_below_grid', 'stage_one_growth_unavailable', 'terminal_growth_at_or_above_cost_of_equity',
    'stockholders_equity_not_reported', 'share_count_unavailable', 'no_eps_forecast_after_book_year', 'analyst_estimates_unavailable',
    'non_positive_book_value', 'currency_mismatch'].filter((c) => !reasonOf(c).text), []);

// =============================================================================
section('L’onglet : après le DCF, monté au défilement');

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const tab = code(read('src/pages/ticker-tabs/ValuationTab.jsx'));
check('section montée au défilement', tab.includes('<LazySection id="valuation-equity-models">'), true);
const intrinsic = tab.slice(tab.indexOf('function IntrinsicView'), tab.indexOf('function EquityModelsSection'));
check('dans la vue Intrinsèque, après le DCF direct', intrinsic.indexOf('<DcfDirectBlock') > 0 && intrinsic.indexOf('<DcfDirectBlock') < intrinsic.indexOf('valuation-equity-models'), true);
check('hook appelé avec `visible`', tab.includes('useTickerEquityValuation(symbol, { d0Basis, stageOneYears }, visible)'), true);
const manifest = read('src/navigation/manifest.js');
check('route déclarée au manifeste', manifest.includes('get(`${T}/equity-valuation`)'), true);
const card = read('src/components/valuation/EquityValuationBlock.jsx');
check('chargement d’abord', card.indexOf('isLoading') < card.indexOf("'refused'"), true);
check('le refus AVANT l’erreur', card.indexOf("'refused'") < card.indexOf('isError ||'), true);
check('le Gordon inversé avant la grille, la grille avant les deux étapes',
  card.indexOf('Gordon inversé)') < card.indexOf('<Grid ') && card.indexOf('<Grid ') < card.indexOf('<TwoStage '), true);
const logic = code(read('src/utils/equityValuation.js'));
check('aucun plancher ni plafond : rien n’est borné', /Math\.(max|min)\(|clamp/.test(logic + code(card)), false);
check('aucun `|| 0` ni `?? 0`', /\|\|\s*0\b|\?\?\s*0\b/.test(logic + code(card)), false);
check('aucune arithmétique de modèle à l’écran (rien de recalculé)', /\/\s*\(?\s*(r|ke|price)\b|\*\s*price/.test(logic + code(card)), false);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const FILES = {
  'equityValuationLabels.js': read('src/components/valuation/equityValuationLabels.js'),
  'equityValuation.js': read('src/utils/equityValuation.js'),
  'EquityValuationBlock.jsx': card,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('surévalué').test('titre surévalué ici'), true);
check('témoin négatif (frontière de mot)', wordRe('cher').test('chercher, recherche'), false);
for (const [name, src] of Object.entries(FILES)) {
  check(`${name} : aucun mot de jugement`, FORBIDDEN_VALUATION_WORDS.filter((w) => wordRe(w).test(src)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(src), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code(src)), false);
}
const served = CASES.filter((k) => FX[k].data).map((k) => [FX[k].data.notice, ...(FX[k].data.limits ?? [])].join(' ')).join(' ');
check('les textes SERVIS non plus', FORBIDDEN_VALUATION_WORDS.filter((w) => wordRe(w).test(served)), []);
check('« objectif » absent : un modèle n’est pas un prix à atteindre', /objectif/i.test(Object.values(FILES).join(' ')), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:equity-valuation déclaré dans package.json', pkg.scripts['check:equity-valuation'], 'node scripts/check-equity-valuation.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
