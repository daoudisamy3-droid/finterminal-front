/**
 * Industrie Fama-French (48) dans le Screener (R62-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/screener_ff48_2026_11_18.json`, produite par les vraies
 * routes `GET /api/v1/screener` et `GET /api/v1/screener/options` du back
 * (`main` après `#387`) sur une base SQLite en mémoire dont les lignes sont
 * RECOPIÉES des corps de production lus au MCP le 2026-11-18
 * (`gen_screener_ff48_2026_11_18.py`). Une ligne dérivée, nommée : PESI sans
 * code SIC. Témoin : `fixtures/screener_ff48_prod_2026_11_18.json`.
 *
 *     node scripts/check-screener-ff48.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  ff48CellView,
  ff48Industries,
  ff48OptionLabel,
  ff48Served,
  ff48SourceView,
} from '../src/utils/famaFrench.js';
import { FF48_REASONS } from '../src/components/screener/famaFrenchLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'screener_ff48_2026_11_18.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'screener_ff48_prod_2026_11_18.json'), 'utf-8'));
const FILES = [
  'src/utils/famaFrench.js',
  'src/components/screener/famaFrenchLabels.js',
  'src/components/screener/FamaFrenchFilter.jsx',
  'src/components/screener/ScreenerTable.jsx',
  'src/pages/ScreenerPage.jsx',
];
const SRC = Object.fromEntries(FILES.map((p) => [p, readFileSync(join(HERE, '..', p), 'utf-8')]));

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

const OPT = FX.OPTIONS;
const PROD_OPT = PROD.screener_options_ff48;
const IND = ff48Industries(OPT);
const PROD_IND = ff48Industries(PROD_OPT);
const bySymbol = (body) => Object.fromEntries(body.items.map((i) => [i.symbol, i]));

console.log('Le menu : les industries servies, dans l’ordre servi');
check('options servies par la vraie route', ff48Served(OPT), true);
check('deux industries peuplées dans la base, ordre de la source', IND.map((e) => e.code), ['Oil', 'Util']);
check('effectifs de la vraie route', IND.map((e) => e.count), [8, 1]);
check('libellé d’option : libellé publié et effectif', ff48OptionLabel(IND[0]), 'Petroleum and Natural Gas (8)');
check('production : 47 industries proposées', PROD_IND.length, 47);
check('production : le fourre-tout « Other » n’est jamais proposé',
  PROD_IND.some((e) => e.code === 'Other' || e.number === 48), false);
check('production : ordre servi = numéros croissants, jamais retrié',
  PROD_IND.map((e) => e.number), PROD_OPT.ff48_industries.map((e) => e.number));
check('production : « Oil » compte 138 lignes dans toute la base', ff48OptionLabel(PROD_IND.find((e) => e.code === 'Oil')),
  'Petroleum and Natural Gas (138)');
check('production : « Fin » au-dessus de mille, séparateur français',
  ff48OptionLabel(PROD_IND.find((e) => e.code === 'Fin')), `Trading (1${' '}083)`);
check('le libellé servi de la vraie route = celui de la production',
  IND.map((e) => e.label), IND.map((e) => PROD_IND.find((p) => p.code === e.code).label));
check('serveur d’avant #387 : rien n’est proposé', [ff48Served({}), ff48Industries({})], [false, []]);
check('entrée sans code ou sans effectif écartée',
  ff48Industries({ ff48_industries: [{ code: 'Oil', count: 3 }, { code: '', count: 1 }, { code: 'X', count: null }] })
    .map((e) => e.code), ['Oil']);

console.log('\nLe filtre envoyé est le code de la source');
const oil = FX.OIL;
check('ff48=Oil : 8 lignes, toutes rangées « Oil » n° 30',
  [oil.total, oil.items.every((i) => i.ff48 === 'Oil' && i.ff48_number === 30)], [8, true]);
check('insensible à la casse (ff48=oil) : mêmes lignes', FX.OIL_LOWERCASE.items.map((i) => i.symbol), oil.items.map((i) => i.symbol));
check('« Other » refusé en 422 par la route', FX.OTHER_REFUSED._http_status, 422);
check('code inconnu refusé en 422, la phrase nomme les valeurs acceptées',
  [FX.UNKNOWN_REFUSED._http_status, /Valeurs accept/.test(FX.UNKNOWN_REFUSED.detail)], [422, true]);
check('la page envoie le code tel quel, seulement s’il est choisi',
  /if \(discoveryFilters\.ff48\) next\.ff48 = discoveryFilters\.ff48;/.test(SRC['src/pages/ScreenerPage.jsx']), true);
check('la valeur d’une option est le code servi', /value=\{entry\.code\}/.test(SRC['src/components/screener/FamaFrenchFilter.jsx']), true);

console.log('\nLa cellule : libellé publié, ou la raison de l’absence');
const all = bySymbol(FX.ALL);
const eog = ff48CellView(all.EOG, IND);
check('EOG : « Petroleum and Natural Gas »', [eog.state, eog.text], ['classified', 'Petroleum and Natural Gas']);
check('EOG : numéro, code et SIC au survol', eog.title, 'Fama-French n° 30 · code Oil · SIC 1311');
check('CVX (SIC 2911, division manufacturière) et EOG (1311, extractive) : même industrie',
  [all.CVX.sic_division, all.EOG.sic_division, ff48CellView(all.CVX, IND).text], ['D', 'B', 'Petroleum and Natural Gas']);
const am = ff48CellView(all.AM, IND);
check('AM : secteur « Energy », industrie servie « Utilities » — lue par le code, jamais par le secteur',
  [all.AM.sector, am.text], ['Energy', 'Utilities']);
const clh = ff48CellView(all.CLH, IND);
check('CLH (SIC 4955, fourre-tout) : pas d’industrie, raison au survol',
  [clh.state, clh.text, clh.title], ['unclassified', '—', `SIC 4955 : ${FF48_REASONS.unclassified}`]);
check('la raison nomme le fourre-tout « Other »', /« Other »/.test(clh.title), true);
const pesi = ff48CellView(all.PESI, IND);
check('PESI (dérivé, sans SIC) : autre raison', [pesi.state, pesi.title], ['no_sic', FF48_REASONS.no_sic]);
check('champ absent (serveur d’avant #387) : non servi, jamais « non classé »',
  ff48CellView({ symbol: 'X', sic: 1311 }, IND).state, 'not_served');
check('code servi absent de la liste : le code brut, pas un libellé inventé',
  ff48CellView({ ff48: 'Gold', ff48_number: 27, sic: 1040 }, IND).text, 'Gold');
check('options pas encore chargées : le code brut',
  ff48CellView(all.EOG, []).text, 'Oil');
check('trois raisons distinctes', new Set(Object.values(FF48_REASONS)).size, 3);

console.log('\nRecoupement avec la production (MCP, 2026-11-18)');
const prodRows = Object.fromEntries(
  Object.values(PROD).filter((b) => b && b.items).flatMap((b) => b.items).map((r) => [r.symbol, r])
);
const same = Object.values(all).filter((r) => r.symbol !== 'PESI').map((r) =>
  [r.symbol, r.sic, r.ff48, r.ff48_number].join('|') ===
  [r.symbol, prodRows[r.symbol].sic, prodRows[r.symbol].ff48, prodRows[r.symbol].ff48_number].join('|'));
check('les 10 lignes non dérivées rendent le même SIC, code et numéro qu’en production', same, Array(10).fill(true));
check('production : 99 lignes « Oil » dans le périmètre par défaut, EOG 6ᵉ par capitalisation',
  [PROD.screener_ff48_oil_by_market_cap.total, PROD.screener_ff48_oil_by_market_cap.items.findIndex((r) => r.symbol === 'EOG') + 1],
  [99, 6]);
check('vraie route : même ordre par capitalisation que la production',
  oil.items.map((i) => i.symbol), PROD.screener_ff48_oil_by_market_cap.items.map((i) => i.symbol));

console.log('\nLa source, telle que servie');
const src = ff48SourceView(OPT.ff48_source);
check('nom, lien https, copyright, date de lecture', src, {
  name: 'Kenneth R. French Data Library — Fama-French 48 industries (Siccodes48)',
  url: 'https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/Siccodes48.zip',
  copyright: 'Copyright © Eugene F. Fama and Kenneth R. French',
  readOn: '18/11/2026',
});
check('identique à la production', ff48SourceView(PROD_OPT.ff48_source), src);
check('bloc absent : aucune source écrite à la place du serveur', ff48SourceView(null), null);
check('lien non https : pas cliquable', ff48SourceView({ name: 'n', url: 'http://x' }).url, null);
check('le lien s’ouvre ailleurs, avec noopener',
  /target="_blank"\s+rel="noopener noreferrer"/.test(SRC['src/components/screener/FamaFrenchFilter.jsx']), true);

console.log('\nAucun verdict, aucun chiffre écrit en dur, aucune couleur');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const ours = ['src/utils/famaFrench.js', 'src/components/screener/famaFrenchLabels.js', 'src/components/screener/FamaFrenchFilter.jsx'];
const code = ours.map((p) => stripComments(SRC[p])).join('\n');
const JUDGMENT = ['signal', 'opportunité', 'recommande', 'acheter', 'vendre', 'meilleur', 'pire', 'attractif',
  'risqué', 'alerte', 'danger', 'conseil', 'favorable', 'défavorable'];
const hits = JUDGMENT.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').test(code));
check('aucun mot de jugement dans les trois fichiers', hits, []);
check('aucun effectif ni total écrit en dur (138, 99, 47)', /\b(138|99|47)\b/.test(code), false);
check('aucune couleur sémantique ni hexadécimale', /semantic-(positive|negative|warning)|#[0-9a-fA-F]{3,6}\b/.test(code), false);
check('aucun tri de la liste servie', /\.sort\(/.test(code), false);
check('aucune table de libellés FF48 recopiée dans le front', /Petroleum|Pharmaceutical|Siccodes/.test(code), false);
check('la cellule passe par ff48CellView', /ff48CellView\(item, industries\)/.test(SRC['src/components/screener/ScreenerTable.jsx']), true);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
