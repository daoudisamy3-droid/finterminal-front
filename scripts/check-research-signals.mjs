/**
 * Contrôle du catalogue des signaux de la littérature
 * (`/research/signals`, `/research/signals/{acronym}`).
 *
 * Entrée : `scripts/fixtures/research_signals_2026_12_12.json`, sorti des VRAIES
 * routes avec le vrai catalogue (`gen_research_signals_2026_12_12.py`).
 *
 *     node scripts/check-research-signals.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { EMPTY_RS_FILTERS, listParams, listView, sheetView } from '../src/utils/researchSignals.js';
import { FORBIDDEN_RS_WORDS } from '../src/components/tools/researchSignalsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(read('scripts/fixtures/research_signals_2026_12_12.json'));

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
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);

section('Paramètres : un filtre vide ne part pas');
check('ouverture', listParams(EMPTY_RS_FILTERS), { limit: 50, offset: 0 });
check('recherche d’un caractère ignorée', listParams({ ...EMPTY_RS_FILTERS, q: 'a' }), { limit: 50, offset: 0 });
check(
  'tous les filtres, noms de la route',
  listParams({ q: ' accr ', kind: 'Placebo', evidence: '4_not', category: 'accruals', data: 'Price', strict: true }, 50, 3),
  { limit: 50, offset: 50, q: 'accr', kind: 'Placebo', replication_in_op: '4_not', economic_category: 'accruals', data_category: 'Price', min_t_stat: 3 },
);

section('Liste');
const first = listView(FX.first);
const d = FX.first.data;
check('331 signaux, 50 lignes, coupé', [first.state, first.total, first.rows.length, first.truncated], ['ready', 331, 50, true]);
check('ordre servi', first.rows.map((r) => r.acronym), d.signals.map((s) => s.acronym));
check('comptes servis', [first.withTStat, first.atLeast196, first.atLeastThreshold, first.threshold], [208, 183, 133, 3]);
check('types traduits', first.byKind.map((k) => `${k.label} ${k.n}`), ['Prédicteur 212', 'Placebo 114', 'Écarté 5']);
check('date du jeu', first.datasetDate, '28/10/2026');
check('le sens servi est traduit', /ni une prévision/.test(first.meaning), true);
check('attribution et lien en https', [first.attribution === d.attribution, first.sourcePage], [true, d.source_page]);
const accruals = first.rows.find((r) => r.acronym === 'Accruals');
check('Accruals : référence et échantillon', [accruals.reference, accruals.sample], ['Sloan · 1996 · AR', '1962–1991']);
check('Accruals : rendement et t', [sp(accruals.returnText), accruals.tStatText, accruals.atLeast], ['+0,87 % par mois', '4,71', true]);
check('preuve traduite mot pour mot', [accruals.evidence, accruals.kind], ['nette', 'Prédicteur']);
const noReturn = first.rows.find((r) => r.acronym === 'AM');
check('rendement absent : « non publié », jamais 0', noReturn.returnText, 'non publié');
check('page suivante : l’offset servi', [listView(FX.second).offset, listView(FX.second).rows[0].acronym === first.rows[0].acronym], [50, false]);
check('placebos', [listView(FX.placebo).matches, listView(FX.placebo).rows.every((r) => r.kind === 'Placebo')], [114, true]);
check('t d’au moins 3', [listView(FX.strict).matches, listView(FX.strict).rows.every((r) => r.atLeast === true)], [133, true]);
check('recherche', [listView(FX.search).matches, listView(FX.search).truncated], [10, false]);
check('aucun résultat : un vrai zéro', [listView(FX.none).state, listView(FX.none).matches, listView(FX.none).rows.length], ['ready', 0, 0]);
check('source muette : phrase', [listView(FX.down).state, /ne répond pas/.test(listView(FX.down).reason)], ['unavailable', true]);
check('raison inconnue : son code', /xyz/.test(listView({ source: 'none', data: null, unavailable_reason: 'xyz' }).reason), true);
check('corps illisible', listView({ source: 'x', data: {} }).state, 'malformed');

section('Fiche');
const sheet = sheetView(FX.sheet_accruals);
check('définition servie telle quelle', sheet.definition, FX.sheet_accruals.data.signal.detailed_definition);
check('code gardé à côté de la traduction', [sheet.evidence, sheet.evidenceCode], ['nette', '1_clear']);
const labels = sheet.construction.map(([label]) => label);
check('pas de ligne vide (filtre de quantile absent)', labels.includes('Filtre de quantile'), false);
check('reproduction traduite avec son code', sheet.construction.find(([l]) => l === 'Reproduction par le catalogue')[1], 'bonne (1_good)');
const bm = sheetView(FX.sheet_bm);
check('BM : ni t ni rendement, aucun avis sur le seuil', [bm.tStatText, bm.returnText, bm.atLeast], ['non publié', 'non publié', null]);
check('acronyme inconnu : la route répond 404', FX.sheet_unknown.status, 404);
check('404 rendu en valeur', sheetView({ notFound: true }).state, 'unknown');
check('source muette', sheetView(FX.sheet_down).state, 'unavailable');

section('Aucun avis dans les textes de l’écran');
const texts = [
  'src/components/tools/researchSignalsLabels.js',
  'src/components/tools/ResearchSignalsSection.jsx',
  'src/utils/researchSignals.js',
].map((f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/export const FORBIDDEN_RS_WORDS = \[[\s\S]*?\];/, '').toLowerCase());
check('aucun mot de conseil', FORBIDDEN_RS_WORDS.filter((w) => texts.some((t) => t.includes(w))), []);
check('aucune couleur de gain ou de perte', texts.some((t) => /semantic-(positive|negative)/.test(t)), false);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
