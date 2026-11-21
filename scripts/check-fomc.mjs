/**
 * Vérification de la section « Réunions du FOMC » de la page Actualités
 * (`/macro/fomc/meetings` et `/macro/fomc/meetings/{date}`, back `#391`).
 *
 * Entrée : `scripts/fixtures/fomc_documents_2026_11_18.json`, sorti des VRAIES
 * routes du back avec le VRAI client Fed (réseau réel le 2026-11-18), produit
 * par `gen_fomc_documents_2026_11_18.py`. Le corps `meetings` et celui du
 * 2026-09-16 sont recoupés avec la PRODUCTION lue au MCP
 * (`macro_fomc_meetings`, `macro_fomc_documents`) le même matin : 57 réunions,
 * 2021 à 2027, dernière tenue le 2026-10-28, prochaine le 2026-12-09, 9 à
 * venir, flux `ok`, aucun communiqué hors page ; communiqué de 1 055
 * caractères et minutes de 35 961, publiées le 2026-10-07 — épinglés
 * ci-dessous tels que la production les a servis.
 *
 * Les variantes (communiqué repris du flux, communiqué du flux sans réunion,
 * flux muet, texte sans bloc d'article, page muette, client absent) sortent
 * des mêmes routes, une modification nommée chacune. Les cas qu'aucune route ne
 * produit (raison inconnue, forme illisible) sont DÉRIVÉS d'un corps réel.
 *
 *     node scripts/check-fomc.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  charsText,
  dateText,
  fomcDocumentsView,
  fomcMeetingsView,
  meetingView,
  readAtText,
} from '../src/utils/fomcDocuments.js';
import {
  FOMC_DOC_UNAVAILABLE,
  FOMC_FEED_UNAVAILABLE,
  FOMC_UNAVAILABLE,
  FORBIDDEN_FOMC_WORDS,
} from '../src/components/news/fomcLabels.js';
import * as LABELS from '../src/components/news/fomcLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'fomc_documents_2026_11_18.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);

// =============================================================================
section('La fixture est la production (corps lus au MCP le 2026-11-18)');

const M = FX.meetings;
const MD = M.data;
check('source Federal Reserve', M.source, 'federal_reserve');
check('57 réunions, 2021 à 2027', [MD.count, MD.years[0], MD.years[MD.years.length - 1]], [57, 2021, 2027]);
check('dernière tenue, prochaine, à venir', [MD.latest_held, MD.next_meeting, MD.upcoming_count, MD.undated_count], ['2026-10-28', '2026-12-09', 9, 0]);
check('flux ok, aucun communiqué hors page', [MD.feed.status, MD.feed_only_statements.length], ['ok', 0]);
check('citation et conditions servies', [MD.citation, MD.terms_url], ['Board of Governors of the Federal Reserve System', 'https://www.federalreserve.gov/disclaimer.htm']);
const sep = MD.meetings.find((m) => m.meeting_date === '2026-09-16');
check('2026-09-16 = production', [sep.days, sep.projections, sep.minutes_released, sep.statement_source], ['15-16*', true, '2026-10-07', 'calendar_page']);
const H = FX.documents_held;
check('documents du 2026-09-16 : 200', H._status, 200);
check('communiqué 1 055, minutes 35 961 = production', [H.body.data.statement.chars, H.body.data.minutes.chars], [1055, 35961]);
check('le communiqué commence comme en production', H.body.data.statement.text.slice(0, 50), 'September 16, 2026 Federal Reserve issues FOMC sta');

// =============================================================================
section('La liste : ordre servi, partagée sur `held`, jamais retriée');

const V = fomcMeetingsView(M);
check('état prêt', V.state, 'ready');
check('9 à venir + 48 tenues = 57', [V.upcoming.length, V.held.length, V.upcoming.length + V.held.length], [9, 48, 57]);
const servedOrder = MD.meetings.map((m) => m.meeting_date);
check('l’ordre servi est conservé dans chaque partie',
  [...V.upcoming, ...V.held].map((r) => r.meetingDate), servedOrder);
check('la première tenue est la plus récente (comme servi)', V.held[0].meetingDate, '2026-10-28');
check('la dernière à venir est la prochaine réunion', V.upcoming[V.upcoming.length - 1].meetingDate, '2026-12-09');
check('prochaine réunion lue sur la ligne servie', [V.nextMeetingText, V.nextMeeting.monthDays, V.nextMeeting.projections], ['09/12/2026', 'December 8-9*', true]);
check('années', V.yearsText, '2021 à 2027');
check('lectures datées dans la chaîne, en UTC', [V.calendarReadText, V.feed.readText], [readAtText(MD.calendar_read_at), readAtText(MD.feed.read_at)]);
check('… au jour de la fixture', V.calendarReadText.slice(0, 10), '18/11/2026');
check('flux ok, aucune raison', [V.feed.ok, V.feed.reason, V.feed.reasonLabel], [true, null, null]);

const oct = V.held[0];
check('2026-10-28 : communiqué et conférence, pas de minutes', oct.links.map((l) => l.kind), ['statement', 'press']);
check('… et l’écran dit que les minutes n’ont pas encore de lien', oct.minutesMissing, true);
const sepV = V.held.find((r) => r.meetingDate === '2026-09-16');
check('2026-09-16 : quatre liens, dans l’ordre fixe', sepV.links.map((l) => l.label), ['Communiqué', 'Minutes', 'Conférence de presse', 'Projections']);
check('… minutes publiées le 07/10/2026, aucune absence', [sepV.minutesReleasedText, sepV.minutesMissing], ['07/10/2026', false]);
check('mois et jours tels que la page les écrit', sepV.monthDays, 'September 15-16*');
const vote = V.held.find((r) => r.meetingDate === '2025-08-22');
check('2025-08-22 : non programmée, jours tels que servis', [vote.unscheduled, vote.monthDays], [true, 'August 22 (notation vote)']);
const jan26 = V.held.find((r) => r.meetingDate === '2026-01-28');
check('2026-01-28 : pas de conférence servie → pas de lien inventé', jan26.links.map((l) => l.kind), ['statement', 'minutes']);
check('aucune réunion à venir n’a de lien, aucune ne se lit', V.upcoming.filter((r) => r.links.length || r.readable).length, 0);
check('toute réunion tenue se lit (communiqué servi)', V.held.filter((r) => !r.readable).length, 0);
check('aucune réunion de la page ne vient du flux en production', V.held.filter((r) => r.statementFromFeed).length, 0);
check('chaque lien est en https', [...V.upcoming, ...V.held].flatMap((r) => r.links).every((l) => l.url.startsWith('https://')), true);

// =============================================================================
section('Le flux, témoin de fraîcheur');

const FF = fomcMeetingsView(FX.meetings_statement_from_feed);
const octFeed = FF.held.find((r) => r.meetingDate === '2026-10-28');
check('lien retiré de la page → communiqué repris du flux, marqué', [octFeed.statementFromFeed, octFeed.links[0].kind], [true, 'statement']);
check('… le lien est celui du flux', octFeed.links[0].url, 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261028a.htm');
const FO = fomcMeetingsView(FX.meetings_feed_only);
check('réunion retirée → communiqué du flux montré à part', FO.feedOnly.map((s) => [s.dateText, s.title]), [['28/10/2026', 'Federal Reserve issues FOMC statement']]);
check('… et jamais rangé dans une réunion', FO.held.some((r) => r.meetingDate === '2026-10-28'), false);
check('… avec 56 réunions servies', FO.count, 56);
const FD = fomcMeetingsView(FX.meetings_feed_down);
check('flux muet : la liste reste servie', [FD.state, FD.held.length], ['ready', 48]);
check('… et la raison du flux est dite', [FD.feed.ok, FD.feed.reason, FD.feed.reasonLabel], [false, 'fed_unreachable', FOMC_FEED_UNAVAILABLE.fed_unreachable]);
const unknownFeed = clone(FX.meetings_feed_down);
unknownFeed.data.feed.unavailable_reason = 'raison_inconnue';
check('raison de flux inconnue : code gardé, aucune phrase inventée', [fomcMeetingsView(unknownFeed).feed.reason, fomcMeetingsView(unknownFeed).feed.reasonLabel], ['raison_inconnue', null]);

// =============================================================================
section('Les absences de la liste, nommées');

const UN = fomcMeetingsView(FX.fed_unreachable);
check('page muette → raison traduite', [UN.state, UN.unavailableReason, UN.unavailableLabel], ['unavailable', 'fed_unreachable', FOMC_UNAVAILABLE.fed_unreachable]);
const CM = fomcMeetingsView(FX.client_missing);
check('client absent → raison traduite', [CM.state, CM.unavailableLabel], ['unavailable', FOMC_UNAVAILABLE.client_missing]);
const unk = clone(FX.fed_unreachable);
unk.unavailable_reason = 'autre_chose';
check('raison inconnue : code gardé, aucune phrase', [fomcMeetingsView(unk).unavailableReason, fomcMeetingsView(unk).unavailableLabel], ['autre_chose', null]);
check('liste vide servie → illisible, jamais « aucune réunion »', fomcMeetingsView({ source: 'federal_reserve', data: { ...MD, meetings: [] } }).state, 'malformed');
check('data null sans source none → illisible', fomcMeetingsView({ source: 'federal_reserve', data: null }).state, 'malformed');
check('rien du tout → illisible', fomcMeetingsView(null).state, 'malformed');
check('toutes les raisons de la route ont leur phrase',
  ['fed_unreachable', 'fed_http_error', 'fed_calendar_unparsed', 'client_missing'].filter((r) => !FOMC_UNAVAILABLE[r]), []);

// =============================================================================
section('Les textes d’une réunion');

const D = fomcDocumentsView(H.body);
check('état prêt', D.state, 'ready');
check('communiqué : texte servi tel quel, compte servi', [D.statement.text === H.body.data.statement.text, sp(D.statement.charsText)], [true, '1 055 caractères']);
check('minutes : texte servi, 35 961, publiées le 07/10/2026', [D.minutes.text === H.body.data.minutes.text, sp(D.minutes.charsText), D.minutes.releasedText], [true, '35 961 caractères', '07/10/2026']);
check('aucune raison quand le texte est servi', [D.statement.unavailableReason, D.minutes.unavailableReason], [null, null]);
check('note de texte servie rendue', D.textNote, H.body.data.text_note);
check('communiqué de la page, pas du flux', D.statement.fromFeed, false);

const P = fomcDocumentsView(FX.documents_minutes_pending.body);
check('2026-10-28 : communiqué servi, minutes absentes avec leur raison',
  [!!P.statement.text, P.minutes.text, P.minutes.unavailableReason, P.minutes.unavailableLabel],
  [true, null, 'minutes_not_released_yet', FOMC_DOC_UNAVAILABLE.minutes_not_released_yet]);
const U = fomcDocumentsView(FX.documents_upcoming.body);
check('2026-12-09 : deux absences « pas encore eu lieu »', [U.statement.unavailableReason, U.minutes.unavailableReason], ['meeting_not_held_yet', 'meeting_not_held_yet']);
const NV = fomcDocumentsView(FX.documents_notation_vote.body);
check('vote par écrit du 2025-08-22 : communiqué servi (1 470), minutes absentes nommées',
  [NV.statement.charsText && sp(NV.statement.charsText), NV.minutes.unavailableReason], ['1 470 caractères', 'minutes_not_released_yet']);
const AM = fomcDocumentsView(FX.documents_article_missing.body);
check('bloc d’article absent : aucun texte partiel, raison dite, lien gardé',
  [AM.statement.text, AM.statement.unavailableLabel, AM.statement.url],
  [null, FOMC_DOC_UNAVAILABLE.article_block_missing, 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20260916a.htm']);
const NF = FX.documents_no_meeting;
check('date sans réunion : la route répond 404 data_unavailable', [NF._status, NF.body.error], [404, 'data_unavailable']);
const NFV = fomcDocumentsView({ notFound: true, detail: NF.body.detail });
check('… rendu en réponse, phrase du serveur telle quelle', [NFV.state, NFV.detail], ['not_found', NF.body.detail]);
check('documents : client absent → raison traduite', fomcDocumentsView(FX.client_missing).unavailableLabel, FOMC_UNAVAILABLE.client_missing);
const unkDoc = clone(H.body);
unkDoc.data.minutes = { ...unkDoc.data.minutes, text: null, chars: null, unavailable_reason: 'code_neuf' };
const unkDocV = fomcDocumentsView(unkDoc);
check('raison de document inconnue : code gardé, aucune phrase', [unkDocV.minutes.unavailableReason, unkDocV.minutes.unavailableLabel], ['code_neuf', null]);
check('documents illisibles → illisible', [fomcDocumentsView({ source: 'federal_reserve', data: {} }).state, fomcDocumentsView(null).state], ['malformed', 'malformed']);
const fedDoc = clone(H.body);
fedDoc.data.statement.source = 'feed';
check('communiqué venu du flux : marqué', fomcDocumentsView(fedDoc).statement.fromFeed, true);
check('toutes les raisons de document de la route ont leur phrase',
  ['meeting_not_held_yet', 'minutes_not_released_yet', 'no_statement_link', 'article_block_missing', 'fed_unreachable', 'fed_http_error'].filter((r) => !FOMC_DOC_UNAVAILABLE[r]), []);

// =============================================================================
section('Formats');

check('dates tranchées dans la chaîne', [dateText('2026-09-16'), dateText('bizarre'), dateText(null)], ['16/09/2026', 'bizarre', '—']);
check('heure tranchée, jamais convertie', [readAtText('2026-11-18T23:59:00Z'), readAtText(null)], ['18/11/2026 23:59 UTC', null]);
check('caractères', [sp(charsText(89932)), charsText(null)], ['89 932 caractères', null]);
check('un lien non https n’est jamais rendu', meetingView({ meeting_date: '2026-01-01', held: true, statement_url: 'javascript:alert(1)' }).links, []);

// =============================================================================
section('Page Actualités : une requête au chargement, le texte au clic');

const page = read('src/pages/NewsPage.jsx');
// F1-f-3 : la section est un sous-onglet à part (`/actualites/fomc`), le fil
// d'articles l'autre ; « avant le fil » devient « indépendante du fil » : ouvrir
// les réunions ne lit plus le fil, et la panne du fil ne les retire pas.
check('la section est montée sur la page Actualités', /\{ key: 'fomc', Panel: FomcSection \}/.test(page), true);
check('… à part du fil d’articles, qui porte seul sa requête',
  /\{ key: 'marche', Panel: MarketFeed \}/.test(page) && /function MarketFeed\(\) \{\s*const \{ data, isLoading, isError \} = useMarketNews\(\);/.test(page)
    && (page.match(/useMarketNews\(\)/g) || []).length === 1, true);
const hook = read('src/hooks/useFomc.js');
check('documents : requête seulement pour une réunion choisie', /enabled:\s*!!meetingDate/.test(hook), true);
check('aucun rafraîchissement automatique', /refetchInterval/.test(hook), false);
check('staleTime 15 min = le cache du flux côté back', (hook.match(/15 \* MINUTE/g) || []).length, 2);
const api = read('src/lib/api.js');
check('fetcher : la route des réunions', api.includes("'/api/v1/macro/fomc/meetings'"), true);
check('le 404 data_unavailable est rendu en valeur', /fetchFomcDocuments[\s\S]{0,500}?status === 404 && body\?\.error === 'data_unavailable'/.test(api), true);
const comp = read('src/components/news/FomcSection.jsx');
check('les documents ne se lisent qu’au clic (composant monté sous la sélection)', /selected === m\.meetingDate && <Documents/.test(comp), true);
check('aucun cadre intégré de la Fed', /<iframe|<embed|<object/.test(comp), false);
check('chaque lien externe a son rel', (comp.match(/target="_blank"/g) || []).length, (comp.match(/rel="noopener noreferrer"/g) || []).length);
check('le texte en anglais est marqué comme tel', comp.includes('lang="en"'), true);
check('aucune coupe du texte servi', /\.text\.(slice|substring)|truncate|line-clamp/.test(comp), false);
check('la citation servie est affichée', comp.includes('view.citation'), true);
check('pas de grille de 12 colonnes, pas de grande gouttière', /grid-cols-12|(^|[^:])gap-[6-9]\b/.test(comp), false);

// =============================================================================
section('Aucune lecture du ton, aucune couleur');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/news/fomcLabels.js').replace(/export const FORBIDDEN_FOMC_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'fomcLabels.js': labelsSrc,
  'fomcDocuments.js': read('src/utils/fomcDocuments.js'),
  'FomcSection.jsx': comp,
  'useFomc.js': hook,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('défavorable').test('un contexte défavorable ici'), true);
check('témoin négatif (frontière de mot)', wordRe('signal').test('signalé'), false);
check('la liste contient des mots accentués', FORBIDDEN_FOMC_WORDS.some((x) => /[éèêà]/.test(x)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_FOMC_WORDS.filter((x) => wordRe(x).test(code)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge|ArrowUp|ArrowDown/.test(code), false);
  check(`${name} : aucune couleur littérale`, /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(code), false);
}
const shownLabels = Object.values(LABELS).filter((v) => typeof v === 'string').join(' ')
  + ' ' + Object.values(LABELS).filter((v) => v && typeof v === 'object' && !Array.isArray(v)).flatMap(Object.values).join(' ');
check('aucun libellé affiché ne juge', FORBIDDEN_FOMC_WORDS.filter((x) => wordRe(x).test(shownLabels)), []);
const servedFrench = [H.body.data.text_note, NF.body.detail].join(' ');
check('les phrases françaises servies ne jugent pas', FORBIDDEN_FOMC_WORDS.filter((x) => wordRe(x).test(servedFrench)), []);
const logic = stripComments(FILES['fomcDocuments.js']);
check('la logique ne trie rien', /\.sort\(|\.reverse\(/.test(logic), false);
check('aucun fuseau : ni Date ni toLocale', /new Date|toLocale|Date\.parse/.test(logic), false);
check('aucun résumé ni coupe du texte', /\.slice\(|substring|summary/.test(logic), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:fomc déclaré dans package.json', pkg.scripts['check:fomc'], 'node scripts/check-fomc.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
