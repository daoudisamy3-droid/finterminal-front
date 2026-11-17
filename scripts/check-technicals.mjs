/**
 * Indicateurs techniques (R32-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/technicals_2026_11_17.json`, produite par la vraie route
 * `GET /api/v1/ticker/{s}/technicals?series=true&sessions=504` du back
 * (`#334`), application entière montée dans le processus avec le vrai
 * `YFinanceService` (`gen_technicals_2026_11_17.py`). Rien n'est écrit à la
 * main. Les dernières valeurs de RIO et TTAN ont été relues au MCP de
 * production le 2026-11-17 : identiques, épinglées ci-dessous.
 *
 *     node scripts/check-technicals.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  INDICATOR_KEYS,
  TECHNICALS_SESSIONS,
  basisNotes,
  chartNotes,
  closeBasisText,
  coverageSentence,
  isoDateText,
  reasonText,
  seriesFirstDate,
  seriesLine,
  statsRows,
  technicalsView,
} from '../src/utils/technicals.js';
import {
  INDICATOR_LABELS,
  SERVED_BY_BACK,
  TECHNICALS_ERROR,
  TECHNICALS_MALFORMED,
} from '../src/components/prices/technicalsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'technicals_2026_11_17.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const CHART = read('src/components/prices/PricesChart.jsx');
const STATS = read('src/components/prices/TechnicalStats.jsx');
const HOOK = read('src/hooks/useTickerTechnicals.js');
const API = read('src/lib/api.js');
const LABELS = read('src/components/prices/technicalsLabels.js');
const UTIL = read('src/utils/technicals.js');

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const ok = { isLoading: false, isError: false };
const view = (k) => technicalsView(FX[k].body, ok);
const clone = (o) => JSON.parse(JSON.stringify(o));

console.log('Fixture : la vraie route, et la production relue au MCP');
check('provenance nommée', typeof FX._provenance === 'string' && FX._provenance.includes('#334'), true);
for (const k of ['RIO', 'TTAN', 'AIXA.DE', 'RIO.L', 'WLTH']) {
  check(`${k} : 200, source yfinance, shape_version 1`,
    [FX[k].http_status, FX[k].body.source, FX[k].body.data.shape_version], [200, 'yfinance', 1]);
}
check('symbole inconnu : 404 NU (pas d’out_of_coverage)', [FX.INCONNU.http_status, FX.INCONNU.body.error ?? null],
  [404, null]);
// Relu au MCP de production le 2026-11-17 (`ticker_technicals("RIO")`).
const rioProd = { sma_50: 90.8852, sma_200: 94.3608, bb_upper: 87.8126, bb_lower: 80.3024, rsi_14: 33.1511,
  macd: -2.324, macd_signal: -2.4911, macd_hist: 0.1671, atr_14: 2.1071 };
check('RIO : les neuf dernières valeurs = production', Object.fromEntries(INDICATOR_KEYS.map((k) => [k, view('RIO').latest[k].value])), rioProd);
// Relu au MCP de production (`ticker_technicals("TTAN", series=true, sessions=3)`).
const ttanProdRows = [
  ['2026-11-12', 81.33, 72.6644, 71.95, 87.6377, 76.8523, 53.4218, 2.1657, 2.735, -0.5692, 3.7692],
  ['2026-11-13', 82.61, 72.4546, 71.9579, 86.8655, 78.3875, 55.8411, 2.0514, 2.5982, -0.5468, 3.7321],
  ['2026-11-16', 82.63, 72.3488, 71.9794, 86.582, 79.108, 55.8796, 1.9401, 2.4666, -0.5265, 3.8423],
];
check('TTAN : les trois dernières lignes de série = production', FX.TTAN.body.data.series.rows.slice(-3), ttanProdRows);

console.log('Quatre états');
check('chargement', technicalsView(undefined, { isLoading: true, isError: false }).state, 'loading');
check('symbole inconnu (404 nu → erreur levée) : état erreur', technicalsView(undefined, { isLoading: false, isError: true }).state, 'error');
check('absence nommée lue AVANT l’erreur', technicalsView({ unavailable: true, detail: 'x' }, { isLoading: false, isError: true }),
  { state: 'unavailable', detail: 'x' });
check('corps sans `latest` : illisible, jamais vide', technicalsView({ source: 'yfinance', data: {} }, ok).state, 'malformed');
check('contenu', view('RIO').state, 'ready');

console.log('Dernières valeurs : texte et raison');
const rio = statsRows(view('RIO'), 'USD');
check('six lignes, libellés de la table', rio.map((r) => r.label),
  ['sma_50', 'sma_200', 'rsi_14', 'macd', 'macd_signal', 'atr_14'].map((k) => INDICATOR_LABELS[k]));
check('RIO SMA 50 en devise de cotation', rio[0].text, '$ 90,89');
check('RIO RSI sans unité', rio[2].text, '33,15');
check('RIO MACD à quatre décimales, sans devise', rio[3].text, '-2,3240');
check('aucune raison quand la valeur est servie', rio.map((r) => r.reasonText), [null, null, null, null, null, null]);
const rioL = statsRows(view('RIO.L'), 'GBp');
check('RIO.L : pence écrits après le montant, jamais convertis',
  rioL[0].text, `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(FX['RIO.L'].body.data.latest.sma_50.value)} GBp`);

// Cas DÉRIVÉ (nommé) : aucune cotation du poste n'a moins de 200 séances le
// 2026-11-17 (KLAR 298, WLTH 232…). On met la SMA 200 de TTAN à `null` avec la
// raison que la route sert sous son seuil.
const short = clone(FX.TTAN.body);
short.data.latest.sma_200 = { value: null, unavailable_reason: 'insufficient_history' };
const shortRows = statsRows(technicalsView(short, ok), 'USD');
check('null + insufficient_history : tiret ET phrase avec le seuil servi et le compte servi',
  [shortRows[1].text, shortRows[1].reasonText], ['—', 'historique trop court : 200 séances exigées, 483 servies']);
check('raison inconnue : son code, dit comme tel', reasonText('nouvelle_raison', 'sma_50', view('RIO')), 'raison servie : nouvelle_raison');
check('null sans raison : jamais un tiret nu', (() => {
  const b = clone(FX.TTAN.body); b.data.latest.atr_14 = { value: null, unavailable_reason: null };
  return statsRows(technicalsView(b, ok), 'USD')[5].reasonText;
})(), 'valeur non servie');
check('high_low_missing : phrase nommée', reasonText('high_low_missing', 'atr_14', view('RIO')),
  'plus haut ou plus bas absent de la série : ATR non calculable');

console.log('Notes de calcul');
check('RIO : dernière séance complète 16/11, rien d’exclu', basisNotes(view('RIO')), ['dernière séance complète : 16/11/2026']);
check('AIXA.DE (Xetra ouverte au moment de la lecture) : séance en cours exclue, nommée',
  basisNotes(view('AIXA.DE')), ['dernière séance complète : 13/11/2026', 'séance du 17/11/2026 en cours : exclue du calcul']);
check('clôtures retirées comptées quand > 0', (() => {
  const b = clone(FX.RIO.body); b.data.dropped_null_close = 2; return basisNotes(technicalsView(b, ok))[1];
})(), '2 séances sans clôture retirées du calcul');
check('base rendement total dite', closeBasisText(view('RIO')).includes('rendement total'), true);
check('base inconnue : son code', (() => {
  const b = clone(FX.RIO.body); b.data.close_basis = 'autre'; return closeBasisText(technicalsView(b, ok));
})(), 'base de calcul servie : autre');
check('date tranchée dans la chaîne', isoDateText('2026-11-13'), '13/11/2026');

console.log('Séries : jointes par NOM, coupées à la fenêtre, jamais recalculées');
const rioV = view('RIO');
const rows = FX.RIO.body.data.series.rows;
check('RIO : 504 séances servies', rows.length, 504);
const last = rows[rows.length - 1];
check('dernier point SMA 50 = dernière valeur servie', seriesLine(rioV, 'sma_50').at(-1), { time: last[0], value: rioProd.sma_50 });
const shuffled = clone(FX.RIO.body);
const perm = [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10];
shuffled.data.series.columns = perm.map((i) => FX.RIO.body.data.series.columns[i]);
shuffled.data.series.rows = rows.map((r) => perm.map((i) => r[i]));
check('colonnes permutées : mêmes points (jointure par nom)', seriesLine(technicalsView(shuffled, ok), 'rsi_14'), seriesLine(rioV, 'rsi_14'));
const from = rows[rows.length - 21][0];
check('coupe à la fenêtre : 21 points depuis la 21ᵉ séance avant la fin', seriesLine(rioV, 'rsi_14', from).length, 21);
check('la coupe ne change aucune valeur', seriesLine(rioV, 'rsi_14', from).at(0).value, rows[rows.length - 21][6]);
const ttanV = view('TTAN');
const ttanNulls = FX.TTAN.body.data.series.rows.filter((r) => r[3] === null).length;
check('TTAN : 199 séances sans SMA 200 servie (483 séances, seuil 200)', ttanNulls, 199);
check('TTAN : un null n’est pas un point', seriesLine(ttanV, 'sma_200').length, 483 - 199);
check('TTAN : la SMA 200 commence là où le back la sert', seriesLine(ttanV, 'sma_200')[0].time, FX.TTAN.body.data.series.rows[199][0]);
check('colonne absente : aucune courbe inventée', seriesLine(rioV, 'sma_20'), []);

console.log('Fenêtre plus longue que les séries (5A, MAX)');
check('RIO 5A : phrase avec le compte et la première séance servis',
  coverageSentence(rioV, '2021-11-17'), `Courbes servies sur les 504 dernières séances, depuis le ${isoDateText(seriesFirstDate(rioV))} : rien n’est tracé avant.`);
check('RIO 1A : aucune phrase', coverageSentence(rioV, rows[rows.length - 252][0]), null);
check('TTAN MAX : toute l’histoire est servie, aucune phrase', coverageSentence(ttanV, FX.TTAN.body.data.series.rows[0][0]), null);
check('notes du graphique : origine, base, couverture', chartNotes(rioV, '2021-11-17').length, 3);
check('notes du graphique : première = calcul côté serveur', chartNotes(rioV, null)[0], SERVED_BY_BACK);
check('notes : chargement → aucune', chartNotes({ state: 'loading' }, null), []);
check('notes : panne → une phrase, les bougies restent', chartNotes({ state: 'error' }, null), [TECHNICALS_ERROR]);
check('notes : illisible → sa phrase', chartNotes({ state: 'malformed' }, null), [TECHNICALS_MALFORMED]);

console.log('Code : plus aucun calcul d’indicateur dans le navigateur');
for (const [name, src] of [['PricesChart', CHART], ['TechnicalStats', STATS]]) {
  check(`${name} n’importe plus technicalIndicators`, src.includes('technicalIndicators'), false);
  check(`${name} n’appelle aucun calculate*`, /calculate(SMA|RSI|MACD|BollingerBands|ATR)\(/.test(src), false);
}
check('TechnicalStats : ni vert ni rouge (aucune couleur de jugement)', /semantic-(positive|negative)/.test(STATS), false);
check('TechnicalStats : plus de moyenne lue dans /quote', /priceAvg(50|200)/.test(STATS), false);
check('Bollinger : plus de ligne médiane recalculée', CHART.includes('bbMid'), false);
check('hook : séries demandées, 504 séances, dans la clé', [HOOK.includes('series: true'), HOOK.includes('TECHNICALS_SESSIONS'), TECHNICALS_SESSIONS], [true, true, 504]);
check('famille déclarée dans api.js', API.includes("TECHNICALS: 'technicals'"), true);
const JUDGE = ['achat', 'vente', 'acheter', 'vendre', 'surachat', 'survente', 'haussier', 'baissier', 'signal d', 'recommand'];
const served = [LABELS, UTIL, STATS].join('\n').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
check('aucun mot de jugement dans ce qui atteint l’écran', JUDGE.filter((w) => new RegExp(`\\b${w}`, 'i').test(served)), []);
check('témoin du contrôle : le mot « survente » est bien attrapé', new RegExp('\\bsurvente', 'i').test('zone de survente'), true);

console.log(failures === 0 ? `TOUT PASSE — ${checks} vérifications` : `${failures} ÉCHEC(S) sur ${checks}`);
process.exit(failures === 0 ? 0 : 1);
