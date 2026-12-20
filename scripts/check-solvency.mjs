/**
 * Vérification du bloc « Solidité financière — comptes publiés » de l'onglet
 * Valorisation (R3-2), sur `/quality?years=1` (bloc `solvency`, back #259).
 *
 * Entrée : `scripts/fixtures/quality_solvency_2026_11_16.json`, sorti de la
 * VRAIE route `get_quality_scores` du back avec le VRAI `YFinanceService`
 * (réseau réel le 2026-11-16), produit par `gen_quality_solvency_2026_11_16.py`.
 * Huit cotations hors US (le poste n'a pas de contact SEC déclaré) couvrent
 * les quatre statuts servis : `computed`, `missing_inputs`, `undefined`,
 * `not_applicable`, plus le 404 d'un symbole inconnu. Le chemin SEC est
 * recoupé sur la production lue au MCP le même jour (EOG 2025 : couverture
 * 27,17, dette nette / EBITDA 0,419) ; ce corps n'est pas figé ici.
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue,
 * payload d'avant #259) sont DÉRIVÉS d'un corps réel par une seule
 * modification nommée.
 *
 *     node scripts/check-solvency.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { qualityView } from '../src/utils/quality.js';
import { solvencyView } from '../src/utils/solvency.js';
import { QUALITY_REASONS } from '../src/components/quality/labels.js';
import {
  CURRENT_DEBT_NOT_REPORTED_TEXT,
  FORBIDDEN_SOLVENCY_WORDS,
  NEGATIVE_COVERAGE_NOTE,
  NET_CASH_NOTE,
  SOLVENCY_YEARS,
} from '../src/components/valuation/solvencyLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'quality_solvency_2026_11_16.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// Le hook passe la réponse de `fetchTickerData` à `qualityView` : on rejoue
// exactement ce chemin. Un 404 `out_of_coverage` y arrive en `{unavailable}`.
const view = (body) => solvencyView(qualityView(body));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);
const byKey = (v, k) => (k === 'roic' ? v.roic : v.rows.find((r) => r.key === k));
const sol = (sym) => FX[sym].data.years[0].solvency;

// =============================================================================
section('La fixture est celle qu’on croit');

check('huit cotations et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 8);
check('chemin yfinance, servi par la vraie route', FX['AIXA.DE'].source, 'yfinance');
check('un exercice servi (years=1)', FX['AIXA.DE'].data.years.length, 1);
check('bloc solvency présent (back #259)', typeof sol('AIXA.DE'), 'object');
check('symbole inconnu : 404 nu de la route', [FX['ZZZQEXEMPLE.DE']._http_status, FX['ZZZQEXEMPLE.DE'].detail], [404, 'Ticker ZZZQEXEMPLE.DE introuvable']);
check('le hook demande un seul exercice', SOLVENCY_YEARS, 1);

// =============================================================================
section('Calculé — AIXA.DE 2025, trésorerie nette');

const a = view(FX['AIXA.DE']);
check('contenu', a.state, 'content');
check('exercice et clôture', [a.fiscalYear, a.periodEndText], [2025, '31/12/2025']);
check('devise des comptes', a.currency, 'EUR');
check('trois ratios dans l’ordre fixé, puis le ROIC', [...a.rows, a.roic].map((r) => r.key), [
  'interest_coverage',
  'net_debt_to_ebitda',
  'gross_debt_to_ebitda',
  'roic',
]);
check('couverture = valeur SERVIE au bit près', byKey(a, 'interest_coverage').value, sol('AIXA.DE').interest_coverage.value);
check('couverture en multiple', byKey(a, 'interest_coverage').text, '133,51×');
check('dette nette / EBITDA négative : servie, pas masquée', byKey(a, 'net_debt_to_ebitda').shown, true);
check('… et sa phrase de trésorerie nette', byKey(a, 'net_debt_to_ebitda').note, NET_CASH_NOTE);
check('dette brute / EBITDA', byKey(a, 'gross_debt_to_ebitda').text, '0,02×');
check('aucune note sur un ratio positif', byKey(a, 'gross_debt_to_ebitda').note, null);
check('formule lue dans `definitions`, moins ASCII', byKey(a, 'net_debt_to_ebitda').formula,
  FX['AIXA.DE'].data.definitions.net_debt_to_ebitda.formula.replace(/−/g, '-'));
check('aucun U+2212 dans une formule (police mono)', [...a.rows, a.roic].some((r) => (r.formula ?? '').includes('−')), false);
check('ROIC absent : statut, jamais un tiret nu', [a.roic.shown, a.roic.text, a.roic.status], [false, '—', 'missing_inputs']);
check('… sa raison servie, traduite', a.roic.absenceText, QUALITY_REASONS.current_debt_not_reported);
check('dette courante non publiée : comptée zéro ET nommée', [a.debt.reason, a.debt.text], ['current_debt_not_reported', CURRENT_DEBT_NOT_REPORTED_TEXT]);
check('montants servis, jamais recalculés', a.amounts.map((x) => x.value), [
  sol('AIXA.DE').ebitda,
  sol('AIXA.DE').gross_debt,
  sol('AIXA.DE').net_debt,
]);
check('pas « sans objet »', a.notApplicable, false);

// =============================================================================
section('Calculé — NOVO-B.CO, RIO.L, 6525.T');

const n = view(FX['NOVO-B.CO']);
check('Novo : quatre mesures calculées', [...n.rows, n.roic].map((r) => r.status), ['computed', 'computed', 'computed', 'computed']);
check('Novo : textes', [...n.rows, n.roic].map((r) => r.text), ['30,34×', '0,67×', '0,86×', '34,55 %']);
check('Novo : total de la dette courante publié', n.debt.text, 'total de la dette courante, tel que publié');
check('Novo : montants en DKK', n.currency, 'DKK');
const r = view(FX['RIO.L']);
check('RIO.L : devise des COMPTES (USD), pas la cotation en pence', r.currency, 'USD');
check('RIO.L : ROIC', r.roic.text, '14,07 %');
const j = view(FX['6525.T']);
check('6525.T : exercice clos en mars', [j.fiscalYear, j.periodEndText], [2026, '31/03/2026']);
check('6525.T : dette nette négative → phrase', byKey(j, 'net_debt_to_ebitda').note, NET_CASH_NOTE);

// =============================================================================
section('Non défini — ITM.L, EBITDA négatif');

const i = view(FX['ITM.L']);
const ind = byKey(i, 'net_debt_to_ebitda');
check('dette / EBITDA : `undefined`, valeur jamais montrée', [ind.status, ind.shown, ind.text], ['undefined', false, '—']);
check('… raison traduite', ind.absenceText, QUALITY_REASONS.non_positive_ebitda);
check('… code gardé', ind.reasonCode, 'non_positive_ebitda');
check('les deux ratios d’endettement', byKey(i, 'gross_debt_to_ebitda').absenceText, QUALITY_REASONS.non_positive_ebitda);
const icov = byKey(i, 'interest_coverage');
check('couverture négative : une mesure, affichée', [icov.shown, icov.value < 0], [true, true]);
check('… avec sa phrase', icov.note, NEGATIVE_COVERAGE_NOTE);
check('EBITDA négatif affiché tel que servi', i.amounts[0].value, sol('ITM.L').ebitda);

// =============================================================================
section('Poste manquant — NEL.OL, dette LT non servie');

const ne = view(FX['NEL.OL']);
const nn = byKey(ne, 'net_debt_to_ebitda');
check('`missing_inputs`, jamais zéro', [nn.status, nn.shown, nn.value], ['missing_inputs', false, null]);
check('… le poste est nommé', nn.absenceText, 'Poste manquant : dette long terme (2025).');
check('dette brute absente : tiret, pas 0', ne.amounts[1].text, '—');
check('la couverture reste calculée à côté', byKey(ne, 'interest_coverage').shown, true);

// =============================================================================
section('Sans objet — 8306.T, bilan non classé');

const m = view(FX['8306.T']);
check('les trois ratios `not_applicable`', m.rows.map((x) => x.status), ['not_applicable', 'not_applicable', 'not_applicable']);
check('le bloc le dit une fois, phrase servie traduite', [m.notApplicable, m.notApplicableText], [true, QUALITY_REASONS.not_applicable_to_unclassified_balance_sheet]);
check('ROIC sans objet aussi', m.roic.status, 'not_applicable');
check('aucune valeur', [...m.rows, m.roic].every((x) => x.text === '—'), true);

// =============================================================================
section('États et dérivés');

check('rien → null (chargement)', view(null), null);
const refusal = solvencyView(qualityView({ unavailable: true, detail: 'raison du serveur', symbol: 'X' }));
check('refus servi : rendu tel quel, avant l’erreur', [refusal.state, refusal.detail], ['unavailable', 'raison du serveur']);
const empty = clone(FX['AIXA.DE']);
empty.data.years = [];
check('200 sans exercice → empty', view(empty).state, 'empty');
const old = clone(FX['AIXA.DE']);
delete old.data.years[0].solvency;
const ov = view(old);
check('payload d’avant #259 : bloc absent nommé', ov.solvencyServed, false);
check('… trois ratios en tirets, ROIC intact', [ov.rows.map((x) => x.text), ov.roic.status], [['—', '—', '—'], 'missing_inputs']);
const unk = clone(FX['ITM.L']);
unk.data.years[0].solvency.net_debt_to_ebitda.reason = 'raison_future';
const uk = byKey(view(unk), 'net_debt_to_ebitda');
check('raison inconnue : aucune phrase inventée, le statut reste', [uk.absenceText, uk.statusText, uk.reasonCode], [null, 'non défini', 'raison_future']);
const zero = clone(FX['NOVO-B.CO']);
zero.data.years[0].solvency.net_debt_to_ebitda.value = 0;
check('un zéro mesuré reste un zéro', byKey(view(zero), 'net_debt_to_ebitda').text, '0,00×');

// =============================================================================
section('L’onglet : trois cases mortes retirées, le bloc branché');

const tab = read('src/pages/ticker-tabs/ValuationTab.jsx');
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const tabCode = code(tab);
check('plus de lecture de `ratios.roic`', /ratios\.roic\b/.test(tabCode), false);
check('plus de `ratios.debtEbitda`', /ratios\.debtEbitda/.test(tabCode), false);
check('plus de `ratios.interestCoverage`', /ratios\.interestCoverage/.test(tabCode), false);
check('le bloc est monté', tabCode.includes('<SolvencyBlock query={solvencyQuery} />'), true);
check('hook appelé AVANT le retour anticipé du chargement', tab.indexOf('useTickerQuality(upperSymbol') < tab.indexOf('if (ratiosLoading)'), true);
check('hors de la branche des ratios', tabCode.indexOf('<SolvencyBlock') > tabCode.indexOf('title="Dividendes"'), true);
const block = read('src/components/valuation/SolvencyBlock.jsx');
check('le refus passe AVANT l’erreur', block.indexOf("'unavailable'") < block.indexOf('isError ||'), true);
check('le chargement passe en premier', block.indexOf('isLoading') < block.indexOf("'unavailable'"), true);
check('le bloc ne lit `value` nulle part', /\.value\b/.test(code(block)), false);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const labelsSrc = read('src/components/valuation/solvencyLabels.js').replace(/export const FORBIDDEN_SOLVENCY_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'solvencyLabels.js': labelsSrc,
  'solvency.js': read('src/utils/solvency.js'),
  'SolvencyBlock.jsx': block,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('élevé').test('un niveau élevé ici'), true);
check('témoin négatif (frontière de mot)', wordRe('sain').test('Solidité, saine-ment, sainfoin'), false);
check('la liste contient des mots accentués', FORBIDDEN_SOLVENCY_WORDS.some((w) => /[éèà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const c = code(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_SOLVENCY_WORDS.filter((w) => wordRe(w).test(c)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(c), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(c), false);
}
const newReasons = [QUALITY_REASONS.non_positive_ebitda, QUALITY_REASONS.non_positive_interest_expense].join(' ');
check('les deux raisons ajoutées : aucun mot de jugement', FORBIDDEN_SOLVENCY_WORDS.filter((w) => wordRe(w).test(newReasons)), []);
const ARITH = /(ebitda|debt|value)\s*[-+*/]\s*[\w(]/i;
check('témoin : le motif d’arithmétique attrape « gross_debt - cash »', ARITH.test('sol.gross_debt - cash'), true);
check('aucune arithmétique sur un montant servi', /(ebitda|debt|value)\s*[-+*/]\s*[\w(]/i.test(code(FILES['solvency.js'])), false);
check('aucun tri', /\.sort\(/.test(code(FILES['solvency.js'])), false);
check('aucune borne imposée', /Math\.min|Math\.max|clamp/.test(FILES['solvency.js']), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:solvency déclaré dans package.json', pkg.scripts['check:solvency'], 'node scripts/check-solvency.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
