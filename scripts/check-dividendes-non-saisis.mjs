/**
 * Les dividendes versés mais pas saisis (F51) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/dividendes_non_saisis_2026_12_01.json`, produite par la
 * VRAIE route `GET /api/v1/portfolio/dividends/unrecorded` du back avec le vrai
 * `YFinanceService` sur des opérations d'EXEMPLE
 * (`gen_dividendes_non_saisis_2026_12_01.py`).
 *
 *     node scripts/check-dividendes-non-saisis.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { unrecordedView } from '../src/utils/unrecordedDividends.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'dividendes_non_saisis_2026_12_01.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');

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
const view = (k) => unrecordedView(FX[k].body);

console.log('La fixture sort de la vraie route');
check('cinq réponses à 200', ['lines', 'mute', 'mute_all_clear', 'mixed', 'empty'].map((k) => FX[k]._http_status), [200, 200, 200, 200, 200]);

console.log('\nOublis et attente, dans l’ordre servi');
const v = view('lines');
check('deux oublis, une attente', [v.missing.map((r) => r.ticker), v.awaiting.map((r) => r.ticker)], [['RIO', 'EOG'], ['MSFT']]);
check('dates servies, sans calcul', [v.missing[0].exDate, v.awaiting[0].paidBy], ['14/08/2026', '30/12/2026']);
check('délai et date de vérification servis', [v.paidWithinDays, v.asOf], [41, '01/12/2026']);
check('pas de « tout va bien »', v.allClear, false);

console.log('\nUne source muette n’est jamais « aucun »');
const mute = view('mute_all_clear');
check('ligne nommée, aucun oubli, mais pas « tout va bien »', [mute.unverified, mute.missing.length, mute.allClear], [['RIO'], 0, false]);
check('muette à côté d’oublis', [view('mute').unverified, view('mute').missing.map((r) => r.ticker)], [['RIO'], ['EOG']]);

console.log('\nDevise inconnue et carnet vide');
const mixed = view('mixed').missing[0];
check('montant nu et signalé', [mixed.currencyUnknown, mixed.gross], [true, '6,33']);
check('vide : tout va bien', view('empty').allClear, true);

console.log('\nLes autres états');
check('chargement, erreur, corps illisible',
  [unrecordedView(undefined, { isLoading: true }).state, unrecordedView(undefined, { isError: true }).state, unrecordedView({}).state],
  ['loading', 'failed', 'malformed']);

console.log('\nLecture seule, aucune somme');
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = [
  'src/utils/unrecordedDividends.js',
  'src/components/portfolio/UnrecordedDividends.jsx',
  'src/hooks/useUnrecordedDividends.js',
].map((p) => strip(read(p))).join('\n');
check('aucune somme, aucun tri', /\.reduce\(|\.sort\(|\+=/.test(code), false);
check('aucune écriture', /useMutation|\.post\(|\.put\(|createTransaction/i.test(code), false);
check('aucune couleur sémantique', /semantic-|TrendBadge/.test(code), false);
check('la page le monte en Synthèse et en DCA', (read('src/pages/PortfolioPage.jsx').match(/<UnrecordedDividends \/>/g) ?? []).length, 2);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
