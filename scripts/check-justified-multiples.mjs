/**
 * Vérification du bloc « Multiples justifiés » de Valorisation › Pairs
 * (R38-2), sur le bloc `justified_multiples` de `/ticker/{s}/equity-valuation`
 * (back #348).
 *
 * Entrée : `scripts/fixtures/equity_valuation_2026_11_23.json`, la fixture de
 * R36-2, sortie de la VRAIE route du back (application montée, vrais
 * `EDGARService` et `YFinanceService`, lecteur FRED remplacé par l'export
 * public de la même série) — `gen_equity_valuation_2026_11_23.py`. Elle porte
 * déjà le bloc, forme v2 : aucune fixture neuve. EOG y est recoupé au corps de
 * PRODUCTION lu au MCP le 2026-11-23 à 17:48 UTC (section 1) : les grilles, la
 * rentabilité prévue et la croissance durable sont identiques ; le multiple
 * observé et la croissance implicite suivent le cours (148,60 $ dans la
 * fixture, 146,17 $ en production).
 *
 * Aucun payload n'est écrit à la main : les cas absents (colonne nulle, raison
 * inconnue, BPA prévu ≤ 0, serveur d'avant #348, bloc illisible) sont DÉRIVÉS
 * d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-justified-multiples.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { equityValuationView } from '../src/utils/equityValuation.js';
import { justifiedView, reasonOf, gridView } from '../src/utils/justifiedMultiples.js';
import { JUSTIFIED_REASONS } from '../src/components/valuation/justifiedMultiplesLabels.js';
import { EQUITY_REASONS } from '../src/components/valuation/equityValuationLabels.js';
import { FORBIDDEN_VALUATION_WORDS, VALUATION_REASONS } from '../src/components/valuation/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'equity_valuation_2026_11_23.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const fetched = (body) =>
  body._http_status === 404 && body.error === 'out_of_coverage'
    ? { unavailable: true, detail: body.detail ?? null, symbol: body.symbol ?? null }
    : body;
const jv = (body) => justifiedView(equityValuationView(fetched(body)).justifiedRaw);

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
section('1. La fixture est celle qu’on croit, recoupée à la production');

const CASES = ['KO', 'JPM', 'EOG', 'KO_REGULAR', 'EOG_DIX_ANS', 'MPWR', 'ARDX', 'RIO', 'AIXA.DE'];
check('neuf cas', Object.keys(FX).filter((k) => !k.startsWith('_')), CASES);
check('huit corps v2 portent le bloc', CASES.filter((k) => FX[k].data?.justified_multiples).length, 8);
// EOG lu au MCP en PRODUCTION le 2026-11-23 à 17:48 UTC, champs recopiés.
const J = FX.EOG.data.justified_multiples;
check('EOG = production : grille du P/B', J.price_to_book.grid, { '0.00': 4.5245, '0.01': 5.0571, '0.02': 5.7793, '0.03': 6.8143 });
check('EOG = production : grille du P/E en avant', J.forward_pe.grid, { '0.01': 3.3065, '0.02': 3.9336, '0.03': 4.8324 });
check('EOG = production : rentabilité prévue, distribution, sensibilités', [J.price_to_book.roe_next, J.forward_pe.payout_forward, J.price_to_book.swing, J.forward_pe.swing], [0.344666, 0.2166, 0.304, 0.3879]);
check('EOG = production : croissance durable au-dessus de r', [J.sustainable_growth.value, J.sustainable_growth.above_cost_of_equity], [0.269994, true]);
check('EOG fixture : P/B observé et g_PB au cours de 148,60 $ (production 2,6752 et −0,084096 à 146,17 $)', [FX.EOG.data.price, J.price_to_book.observed, J.implied_growth.price_to_book.value], [148.6, 2.7197, -0.079951]);

// =============================================================================
section('2. Les croissances implicites d’abord');

const e = jv(FX.EOG);
check('EOG : contenu', e.state, 'content');
check('ordre des clés servi : croissances implicites avant les grilles',
  Object.keys(J).indexOf('implied_growth') < Object.keys(J).indexOf('price_to_book') && Object.keys(J).indexOf('price_to_book') < Object.keys(J).indexOf('forward_pe'), true);
check('EOG : g_PB NÉGATIVE servie avec son signe', e.implied.priceToBook.value, -0.079951);
check('EOG : g du P/E en avant = Gordon inversé servi', [e.implied.forwardPe.value, e.implied.forwardPe.sameAs, FX.EOG.data.ddm.reverse_gordon.value], [0.047419, 'ddm.reverse_gordon', 0.047419]);
check('aucune croissance par défaut (null servi)', e.growthByDefault, null);

// =============================================================================
section('3. Les grilles : entières, ou aucune colonne');

check('EOG : P/B à 0, 1, 2, 3 % dans l’ordre servi', e.priceToBook.grid.cells.map((c) => [c.rate, c.value]), [[0, 4.5245], [0.01, 5.0571], [0.02, 5.7793], [0.03, 6.8143]]);
check('EOG : P/E à 1, 2, 3 %', e.forwardPe.grid.cells.map((c) => [c.rate, c.value]), [[0.01, 3.3065], [0.02, 3.9336], [0.03, 4.8324]]);
check('EOG : multiple observé sur la base du modèle', [e.priceToBook.observed, e.priceToBook.observedBasis, e.forwardPe.observed, e.forwardPe.observedBasis], [2.7197, 'price / B0', 7.8907, 'price / EPS1']);
const holed = clone(FX.EOG);
holed.data.justified_multiples.forward_pe.grid['0.03'] = null;
check('une colonne nulle (g ≥ r) → aucune colonne', [jv(holed).forwardPe.grid.complete, jv(holed).forwardPe.grid.cells], [false, []]);
check('grille absente → incomplète', gridView(null), { cells: [], complete: false });
const k = jv(FX.KO);
check('KO : P/E du modèle sous l’observé, chiffres servis tels quels', [k.forwardPe.observed, k.forwardPe.grid.cells.map((c) => c.value)], [28.9559, [10.7401, 13.0619, 16.5756]]);
check('KO et KO_REGULAR : la base de D₀ change la grille du P/E, pas celle du P/B',
  [JSON.stringify(jv(FX.KO).priceToBook.grid) === JSON.stringify(jv(FX.KO_REGULAR).priceToBook.grid),
    JSON.stringify(jv(FX.KO).forwardPe.grid) === JSON.stringify(jv(FX.KO_REGULAR).forwardPe.grid)], [true, false]);

// =============================================================================
section('4. Signes, refus, raisons');

const a = jv(FX.ARDX);
check('ARDX : rentabilité prévue négative → P/B du modèle négatif, servi tel quel', [a.priceToBook.roeNext, a.priceToBook.grid.cells[0].value], [-0.289023, -3.0982]);
check('ARDX : P/E en avant refusé avec la raison du DDM', [a.forwardPe.computed, a.forwardPe.status.code, a.forwardPe.reason.text], [false, 'undefined', EQUITY_REASONS.no_dividend_rows]);
check('ARDX : croissance durable null avec sa raison, jamais 0', [a.sustainable.value, a.sustainable.reason.code, a.sustainable.aboveCostOfEquity], [null, 'no_dividend_rows', null]);
check('ARDX : g du P/E null (pas de Gordon inversé)', a.implied.forwardPe.value, null);
const r = jv(FX.RIO);
check('RIO : bloc refusé, raison 20-F partagée', [r.state, r.status.code, r.reason.text], ['refused', 'undefined', VALUATION_REASONS.foreign_private_issuer_adr_ratio_unknown]);
const x = equityValuationView(fetched(FX['AIXA.DE']));
check('AIXA.DE : refus de couverture, phrase du serveur', [x.state, x.refusal.detail], ['refused', FX['AIXA.DE'].detail]);
const neg = clone(FX.EOG);
Object.assign(neg.data.justified_multiples.forward_pe, { status: 'undefined', reason: 'eps_next_not_positive', grid: null, observed: null });
check('BPA prévu ≤ 0 (dérivé) : raison du bloc', [jv(neg).forwardPe.computed, jv(neg).forwardPe.reason.text], [false, JUSTIFIED_REASONS.eps_next_not_positive]);
const atBook = clone(FX.EOG);
Object.assign(atBook.data.justified_multiples.implied_growth.price_to_book, { value: null, status: 'undefined', reason: 'price_equals_book' });
check('cours = B₀ (dérivé) : g_PB null avec sa raison', [jv(atBook).implied.priceToBook.value, jv(atBook).implied.priceToBook.reason.text], [null, JUSTIFIED_REASONS.price_equals_book]);
check('raison inconnue : code gardé, aucune phrase', reasonOf('raison_future'), { code: 'raison_future', text: null });
const old = clone(FX.EOG);
delete old.data.justified_multiples;
check('serveur d’avant #348 : non servi, rien reconstruit', jv(old).state, 'not_served');
const bad = clone(FX.EOG);
bad.data.justified_multiples = 'illisible';
check('bloc illisible', jv(bad).state, 'malformed');
check('croissance durable : tri-état, `false` dit sous r', (() => { const c = clone(FX.EOG); c.data.justified_multiples.sustainable_growth.above_cost_of_equity = false; return jv(c).sustainable.aboveCostOfEquity; })(), false);

// =============================================================================
section('5. L’onglet : vue Pairs, même clé de requête que la vue Intrinsèque');

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const tab = code(read('src/pages/ticker-tabs/ValuationTab.jsx'));
const peers = tab.slice(tab.indexOf('function PeersView'), tab.indexOf('function ShareholderReturnsView'));
check('montée au défilement dans la vue Pairs, après les pairs', peers.indexOf('valuation-relative') < peers.indexOf('<LazySection id="valuation-justified-multiples">') && peers.indexOf('valuation-justified-multiples') > 0, true);
check('hook aux paramètres par défaut (même clé que Intrinsèque)', tab.includes('useTickerEquityValuation(symbol, {}, visible)'), true);
const hook = read('src/hooks/useTickerEquityValuation.js');
check('défauts du hook : ttm et 5 ans', hook.includes("d0Basis = 'ttm', stageOneYears = 5"), true);
const card = read('src/components/valuation/JustifiedMultiplesBlock.jsx');
check('chargement, puis refus, puis erreur', card.indexOf('isLoading') < card.indexOf("'refused'") && card.indexOf("'refused'") < card.indexOf('isError ||'), true);
const body = code(card);
check('croissances implicites avant la grille du P/B, P/B avant P/E, P/E avant la croissance durable',
  body.indexOf('Croissance que le multiple observé suppose') < body.indexOf('P/B justifié —') && body.indexOf('P/B justifié —') < body.indexOf('P/E justifié en avant —') && body.indexOf('P/E justifié en avant —') < body.indexOf('Croissance durable —'), true);
const logic = code(read('src/utils/justifiedMultiples.js'));
check('aucun plancher ni plafond', /Math\.(max|min)\(|clamp/.test(logic + body), false);
check('aucun `|| 0` ni `?? 0`', /\|\|\s*0\b|\?\?\s*0\b/.test(logic + body), false);
check('aucune arithmétique de modèle (rien de recalculé)', /\/\s*\(?\s*(r|b0|eps|price)\b|\*\s*(price|roe)|roe\w*\s*-|price\s*\//i.test(logic + body), false);

// =============================================================================
section('6. Aucun verdict, aucune couleur directionnelle');

const FILES = {
  'justifiedMultiplesLabels.js': read('src/components/valuation/justifiedMultiplesLabels.js'),
  'justifiedMultiples.js': read('src/utils/justifiedMultiples.js'),
  'JustifiedMultiplesBlock.jsx': card,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('surévalué').test('titre surévalué ici'), true);
check('témoin négatif (frontière de mot)', wordRe('cher').test('chercher, recherche'), false);
check('la liste contient des mots accentués', FORBIDDEN_VALUATION_WORDS.some((w) => /[éèêàù]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  check(`${name} : aucun mot de jugement`, FORBIDDEN_VALUATION_WORDS.filter((w) => wordRe(w).test(src)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(src), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code(src)), false);
}
check('« objectif » absent : un multiple de modèle n’est pas un prix à atteindre', /objectif/i.test(Object.values(FILES).join(' ')), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:justified-multiples déclaré dans package.json', pkg.scripts['check:justified-multiples'], 'node scripts/check-justified-multiples.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
