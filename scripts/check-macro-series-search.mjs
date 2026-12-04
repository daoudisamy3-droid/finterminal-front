/**
 * Vérification de Macro › Séries, recherche FRED (F59) -> src/utils/seriesSearch.js
 *
 *   GET /api/v1/macro/us/series/search?q=…   (métadonnées, aucune observation)
 *
 *     node scripts/check-macro-series-search.mjs
 *
 * Fixture `macro_series_search_2026_12_04.json`, produite par
 * `gen_macro_series_search_2026_12_04.py` (lancé depuis la racine du back) :
 * VRAIE route, vrai `FredClient` dont seul `_get` relit les réponses brutes de
 * FRED figées le 2026-12-03 (pas de clé FRED sur le poste) ; refus FRED simulé.
 * Recoupé à la PRODUCTION (MCP `macro_us_search`, 2026-12-04 04:58 UTC) :
 * « WTI crude oil price » rend les mêmes 9 séries, `WTI_SPOT` en tête.
 *
 * CAS CONSTRUITS (annoncés) : une clé absente du menu, des champs `null`, une
 * fréquence inconnue, des corps illisibles. Sortie par CODE DE RETOUR.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { normalizeQuery, readSeriesSearch, seriesHref, summaryText, staleText } from '../src/utils/seriesSearch.js';
import { SERIES_KEYS } from '../src/utils/macroSeries.js';
import { NAV } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (n) => JSON.parse(readFileSync(join(HERE, 'fixtures', n), 'utf-8'));
const FX = load('macro_series_search_2026_12_04.json');
const src = (p) => readFileSync(join(HERE, '..', 'src', p), 'utf-8');

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) console.log(`  ok  ${label}`);
  else {
    failures += 1;
    console.log(`  XX  ${label}\n      attendu ${e}\n      obtenu  ${a}`);
  }
}
// `formatNumber` sépare les milliers par une espace fine insécable.
const plain = (s) => s?.replace(/\s/g, ' ') ?? s;

console.log('1. états');
check('WTI : ok', readSeriesSearch(FX.wti).state, 'ok');
check('zéro résultat chez FRED', readSeriesSearch(FX.none_found).state, 'empty');
check('sans client : source muette, pas « zéro »', readSeriesSearch(FX.no_client).state, 'unavailable');
check('sans clé : source muette', readSeriesSearch(FX.no_key).state, 'unavailable');
check('rien reçu', readSeriesSearch(undefined).state, 'unavailable');
check('data absent : illisible', readSeriesSearch({ source: 'fred' }).state, 'malformed');
check('source inconnue : illisible', readSeriesSearch({ source: 'x', data: [] }).state, 'malformed');

console.log('2. lignes');
const wti = readSeriesSearch(FX.wti);
check('ordre servi', wti.rows.map((r) => r.id), FX.wti.data.map((r) => r.id));
check('première ligne lisible', [wti.rows[0].reading, wti.rows[0].seriesKey], ['open', 'WTI_SPOT']);
check('les huit autres non servies', wti.rows.slice(1).every((r) => r.reading === 'not_served'), true);
check('fréquence traduite', wti.rows.map((r) => r.frequency).slice(0, 4), [
  'Quotidienne',
  'Mensuelle',
  'Hebdomadaire, fin le vendredi',
  'Annuelle',
]);
check('unité telle que FRED l’écrit', wti.rows[0].units, 'Dollars per Barrel');
check('NSA -> Brute', wti.rows[0].adjustment, 'Brute');
const unemployment = readSeriesSearch(FX.unemployment);
check('SA -> Corrigée', unemployment.rows[0].adjustment, 'Corrigée');
check('UNRATE se lit sous UNEMPLOYMENT', unemployment.rows[0].seriesKey, 'UNEMPLOYMENT');
check('dernière observation servie', unemployment.rows[0].end, FX.unemployment.data[0].observation_end);
check(
  'toutes les fréquences des deux gels sont traduites',
  [...FX.wti.data, ...FX.unemployment.data].every((r) => readSeriesSearch({ source: 'fred', data: [r] }).rows[0].frequency !== r.frequency),
  true
);
check(
  'toute clé servie par les gels est au menu',
  [...FX.wti.data, ...FX.unemployment.data].filter((r) => r.series_key).every((r) => SERIES_KEYS.us[r.series_key]),
  true
);

console.log('3. cas construits');
const built = readSeriesSearch({
  source: 'fred',
  data: [{ id: 'X', title: null, frequency: 'Fortnightly', units: null, seasonal_adjustment_short: 'ZZ', observation_end: null, series_key: 'NOUVELLE_CLE' }],
}).rows[0];
check('clé absente du menu : pas de lien', built.reading, 'not_in_menu');
check('fréquence inconnue telle quelle', built.frequency, 'Fortnightly');
check('code saisonnier inconnu tel quel', built.adjustment, 'ZZ');
check('champs null restent null', [built.title, built.units, built.end], [null, null, null]);

console.log('4. phrases et adresse');
check('compte servi', plain(summaryText(unemployment)), '53 486 séries trouvées chez FRED, 20 affichées.');
check('une seule série', plain(summaryText({ count: 1, returned: 1 })), '1 série trouvée chez FRED, 1 affichée.');
check('total non servi', plain(summaryText({ count: null, returned: 3 })), 'Total trouvé chez FRED non servi, 3 affichées.');
check('séries anciennes : compte servi', staleText(unemployment.stale), '1 des séries affichées n’a aucune observation depuis plus de deux ans.');
check('pluriel', staleText(3), '3 des séries affichées n’ont aucune observation depuis plus de deux ans.');
check('zéro ancienne : rien', staleText(wti.stale), null);
check('compte absent : rien', staleText(null), null);
check('saisie normalisée', normalizeQuery('  WTI   crude '), 'WTI crude');
check('saisie vide', normalizeQuery('   '), '');
check('lien : série de la ligne, réglages gardés', seriesHref(new URLSearchParams('serie=us:CPI&unites=pc1'), 'WTI_SPOT'), '?serie=us%3AWTI_SPOT&unites=pc1');

console.log('5. manifeste et écran');
const sub = NAV.find((t) => t.key === 'macro').subs.find((s) => s.key === 'series');
check('la route est déclarée par Séries', sub.backRoutes.includes('GET /api/v1/macro/us/series/search'), true);
const screen = src('components/macro/series/SeriesSearch.jsx');
check('la note du back (écrite pour la machine) n’est pas affichée', /\.note\b/.test(screen), false);
check('aucune couleur en dur', /#[0-9A-Fa-f]{3,8}\b|rgba?\(/.test(screen), false);
check('le champ ne cherche pas à la frappe', /onChange=\{[^}]*setAsked/.test(screen), false);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
