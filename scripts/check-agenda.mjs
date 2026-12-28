// Agenda unifié (F120) — vue pure, sur la sortie de la vraie route.
// `npm run check:agenda`
import { readFileSync } from 'node:fs';
import { agendaView } from '../src/utils/agenda.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/agenda_2026_12_12.json'));

let total = 0;
let failed = 0;
function check(name, got, want) {
  total += 1;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failed += 1;
    console.log(`ECHEC ${name} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
  }
}

const real = FX.reelle.body;
const v = agendaView(real);
const events = (view) => view.days.flatMap((d) => d.events);
const fam = (view, id) => view.families.find((f) => f.id === id);
const said = (f, part) => f.notes.some((n) => n.includes(part));

check('contenu', v.state, 'content');
check('fenêtre servie', v.window, { start: '12/12/2026', end: '12/03/2027', days: 90 });
check('aucune ligne perdue', events(v).length, real.entries.length);
check(
  'ordre servi, jamais retrié',
  events(v).map((e) => `${e.family}|${e.symbol ?? ''}`),
  real.entries.map((e) => `${e.family}|${e.symbol ?? ''}`)
);
check('un jour par date distincte', v.days.length, new Set(real.entries.map((e) => e.date)).size);
check('six familles, ordre servi', v.families.map((f) => f.id), real.families.map((f) => f.id));
check(
  'compte par famille',
  v.families.map((f) => f.count),
  real.families.map((f) => (f.served ? real.entries.filter((e) => e.family === f.id).length : null))
);

const owners = new Set(events(v).filter((e) => e.symbol).map((e) => e.owner));
check('détenus et suivis distingués', [owners.has('Détenu'), owners.has('Suivi')], [true, true]);
check('sans titre : aucun propriétaire', events(v).find((e) => e.family === 'fomc').owner, null);

const filtered = agendaView(real, { family: 'dividendes' });
check('filtre par famille', new Set(events(filtered).map((e) => e.family)).size, 1);
check('filtre : le compte de la famille', events(filtered).length, fam(v, 'dividendes').count);
check('le filtre garde les six familles', filtered.families.length, 6);

check('source muette dite', said(fam(v, 'macro'), 'Source muette'), true);
check('muette : pas un zéro', fam(v, 'macro').count, null);
check('vide : la source a répondu', said(fam(v, 'divisions'), 'La source a répondu'), true);
check('autres titres comptés', said(fam(v, 'divisions'), '180'), true);
check('couverture plus courte que la fenêtre', said(fam(v, 'divisions'), '11/01/2027'), true);

const macro = agendaView(FX.macro.body);
check('dernière date de la source dite', said(fam(macro, 'macro'), 'Après le 16/10/2026'), true);
check('le jour même', macro.days[0].when, 'aujourd’hui');

const full = agendaView(FX.complete.body);
const ipo = events(full).find((e) => e.family === 'introductions');
check('introduction : place et prix servis', [ipo.detail.includes('NASDAQ Global'), ipo.detail.includes('14,00 – 16,00')], [true, true]);
check('introduction : devise dite non servie, point anglais écarté', [ipo.detail.includes('devise non servie'), ipo.detail.includes('14.00')], [true, false]);
check('introduction non suivie : pas de lien', ipo.link, null);
check('titre suivi muet nommé', said(fam(full, 'resultats'), 'MPRC.CA'), true);
check('demain', full.days[0].when, 'demain');

// Résultat estimé : deux dates, aucune n'est la bonne. Dérivé du corps réel.
const estimated = structuredClone(real);
const row = estimated.entries.find((e) => e.kind === 'earnings');
row.status = 'estimated';
row.candidate_dates = ['2027-01-28', '2027-02-03'];
const est = events(agendaView(estimated)).find((e) => e.kind === 'earnings' && e.symbol === row.symbol);
check('estimé : les deux dates', [est.detail.includes('28/01/2027'), est.detail.includes('03/02/2027')], [true, true]);

const unknown = structuredClone(real);
unknown.families[0].unavailable_reason = 'code_neuf';
unknown.families[1].partial = ['autre_code'];
check('raison inconnue : code gardé', said(fam(agendaView(unknown), 'macro'), 'code_neuf'), true);
check('partiel inconnu : code gardé', said(fam(agendaView(unknown), 'fomc'), 'autre_code'), true);
const http = structuredClone(real);
http.families[0].unavailable_reason = 'panel_http_503';
check('refus HTTP nommé', said(fam(agendaView(http), 'macro'), '503'), true);

const mute = agendaView(FX.muette.body);
check('tout muet : contenu, six causes', [mute.state, mute.days.length, mute.families.filter((f) => f.count === null).length], ['content', 0, 6]);

check('chargement', agendaView(undefined, { isLoading: true }).state, 'pending');
check('panne de route', agendaView(undefined, { isError: true }).state, 'failed');
check('corps sans entrées', agendaView({}).state, 'malformed');

const files = ['src/utils/agenda.js', 'src/components/news/agendaLabels.js', 'src/components/news/Agenda.jsx'];
const WORDS = /\b(alerte|opportunité|acheter|vendre|haussier|baissier|important|majeur|meilleur|pire|recommand\w*)\b/i;
for (const f of files) {
  const code = read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  check(`${f} sans mot de jugement`, code.match(WORDS)?.[0] ?? null, null);
  check(`${f} sans teinte`, /semantic-|#[0-9a-fA-F]{6}/.test(code), false);
  check(`${f} sans tri`, /\.sort\(/.test(code), false);
}

const pkg = JSON.parse(read('package.json'));
check('check:agenda déclaré', pkg.scripts['check:agenda'], 'node scripts/check-agenda.mjs');

console.log(failed ? `${failed}/${total} vérifications en échec` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
