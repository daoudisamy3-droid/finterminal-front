/**
 * Vérification du bloc « Risque géopolitique » de la page Macro (F119,
 * `/macro/geopolitical-risk`, back `#1029`).
 *
 * Entrée : `scripts/fixtures/macro_geopolitical_2026_12_12.json`, sorti de la
 * VRAIE route du back avec le VRAI lecteur des fichiers des auteurs (réseau réel
 * le 2026-12-12), produit par `gen_macro_geopolitical_2026_12_12.py`.
 *
 *     node scripts/check-macro-geopolitical.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { geopoliticalView, gprDateText, gprValueText } from '../src/utils/macroGeopolitical.js';
import { FORBIDDEN_GPR_WORDS, GPR_FREQUENCIES, gprUnavailableSentence } from '../src/components/macro/geopoliticalLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(read('scripts/fixtures/macro_geopolitical_2026_12_12.json'));
const clone = (o) => JSON.parse(JSON.stringify(o));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}

const daily = geopoliticalView(FX.daily);
check('quotidien prêt', daily.state, 'ready');
check('quotidien : un seul indice', daily.indexes.map((i) => [i.key, i.base]), [['gpr', '1985-2019 = 100']]);
check('dernière observation', daily.lastDateText, '07/12/2026');
check('total, faits, menaces', daily.indexes[0].series.map((s) => [s.label, s.latestText]), [
  ['Total', '167,10'],
  ['Faits', '254,78'],
  ['Menaces', '114,43'],
]);
check('365 points servis, dans l’ordre', [daily.indexes[0].points.length, daily.served], [365, 365]);
check('le dernier point est la dernière observation', daily.indexes[0].points.at(-1).date, '2026-12-07');
check('source citée', [daily.license, daily.citation.startsWith('Caldara'), daily.sourcePage.startsWith('https://')], ['CC BY', true, true]);

const monthly = geopoliticalView(FX.monthly);
check('mensuel : deux indices, l’historique d’abord', monthly.indexes.map((i) => [i.key, i.base]), [
  ['gprh', '1900-2019 = 100'],
  ['gpr', '1985-2019 = 100'],
]);
check('mois écrit sans jour', monthly.lastDateText, '11/2026');
check('l’historique part de 1900', monthly.indexes[0].points[0].date, '1900-01-01');
check('l’indice actuel part de 1985, jamais prolongé avant', monthly.indexes[1].points[0].date, '1985-01-01');
check('les deux ne sont pas raccordés', monthly.indexes.map((i) => i.series.map((s) => s.key)), [
  ['gprh', 'gprh_acts', 'gprh_threats'],
  ['gpr', 'gpr_acts', 'gpr_threats'],
]);
check('chaque indice garde SA valeur', monthly.indexes.map((i) => i.series[0].latestText), ['104,63', '119,04']);
check('tout le mensuel tient dans la demande', [monthly.served, GPR_FREQUENCIES[1].points >= monthly.available], [1523, true]);

for (const [name, text] of [
  ['network_error', 'Le site des auteurs n’a pas répondu.'],
  ['http_503', 'Le site des auteurs a répondu en erreur (503).'],
  ['file_unexpected_shape', 'Le fichier des auteurs a changé de forme : rien n’est lu plutôt que mal lu.'],
  ['client_missing', 'Le serveur n’a pas de lecteur pour cette source : rien n’a été demandé.'],
]) {
  const view = geopoliticalView(FX[name]);
  check(`${name} : sa phrase`, [view.state, view.unavailableReasonLabel], ['unavailable', text]);
}
check('raison inconnue : son code', gprUnavailableSentence('x_y'), 'Source non lue (x_y).');
check('corps illisible', geopoliticalView({ source: 'gpr_authors', data: {} }).state, 'malformed');
const emptied = clone(FX.daily);
emptied.data.history = [];
check('aucune observation', geopoliticalView(emptied).state, 'empty');
check('valeur absente : « — », jamais 0', [gprValueText(null), gprValueText(0)], ['—', '0,00']);
check('date illisible : « — »', gprDateText(null), '—');

check('la section suit les détroits', MACRO_SECTIONS[MACRO_SECTIONS.findIndex((s) => s.id === 'geopolitique') - 1].id, 'detroits');

const code = ['src/components/macro/GeopoliticalSection.jsx', 'src/utils/macroGeopolitical.js']
  .map((f) => read(f).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''))
  .join('\n')
  .toLowerCase();
const found = FORBIDDEN_GPR_WORDS.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'u').test(code));
check('aucun mot de jugement à l’écran', found, []);
check('aucune couleur de gain ou de perte, aucune ligne de référence', /greenMid|redMid|semantic-|ReferenceLine|#[0-9a-f]{6}/i.test(code), false);

console.log(failures ? `\n${failures}/${checks} en échec` : `\n${checks}/${checks} vérifications passent`);
process.exit(failures ? 1 : 0);
