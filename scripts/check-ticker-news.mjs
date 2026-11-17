/**
 * Vérification du fil d'actualités de la fiche (News & Filings › Actualités,
 * R46-2), sur `/ticker/{s}/news` (back #358).
 *
 * Entrées :
 *  - `scripts/fixtures/ticker_news_2026_11_17.json`, sorti de la VRAIE route
 *    du back, application montée dans le processus avec le vrai
 *    `YFinanceService` (recherche Yahoo, réseau réel) ; trois pannes SIMULÉES
 *    en remplaçant une méthode du service, nommées dans la provenance —
 *    `gen_ticker_news_2026_11_17.py`.
 *  - `scripts/fixtures/ticker_news_prod_2026_11_17.json`, corps de PRODUCTION
 *    d'EOG (chemin Finnhub, forme plate) et d'AIXA.DE (recherche Yahoo), lus
 *    au MCP le même jour.
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue,
 * statut inconnu, rien de rattaché, article sans lien, corps d'avant #358)
 * sont DÉRIVÉS d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-ticker-news.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { tickerNewsView, articleView, publishedText } from '../src/utils/tickerNews.js';
import {
  ATTACHMENT_LABELS,
  FORBIDDEN_TICKER_NEWS_WORDS,
  NO_SOURCE_REASONS,
  EMPTY_READ_TEXT,
  EMPTY_READ_TITLE,
} from '../src/components/news/tickerNewsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ticker_news_2026_11_17.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ticker_news_prod_2026_11_17.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (entry) => tickerNewsView(entry.body);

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
section('Les fixtures sont celles qu’on croit');

check('dix cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')),
  ['AIXA.DE', 'RIO.L', 'NOVO-B.CO', '7203.T', 'MC.PA', 'EOG', 'ZZQXW.DE', 'AIXA_YAHOO_MUET', 'AIXA_SANS_NOM', 'AIXA_LECTURE_VIDE']);
check('la provenance nomme la simulation', /SIMULE/.test(FX._provenance), true);
check('tous les corps en 200 (la route ne refuse jamais, elle nomme)', Object.entries(FX).filter(([k]) => !k.startsWith('_')).every(([, v]) => v.http_status === 200), true);
const pa = PROD['AIXA.DE'].body;
const fa = FX['AIXA.DE'].body;
check('AIXA.DE : vraie route = PRODUCTION (source, nom envoyé, comptes)',
  [fa.source, fa.name_search], [pa.source, pa.name_search]);
check('AIXA.DE : les cinq premiers articles identiques à la production, champ pour champ',
  fa.data.slice(0, 5), pa.data);

// =============================================================================
section('Le défaut corrigé : la forme PLATE servie par Finnhub s’affiche');

const eog = tickerNewsView(PROD.EOG.body);
check('EOG en production : 2 servis, 2 affichés (l’ancien lecteur en gardait 0)', [eog.state, eog.served, eog.articles.length], ['content', 2, 2]);
check('EOG : lien, source et date lus dans la forme plate',
  [eog.articles[0].url, eog.articles[0].site, eog.articles[0].publishedText],
  [PROD.EOG.body.data[0].url, 'Yahoo', '17/11/2026 14:35 UTC']);
check('EOG : le résumé servi (`text`) est rendu tel quel', eog.articles[0].summary, PROD.EOG.body.data[0].text);
check('EOG : la vignette servie (`image`) est lue', eog.articles[0].image, PROD.EOG.body.data[0].image);
check('EOG : chemin Finnhub, aucun rattachement à dire', [eog.sourceLabel, eog.nameSearch, eog.articles[0].attachmentLabel], ['Finnhub', null, null]);
const legacy = articleView({ content: { title: 'T', clickThroughUrl: { url: 'https://x.test/a' }, pubDate: '2026-01-02T03:04:05Z', provider: { displayName: 'P' }, summary: 'S' } });
check('forme imbriquée de yfinance (corps ancien) toujours lue', [legacy.url, legacy.site, legacy.publishedText, legacy.summary], ['https://x.test/a', 'P', '02/01/2026 03:04 UTC', 'S']);

// =============================================================================
section('La recherche par le nom : le bandeau dit le nom envoyé et les comptes');

const a = view(FX['AIXA.DE']);
check('AIXA.DE : contenu, recherche Yahoo par le nom', [a.state, a.source, a.sourceLabel], ['content', 'yahoo_search', 'recherche Yahoo par le nom']);
check('AIXA.DE : « aixtron », nom long, 20 lus, 20 rattachés, 0 écarté',
  [a.nameSearch.query, a.nameSearch.fieldLabel, a.nameSearch.read, a.nameSearch.attached, a.nameSearch.discarded],
  ['aixtron', 'nom long', 20, 20, 0]);
check('AIXA.DE : 13 articles seulement étiquetés, 7 étiquetés et titrés au nom (R46-0b : 13 sur 20)',
  [a.tagOnly, a.articles.filter((x) => x.attachment === 'both').length], [13, 7]);
check('AIXA.DE : un article seulement étiqueté se dit « étiqueté à la cotation »', a.articles[0].attachmentLabel, ATTACHMENT_LABELS.tag);
check('AIXA.DE : le premier article est une revue de marché (pourquoi on ne dit jamais « porte sur »)',
  a.articles[0].title, 'European stocks ease as tech and miners drag');
const r = view(FX['RIO.L']);
check('RIO.L : 49 lus, 25 rattachés, 24 écartés, 20 affichés (limite servie)',
  [r.nameSearch.read, r.nameSearch.attached, r.nameSearch.discarded, r.articles.length], [49, 25, 24, 20]);
check('RIO.L : tous rattachés par le nom (Yahoo étiquette la cotation américaine)',
  [r.tagOnly, r.articles.every((x) => x.attachment === 'name')], [0, true]);
check('RIO.L : libellé « nom dans le titre »', r.articles[0].attachmentLabel, ATTACHMENT_LABELS.name);
const n = view(FX['NOVO-B.CO']);
check('NOVO-B.CO : « novo nordisk », 17 rattachés sur 50 lus', [n.nameSearch.query, n.nameSearch.attached, n.nameSearch.read, n.articles.length], ['novo nordisk', 17, 50, 17]);
const t = view(FX['7203.T']);
check('7203.T : 6 rattachés, 44 écartés', [t.nameSearch.attached, t.nameSearch.discarded, t.articles.length], [6, 44, 6]);
check('ordre servi gardé (rien n’est trié)', a.articles.map((x) => x.url), fa.data.map((x) => x.url));
const rev = clone(FX['AIXA.DE']);
rev.body.data.reverse();
check('ordre servi inversé → affiché inversé', view(rev).articles[0].url, fa.data.at(-1).url);
const both = articleView({ title: 'x', url: 'https://x.test', attached_by: { listing_tag: true, name_in_title: true } });
check('les deux rattachements : un seul libellé qui dit les deux', both.attachmentLabel, ATTACHMENT_LABELS.both);
const futureField = clone(FX['AIXA.DE']);
futureField.body.name_search.name_field = 'displayName';
check('champ de nom inconnu : nom servi gardé', view(futureField).nameSearch.fieldLabel, 'displayName');

// =============================================================================
section('Une lecture vide de Yahoo n’est pas une absence d’articles');

const mc = view(FX['MC.PA']);
check('MC.PA : `empty_read` réel (nom long trop long, R46-0b)', [mc.state, mc.nameSearch.read, mc.retryable], ['empty_read', 0, true]);
check('MC.PA : le nom envoyé est montré, en entier', mc.nameSearch.query, FX['MC.PA'].body.name_search.query);
const ev = view(FX.AIXA_LECTURE_VIDE);
check('lecture vide SIMULÉE sur AIXA.DE : même état, « Relire »', [ev.state, ev.retryable], ['empty_read', true]);
check('la phrase dit « lecture vide », jamais une absence', [EMPTY_READ_TITLE, /n’est pas une absence/.test(EMPTY_READ_TEXT)], ['Lecture vide de Yahoo', true]);
const none = clone(FX['7203.T']);
none.body.data = []; none.body.name_search.attached = 0; none.body.name_search.discarded = 50;
check('lus mais aucun rattaché (DÉRIVÉ) : son état, pas « lecture vide »', view(none).state, 'none_attached');
const st = clone(FX['AIXA.DE']);
st.body.name_search.status = 'statut_futur';
check('statut inconnu : code gardé', [view(st).state, view(st).statusCode], ['unknown_status', 'statut_futur']);

// =============================================================================
section('Aucune source : quatre raisons, quatre phrases');

const e = view(FX.EOG);
check('EOG sur le poste (sans Finnhub ni FMP) : `not_attempted`, réel', [e.state, e.reasonCode, e.retryable], ['no_source', 'not_attempted', false]);
check('… sa phrase', e.reasonText, NO_SOURCE_REASONS.not_attempted);
const z = view(FX['ZZQXW.DE']);
check('symbole inconnu de Yahoo : `not_found_by_source`, réel', [z.reasonCode, z.retryable], ['not_found_by_source', false]);
const mu = view(FX.AIXA_YAHOO_MUET);
check('Yahoo muet (SIMULÉ) : `source_unavailable`, seul réessayable', [mu.reasonCode, mu.retryable], ['source_unavailable', true]);
const nn = view(FX.AIXA_SANS_NOM);
check('nom non servi (SIMULÉ) : `name_unavailable`', [nn.reasonCode, nn.retryable], ['name_unavailable', false]);
check('les quatre raisons du back ont une phrase, toutes distinctes',
  [Object.keys(NO_SOURCE_REASONS).sort(), new Set(Object.values(NO_SOURCE_REASONS)).size],
  [['name_unavailable', 'not_attempted', 'not_found_by_source', 'source_unavailable'], 4]);
const fut = clone(FX.EOG);
fut.body.name_search_unavailable_reason = 'raison_future';
check('raison inconnue : code gardé, aucune phrase inventée', [view(fut).reasonCode, view(fut).reasonText], ['raison_future', null]);
const old = clone(FX.EOG);
delete old.body.name_search; delete old.body.name_search_unavailable_reason;
check('corps d’avant #358 : aucune source, sans raison', [view(old).state, view(old).reasonCode], ['no_source', null]);

// =============================================================================
section('Champs manquants, dates, illisible');

const noLink = clone(FX['RIO.L']);
noLink.body.data[0].url = null;
const nl = view(noLink);
check('article sans lien (DÉRIVÉ) : écarté et COMPTÉ', [nl.articles.length, nl.unreadable], [19, 1]);
check('date tranchée dans l’ISO, UTC dit', publishedText('2026-11-17T13:45:00+00:00'), '17/11/2026 13:45 UTC');
check('autre décalage : écrit tel que servi', publishedText('2026-11-17T13:45:00+09:00'), '17/11/2026 13:45 (+09:00)');
check('forme inconnue : rendue telle quelle', publishedText('17 nov.'), '17 nov.');
check('date absente : null', publishedText(null), null);
const bad = clone(FX['AIXA.DE']);
bad.body.data = null;
check('`data` illisible → illisible, jamais une liste vide', view(bad).state, 'malformed');
check('rien → null (chargement)', tickerNewsView(null), null);
check('refus de couverture (forme de `fetchTickerData`) → la phrase du serveur', tickerNewsView({ unavailable: true, detail: 'd' }), { state: 'refused', detail: 'd' });

// =============================================================================
section('Le composant : quatre états dans l’ordre, un vrai lien');

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const feed = read('src/components/news/NewsFeed.jsx');
check('chargement d’abord', feed.indexOf('isLoading') < feed.indexOf("'refused'"), true);
check('le refus AVANT l’erreur', feed.indexOf("'refused'") < feed.indexOf('isError ||'), true);
check('le bandeau de la recherche AVANT les articles', feed.indexOf('<NameSearchBanner') < feed.indexOf('<NewsCard'), true);
const card = read('src/components/news/NewsCard.jsx');
check('un vrai lien, autant de `rel` que de `target`',
  [(card.match(/target="_blank"/g) || []).length, (card.match(/rel="noopener noreferrer"/g) || []).length], [1, 1]);
check('plus de `window.open`', /window\.open/.test(card), false);
check('date absolue à côté de l’âge relatif', /formatRelativeTime\(news\.published\)/.test(card) && /news\.publishedText/.test(card), true);
const logic = code(read('src/utils/tickerNews.js'));
check('aucun tri ni conversion de fuseau dans la logique', /\.sort\(|toLocale(Date|Time)?String|getTimezoneOffset|new Date\(/.test(logic), false);
check('l’ancien lecteur, qui jetait la forme plate, a disparu', /extractNewsFull/.test(read('src/utils/tickerData.js') + read('src/hooks/useTickerNewsFull.js')), false);

// =============================================================================
section('Aucun verdict, aucune couleur de jugement');

const labelsSrc = read('src/components/news/tickerNewsLabels.js')
  .replace(/export const FORBIDDEN_TICKER_NEWS_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'tickerNewsLabels.js': labelsSrc,
  'tickerNews.js': read('src/utils/tickerNews.js'),
  'NewsFeed.jsx': feed,
  'NewsCard.jsx': card,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('négatif').test('un signe négatif'), true);
check('témoin négatif (frontière de mot)', wordRe('signal').test('signalement'), false);
check('la liste contient des mots accentués', FORBIDDEN_TICKER_NEWS_WORDS.some((w) => /[éèûà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const c2 = code(src);
  check(`${name} : aucun mot de jugement, ni « porte sur », ni « aucune actualité »`, FORBIDDEN_TICKER_NEWS_WORDS.filter((w) => wordRe(w).test(c2)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(c2), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(c2), false);
}

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:ticker-news déclaré dans package.json', pkg.scripts['check:ticker-news'], 'node scripts/check-ticker-news.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
