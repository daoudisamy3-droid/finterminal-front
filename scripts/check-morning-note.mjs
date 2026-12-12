// Note du matin (F118) — vue pure, sur la sortie de la vraie route.
// `npm run check:morning-note`
import { readFileSync } from 'node:fs';
import { morningNoteView } from '../src/utils/morningNote.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/morning_note_2026_12_12.json'));

let total = 0;
let failed = 0;
function check(name, got, want) {
  total += 1;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failed += 1;
    console.log(`ECHEC ${name} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
  }
}
const flat = (s) => (typeof s === 'string' ? s.replace(/\s/g, ' ') : s);

const real = FX.reelle.body;
const v = morningNoteView(real);
const block = (view, id) => view.blocks.find((b) => b.id === id);

check('contenu', v.state, 'content');
check('six blocs dans l’ordre servi', v.blocks.map((b) => b.id), real.blocks.map((b) => b.id));
check('titres servis', v.blocks.map((b) => b.title), real.blocks.map((b) => b.libelle));
check('ancre tranchée dans la chaîne', v.asOf, '11/12');
check('composé à, en UTC', v.generated, '12/12 à 16:30 UTC');

const sectors = block(v, 'marches_secteurs');
check('onze secteurs, ordre servi', sectors.rows.map((r) => r.key), real.blocks[0].items.map((r) => r.symbol));
check(
  'secteur : la valeur servie, en pour cent',
  [sectors.rows[0].name, flat(sectors.rows[0].day.text), flat(sectors.rows[0].week.text)],
  ['Matériaux', '+0,22 %', '-5,19 %']
);
check('séance du bloc', sectors.session, 'Séance du 11/12');
check('alignée : rien de plus', sectors.otherSession, false);

const fx = block(v, 'devises');
check('dix paires', fx.rows.length, 10);
check('paire sans variation : sa raison', [fx.rows[0].name, fx.rows[0].change, fx.rows[0].changeReason !== null], ['EUR/USD', '—', true]);
check('variations absentes groupées par raison', [fx.missing.length, fx.missing[0].labels.length], [1, 9]);
check('prix de change à quatre décimales', flat(fx.rows[0].price), '1,0786');

const com = block(v, 'matieres_premieres');
check('noms français', com.rows.slice(0, 3).map((r) => r.name), ['Or', 'Argent', 'Pétrole WTI']);
check('devise servie telle quelle', com.rows.find((r) => r.key === 'WHEAT').currency, 'USX');

const notes = block(v, 'notes_analystes');
check('titres dans l’ordre servi', notes.symbols.map((s) => s.symbol), real.blocks[3].items.map((s) => s.symbol));
check('cotation non couverte nommée', notes.skipped, ['6525.T']);
const mpwr = notes.symbols.find((s) => s.symbol === 'MPWR');
check('aucune note : un zéro avec ce que la source connaît', [mpwr.state, mpwr.known], ['empty', 253]);
const ttan = notes.symbols.find((s) => s.symbol === 'TTAN');
check(
  'première note TTAN',
  [ttan.notes[0].day, ttan.notes[0].firm, ttan.notes[0].action, ttan.notes[0].target, ttan.notes[0].targetAction],
  ['04/12', 'Jefferies', 'Maintien', '86 → 80', 'abaissé']
);

const res = block(v, 'resultats_a_venir');
check('résultats : ordre servi', res.rows.map((r) => r.symbol), real.blocks[4].items.map((r) => r.symbol));
check('date et source', [res.rows[0].dates[0].dateLabel, res.rows[0].statusKey], ['11/03/2027', 'single_source']);

const agendaMute = block(v, 'agenda_macro');
check('agenda sans clé : panne nommée, pas un vide', [agendaMute.state, agendaMute.reason.includes('FRED')], ['unavailable', true]);
const agenda = block(morningNoteView(FX.agenda.body), 'agenda_macro');
check('agenda servi', [agenda.state, agenda.rows.length], ['content', 17]);

const panne = block(morningNoteView(FX.panne.body), 'devises');
check('bloc en panne', [panne.state, panne.reason], ['unavailable', 'Ce panneau n’a pas répondu.']);
const sans = morningNoteView(FX.sans_titre.body);
check('source muette et vide ne se disent pas pareil', sans.blocks.map((b) => b.state), ['unavailable', 'empty']);
check('sans ancre : la raison', sans.asOf === null && sans.asOfReason !== null, true);

const inconnu = structuredClone(real);
inconnu.blocks[0].served = false;
inconnu.blocks[0].unavailable_reason = 'code_neuf';
check('raison inconnue : code gardé', block(morningNoteView(inconnu), 'marches_secteurs').reason.includes('code_neuf'), true);
const refus = structuredClone(inconnu);
refus.blocks[0].unavailable_reason = 'panel_http_503';
check('refus HTTP nommé', block(morningNoteView(refus), 'marches_secteurs').reason.includes('503'), true);
const autre = structuredClone(real);
autre.blocks[1].session = '2026-12-13';
autre.blocks[1].aligned_on_anchor = false;
check('autre séance signalée', block(morningNoteView(autre), 'matieres_premieres').otherSession, true);

check('trou connu avec sa raison française', v.gaps.map((g) => [g.title, g.reason]), [
  [real.known_gaps[0].libelle, 'aucune source gratuite ne la sert'],
]);
check('chargement', morningNoteView(undefined, { isLoading: true }).state, 'pending');
check('panne de route', morningNoteView(undefined, { isError: true }).state, 'failed');
check('corps sans blocs', morningNoteView({}).state, 'malformed');

const files = [
  'src/utils/morningNote.js',
  'src/components/news/morningNoteLabels.js',
  'src/components/news/MorningNote.jsx',
];
const WORDS = /\b(alerte|opportunité|acheter|vendre|haussier|baissier|solide|inquiétant|meilleur|pire|recommand\w*)\b/i;
for (const f of files) {
  const code = read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  check(`${f} sans mot de jugement`, code.match(WORDS)?.[0] ?? null, null);
  check(`${f} sans teinte`, /semantic-|#[0-9a-fA-F]{6}/.test(code), false);
  check(`${f} sans tri`, /\.sort\(/.test(code), false);
}

const pkg = JSON.parse(read('package.json'));
check('check:morning-note déclaré', pkg.scripts['check:morning-note'], 'node scripts/check-morning-note.mjs');

console.log(failed ? `${failed}/${total} vérifications en échec` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
