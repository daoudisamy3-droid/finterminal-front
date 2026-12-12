/**
 * Contrôle des cours mensuels de la Banque mondiale
 * (`/macro/commodities/pink-sheet`, `/series`, `/definitions`).
 *
 * Entrée : `scripts/fixtures/pink_sheet_2026_12_12.json`, sorti des VRAIES
 * routes avec le vrai classeur (`gen_pink_sheet_2026_12_12.py`).
 *
 *     node scripts/check-pink-sheet.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  catalogueView,
  definitionsView,
  monthText,
  notesMatching,
  seriesView,
  updatedText,
} from '../src/utils/pinkSheet.js';
import { FORBIDDEN_PS_WORDS, PS_CAVEATS } from '../src/components/markets/commodities/pinkSheetLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(read('scripts/fixtures/pink_sheet_2026_12_12.json'));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);
// Intl fr-FR sépare les milliers par une espace fine ou insécable selon la version.
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);

section('Dates : lues sur la chaîne servie, sans horloge');
check('période → mois en toutes lettres', monthText('2026M11'), 'novembre 2026');
check('période illisible → telle quelle', monthText('2026Q1'), '2026Q1');
check('période absente → tiret', monthText(null), '—');
check('date du classeur traduite', updatedText('December 02, 2026'), '2 décembre 2026');
check('autre forme → telle quelle', updatedText('2026-12-02'), '2026-12-02');
check('absente → null', updatedText(null), null);

section('Catalogue');
const cat = catalogueView(FX.catalogue);
check('71 séries, ordre servi', [cat.state, cat.options.length], ['ready', 71]);
check('ordre servi conservé', cat.options.map((o) => o.key), FX.catalogue.data.catalogue.map((s) => s.key));
check('le Brent est proposé à l’ouverture', cat.defaultKey, 'crude_oil_brent');
check('date du classeur', cat.updatedText, '2 décembre 2026');
check('source muette : raison libellée', (() => {
  const v = catalogueView(FX.down);
  return [v.state, v.unavailableReason, typeof v.unavailableReasonLabel];
})(), ['unavailable', 'network_error', 'string']);
check('client absent', catalogueView(FX.client_missing).state, 'unavailable');
check('raison HTTP', /404/.test(catalogueView({ source: 'none', data: null, unavailable_reason: 'http_404' }).unavailableReasonLabel), true);
check('corps illisible', catalogueView({ source: 'x', data: {} }).state, 'malformed');

section('Une série');
const brent = seriesView(FX.brent, 'crude_oil_brent');
check('Brent : dernière valeur et son mois', [sp(brent.latestText), brent.latestMonth], ['95,30', 'novembre 2026']);
check('unité servie, sans parenthèses', [brent.unit, brent.isUsdPrice], ['$/bbl', true]);
check('120 mois demandés, coupés', [brent.points.length, brent.truncated, brent.missingMonths], [120, true, 0]);
check('tableau : les 12 derniers mois, le plus récent d’abord', [brent.recent.length, brent.recent[0].month, brent.recent[11].month], [12, 'novembre 2026', 'décembre 2025']);

const index = seriesView(FX.index, 'natural_gas_index');
check('un indice n’est pas un prix en dollars', [index.unit, index.isUsdPrice], ['2010=100', false]);

const holed = seriesView(FX.holes, 'sawnwood_cameroon');
const served = FX.holes.data.series.sawnwood_cameroon.history;
check('mois sans valeur : comptés', holed.missingMonths, 252);
check('… présents sur l’axe en null, jamais 0', [holed.points.length - served.length, holed.points.filter((p) => p.value === null).length], [252, 252]);
check('… et aucune valeur servie n’est changée', holed.points.filter((p) => p.value !== null).map((p) => p.value), served.map((p) => p.value));
check('clé inconnue : nommée, aucune valeur', seriesView(FX.unknown, 'pas_une_serie').state, 'unknown');
check('source muette', seriesView(FX.down, 'crude_oil_brent').state, 'unavailable');
check('corps illisible', seriesView({ source: 'x', data: {} }, 'a').state, 'malformed');

section('Définitions');
const defs = definitionsView(FX.definitions);
check('107 notes, comptes servis', [defs.state, defs.notes.length, defs.count, defs.flagged], ['ready', 107, 107, FX.definitions.data.flagged]);
check('texte repris tel quel', defs.notes[1].text, FX.definitions.data.notes[1].text);
check('sans saisie : toutes', notesMatching(defs.notes, '  ').length, 107);
check('filtre sans casse', notesMatching(defs.notes, 'COAL').length > 0, true);
check('filtre sans résultat', notesMatching(defs.notes, 'zzzz').length, 0);
check('source muette', definitionsView(FX.down).state, 'unavailable');

section('Branchement');
check('bloc sous LazySection', read('src/pages/MarketsPage.jsx').includes('<LazySection id="matieres-mensuelles">'), true);
check('trois routes au fetcher', ['pink-sheet\'', 'pink-sheet/series\'', 'pink-sheet/definitions\''].map((s) => read('src/lib/api.js').includes(s)), [true, true, true]);
check('plus aucune en attente', read('src/navigation/manifest.js').includes('F113 :'), false);

section('Aucun verdict, aucune couleur directionnelle');
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const FILES = {
  'pinkSheetLabels.js': read('src/components/markets/commodities/pinkSheetLabels.js').replace(/export const FORBIDDEN_PS_WORDS = \[[\s\S]*?\];/, ''),
  'pinkSheet.js': read('src/utils/pinkSheet.js'),
  'PinkSheetBlock.jsx': read('src/components/markets/commodities/PinkSheetBlock.jsx'),
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('élevé').test('un niveau élevé ici'), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_PS_WORDS.filter((w) => wordRe(w).test(code)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|pnlTextHex|heatmapColors|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
  check(`${name} : ni 0 à la place d’un null, ni raccord de courbe`, /\|\| 0\b|\?\? 0\b|connectNulls(?!=\{false\})/.test(code), false);
}
check('réserves affichées', PS_CAVEATS.length, 3);

section('Déclaration');
check('check:pink-sheet déclaré', JSON.parse(read('package.json')).scripts['check:pink-sheet'], 'node scripts/check-pink-sheet.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
