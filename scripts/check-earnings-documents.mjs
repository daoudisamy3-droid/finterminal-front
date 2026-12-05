// F63 : les rapports et communiqués 10-Q / 10-K lus sur la fixture de la VRAIE
// route (`scripts/fixtures/earnings_documents_2026_12_05.json`).
import { readFileSync } from 'node:fs';
import { documentTextView, earningsDocumentsView } from '../src/utils/earningsDocuments.js';
import { AFTER_NOTE, AFTER_TITLE } from '../src/components/calendar/earningsDocumentsLabels.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FIX = JSON.parse(read('scripts/fixtures/earnings_documents_2026_12_05.json'));

let passed = 0;
let failed = 0;
function check(label, got, want) {
  if (JSON.stringify(got) === JSON.stringify(want)) {
    passed += 1;
    return;
  }
  failed += 1;
  console.log(`ECHEC ${label} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
}

const asFetched = (e) =>
  e._http_status === 404 && e.error === 'out_of_coverage'
    ? { unavailable: true, detail: e.detail, symbol: e.symbol }
    : e;
const list = (key) => earningsDocumentsView(asFetched(FIX[key]));
const doc = (key) => documentTextView(FIX[key]);

const ttan = list('TTAN');
check('TTAN : contenu', ttan.state, 'content');
check('TTAN : huit rapports, ordre servi', ttan.reports.map((r) => r.accession),
  FIX.TTAN.data.reports.map((r) => r.accession_number));
// Releve au MCP de production le 2026-12-05.
check('TTAN : le 2.02 apres le dernier rapport', ttan.after.map((e) => [e.filed, e.accession, e.noExhibit]),
  [['2026-12-03', '0001638826-26-000122', false]]);
check('TTAN : communique apparie', ttan.reports[0].release.filed, '2026-09-08');
check('TTAN : aucun autre 2.02', ttan.others, []);

const eog = list('EOG');
check('EOG : autres 2.02, comptes servis', eog.others.length, FIX.EOG.data.other_item_202.length);
check('EOG : sans 9.01, aucune piece', eog.others.filter((e) => e.noExhibit).length,
  FIX.EOG.data.other_item_202.filter((e) => e.has_item_901 === false).length);

const rio = list('RIO');
check('RIO : etranger', [rio.state, /6-K/.test(rio.reason)], ['none', true]);
check('Hors US : refus', list('AIXA.DE').state, 'refused');
check('Chargement', earningsDocumentsView(undefined, { isLoading: true }).state, 'pending');
check('Erreur', earningsDocumentsView(undefined, { isError: true }).state, 'failed');
check('Corps illisible', earningsDocumentsView({ data: null }).state, 'malformed');

const pending = doc('TTAN_pending');
check('Texte du 2.02 : tel que servi', [pending.state, pending.text === FIX.TTAN_pending.data.text], ['content', true]);
check('Texte du 2.02 : lien SEC', pending.source.url, FIX.TTAN_pending.data.source_document.edgar_url);
check('Parties EOG', [[doc('EOG_release_1').part, doc('EOG_release_1').parts], doc('EOG_release_2').part], [[1, 2], 2]);
const mdna = doc('TTAN_mdna');
check('MD&A illisible : raison et classe', [mdna.state, mdna.reason.includes('AttributeError'), mdna.source.url !== null],
  ['absent', true, true]);
check('Raison inconnue : son code', documentTextView({ data: { text: null, unavailable_reason: 'xyz' } }).reason,
  'Texte non servi (xyz).');
check('Lien hors SEC ecarte',
  documentTextView({ data: { text: 'a', part: 1, parts: 1, source_document: { edgar_url: 'javascript:x' } } }).source.url, null);
check('Texte : panne', documentTextView(undefined, { isError: true }).state, 'failed');
check('Texte : corps illisible', documentTextView({ data: {} }).state, 'malformed');

check('Le 2.02 en attente n’est jamais appele « communique »', /communiqu/i.test(AFTER_TITLE + AFTER_NOTE), false);

const code = ['src/utils/earningsDocuments.js', 'src/components/calendar/EarningsDocumentsCard.jsx']
  .map(read).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*$/gm, '');
check('Aucun tri ni somme', /\.sort\(|\.reduce\(/.test(code), false);
check('Aucun resume ni coupe du texte', /\.slice\(|substring|substr\(/.test(code), false);
check('Carte montee au defilement',
  /<LazySection id="calendar-earnings-documents">/.test(read('src/pages/ticker-tabs/CalendarTab.jsx')), true);

console.log(`${passed}/${passed + failed} verifications passent`);
process.exit(failed ? 1 : 0);
