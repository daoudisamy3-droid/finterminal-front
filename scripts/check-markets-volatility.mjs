/**
 * Futures VIX, indices Cboe, SKEW (R23-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/markets_volatility_2026_11_27.json`, forme `v2` (back
 * `#624`), produite par la vraie route `GET /api/v1/markets/volatility` et son
 * vrai `CboeClient`, fichiers Cboe lus en direct le 2026-11-27 vers 18:55 UTC
 * (`gen_markets_volatility_2026_11_27.py`). Rien n'est écrit à la main. Les
 * indices y sont des clôtures au 25/11 (le 26 est férié) quand la courbe est
 * réglée au 27/11 : deux dates réellement différentes.
 *
 *     node scripts/check-markets-volatility.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  signedNumber,
  volatilityView,
  VOLATILITY_INDEX_LABELS,
} from '../src/utils/marketsVolatility.js';
import { formatNumber } from '../src/utils/format.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'markets_volatility_2026_11_27.json'), 'utf-8')
);
const FILES = [
  'src/utils/marketsVolatility.js',
  'src/components/markets/volatility/VolatilityTab.jsx',
  'src/hooks/useMarketsVolatility.js',
];
const SRC = FILES.map((p) => readFileSync(join(HERE, '..', p), 'utf-8'));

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
const view = (k) => volatilityView(FX[k], ok);
const nominal = view('NOMINAL');
const bySym = Object.fromEntries(nominal.indices.map((i) => [i.symbol, i]));

console.log('Nominal');
check('état ready', nominal.state, 'ready');
check('courbe ok', nominal.curve.status, 'ok');
check('séance de la courbe 27/11/2026', nominal.curve.sessionDay, '27/11/2026');
check('neuf mensuelles', nominal.curve.contracts.length, 9);
check('premier contrat VX/Z6, échéance 16/12/2026, 19 jours',
  [nominal.curve.contracts[0].symbol, nominal.curve.contracts[0].expiryDisplay, nominal.curve.contracts[0].daysToExpiry],
  ['VX/Z6', '16/12/2026', 19]);
check('règlement du premier contrat lu tel que servi', nominal.curve.contracts[0].settlement, 22.8402);
check('règlements dans l’ordre servi',
  nominal.curve.contracts.map((c) => c.settlement), FX.NOMINAL.data.curve.contracts.map((c) => c.settlement));
check('règlement publié : ni attente ni inconnu', nominal.curve.pending, 'no');
check('cinq hebdomadaires écartées, raison servie',
  [nominal.curve.weeklyExcluded, nominal.curve.weeklyReason], [5, 'weekly_contracts_copy_a_monthly_price']);
check('sept indices', nominal.indices.length, 7);
check('VIX 28,29', bySym.VIX.value, 28.29);
check('SKEW 142,06', bySym.SKEW.value, 142.06);
check('VIX : variation +1,93, 7,32 %', [bySym.VIX.change, bySym.VIX.changePct], [1.93, 7.32]);
check('VIX : clôture précédente 26,36', bySym.VIX.prevClose, 26.36);
check('variation signée : « +3,61 » et « -0,81 »',
  [signedNumber(3.61, 2, formatNumber), signedNumber(-0.81, 2, formatNumber)], ['+3,61', '-0,81']);
check('un an de SKEW : 251 points', nominal.skew.points.length, 251);
check('SKEW : dernière date 25/11/2026', nominal.skew.lastDay, '25/11/2026');
check('SKEW : première date 26/11/2025', nominal.skew.firstDay, '26/11/2025');

console.log('\nDes clôtures datées, jamais une cotation');
check('séance servie et séance précédente de chaque indice',
  nominal.indices.map((i) => [i.sessionDay, i.prevSessionDay]),
  Array(7).fill(['25/11/2026', '24/11/2026']));
check('la séance des indices n’est pas celle de la courbe', bySym.VIX.sessionDay === nominal.curve.sessionDay, false);
check('aucune heure dans la vue', nominal.indices.some((i) => 'utcTime' in i || 'newYorkTime' in i), false);
check('aucune « cotation différée » dans les fichiers de l’onglet ni la page',
  [...SRC, readFileSync(join(HERE, '..', 'src/pages/MarketsPage.jsx'), 'utf-8')]
    .filter((s) => /cotations?\s+(sont\s+)?différées?|last_trade_time/i.test(s)).length, 0);
check('l’écran écrit la date de chaque clôture',
  [/i\.sessionDay/.test(SRC[1]), /i\.prevSessionDay/.test(SRC[1])], [true, true]);
const noRows = volatilityView(
  { source: 'cboe', data: { ...FX.NOMINAL.data, indices: [{ ...FX.TOUT_MUET.data.indices[0], unavailable_reason: 'no_rows' }] } },
  ok
);
check('no_rows (DÉRIVÉ) a sa phrase', noRows.indices[0].reason, 'aucune clôture de séance dans le fichier');

console.log('\nRèglement pas encore publié (DÉRIVÉ)');
const wait = view('EN_ATTENTE');
check('settlement_pending → attente', wait.curve.pending, 'yes');
check('séance servie = précédente (25/11), séance visée 27/11',
  [wait.curve.sessionDay, wait.curve.requestedDay], ['25/11/2026', '27/11/2026']);
check('les neuf contrats restent servis', wait.curve.contracts.length, 9);
check('premier contrat : 21 jours depuis la séance servie', wait.curve.contracts[0].daysToExpiry, 21);

console.log('\nPannes bloc par bloc : une panne ne retire pas les autres');
const cm = view('COURBE_MUETTE');
check('courbe muette : état ready (les autres blocs servent)', cm.state, 'ready');
check('courbe muette : status unavailable avec sa raison',
  [cm.curve.status, cm.curve.reason], ['unavailable', 'la source Cboe n’a pas répondu']);
check('courbe muette : indices et SKEW intacts',
  [cm.indices.filter((i) => i.status === 'ok').length, cm.skew.status], [7, 'ok']);
check('courbe muette : aucun contrat inventé', cm.curve.contracts, undefined);
const vm = view('VVIX_MUET');
const vv = Object.fromEntries(vm.indices.map((i) => [i.symbol, i]));
check('VVIX muet : unavailable, valeur et séance null (jamais 0)',
  [vv.VVIX.status, vv.VVIX.value, vv.VVIX.change, vv.VVIX.sessionDay], ['unavailable', null, null, null]);
check('VVIX muet : les six autres indices servent', vm.indices.filter((i) => i.status === 'ok').length, 6);
check('VVIX muet : courbe et SKEW intacts', [vm.curve.status, vm.skew.status], ['ok', 'ok']);
const sm = view('SKEW_MUET');
check('SKEW muet : unavailable, aucun point', [sm.skew.status, sm.skew.points], ['unavailable', undefined]);
check('SKEW muet : le même fichier porte l’indice, les six autres et la courbe restent',
  [sm.curve.status, sm.indices.filter((i) => i.status === 'ok').length], ['ok', 6]);

console.log('\nTout muet, client absent, requête');
const tm = view('TOUT_MUET');
check('tout muet : état none (source: none)', tm.state, 'none');
check('tout muet : la raison est dite', typeof tm.reason, 'string');
const nc = view('SANS_CLIENT');
check('client absent : data null → none', nc.state, 'none');
check('chargement → pending', volatilityView(undefined, { isLoading: true }).state, 'pending');
check('requête en erreur → failed', volatilityView(undefined, { isError: true }).state, 'failed');
check('corps absent → failed', volatilityView(undefined, ok).state, 'failed');

console.log('\nZéro est une mesure, null une absence');
const zero = volatilityView(
  { source: 'cboe', data: { ...FX.NOMINAL.data, indices: [{ ...FX.NOMINAL.data.indices[0], change: 0, change_pct: 0 }] } },
  ok
);
check('variation 0 reste 0', [zero.indices[0].change, zero.indices[0].changePct], [0, 0]);
check('variation 0 affichée « 0,00 », sans signe', signedNumber(0, 2, formatNumber), '0,00');
check('null affiché « — »', signedNumber(null, 2, formatNumber), '—');

console.log('\nLibellés');
check('sept libellés d’indices', Object.keys(VOLATILITY_INDEX_LABELS).length, 7);
check('chaque indice servi a son libellé', nominal.indices.every((i) => i.label !== null), true);

console.log('\nAucun verdict, aucune couleur directionnelle');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripComments).join('\n');
const JUDGMENT = ['contango', 'backwardation', 'signal', 'haussier', 'baissier', 'bullish', 'bearish', 'alerte', 'danger', 'panique', 'peur', 'acheter', 'vendre'];
check('aucun mot de jugement dans ce qui atteint l’écran',
  JUDGMENT.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(code)), []);
check('aucune couleur sémantique positive/négative, aucun badge de tendance',
  /semantic-(positive|negative)|TrendBadge|TrendingUp|TrendingDown/.test(code), false);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
