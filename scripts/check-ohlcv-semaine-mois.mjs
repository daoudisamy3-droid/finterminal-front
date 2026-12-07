/**
 * Bougies d'une semaine et d'un mois de l'onglet Cours (F95) — payload RÉEL.
 *
 * Fixture : `fixtures/ohlcv_semaine_mois_2026_12_07.json`, sortie de la vraie
 * route `GET /api/v1/ticker/{s}/ohlcv` (`gen_ohlcv_semaine_mois_2026_12_07.py`).
 * Seul `6525.T_1week_sans_prix` est dérivé, et `_provenance` le nomme.
 *
 *     node scripts/check-ohlcv-semaine-mois.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { CANDLE_INTERVALS, intervalFromParam, intervalOf } from '../src/utils/ohlcvIntraday.js';
import { LONG_WINDOWS, longView } from '../src/utils/ohlcvLong.js';
import { LONG_LABELS } from '../src/components/prices/longLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ohlcv_semaine_mois_2026_12_07.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const CHART = read('src/components/prices/PricesChart.jsx');
const UTIL = read('src/utils/ohlcvLong.js');
const LABELS = read('src/components/prices/longLabels.js');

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

const body = (k) => FX[k].body;
const week = (k, windowKey) => longView(body(`${k}_1week`), { intervalKey: 'semaine', windowKey });
const month = (k, windowKey) => longView(body(`${k}_1month`), { intervalKey: 'mois', windowKey });
const has = (view, text) => view.notes.some((n) => n.includes(text));

console.log('Choix et profondeur');
check('provenance : vraie route, cas dérivé nommé', [FX._provenance.startsWith('vraie route'), FX._provenance.includes('6525.T_1week_sans_prix : DERIVE')], [true, true]);
check('?bougie=semaine et ?bougie=mois', [intervalFromParam('semaine'), intervalFromParam('mois')], ['semaine', 'mois']);
check('timeframe et profondeur demandés', ['semaine', 'mois'].map((k) => [intervalOf(k).timeframe, intervalOf(k).period]), [['1week', '10y'], ['1month', '20y']]);
check('jamais `max` (D128 : semaines mal ancrées)', CANDLE_INTERVALS.some((c) => c.period === 'max'), false);
check('fenêtres', [LONG_WINDOWS.semaine.map((w) => w.label), LONG_WINDOWS.mois.map((w) => w.label)], [['1A', '5A', '10A'], ['5A', '10A', '20A']]);

console.log('Bougies recopiées, datées du jour servi');
const eog = week('EOG', '10A');
const lastEog = body('EOG_1week').data.at(-1);
check('EOG : 522 semaines, état ok', [eog.state, eog.candles.length], ['ok', 522]);
check('dernière bougie recopiée au bit près', eog.candles.at(-1), { time: '2026-11-30', open: lastEog.Open, high: lastEog.High, low: lastEog.Low, close: lastEog.Close, volume: lastEog.Volume, partial: false, gap: false });
check('Tokyo : le jour servi, jamais converti', week('6525.T', '10A').candles.at(-1).time, '2026-12-07');
check('1A : de la dernière bougie servie, un an en arrière', [week('EOG', '1A').candles[0].time, week('EOG', '1A').candles.length], ['2025-12-01', 53]);
check('5A en mois : 61 bougies', [month('EOG', '5A').candles[0].time, month('EOG', '5A').candles.length], ['2021-12-01', 61]);
check('historique plus court que la fenêtre : ses bornes sont dites', has(month('6525.T', '20A'), '38 bougies, du 01/11/2023 au 01/12/2026'), true);

console.log('Bougie en cours et bougie coupée');
const tokyo = week('6525.T', '1A');
check('une seule bougie en cours, la dernière', [tokyo.candles.filter((c) => c.partial).length, tokyo.candles.at(-1).partial], [1, true]);
check('phrase : début, fin servie, marque', has(tokyo, `Semaine du 07/12/2026 en cours, jusqu’au 13/12/2026 inclus : ses chiffres peuvent encore bouger. ${LONG_LABELS.partialMark}`), true);
check('mois en cours', has(month('EOG', '5A'), 'Mois du 01/12/2026 en cours, jusqu’au 31/12/2026 inclus'), true);
check('EOG avant l’ouverture : aucune semaine dite en cours', [eog.candles.some((c) => c.partial), has(eog, 'en cours')], [false, false]);
check('première semaine coupée par la fenêtre lue : dite', has(eog, 'Première bougie (05/12/2016) : elle commence avant la période lue (07/12/2016)'), true);
check('et tue quand elle est hors de la fenêtre', has(week('EOG', '1A'), 'Première bougie'), false);

console.log('Prix repris des séances');
const tokyoAll = week('6525.T', '10A');
check('6525.T : 11 bougies reprises, la plus récente en tête', [tokyoAll.corrections.length, tokyoAll.corrections[0]], [11, '07/12/2026 : ouverture, plus haut, plus bas, clôture']);
check('semaine du 04/05 : ouverture et plus bas', tokyoAll.corrections.includes('04/05/2026 : ouverture, plus bas'), true);
check('comptées dans la fenêtre affichée seulement', week('AIXA.DE', '1A').corrections, ['06/04/2026 : ouverture']);
check('AIXA.DE en mois : 35', month('AIXA.DE', '20A').corrections.length, 35);
check('EOG : aucune', eog.corrections, []);

console.log('Bougie sans prix : place laissée vide, et dite');
const toyota = month('7203.T', '20A');
check('7203.T, janvier 2007 : trou réel, clôture gardée', [toyota.candles[0].gap, toyota.candles[0].open, toyota.candles[0].close], [true, null, body('7203.T_1month').data[0].Close]);
check('le trou est nommé', toyota.gaps, ['01/01/2007 : ouverture']);
check('un champ `unavailable` n’est pas compté comme repris', toyota.corrections.length, 24);
const bare = longView(body('6525.T_1week_sans_prix'), { intervalKey: 'semaine', windowKey: '1A' });
check('sans aucun prix : la bougie reste à sa place, volume servi gardé', [bare.candles.length, bare.candles.at(-1).gap, bare.candles.at(-1).close, bare.candles.at(-1).volume > 0], [5, true, null, true]);
check('les quatre prix nommés', bare.gaps, ['07/12/2026 : ouverture, plus haut, plus bas, clôture']);
check('en cours mais vide : aucune « bougie grisée » annoncée', [has(bare, 'en cours'), has(bare, LONG_LABELS.partialMark)], [true, false]);
check('aucun prix à 0 fabriqué', bare.candles.some((c) => c.close === 0 || c.open === 0), false);

console.log('Ajustement, volume, codes inconnus, absences');
check('cours ajustés des dividendes', eog.notes[0], LONG_LABELS.adjusted);
const b = body('EOG_1week');
check('règle inconnue → son code', longView({ ...b, adjustment_rule: { default: 'xyz' } }, { intervalKey: 'semaine' }).notes[0], `${LONG_LABELS.adjustmentUnknown} xyz.`);
check('règle absente → dite', longView({ ...b, adjustment_rule: undefined }, { intervalKey: 'semaine' }).notes[0], LONG_LABELS.adjustmentAbsent);
check('volume 0 compté (EUR/USD)', has(week('EURUSD=X', '10A'), '523 bougies servies avec un volume 0'), true);
const odd = { ...b, data: [{ ...b.data.at(-1), corrected_fields: { Open: 'autre_code' } }] };
check('code de correction inconnu : écrit tel quel', longView(odd, { intervalKey: 'semaine' }).corrections, ['30/11/2026 : ouverture (autre_code)']);
const messy = { ...b, data: [b.data[0], b.data[0], { ...b.data[1], Date: 'x' }] };
check('doublon et date illisible écartés et comptés', [longView(messy, { intervalKey: 'semaine', windowKey: '10A' }).candles.length, has(longView(messy, { intervalKey: 'semaine', windowKey: '10A' }), '2 bougies sur 3 écartées')], [1, true]);
check('corps absent, vide ou source none : état none', [undefined, { ...b, data: [] }, { source: 'none', data: [] }].map((x) => longView(x, { intervalKey: 'mois' }).state), ['none', 'none', 'none']);
check('symbole inconnu : 404 sur la vraie route', FX.INCONNU_1week.http_status, 404);

console.log('Écran');
check('indicateurs quotidiens masqués, phrase par granularité', [eog.masked.endsWith('d’une semaine.'), month('EOG').masked.endsWith('d’un mois.')], [true, true]);
check('le graphique laisse la place vide', CHART.includes('gap ? { time: d.time }'), true);
check('aucune conversion de fuseau', /new Date\(|toLocale|Intl\./.test(UTIL), false);
const SERVED = [LABELS, UTIL].join('\n').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const FORBIDDEN = ['achat', 'acheter', 'vendre', 'signal', 'haussier', 'baissier', 'tendance', 'conseil', 'opportunit'];
check('aucun mot de jugement', FORBIDDEN.filter((w) => new RegExp(`\\b${w}`, 'i').test(SERVED)), []);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures ? 1 : 0);
