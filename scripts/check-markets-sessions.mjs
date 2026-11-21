/**
 * Marchés › Séances (F13, étendu en F22) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/markets_sessions_2026_11_21.json`, produite par la vraie
 * route `GET /api/v1/markets/sessions` du back (`#399`, neuf places depuis
 * `#430`, `#432`, `#433`, `#440`) et la vraie bibliothèque `exchange_calendars`,
 * à sept instants `at` fixés (`gen_markets_sessions_2026_11_21.py`). Rien n'est
 * écrit à la main. Pour les cinq places de F13, THANKSGIVING est recoupé au
 * corps de production lu au MCP le 2026-11-20
 * (`markets_sessions(at="2026-11-26T16:00:00Z")`) : les valeurs épinglées
 * ci-dessous sont celles de ce corps.
 *
 *     node scripts/check-markets-sessions.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  isoParts,
  localDisplay,
  nextChangeLabel,
  offsetDisplay,
  sessionsView,
  utcDisplay,
} from '../src/utils/marketsSessions.js';
import {
  CLOSED_REASON_LABELS,
  SESSION_STATUS_LABELS,
} from '../src/components/markets/sessions/sessionsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'markets_sessions_2026_11_21.json'), 'utf-8'));
const FILES = [
  'src/utils/marketsSessions.js',
  'src/components/markets/sessions/sessionsLabels.js',
  'src/components/markets/sessions/SessionsTab.jsx',
  'src/hooks/useMarketsSessions.js',
];
const SRC = FILES.map((p) => readFileSync(join(HERE, '..', p), 'utf-8'));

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

const ok = { isLoading: false, isError: false };
const view = (k) => sessionsView(FX[k], ok);
const byMic = (v) => Object.fromEntries(v.exchanges.map((e) => [e.mic, e]));

console.log('Thanksgiving (26/11/2026 16:00 UTC), recoupé à la production');
const tg = view('THANKSGIVING');
const t = byMic(tg);
check('état ready', tg.state, 'ready');
check('neuf places servies, dans l’ordre servi', tg.exchanges.map((e) => e.mic),
  ['XNYS', 'XNAS', 'XTSE', 'XLON', 'XETR', 'XTKS', 'XASX', 'XHKG', 'XPAR']);
check('instant de la réponse tranché en UTC', tg.asOf, '26/11 16:00 UTC');
check('NYSE : fermée, jour férié', [t.XNYS.statusLabel, t.XNYS.closedReasonLabel], ['Fermée', 'jour férié']);
check('NYSE : heure locale 11:00, UTC-05:00', [t.XNYS.localTime, t.XNYS.offset], ['26/11 11:00', 'UTC-05:00']);
check('NYSE : ouverture le 27/11 09:30 New York, 14:30 UTC',
  [t.XNYS.next.label, t.XNYS.next.at.local, t.XNYS.next.at.utc], ['Ouverture', '27/11 09:30', '27/11 14:30 UTC']);
check('NYSE : séance suivante du 27/11, clôture anticipée à 13:00',
  [t.XNYS.session.current, t.XNYS.session.date, t.XNYS.session.close.local, t.XNYS.session.earlyClose],
  [false, '27/11/2026', '27/11 13:00', true]);
check('Nasdaq : même jour férié', [t.XNAS.status, t.XNAS.closedReason], ['closed', 'holiday']);
check('Toronto ouverte, clôture 16:00 locale (21:00 UTC)',
  [t.XTSE.statusLabel, t.XTSE.next.label, t.XTSE.next.at.local, t.XTSE.next.at.utc],
  ['Ouverte', 'Clôture', '26/11 16:00', '26/11 21:00 UTC']);
check('Toronto : séance en cours, sans pause', [t.XTSE.session.current, t.XTSE.session.break], [true, null]);
check('Londres ouverte, clôture 16:30', [t.XLON.status, t.XLON.next.at.local], ['open', '26/11 16:30']);
check('Tokyo : fermée avant l’ouverture, 01:00 le 27 à Tokyo',
  [t.XTKS.closedReasonLabel, t.XTKS.localTime, t.XTKS.offset], ['avant l’ouverture', '27/11 01:00', 'UTC+09:00']);
check('Tokyo : pause 11:30 → 12:30 servie dans la séance suivante',
  [t.XTKS.session.break.start.local, t.XTKS.session.break.end.local], ['27/11 11:30', '27/11 12:30']);
check('Tokyo : ouverture 09:00 locale = 00:00 UTC, jamais convertie au fuseau du lecteur',
  [t.XTKS.next.at.local, t.XTKS.next.at.utc], ['27/11 09:00', '27/11 00:00 UTC']);
check('dernière séance du calendrier 19/11/2027 (production : 2027-11-19)', t.XNYS.lastSession, '19/11/2027');

console.log('\nPause de midi de Tokyo (27/11 03:00 UTC)');
const pt = byMic(view('PAUSE_TOKYO'));
check('Tokyo en pause, un état à part', [pt.XTKS.status, pt.XTKS.statusLabel], ['break', 'Pause de midi']);
check('pause : aucune cause de fermeture', pt.XTKS.closedReason, null);
check('pause : prochain changement « Reprise » à 12:30, le même jour',
  [pt.XTKS.next.label, pt.XTKS.next.at.local], ['Reprise', '27/11 12:30']);
check('pause : séance du jour comptée en cours', [pt.XTKS.session.current, pt.XTKS.session.date], [true, '27/11/2026']);
check('New York toujours fermée (22:00 le 26, jour férié)', [pt.XNYS.closedReason, pt.XNYS.localTime], ['holiday', '26/11 22:00']);
check('Toronto fermée après la clôture', pt.XTSE.closedReason, 'after_close');

console.log('\nSéance courte (27/11 18:30 UTC)');
const sc = byMic(view('SEANCE_COURTE'));
check('NYSE après sa clôture anticipée, réouverture le 30/11',
  [sc.XNYS.closedReasonLabel, sc.XNYS.next.at.local, sc.XNYS.session.date], ['après la clôture', '30/11 09:30', '30/11/2026']);
check('NYSE : la séance suivante n’est pas courte', sc.XNYS.session.earlyClose, false);
check('Toronto ouverte pendant ce temps', sc.XTSE.status, 'open');
check('Tokyo : samedi, week-end', [sc.XTKS.closedReasonLabel, sc.XTKS.localTime], ['week-end', '28/11 03:30']);

console.log('\nOuvertes (20/11 15:00 UTC) et week-end (28/11 12:00 UTC)');
const ov = view('OUVERTES');
check('cinq places ouvertes, Tokyo et Sydney en week-end, Hong Kong après sa clôture',
  ov.exchanges.map((e) => e.closedReason ?? e.status),
  ['open', 'open', 'open', 'open', 'open', 'weekend', 'weekend', 'after_close', 'open']);
const we = view('WEEKEND');
check('week-end : les neuf fermées pour la même cause',
  we.exchanges.map((e) => e.closedReason), Array(9).fill('weekend'));

console.log('\nAu-delà du calendrier (2028-06-01)');
const hb = view('HORS_BORNES');
check('aucun état affirmé sur les neuf places', hb.exchanges.map((e) => e.status), Array(9).fill(null));
check('raison nommée avec sa phrase', [hb.exchanges[0].unavailableReason, typeof hb.exchanges[0].unavailableLabel],
  ['outside_calendar_bounds', 'string']);
check('aucun prochain changement ni séance inventés', [hb.exchanges[0].next, hb.exchanges[0].session], [null, null]);
check('heure locale toujours servie', hb.exchanges[0].localTime, '01/06 11:00');

console.log('\nPlaces sans état : la cause, jamais une heure');
check('not_served ne garde que Séoul', tg.notServed.map((n) => n.mic), ['XKRX']);
check('phrase servie rendue telle quelle', tg.notServed[0].reasonText, FX.THANKSGIVING.data.not_served[0].reason_text);
check('aucun champ d’heure ni d’état sur ces places',
  tg.notServed.every((n) => !('status' in n) && !('localTime' in n) && !('next' in n)), true);
check('fermeture imprévue : phrase servie', tg.unscheduledClosures, FX.THANKSGIVING.data.unscheduled_closures);
check('périmètre servi', tg.scope, FX.THANKSGIVING.data.scope);
check('calendrier nommé avec sa version', tg.calendar, { library: 'exchange_calendars', version: FX.THANKSGIVING.data.calendar.version });

console.log('\nF22 : Francfort, Sydney, Hong Kong, Paris');
check('Francfort ouverte, clôture 17:30 locale (16:30 UTC)',
  [t.XETR.statusLabel, t.XETR.next.label, t.XETR.next.at.local, t.XETR.next.at.utc, t.XETR.offset],
  ['Ouverte', 'Clôture', '26/11 17:30', '26/11 16:30 UTC', 'UTC+01:00']);
check('Sydney : fermée avant l’ouverture, ouverture 10:00 locale = 23:00 UTC la veille',
  [t.XASX.closedReasonLabel, t.XASX.offset, t.XASX.next.at.local, t.XASX.next.at.utc],
  ['avant l’ouverture', 'UTC+11:00', '27/11 10:00', '26/11 23:00 UTC']);
check('Hong Kong : avant l’ouverture, 09:30 locale = 01:30 UTC, pause 12:00 → 13:00 dans la séance',
  [t.XHKG.closedReasonLabel, t.XHKG.next.at.local, t.XHKG.next.at.utc, t.XHKG.session.break.start.local, t.XHKG.session.break.end.local],
  ['avant l’ouverture', '27/11 09:30', '27/11 01:30 UTC', '27/11 12:00', '27/11 13:00']);
check('Paris ouverte, clôture 17:30 locale', [t.XPAR.status, t.XPAR.next.at.local], ['open', '26/11 17:30']);
const hk = byMic(view('PAUSE_HONGKONG'));
check('Hong Kong en pause de midi : le même état que Tokyo, sortie « Reprise » à 13:00',
  [hk.XHKG.status, hk.XHKG.statusLabel, hk.XHKG.closedReason, hk.XHKG.next.label, hk.XHKG.next.at.local, hk.XHKG.next.at.utc],
  ['break', 'Pause de midi', null, 'Reprise', '27/11 13:00', '27/11 05:00 UTC']);
check('Hong Kong en pause : séance du jour comptée en cours', [hk.XHKG.session.current, hk.XHKG.session.date], [true, '27/11/2026']);
check('Sydney ouverte pendant cette pause, clôture 16:00 locale', [hk.XASX.status, hk.XASX.next.at.local], ['open', '27/11 16:00']);

console.log('\nF22 : les deux mentions servies, rendues telles quelles');
const SERVED = FX.THANKSGIVING.data.exchanges;
const noteOf = (mic, field) => SERVED.find((e) => e.exchange === mic)[field];
check('Sydney : opening_note servie, mot pour mot', t.XASX.openingNote, noteOf('XASX', 'opening_note'));
check('Paris : closing_note servie, mot pour mot', t.XPAR.closingNote, noteOf('XPAR', 'closing_note'));
check('la mention de Sydney nomme la fenêtre et l’heure servie', /09:59:45/.test(t.XASX.openingNote) && /10:00:00/.test(t.XASX.openingNote), true);
check('la mention de Paris dit que 14:05 n’est pas recoupée', /14:05/.test(t.XPAR.closingNote) && /pas recoupée/.test(t.XPAR.closingNote), true);
check('aucune mention ailleurs : null, jamais une chaîne vide',
  tg.exchanges.filter((e) => !['XASX', 'XPAR'].includes(e.mic)).map((e) => [e.openingNote, e.closingNote]),
  Array(7).fill([null, null]));
check('Sydney n’a pas de mention de clôture, Paris pas d’ouverture', [t.XASX.closingNote, t.XPAR.openingNote], [null, null]);
const we0 = view('WEEKEND');
const hb0 = view('HORS_BORNES');
check('les mentions suivent la place sur tous les instants (week-end, hors bornes)',
  [we0.exchanges.find((e) => e.mic === 'XASX').openingNote === t.XASX.openingNote,
    hb0.exchanges.find((e) => e.mic === 'XPAR').closingNote === t.XPAR.closingNote], [true, true]);
const odd = sessionsView({ source: 'computed', data: { ...FX.THANKSGIVING.data,
  exchanges: [{ ...FX.THANKSGIVING.data.exchanges[0], opening_note: '', closing_note: 42 }] } }, ok);
check('mention vide ou non textuelle → null', [odd.exchanges[0].openingNote, odd.exchanges[0].closingNote], [null, null]);

console.log('\nCodes inconnus, heures, états de requête');
const unknown = sessionsView({ source: 'computed', data: { ...FX.THANKSGIVING.data,
  exchanges: [{ ...FX.THANKSGIVING.data.exchanges[0], status: 'auction', closed_reason: 'storm' }] } }, ok);
check('statut inconnu : pas de libellé, le code reste', [unknown.exchanges[0].statusLabel, unknown.exchanges[0].status], [null, 'auction']);
check('cause inconnue : pas de libellé', unknown.exchanges[0].closedReasonLabel, null);
check('ISO illisible → null, jamais une heure', [isoParts('hier soir'), localDisplay(null), utcDisplay(undefined)], [null, null, null]);
check('« Z » lu comme +00:00', offsetDisplay('2026-11-26T16:00:00Z'), 'UTC+00:00');
check('« Reprise » seulement en sortie de pause', [nextChangeLabel('break', 'open'), nextChangeLabel('closed', 'open')], ['Reprise', 'Ouverture']);
check('chargement → pending', sessionsView(undefined, { isLoading: true }).state, 'pending');
check('erreur → failed', sessionsView(undefined, { isError: true }).state, 'failed');
check('corps sans exchanges → failed', sessionsView({ source: 'computed', data: {} }, ok).state, 'failed');
check('trois statuts et quatre causes libellés',
  [Object.keys(SESSION_STATUS_LABELS).length, Object.keys(CLOSED_REASON_LABELS).length], [3, 4]);

console.log('\nAucune conversion, aucun verdict');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripComments).join('\n');
check('aucune conversion de fuseau côté front (toLocale*, Intl.DateTimeFormat, new Date)',
  /toLocale(Time|Date)?String|Intl\.DateTimeFormat|new Date\(/.test(code), false);
check('aucune couleur sémantique ni badge de tendance',
  /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|#[0-9a-fA-F]{3,6}\b/.test(code), false);
const JUDGMENT = ['acheter', 'vendre', 'signal', 'opportunité', 'idéal', 'conseillé', 'recommandé', 'alerte'];
check('aucun mot de jugement',
  JUDGMENT.filter((w) => new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, 'iu').test(code)), []);
check('contrôle du contrôle : le motif accentué trouve « opportunité »',
  new RegExp('(^|[^\\p{L}])opportunité($|[^\\p{L}])', 'iu').test('une opportunité ici'), true);
check('le rendu lit les deux mentions du modèle et ne code aucune heure en dur',
  [/ex\.openingNote/.test(SRC[2]), /ex\.closingNote/.test(SRC[2]), /\b(09:59|10:00|14:05)\b/.test(code)], [true, true, false]);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
