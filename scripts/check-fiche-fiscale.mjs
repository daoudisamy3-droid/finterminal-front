/**
 * La fiche fiscale du compte (F54) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/fiche_fiscale_2026_12_01.json`, produite par la VRAIE
 * route `GET /api/v1/portfolio/tax-sheet` du back sur des opérations d'EXEMPLE
 * (`gen_fiche_fiscale_2026_12_01.py`).
 *
 *     node scripts/check-fiche-fiscale.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { taxSheetView } from '../src/utils/taxSheet.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'fiche_fiscale_2026_12_01.json'), 'utf-8'));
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
const view = (k) => taxSheetView(FX[k].body);
const flat = (s) => s.replace(/\s/g, ' ');

console.log('La fixture sort de la vraie route');
check('trois réponses à 200', ['lines', 'mute', 'empty'].map((k) => FX[k]._http_status), [200, 200, 200]);

console.log('\nLes règles');
const v = view('lines');
const body = FX.lines.body;
check('établies et à vérifier, comptes servis', [v.established.length, v.toVerify.length], [body.counts.established, body.counts.to_verify]);
const rules = [...v.established, ...v.toVerify];
check('chaque règle a un libellé propre', rules.some((r) => r.label === 'Autre point de la fiche'), false);
check('chaque règle a sa source ou le dit', rules.every((r) => typeof r.source === 'string' && r.source.length > 0), true);
check('un point à vérifier ne porte aucune valeur', v.toVerify.every((r) => r.value === null), true);
const value = (key) => flat(rules.find((r) => r.key === key).value);
check('taux, date, seuils', [value('pfu_rate'), value('social_rate_from'), value('dispense_threshold').includes('50 000')], ['31,4 %', '01/01/2026', true]);
check('amende par compte', value('form_3916_fine').includes('par compte'), true);
check('source muette sur le point : dite', rules.find((r) => r.key === 'social_levies_below_threshold_foreign_payer').source.includes('n’en dit rien'), true);
check('sans source', rules.find((r) => r.key === 'form_2042_2027_deadline').source, 'aucune source publiée');

console.log('\nLes dates 2778-DIV');
check('une ligne par ligne servie, ordre servi', v.schedule.map((r) => r.ticker), body.schedule_2778_div.lines.map((r) => r.ticker));
check('deux conditions en clair', v.conditions.length, 2);
check('week-end non traité', v.weekendHandled, false);
const missing = v.schedule.filter((r) => r.paidOn === '—');
check('sans paiement saisi : aucune date, raison dite', missing.every((r) => r.dueOn === '—' && r.dueNote && r.received === '—'), true);
check('deux raisons distinctes', new Set(missing.map((r) => r.dueNote)).size, 2);

console.log('\nLe constat sur les versements');
check('trois lectures distinctes', v.judged.map((r) => r.proof.split(' :')[0]), ['aucun prélèvement français', 'ne prouve rien', 'non jugé']);
check('comptes et seuil', [v.proving, v.judgedCount, flat(v.threshold)], [1, 3, '81,4 %']);

console.log('\nSource muette, carnet vide');
check('titre non vérifié nommé', view('mute').unchecked, ['RIO']);
const empty = view('empty');
check('carnet vide : règles là, aucune ligne', [empty.established.length, empty.schedule.length, empty.judged.length], [8, 0, 0]);

console.log('\nNi code, ni fichier, ni verdict');
const texts = ['lines', 'mute'].map((k) => JSON.stringify(view(k)).replace(/"(key|id)":"[^"]*",?/g, ''));
check('aucun code ni fichier à l’écran', texts.some((t) => /\.md\b|_not_|_gross|_france|_threshold|to_verify/.test(t)), false);
check('code inconnu : toujours dit',
  taxSheetView({ items: [{ item: 'neuf', value: 3, status: 'x', source: 'inconnu.md' }], french_levy: { judged: [{ reason: 'neuf' }] }, schedule_2778_div: { conditional_on: ['neuf'], lines: [{ due_unavailable_reason: 'neuf' }] } }).state,
  'ready');
check('chargement, erreur, corps illisible',
  [taxSheetView(undefined, { isLoading: true }).state, taxSheetView(undefined, { isError: true }).state, taxSheetView({}).state],
  ['loading', 'failed', 'malformed']);

const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = [
  'src/utils/taxSheet.js',
  'src/components/portfolio/TaxSheetCard.jsx',
  'src/components/portfolio/taxSheetLabels.js',
  'src/hooks/useTaxSheet.js',
].map((p) => strip(read(p))).join('\n');
check('aucune somme, aucun tri', /\.reduce\(|\.sort\(|\+=\s*r\./.test(code), false);
check('aucune écriture', /useMutation|\.post\(|\.put\(|createTransaction/i.test(code), false);
check('jamais « en retard de déclaration » ni « à payer »', /manquée le|à payer|vous devez|tu dois/i.test(code), false);
check('la page le monte', read('src/pages/PortfolioPage.jsx').includes('<TaxSheetCard />'), true);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
