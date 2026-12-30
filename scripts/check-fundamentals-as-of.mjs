// Financiers › À une date (F188) — vue pure, sur les corps de la vraie route.
// `npm run check:fundamentals-as-of`
import { readFileSync } from 'node:fs';
import { asOfView, amountText, dateRefusalText, isIsoDate } from '../src/utils/fundamentalsAsOf.js';
import { refusalView } from '../src/utils/nonUsCoverage.js';
import { NAV } from '../src/navigation/manifest.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/fundamentals_as_of_2026_12_30.json'));

let total = 0;
let failed = 0;
function check(name, got, want) {
  total += 1;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failed += 1;
    console.log(`ECHEC ${name} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
  }
}
// Les espaces de milliers de Intl ne sont pas des espaces simples.
const flat = (s) => (typeof s === 'string' ? s.replace(/\s/g, ' ') : s);
const row = (v, key) => v.rows.find((r) => r.key === key);

// RIO au 15/03/2022 : le résultat 2021 connu alors, corrigé depuis.
const rio = asOfView(FX['RIO@2022-03-15'].body);
check('RIO contenu', rio.state, 'content');
check('RIO date', rio.asOf, '15/03/2022');
check('RIO dernier rapport connu', rio.lastReport, '20-F déposé le 25/02/2022');
check('RIO rapport suivant', rio.nextReport, '20-F déposé le 24/02/2023');
check('RIO normes et devise', [rio.taxonomy, rio.currency], ['IFRS', 'USD']);
check('RIO comptes', rio.counts, { points: 89, revised: 4, absent: 0 });
const ni = row(rio, 'net_income');
check('RIO résultat : libellé', ni.label, 'Résultat net');
check('RIO résultat 2021 connu alors', [ni.points[0].fiscalYear, flat(ni.points[0].value)], [2021, '21 094 M $']);
check('RIO résultat 2021 corrigé, valeur et dépôt d’aujourd’hui', flat(ni.points[0].today.text),
  'corrigé depuis : 21 115 M $ aujourd’hui (20-F du 23/02/2024)');
check('RIO résultat 2020 identique', ni.points[1].today, { kind: 'same', text: 'identique aujourd’hui' });
check('RIO impôt : 22 M $ d’écart lisibles', [flat(row(rio, 'income_tax').points[0].value),
  flat(row(rio, 'income_tax').points[0].today.text).includes('8 236 M $')], ['8 258 M $', true]);
check('RIO BPA dilué par action, décimales gardées', flat(row(rio, 'eps_diluted').points[0].value), '12,95 $ par action');
check('RIO BPA corrigé', flat(row(rio, 'eps_diluted').points[0].today.text).includes('12,963 $ par action'), true);
// Le piège relevé à la création de la ligne : l'exercice n'est pas le même partout.
check('RIO passif courant : exercice 2017, écrit', row(rio, 'liabilities_current').points.map((p) => p.fiscalYear), [2017, 2016]);
check('RIO marge brute : raison, jamais 0', [row(rio, 'gross_profit').points, row(rio, 'gross_profit').emptyReason],
  [[], 'non déposé à cette date']);
check('RIO aucun « 0 » fabriqué', rio.rows.every((r) => r.points.every((p) => p.value !== '0')), true);
check('RIO ordre : compte de résultat d’abord', rio.rows.slice(0, 4).map((r) => r.key),
  ['revenues', 'gross_profit', 'operating_income', 'net_income']);
check('RIO 37 postes, aucun perdu', rio.rows.length, 37);
check('RIO aucune clé machine en libellé', rio.rows.every((r) => r.label !== r.key), true);
check('RIO actions comptées, pas en devise', flat(row(rio, 'shares_outstanding_basic').points[0].value).endsWith(' actions'), true);
check('RIO dépôt et formulaire par ligne', [ni.points[0].filed, ni.points[0].form], ['25/02/2022', '20-F']);

// EOG au 15/03/2024 : rien de corrigé.
const eog = asOfView(FX['EOG@2024-03-15'].body);
check('EOG contenu, rien corrigé', [eog.state, eog.counts.revised], ['content', 0]);
check('EOG normes', eog.taxonomy, 'US GAAP');
check('EOG actions de fin d’exercice : 2012, écrit', row(eog, 'shares_outstanding_end').points[0].fiscalYear, 2012);
check('EOG tout identique', eog.rows.every((r) => r.points.every((p) => p.today.kind === 'same')), true);

// TTAN au 15/03/2024 : avant son premier rapport annuel.
const ttan = asOfView(FX['TTAN@2024-03-15'].body);
check('TTAN rien de connu', ttan.state, 'nothing');
check('TTAN raison servie', FX['TTAN@2024-03-15'].body.data.reason, 'not_yet_public');
check('TTAN raison en français', ttan.reason.startsWith('Aucun rapport annuel n’avait encore été déposé'), true);
check('TTAN premier rapport nommé', ttan.nextReport, '10-K déposé le 02/04/2025');

// RIO au 01/06/2018 : un seul rapport connu, un amendement.
const rio18 = asOfView(FX['RIO@2018-06-01'].body);
check('RIO 2018 un rapport, 20-F/A', [rio18.reportsKnown, rio18.lastReport], [1, '20-F/A déposé le 29/03/2018']);

// Raison inconnue : son code, jamais une phrase inventée.
const unknown = structuredClone(FX['TTAN@2024-03-15'].body);
unknown.data.reason = 'nouvelle_raison';
check('raison inconnue : son code', asOfView(unknown).reason, 'raison servie, non traduite ici : nouvelle_raison');
const before = structuredClone(FX['TTAN@2024-03-15'].body);
before.data.reason = 'before_xbrl';
check('before_xbrl traduit', asOfView(before).reason.includes('XBRL'), true);

// Les deux refus de la route.
const refus = FX['RIO.L@2022-03-15'];
check('RIO.L 404 out_of_coverage', [refus.http_status, refus.body.error], [404, 'out_of_coverage']);
const intercepted = { unavailable: true, detail: refus.body.detail, symbol: refus.body.symbol };
check('RIO.L refus : état', asOfView(intercepted).state, 'unavailable');
check('RIO.L refus : phrase du serveur', refusalView(intercepted).detail, refus.body.detail);
const future = FX['RIO@future'];
check('date future : 422', future.http_status, 422);
check('date future : phrase servie', dateRefusalText({ response: { status: 422, data: future.body } }), future.body.detail);
check('autre erreur : pas un refus de date', dateRefusalText({ response: { status: 503, data: {} } }), null);

// Montants hors des corps : unité inconnue et absence.
check('absent : tiret', amountText(null, 'USD'), '—');
check('unité inconnue écrite après', flat(amountText(3, 'pure')), '3 pure');
check('autre devise : son symbole ou son code', flat(amountText(2e9, 'DKK')), '2 000 M DKK');
check('dates lisibles', [isIsoDate('2022-03-15'), isIsoDate('15/03/2022'), isIsoDate(null)], [true, false, false]);
check('corps illisible : empty', asOfView({ data: null }).state, 'empty');

// Le manifeste déclare la vue et la route.
const fin = NAV.find((t) => t.key === 'actions').tickerSubs.find((s) => s.key === 'financiers');
check('vue À une date déclarée', fin.views.find((v) => v.key === 'a-une-date')?.label, 'À une date');
check('route déclarée', fin.backRoutes.includes('GET /api/v1/ticker/{symbol}/fundamentals/as-of'), true);

if (failed) {
  console.log(`${failed}/${total} vérifications en échec`);
  process.exit(1);
}
console.log(`${total}/${total} vérifications passent`);
