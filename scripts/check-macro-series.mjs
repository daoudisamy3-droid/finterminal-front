/**
 * Vérification de Macro › Séries (F2-e) -> src/utils/macroSeries.js
 *
 *   GET /api/v1/macro/us/series/{series_key}   (FRED, plus récent d'abord)
 *   GET /api/v1/macro/eu/series/{series_key}   (BCE, SDMX-JSON 1.0 brut)
 *
 *     node scripts/check-macro-series.mjs
 *
 * Fixtures, toutes deux produites par `gen_macro_series_2026_11_22.py` (lancé
 * depuis la racine du back, `main` au 2026-11-22) :
 *   macro_series_keys_2026_11_22.json — le registre du back : 75 clés US, 7 EU.
 *   macro_series_2026_11_22.json — corps des VRAIES routes : BCE par le vrai
 *     `EcbClient` (réseau réel) ; FRED par le vrai `FredClient` dont seul `_get`
 *     relit l'export public `fredgraph.csv` (pas de clé FRED sur le poste) ;
 *     sans client et sans clé par la même route ; les refus 400/422 par HTTP
 *     sur le vrai routeur.
 *
 * Recoupé à la PRODUCTION (MCP, 2026-11-22 vers 14:20 UTC) : BREAKEVEN_10Y
 * depuis le 2026-10-01 (37 observations, « . » au 2026-10-12 et au 2026-11-11,
 * dernière 2,15 au 2026-11-20), UNEMPLOYMENT pc1 trimestriel moyen depuis
 * 2024 (12 observations, « . » au 2026-10-01, -4,61538 au 2026-07-01) et HICP
 * (3,2 / 3,8 / 4 sur 2026-08 à 2026-10) : identiques, épinglés plus bas.
 *
 * CAS CONSTRUITS (annoncés) : une série FRED servie sans aucun point numérique
 * (que des « . ») ; une valeur BCE `null` ; quatre corps illisibles.
 * Sortie par CODE DE RETOUR.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  SERIES_MENU,
  SERIES_DEFAULT,
  UNITS_OPTIONS,
  FREQUENCY_OPTIONS,
  AGGREGATION_OPTIONS,
  seriesLabel,
  readUsSeries,
  readEuSeries,
  readSeries,
  parseSeriesSearch,
  seriesErrorText,
  servedUnitLabel,
  servedFrequencyLabel,
  formatSeriesValue,
} from '../src/utils/macroSeries.js';
import { NAV } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (n) => JSON.parse(readFileSync(join(HERE, 'fixtures', n), 'utf-8'));
const KEYS = load('macro_series_keys_2026_11_22.json');
const FX = load('macro_series_2026_11_22.json');

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) console.log(`  ok  ${label}`);
  else {
    failures += 1;
    console.log(`  FAIL ${label}\n       attendu ${e}\n       obtenu  ${a}`);
  }
}
const ascending = (points) => points.every((p, i) => i === 0 || points[i - 1].date < p.date);

console.log('1. fichier de clés figé et menu');
check('75 clés US', Object.keys(KEYS.us).length, 75);
check('7 clés EU', Object.keys(KEYS.eu).length, 7);
check('SERIES_MENU : 82 entrées', SERIES_MENU.length, 82);
check(
  'SERIES_MENU = clés du fichier, dans son ordre',
  SERIES_MENU.map((e) => `${e.zone}:${e.key}`),
  [...Object.keys(KEYS.us).map((k) => `us:${k}`), ...Object.keys(KEYS.eu).map((k) => `eu:${k}`)]
);
check('aucun libellé vide', SERIES_MENU.filter((e) => !e.label || !e.label.trim()).map((e) => e.key), []);
check('aucun libellé égal à sa clé brute', SERIES_MENU.filter((e) => e.label === e.key).map((e) => e.key), []);
check('libellé = libellé servi par le back', SERIES_MENU.every((e) => e.label === KEYS[e.zone][e.key].label), true);
check('aucun doublon de libellé dans une zone', ['us', 'eu'].every((z) => {
  const l = SERIES_MENU.filter((e) => e.zone === z).map((e) => e.label);
  return new Set(l).size === l.length;
}), true);
check('défaut us:CPI', SERIES_DEFAULT, { zone: 'us', key: 'CPI' });
check('seriesLabel(us, CPI)', seriesLabel('us', 'CPI'), KEYS.us.CPI.label);
check('seriesLabel(eu, HICP)', seriesLabel('eu', 'HICP'), KEYS.eu.HICP.label);
check('seriesLabel clé inconnue : jamais vide', seriesLabel('us', 'FOO'), 'FOO (sans libellé)');
check('sept notes (terme et ICE) dans le fichier', Object.keys(KEYS.us).filter((k) => KEYS.us[k].note).length, 7);
check(
  'unit null pour les 9 clés historiques non décrites',
  Object.keys(KEYS.us).filter((k) => KEYS.us[k].unit === null).sort(),
  ['CORE_CPI', 'CPI', 'DXY', 'FED_FUNDS_RATE', 'GDP', 'M2', 'PCE', 'RETAIL_SALES', 'UNEMPLOYMENT']
);
check(
  'chaque unité servie du registre a son libellé (aucune « non documentée »)',
  [...new Set(Object.values(KEYS.us).map((e) => e.unit).filter(Boolean))].filter((u) => servedUnitLabel(u).startsWith('unité non documentée')),
  []
);
check(
  'chaque fréquence servie du registre a son libellé',
  [...new Set(Object.values(KEYS.us).map((e) => e.frequency).filter(Boolean))].filter((f) => servedFrequencyLabel(f).startsWith('fréquence non documentée')),
  []
);
check('chaque clé du menu est connue de la route (liste du 400)', (() => {
  const listed = FX.us_unknown_key.body.detail.match(/\[(.*)\]/)[1].split(', ').map((s) => s.slice(1, -1));
  return [...listed].sort().join() === Object.keys(KEYS.us).sort().join();
})(), true);
check('chaque clé EU est connue de la route (liste du 400)', (() => {
  const listed = FX.eu_unknown_key.body.detail.match(/\[(.*)\]/)[1].split(', ').map((s) => s.slice(1, -1));
  return [...listed].sort().join() === Object.keys(KEYS.eu).sort().join();
})(), true);

console.log('2. CPI par défaut (route réelle) : ce que l’écran ouvre');
const cpi = readUsSeries(FX.us_cpi_default);
check('source fred', FX.us_cpi_default.source, 'fred');
check('120 observations servies (limite par défaut)', FX.us_cpi_default.count, 120);
check('state ok', cpi.state, 'ok');
// Octobre 2025 n'a jamais été publié (servi « . », identique en production au
// MCP le 2026-11-22) : le point est retiré et compté, jamais un zéro ni une moyenne.
check('« . » servi au 2025-10-01 (= production)', FX.us_cpi_default.data.filter((o) => o.value === '.').map((o) => o.date), ['2025-10-01']);
check('119 points, 1 absent', [cpi.points.length, cpi.absent], [119, 1]);
check('2025-10-01 absent, voisins gardés (= production)',
  cpi.points.filter((p) => p.date >= '2025-09-01' && p.date <= '2025-11-01'),
  [{ date: '2025-09-01', value: 324.245 }, { date: '2025-11-01', value: 325.063 }]);
check('trié croissant', ascending(cpi.points), true);
check('dernier point = le premier servi', cpi.points.at(-1), { date: FX.us_cpi_default.data[0].date, value: Number(FX.us_cpi_default.data[0].value) });
check('unit/frequency null (clé historique)', [cpi.unit, cpi.frequency], [null, null]);
check('units lin servi', cpi.units, 'lin');
check('series_id CPIAUCSL', cpi.seriesId, 'CPIAUCSL');

console.log('3. BREAKEVEN_10Y depuis le 2026-10-01 : les « . » sont des absences');
const breakeven = FX.us_breakeven_10y;
const b = readUsSeries(breakeven);
check('37 observations servies (= production)', breakeven.data.length, 37);
check('« . » servis au 2026-10-12 et au 2026-11-11 (= production)',
  breakeven.data.filter((o) => o.value === '.').map((o) => o.date), ['2026-11-11', '2026-10-12']);
check('35 points, 2 absents', [b.points.length, b.absent], [35, 2]);
check('2026-10-12 absent', b.points.some((p) => p.date === '2026-10-12'), false);
check('2026-11-11 absent', b.points.some((p) => p.date === '2026-11-11'), false);
check('aucun 0 ajouté', b.points.some((p) => p.value === 0), false);
check('trié croissant', ascending(b.points), true);
check('premier point 2026-10-01 à 2.36 (= production)', b.points[0], { date: '2026-10-01', value: 2.36 });
check('dernier point 2026-11-20 à 2.15 (= production)', b.points.at(-1), { date: '2026-11-20', value: 2.15 });
check('valeurs numériques', b.points.every((p) => typeof p.value === 'number' && Number.isFinite(p.value)), true);
check('unit percent, frequency daily servies', [b.unit, b.frequency], ['percent', 'daily']);
check('libellés FR de la fiche', [servedUnitLabel(b.unit), servedFrequencyLabel(b.frequency)], ['%', 'quotidienne']);
check('note null', b.note, null);
check('series_id T10YIE', b.seriesId, 'T10YIE');
check('source FRED', b.sourceLabel, 'FRED');
check('limite levée par le début (route)', breakeven.params.limit, 100000);

console.log('4. CCC_OAS : note ICE verbatim');
const c = readUsSeries(FX.us_ccc_oas);
check('note non nulle', c.note !== null, true);
check('note verbatim', c.note, FX.us_ccc_oas.note);
check('note = note du registre', c.note, KEYS.us.CCC_OAS.note);
check('30 points', c.points.length, 30);
check('trié croissant', ascending(c.points), true);

console.log('5. UNEMPLOYMENT pc1, trimestriel, moyenne (route réelle = production)');
const u = readUsSeries(FX.us_unemployment_pc1_q);
check('params servis', FX.us_unemployment_pc1_q.params.units + '/' + FX.us_unemployment_pc1_q.params.frequency + '/' + FX.us_unemployment_pc1_q.params.aggregation_method, 'pc1/q/avg');
check('12 observations servies', FX.us_unemployment_pc1_q.data.length, 12);
check('le trimestre en cours (2026-10-01) servi « . », retiré', [u.points.some((p) => p.date === '2026-10-01'), u.absent], [false, 1]);
check('2026-07-01 === -4.61538 (= production)', u.points.find((p) => p.date === '2026-07-01')?.value, -4.61538);
check('2024-01-01 === 8.49057 (= production)', u.points[0], { date: '2024-01-01', value: 8.49057 });
check('11 points', u.points.length, 11);
check('trié croissant', ascending(u.points), true);
check('signe gardé', u.points.filter((p) => p.value < 0).length, 1);
check('unit null (clé historique)', u.unit, null);
check('frequency null', u.frequency, null);
check('units pc1', u.units, 'pc1');
check('libellé d’unité null', servedUnitLabel(u.unit), 'unité non servie');
check('libellé de fréquence null', servedFrequencyLabel(u.frequency), 'fréquence non servie');

console.log('6. HICP depuis 2024-04 (BCE, SDMX-JSON, route réelle)');
const hicp = FX.eu_hicp;
const h = readEuSeries(hicp);
check('source ecb', hicp.source, 'ecb');
check('state ok', h.state, 'ok');
check('31 points, aucun absent', [h.points.length, h.absent], [31, 0]);
check('dès 2024-04 à 2.4', h.points[0], { date: '2024-04', value: 2.4 });
check('2026-08 à 2026-10 = production (3,2 / 3,8 / 4)', h.points.slice(-3), [
  { date: '2026-08', value: 3.2 },
  { date: '2026-09', value: 3.8 },
  { date: '2026-10', value: 4 },
]);
check('trié croissant', ascending(h.points), true);
check(
  'date = structure.dimensions.observation[0].values[n].id',
  h.points.map((p) => p.date),
  hicp.data.structure.dimensions.observation[0].values.map((v) => v.id)
);
check('label servi', h.label, hicp.label);
check('series_id', h.seriesId, 'HICP.M.U2.N.000000.4D0.ANR');
check('source BCE', h.sourceLabel, 'BCE');
check('unit/frequency/note non servis par la BCE', [h.unit, h.frequency, h.note], [null, null, null]);

console.log('7. sans source (routes réelles) et défensif (construits)');
check('FRED sans clé : source none, data []', [FX.us_fred_key_missing.source, FX.us_fred_key_missing.data], ['none', []]);
check('FRED sans clé -> unavailable', readUsSeries(FX.us_fred_key_missing).state, 'unavailable');
check('FRED sans client -> unavailable', readUsSeries(FX.us_no_client).state, 'unavailable');
check('BCE sans client : data null', FX.eu_no_client.data, null);
check('BCE sans client -> unavailable', readEuSeries(FX.eu_no_client).state, 'unavailable');
check('unavailable garde le libellé servi', readEuSeries(FX.eu_no_client).label, FX.eu_no_client.label);
check('payload null -> unavailable', readUsSeries(null).state, 'unavailable');
check('unavailable : aucun point', readEuSeries(FX.eu_no_client).points, []);
const dots = readUsSeries({ ...breakeven, data: breakeven.data.map((o) => ({ ...o, value: '.' })) });
check('que des « . » -> empty, jamais des zéros', [dots.state, dots.points.length, dots.absent], ['empty', 0, 37]);
const euNull = readEuSeries({
  ...hicp,
  data: {
    ...hicp.data,
    dataSets: [{ series: { '0:0:0:0:0:0': { observations: { 0: [null], 1: [2.1] } } } }],
  },
});
check('valeur BCE null retirée, jamais 0', [euNull.points, euNull.absent], [[{ date: '2024-05', value: 2.1 }], 1]);
check('source fred sans tableau -> malformed', readUsSeries({ source: 'fred', series: 'CPI' }).state, 'malformed');
check('source fred, data objet -> malformed', readUsSeries({ source: 'fred', data: {} }).state, 'malformed');
check('source ecb sans data -> malformed', readEuSeries({ source: 'ecb', data: null }).state, 'malformed');
check('source ecb, SDMX sans structure -> malformed', readEuSeries({ source: 'ecb', data: { dataSets: [] } }).state, 'malformed');
check('readSeries aiguille par zone', [readSeries('us', breakeven).points.length, readSeries('eu', hicp).points.length], [35, 31]);

console.log('8. adresse -> requête');
const q = (s) => parseSeriesSearch(new URLSearchParams(s));
check('défaut : us:CPI sans paramètre', q(''), { zone: 'us', key: 'CPI', params: {} });
check(
  'US complet',
  q('serie=us:UNEMPLOYMENT&debut=2024-01-01&fin=2026-01-01&unites=pc1&frequence=q&agregation=avg'),
  {
    zone: 'us',
    key: 'UNEMPLOYMENT',
    params: {
      observation_start: '2024-01-01',
      observation_end: '2026-01-01',
      units: 'pc1',
      frequency: 'q',
      aggregation_method: 'avg',
    },
  }
);
check('agrégation sans fréquence ignorée (le back la refuse en 422)', q('serie=us:CPI&agregation=avg'), { zone: 'us', key: 'CPI', params: {} });
check('unités inconnues ignorées', q('serie=us:CPI&unites=xx'), { zone: 'us', key: 'CPI', params: {} });
check('date mal formée ignorée', q('serie=us:CPI&debut=2020-1-1'), { zone: 'us', key: 'CPI', params: {} });
check('EU : début seulement', q('serie=eu:HICP&debut=2024-04-01&unites=pc1&frequence=q'), {
  zone: 'eu',
  key: 'HICP',
  params: { start_period: '2024-04-01' },
});
check('série inconnue -> défaut', q('serie=us:FOO'), { zone: 'us', key: 'CPI', params: {} });
check('zone inconnue -> défaut', q('serie=jp:CPI'), { zone: 'us', key: 'CPI', params: {} });
check('9 unités FRED', UNITS_OPTIONS.map((o) => o.value), ['lin', 'chg', 'ch1', 'pch', 'pc1', 'pca', 'cch', 'cca', 'log']);
check('libellés d’unités FR non vides', UNITS_OPTIONS.every((o) => o.label && o.label !== o.value), true);
check('16 fréquences FRED', FREQUENCY_OPTIONS.length, 16);
check('3 agrégations', AGGREGATION_OPTIONS.map((o) => o.value), ['avg', 'sum', 'eop']);
check('les 9 unités = celles que FastAPI accepte (son 422)',
  UNITS_OPTIONS.map((o) => `'${o.value}'`).join(', ').replace(/, ('log')$/, ' or $1'),
  FX.us_units_refused_by_fastapi.body.detail[0].msg.replace('Input should be ', ''));

console.log('9. refus 400/422 (routes réelles) : detail verbatim');
const err = (fx) => ({ response: { status: fx.status_code, data: fx.body } });
check('400 clé US inconnue', FX.us_unknown_key.status_code, 400);
check('400 verbatim', seriesErrorText(err(FX.us_unknown_key)), FX.us_unknown_key.body.detail);
check('422 agrégation sans fréquence verbatim', seriesErrorText(err(FX.us_aggregation_without_frequency)), "aggregation_method n'a d'effet qu'avec frequency");
check('422 FastAPI (liste) : msg verbatim', seriesErrorText(err(FX.us_units_refused_by_fastapi)), FX.us_units_refused_by_fastapi.body.detail[0].msg);
check('400 clé EU inconnue verbatim', seriesErrorText(err(FX.eu_unknown_key)), FX.eu_unknown_key.body.detail);
check('panne sans detail : message générique', seriesErrorText({ response: { status: 503, data: {} } }), 'La requête n’a pas abouti. Réessayez dans un instant.');
check('unité inconnue : jamais vide', servedUnitLabel('furlongs'), 'unité non documentée (furlongs)');

console.log('10. format et manifeste');
check('valeur publiée non arrondie', formatSeriesValue(-4.61538), '-4,61538');
check('null -> —', formatSeriesValue(null), '—');
const macro = NAV.find((t) => t.key === 'macro');
const series = macro.subs.find((s) => s.key === 'series');
check('sous-onglet Séries en dernier', macro.subs.at(-1).key, 'series');
check('libellé Séries', series.label, 'Séries');
check('aucune section de la page', series.sections, []);
// F59 : la recherche de séries (back R27-1) s'ajoute au même sous-onglet ; la
// liste reste épinglée entière.
check('les trois routes déclarées', series.backRoutes, [
  'GET /api/v1/macro/us/series/{series_key}',
  'GET /api/v1/macro/eu/series/{series_key}',
  'GET /api/v1/macro/us/series/search',
]);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
