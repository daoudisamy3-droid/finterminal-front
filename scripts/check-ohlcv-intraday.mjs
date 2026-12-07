/**
 * Bougies de 1 h et 4 h de l'onglet Cours (F2-h) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/ohlcv_intraday_2026_11_22.json`, produite par la vraie
 * route `GET /api/v1/ticker/{s}/ohlcv?timeframe=1hour|4hour&period=3mo` du
 * back, application entière montée dans le processus avec le vrai
 * `YFinanceService` (`gen_ohlcv_intraday_2026_11_22.py`). Lue un dimanche :
 * aucune barre en cours servie ; le cas `EOG_1hour_en_cours` est DÉRIVÉ et
 * nommé (bloc recalculé par la vraie fonction du back sur les vraies barres).
 *
 *     node scripts/check-ohlcv-intraday.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  CANDLE_INTERVALS,
  INTRADAY_PERIOD,
  INTRADAY_WINDOWS,
  adjustmentLine,
  intervalFromParam,
  intradayView,
  offsetText,
  partialOf,
  readBars,
  readStamp,
  stampText,
  windowBars,
} from '../src/utils/ohlcvIntraday.js';
import { INTRADAY_LABELS, PARTIAL_REASONS } from '../src/components/prices/intradayLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ohlcv_intraday_2026_11_22.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const CHART = read('src/components/prices/PricesChart.jsx');
const HOOK = read('src/hooks/useTickerOHLCV.js');
const UTIL = read('src/utils/ohlcvIntraday.js');
const LABELS = read('src/components/prices/intradayLabels.js');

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
const KEYS = ['EOG_1hour', 'EOG_4hour', 'AIXA.DE_1hour', 'AIXA.DE_4hour', 'RIO.L_1hour', 'RIO.L_4hour'];

console.log('Fixture : vraie route, trois places, deux granularités, un symbole inconnu');
check('provenance : vraie route nommée', FX._provenance.includes('vraie route /api/v1/ticker/{s}/ohlcv?timeframe=1hour|4hour&period=3mo'), true);
check('provenance : le cas en cours est dit DÉRIVÉ', FX._provenance.includes('EOG_1hour_en_cours : DERIVE'), true);
check('tous en 200 (l’inconnu aussi : contrat intraday)', [...KEYS, 'INCONNU_1hour', 'INCONNU_4hour'].map((k) => FX[k].http_status), [200, 200, 200, 200, 200, 200, 200, 200]);
check('source yfinance sur les six', KEYS.map((k) => body(k).source), Array(6).fill('yfinance'));
check('barres servies', KEYS.map((k) => body(k).data.length), [454, 130, 594, 198, 585, 195]);
check('clé d’horodatage : Datetime (pas Date)', KEYS.every((k) => 'Datetime' in body(k).data[0] && !('Date' in body(k).data[0])), true);
check('règle servie : dividend_unadjusted_close sur les six', KEYS.map((k) => body(k).adjustment_rule.applied), Array(6).fill('dividend_unadjusted_close'));
check('aucune barre en cours servie un dimanche', KEYS.map((k) => body(k).partial_candles.last), Array(6).fill(null));
check('inconnu : source none, data vide', [body('INCONNU_1hour').source, body('INCONNU_1hour').data], ['none', []]);

console.log('Granularité lue dans l’adresse');
// Semaine et mois (F95) : `check:ohlcv-semaine-mois`.
check('granularités : 1J, 1H, 4H, puis semaine et mois', CANDLE_INTERVALS.map((c) => c.label), ['1J', '1H', '4H', 'Semaine', 'Mois']);
check('timeframe envoyé au back', CANDLE_INTERVALS.map((c) => c.timeframe), [null, '1hour', '4hour', '1week', '1month']);
check('?bougie=1h → 1h, 4h → 4h', [intervalFromParam('1h'), intervalFromParam('4h')], ['1h', '4h']);
check('absente, inconnue ou vocabulaire du back → 1j', [intervalFromParam(null), intervalFromParam('2h'), intervalFromParam('1hour')], ['1j', '1j', '1j']);
check('profondeur demandée : 3mo', INTRADAY_PERIOD, '3mo');
check('le hook met timeframe et period dans la clé', HOOK.includes("queryKey: ['ticker', symbol, 'ohlcv', timeframe, period]"), true);
check('le hook ne part pas en quotidien', HOOK.includes('enabled: !!symbol && !!timeframe'), true);
check('la clé quotidienne est intacte (partagée avec Synthèse)', HOOK.includes("queryKey: ['ticker', symbol, 'ohlcv'],"), true);
check('le graphique lit ?bougie= et écrit en replace', CHART.includes("searchParams.get('bougie')") && CHART.includes('{ replace: true }'), true);

console.log('Heure de la place, tranchée, jamais convertie');
const s = readStamp('2026-11-20T15:30:00-05:00');
check('jour, heure, décalage tranchés', [s.day, s.clock, s.offset], ['2026-11-20', '15:30', '-05:00']);
check('time = heure murale posée en UTC', s.time, Date.UTC(2026, 10, 20, 15, 30) / 1000);
check('Francfort : 09:00 reste 09:00', readStamp(body('AIXA.DE_1hour').data[0].Datetime).clock, '09:00');
check('Londres : 08:00 reste 08:00', readStamp(body('RIO.L_1hour').data[0].Datetime).clock, '08:00');
check('stampText', stampText('2026-11-20T15:30:00-05:00'), '20/11/2026 15:30');
check('offsetText : moins typographique', [offsetText('-05:00'), offsetText('+01:00'), offsetText('+00:00'), offsetText(null)], ['UTC−05:00', 'UTC+01:00', 'UTC+00:00', null]);
check('chaîne illisible → null, jamais une heure inventée', [readStamp('hier'), readStamp(null), stampText('x')], [null, null, '—']);
check('aucune conversion de fuseau dans le module', /new Date\(|toLocale|Intl\.DateTimeFormat|getTimezoneOffset/.test(UTIL), false);

console.log('Barres normalisées : ordre servi, rien d’écarté sur le réel');
for (const k of KEYS) {
  const r = readBars(body(k));
  check(`${k} : ${r.served} lues, 0 écartée, instants croissants`, [r.bars.length, r.dropped, r.bars.every((b, i) => i === 0 || b.time > r.bars[i - 1].time)], [r.served, { stamp: 0, close: 0, order: 0 }, true]);
}
const eogBars = readBars(body('EOG_1hour')).bars;
check('valeurs recopiées, jamais recalculées', [eogBars[0].open, eogBars[0].close, eogBars[0].volume], [body('EOG_1hour').data[0].Open, body('EOG_1hour').data[0].Close, body('EOG_1hour').data[0].Volume]);
const dup = { ...body('EOG_1hour'), data: [body('EOG_1hour').data[0], body('EOG_1hour').data[0], { ...body('EOG_1hour').data[1], Close: null }, { ...body('EOG_1hour').data[2], Datetime: 'x' }] };
check('dérivé : doublon, clôture nulle, heure illisible écartés et comptés', readBars(dup).dropped, { stamp: 1, close: 1, order: 1 });

console.log('Fenêtre en séances servies');
check('fenêtres : 5, 20, tout', INTRADAY_WINDOWS.map((w) => w.sessions), [5, 20, null]);
const w5 = windowBars(eogBars, 5);
check('EOG 1 h, 5 séances : 5 jours distincts, les derniers', [new Set(w5.map((b) => b.day)).size, w5[w5.length - 1].day], [5, '2026-11-20']);
check('EOG 1 h, 5 séances = 35 barres (7 par séance à New York)', w5.length, 35);
check('tout = toutes les barres', windowBars(eogBars, null).length, 454);

console.log('Vues');
const v = intradayView(body('EOG_1hour'), { intervalKey: '1h', windowKey: '5' });
check('EOG 1 h : état ok, 35 bougies', [v.state, v.candles.length], ['ok', 35]);
check('aucune bougie marquée en cours un dimanche', v.candles.some((c) => c.partial), false);
check('phrase du masquage, avec la granularité', v.masked, `${INTRADAY_LABELS.maskedDaily} 1 h.`);
check('4 h : la phrase dit 4 h', intradayView(body('EOG_4hour'), { intervalKey: '4h' }).masked.endsWith('4 h.'), true);
check('l’heure de la place est dite en premier', v.notes[0], INTRADAY_LABELS.clock);
check('puis les cours bruts', v.notes[1], INTRADAY_LABELS.unadjusted);
check('décalage servi sur la dernière barre', v.notes[2], 'Décalage servi sur la dernière barre : UTC−05:00.');
check('fenêtre dite avec ses bornes', v.notes[3], 'Fenêtre : 35 barres sur 5 séances, du 16/11/2026 09:30 au 20/11/2026 15:30.');
check('EOG : aucune barre à volume 0, aucune phrase', v.notes.some((n) => n.includes('volume 0')), false);

const aixa = intradayView(body('AIXA.DE_1hour'), { intervalKey: '1h', windowKey: 'tout' });
const aixaZero = readBars(body('AIXA.DE_1hour')).bars.filter((b) => b.volume === 0).length;
check('AIXA.DE 1 h : 66 barres à volume 0 servies', aixaZero, 66);
check('elles restent affichées (0, jamais retirées ni réécrites)', aixa.candles.filter((c) => c.volume === 0).length, 66);
check('et une phrase les compte', aixa.notes.includes('66 barre(s) servie(s) avec un volume 0, affichée(s) telle(s) quelle(s) : la source ne distingue pas un vrai zéro d’une absence.'), true);
check('AIXA.DE : décalage +01:00 servi', aixa.notes.includes('Décalage servi sur la dernière barre : UTC+01:00.'), true);
check('RIO.L : 38 barres à volume 0 en 1 h, 1 en 4 h', [readBars(body('RIO.L_1hour')).bars.filter((b) => b.volume === 0).length, readBars(body('RIO.L_4hour')).bars.filter((b) => b.volume === 0).length], [38, 1]);

console.log('Barre en cours (cas dérivé)');
const live = intradayView(body('EOG_1hour_en_cours'), { intervalKey: '1h', windowKey: '5' });
check('bloc dérivé : dernière barre nommée en cours', body('EOG_1hour_en_cours').partial_candles.last.reason, 'seau_intraday_en_cours');
check('une seule bougie marquée, la dernière', [live.candles.filter((c) => c.partial).length, live.candles[live.candles.length - 1].partial], [1, true]);
check('les barres sont celles de la route', live.candles.map((c) => c.close), v.candles.map((c) => c.close));
check('phrase : instant, fin de seau, marque', live.notes.includes(`Barre du 20/11/2026 15:30 en cours (son seau se ferme à 16:30) : la source la sert comme une barre pleine, ses chiffres bougent encore. ${INTRADAY_LABELS.partialMark}`), true);
check('le graphique grise la barre en cours (bougie et volume)', CHART.includes('COLORS.partial') && CHART.includes('d.partial'), true);
check('raison servie connue → phrase', partialOf({ partial_candles: { last: null, last_unavailable_reason: 'decalage_de_place_absent_de_la_ligne' } }).reason, PARTIAL_REASONS.decalage_de_place_absent_de_la_ligne);
check('raison inconnue → son code', partialOf({ partial_candles: { last: null, last_unavailable_reason: 'xyz' } }).reason, 'xyz');
check('bloc absent → rien affirmé', partialOf({}), { served: false, last: null, reason: null });

console.log('Absences : jamais un graphique vide sans phrase');
check('inconnu : état none', intradayView(body('INCONNU_1hour'), { intervalKey: '1h' }).state, 'none');
check('corps absent : état none', intradayView(undefined, { intervalKey: '4h' }).state, 'none');
check('phrase de l’absence', INTRADAY_LABELS.none, 'Aucune source n’a servi de barres pour ce titre à cette granularité.');
check('le graphique pose la panne et l’absence par-dessus le tracé', CHART.includes('INTRADAY_LABELS.error') && CHART.includes('INTRADAY_LABELS.none') && CHART.includes('INTRADAY_LABELS.emptyWindow'), true);

console.log('Règle d’ajustement');
check('dividend_unadjusted_close → cours bruts', adjustmentLine(body('EOG_1hour')), INTRADAY_LABELS.unadjusted);
check('bloc absent → phrase', adjustmentLine({}), INTRADAY_LABELS.adjustmentAbsent);
check('applied null → raison servie', adjustmentLine({ adjustment_rule: { applied: null, applied_unavailable_reason: 'raison servie' } }), `${INTRADAY_LABELS.adjustmentNotMeasured} raison servie`);
check('code inconnu → son code', adjustmentLine({ adjustment_rule: { applied: 'autre' } }), `${INTRADAY_LABELS.adjustmentUnknown} autre.`);

console.log('Indicateurs quotidiens masqués, jamais recalculés');
check('RSI et MACD ne montent qu’en quotidien', CHART.includes("const rsiOn = activeIndicators.has('rsi') && dailyOn") && CHART.includes("const macdOn = activeIndicators.has('macd') && dailyOn"), true);
check('moyennes et Bollinger : retirées hors quotidien', CHART.includes('if (chartData.length === 0 || !dailyOn) return;'), true);
check('profil de volume : quotidien seulement', CHART.includes("const profileOn = activeOverlays.has('vprofile') && dailyOn"), true);
check('aucun calcul d’indicateur dans le module', /sma|ema(?!ine)|rsi|macd|bollinger/i.test(UTIL.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), false);

console.log('Aucun jugement');
const SERVED = [LABELS, UTIL].join('\n').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const FORBIDDEN = ['achat', 'acheter', 'vendre', 'signal', 'haussier', 'baissier', 'tendance', 'conseil', 'opportunit', 'surachat', 'survente'];
check('aucun mot de jugement dans les libellés et le module', FORBIDDEN.filter((w) => new RegExp(`\\b${w}`, 'i').test(SERVED)), []);
check('témoin : la recherche voit un mot accentué', /\bdécalage/i.test(SERVED), true);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures ? 1 : 0);
