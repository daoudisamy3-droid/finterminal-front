// R45-2 : les 6-K lus sur la fixture de la VRAIE route
// (`scripts/fixtures/foreign_reports_2026_12_01.json`).
import { readFileSync } from 'node:fs';
import { foreignReportsView } from '../src/utils/foreignReports.js';
import { ABSENT_REASONS, NO_SUBJECT } from '../src/components/calendar/foreignReportsLabels.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FIX = JSON.parse(read('scripts/fixtures/foreign_reports_2026_12_01.json'));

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
const view = (key) => foreignReportsView(asFetched(FIX[key]));

const rio = view('RIO');
check('RIO : contenu', rio.state, 'content');
check('RIO : total servi', rio.total, FIX.RIO.foreign_reports.total);
check('RIO : 20 au defaut, liste coupee', [rio.reports.length, rio.truncated], [20, true]);
// Releve au MCP de production le 2026-12-01 : 25 depots, le plus recent celui-ci.
check('RIO : total de production', rio.total, 25);
check('RIO : plus recent de production', rio.reports[0].id, '0000863064-26-000043');
check('RIO : ordre servi', rio.reports.map((r) => r.id), FIX.RIO.foreign_reports.reports.map((r) => r.accession_no));
check('RIO : document principal', rio.reports[0].mainUrl,
  'https://www.sec.gov/Archives/edgar/data/863064/000086306426000043/form6k2026oct.htm');
check('RIO : le document principal n’est pas repete dans les pieces',
  rio.reports[0].pieces.length, FIX.RIO.foreign_reports.reports[0].documents.length - 1);
check('RIO : tous les liens vers la SEC',
  rio.reports.every((r) => [r.mainUrl, r.indexUrl, ...r.pieces.map((p) => p.url)].every((u) => u.startsWith('https://www.sec.gov/'))),
  true);
check('RIO : pas de retard', rio.checked.staleDays, null);

const all = view('RIO_all');
check('RIO entier', [all.reports.length, all.truncated], [25, false]);
check('Retard : age servi', view('RIO_stale').checked.staleDays, FIX.RIO_stale.foreign_reports.checked_age_days);
check('VOXR', [view('VOXR').state, view('VOXR').total], ['content', FIX.VOXR.foreign_reports.total]);

const eog = view('EOG');
check('EOG : zero LU', [eog.state, eog.since], ['none', FIX.EOG.foreign_reports.window_start]);

const crwd = view('CRWD');
check('CRWD : non relu, phrase du serveur', [crwd.state, crwd.reason], ['absent', FIX.CRWD.foreign_reports_detail]);
const mute = view('store_unreachable');
check('Base muette', [mute.state, mute.reason], ['absent', ABSENT_REASONS.store_unreachable]);
check('Hors US : refus', view('AIXA.DE').state, 'refused');
check('Code inconnu garde',
  foreignReportsView({ foreign_reports: null, foreign_reports_unavailable_reason: 'xyz' }).reason, 'Non relu (xyz).');
check('Corps d’avant #536 : rien', foreignReportsView({ data: {} }).state, 'unserved');
check('Erreur', foreignReportsView(undefined, { isError: true }).state, 'failed');
check('Lien hors SEC ecarte',
  foreignReportsView({
    foreign_reports: { total: 1, reports: [{ documents_base_url: 'http://ailleurs/', primary_document: 'a.htm', index_url: 'javascript:x', documents: [] }] },
  }).reports[0],
  { id: null, form: null, filed: null, mainUrl: null, indexUrl: null, pieces: [], graphics: null });

// Le sujet n’est jamais ecrit, et rien n’est compte ni trie ici.
const code = ['src/utils/foreignReports.js', 'src/components/calendar/ForeignReportsCard.jsx']
  .map(read).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/ .*$/gm, '');
check('Aucun sujet lu', /\.subject/.test(code), false);
check('Aucun tri ni somme', /\.sort\(|\.reduce\(/.test(code), false);
check('Les phrases ecrites pour la machine ne sont pas montrees', /subject_detail|zero_meaning/.test(code), false);
check('« sujet non extrait »', NO_SUBJECT, 'sujet non extrait');
check('Carte montee au defilement',
  /<LazySection id="calendar-foreign-reports">/.test(read('src/pages/ticker-tabs/CalendarTab.jsx')), true);

console.log(`${passed}/${passed + failed} verifications passent`);
process.exit(failed ? 1 : 0);
