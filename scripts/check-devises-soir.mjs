/**
 * F105 : du lundi au jeudi, de 17 h à New York à minuit à Londres, les colonnes
 * d'une devise s'arrêtent à la clôture et l'écran le dit (`last_row`, back D116).
 * `npm run check:devises-soir`. Corps de la VRAIE route lu dans la fenêtre :
 * `gen_forex_soir_2026_12_07.py`.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stoppedRowGroups } from '../src/utils/marketSession.js';
import { yearRangeGroups } from '../src/utils/yearRange.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const soir = JSON.parse(read('scripts/fixtures/forex_soir_2026_12_07.json')).forex.body.data;
const avant = JSON.parse(read('scripts/fixtures/base_52_semaines_2026_12_07.json')).forex.body.data;

let total = 0;
let failed = 0;
function check(label, actual, expected = true) {
  total += 1;
  if (JSON.stringify(actual) === JSON.stringify(expected)) return;
  failed += 1;
  console.error(`ECHEC ${label}\n  attendu ${JSON.stringify(expected)}\n  obtenu  ${JSON.stringify(actual)}`);
}

const items = (data) => Object.entries(data).map(([label, entry]) => ({ label, entry }));
const withRow = (data, change) =>
  Object.fromEntries(Object.entries(data).map(([k, e]) => [k, { ...e, last_row: { ...e.last_row, ...change } }]));
const MOMENT = 'cours du moment compris';
const CLOTURES = 'ceux des clôtures, pas des cours touchés en séance';

// --- La fixture porte bien le cas : dix paires, le cours n'est pas la dernière ligne.
check('fixture : dix paires', Object.keys(soir).length, 10);
for (const [k, e] of Object.entries(soir)) {
  check(`${k} : is_price false`, e.last_row.is_price, false);
  check(`${k} : cours différent de la clôture`, e.price !== e.last_row.value);
  check(`${k} : la courbe finit à la clôture`, e.sparkline_30d.at(-1), e.last_row.value);
}

// --- Le soir : un groupe daté, et la plage ne compte plus le cours du moment.
const pairs = Object.keys(soir);
check('soir : un groupe, daté', stoppedRowGroups(items(soir)), [{ day: '07/12', labels: pairs, all: true }]);
const range = yearRangeGroups(items(soir));
check('soir : une seule base de plage', range.length, 1);
check('soir : plage sans le cours du moment', range[0].text, CLOTURES);

// --- `true` ou champ absent : rien ne change.
for (const [nom, data] of [
  ['is_price true', withRow(soir, { is_price: true })],
  ['champ absent', avant],
  ['last_row null', Object.fromEntries(Object.entries(soir).map(([k, e]) => [k, { ...e, last_row: null }]))],
]) {
  check(`${nom} : aucune phrase`, stoppedRowGroups(items(data)), []);
  check(`${nom} : plage inchangée`, yearRangeGroups(items(data))[0].text.includes(MOMENT));
}
check('liste absente', stoppedRowGroups(undefined), []);
check('ligne sans corps', stoppedRowGroups([{ label: 'X', entry: null }]), []);

// --- Cas mêlés (dérivés) : les paires sont nommées, chaque date a sa phrase.
const [a, b, ...reste] = pairs;
const mele = { ...withRow(soir, { is_price: true }), [a]: soir[a] };
check('une seule paire arrêtée : nommée', stoppedRowGroups(items(mele)), [{ day: '07/12', labels: [a], all: false }]);
check('une seule paire arrêtée : deux bases de plage', yearRangeGroups(items(mele)).map((g) => g.labels.length), [1, 9]);
const deux = { ...soir, [b]: { ...soir[b], last_row: { ...soir[b].last_row, date: '2026-12-04' } } };
check('clôture du jour manquante : sa propre date', stoppedRowGroups(items(deux)), [
  { day: '07/12', labels: [a, ...reste], all: false },
  { day: '04/12', labels: [b], all: false },
]);
check('date absente : dite, jamais devinée', stoppedRowGroups(items(withRow(soir, { date: null })))[0].day, null);

// --- Les deux blocs de l'onglet rendent la phrase ; aucune horloge du navigateur.
for (const path of ['ForexTable', 'EurUsdHero']) {
  check(`${path} : rend la phrase`, read(`src/components/markets/forex/${path}.jsx`).includes('<StoppedRowNote'));
}
for (const path of ['src/utils/marketSession.js', 'src/components/markets/forex/StoppedRowNote.jsx']) {
  check(`${path} : aucune horloge`, /new Date|Date\.now|toLocale|Intl\./.test(read(path)), false);
}

console.log(failed ? `${failed} échec(s) sur ${total}` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
