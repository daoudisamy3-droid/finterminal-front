/**
 * Vérification d'Actualités › Mes titres et Dépôts (F2-i, tâche 10 du lot 2
 * du labo) -> src/utils/myTickers.js et les deux panneaux.
 *
 *     node scripts/check-my-tickers.mjs
 *
 * Fixtures (déjà présentes, sorties des vraies routes, jamais écrites à la main) :
 *   summary_v11_2026_09_14.json     PRODUCTION /portfolio/summary : 6 positions ouvertes
 *                                   (RIO, AIXA, EOG, TMDX, AIXA.DE, TTAN)
 *   watchlist_v2_2026_09_14.json    PRODUCTION /portfolio/watchlist : 8 titres suivis, dont
 *                                   TMDX, TTAN et AIXA.DE déjà détenus
 *   ticker_news_2026_11_17.json     vraie route /ticker/{s}/news (gen_ticker_news_2026_11_17.py)
 *   filing_alerts_2026_09_18.json   vraie route /ticker/{s}/filing-alerts
 *
 * CAS CONSTRUITS (non observables sur ces fixtures, annoncés ici) :
 *   - résumé et liste de suivi absents (`null`), puis servis vides ;
 *   - un symbole répété dans les positions, et le même symbole en casse différente ;
 *   - les suites d'états de requêtes (`idle`, `pending`, `success`, `error`) qui
 *     simulent le chargement progressif — aucun appel réseau n'est fait ici ;
 *   - des états de cache TanStack Query écrits à la main pour `queryProgressStatus`.
 *
 * Règle : un appel par titre, progressivement, 4 au plus en parallèle,
 * positions d'abord puis liste de suivi ; même règle pour Dépôts.
 * Sortie par CODE DE RETOUR.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  myTickers,
  heldTickers,
  enabledUpTo,
  enabledFlags,
  queryProgressStatus,
  MAX_PARALLEL,
  progressLabel,
} from '../src/utils/myTickers.js';
import { watchlistView } from '../src/utils/watchlist.js';
import { tickerNewsView } from '../src/utils/tickerNews.js';
import { filingAlertsView } from '../src/utils/filingAlerts.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (n) => JSON.parse(readFileSync(join(HERE, 'fixtures', n), 'utf-8'));
const summary = load('summary_v11_2026_09_14.json');
const watchlistPayload = load('watchlist_v2_2026_09_14.json');
const watchlist = watchlistView(watchlistPayload);
const NEWS = load('ticker_news_2026_11_17.json');
const ALERTS = load('filing_alerts_2026_09_18.json');
const SRC = (name) => readFileSync(join(HERE, '..', 'src', ...name.split('/')), 'utf-8');
function code(name) {
  return SRC(name)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, '$1');
}

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) console.log(`  ok  ${label}`);
  else {
    failures += 1;
    console.log(`  FAIL ${label}\n       attendu ${e}\n       obtenu  ${a}`);
  }
}

// =============================================================================
console.log('1. myTickers sur les fixtures de production');
const list = myTickers(summary, watchlist);
check(
  'positions d’abord, dans l’ordre servi, puis la liste de suivi',
  list.map((t) => t.symbol),
  ['RIO', 'AIXA', 'EOG', 'TMDX', 'AIXA.DE', 'TTAN', '6525.T', 'RS', 'MPWR', 'KEX', 'ARDX']
);
check('11 titres : 6 positions + 8 suivis - 3 communs', list.length, 11);
check('aucun doublon', list.length, new Set(list.map((t) => t.symbol.toUpperCase())).size);
check(
  'origines',
  list.map((t) => t.origin),
  [...Array(6).fill('position'), ...Array(5).fill('watchlist')]
);
for (const s of ['TMDX', 'TTAN', 'AIXA.DE']) {
  check(`${s}, détenu ET suivi, est marqué position`, list.find((t) => t.symbol === s)?.origin, 'position');
}
check(
  'AIXA et AIXA.DE restent deux titres (deux cotations, aucune fusion)',
  list.filter((t) => t.symbol.startsWith('AIXA')).map((t) => t.symbol),
  ['AIXA', 'AIXA.DE']
);
check('la liste brute (items) se lit comme la vue (rows)', myTickers(summary, watchlistPayload), list);
check('chaque entrée porte exactement { symbol, origin }', Object.keys(list[0]), ['symbol', 'origin']);

// =============================================================================
console.log('\n2. Listes vides et doublons construits');
check('résumé et liste absents -> []', myTickers(null, null), []);
check('résumé et liste undefined -> []', myTickers(undefined, undefined), []);
check('servis vides -> []', myTickers({ open_positions: [] }, { rows: [] }), []);
check('liste de suivi vide : positions seules', myTickers(summary, { rows: [] }).length, 6);
check(
  'portefeuille vide : liste de suivi seule',
  myTickers({ open_positions: [] }, watchlist).map((t) => t.origin),
  Array(8).fill('watchlist')
);
check(
  'un symbole répété dans les positions est compté une fois',
  myTickers({ open_positions: [{ ticker: 'EOG' }, { ticker: 'EOG' }] }, null),
  [{ symbol: 'EOG', origin: 'position' }]
);
check(
  'la casse ne crée pas de doublon (le back normalise en majuscules)',
  myTickers({ open_positions: [{ ticker: 'EOG' }] }, { rows: [{ symbol: 'eog' }] }),
  [{ symbol: 'EOG', origin: 'position' }]
);
check(
  'une ligne sans symbole est ignorée, jamais rendue vide',
  myTickers({ open_positions: [{ ticker: null }, { ticker: '' }] }, { rows: [{ symbol: '  ' }] }),
  []
);

// =============================================================================
console.log('\n3. heldTickers : les positions seules (Dépôts)');
check('6 positions, ordre servi', heldTickers(summary), ['RIO', 'AIXA', 'EOG', 'TMDX', 'AIXA.DE', 'TTAN']);
check('aucune ligne de la liste de suivi', heldTickers(summary).includes('6525.T'), false);
check('résumé absent -> []', heldTickers(null), []);
check('résumé vide -> []', heldTickers({ open_positions: [] }), []);

// =============================================================================
console.log('\n4. enabledUpTo : une requête i part si i < terminées + max');
check('MAX_PARALLEL vaut 4', MAX_PARALLEL, 4);
check(
  '2 terminées, 4 en cours, 2 en attente -> 6',
  enabledUpTo(['success', 'success', 'pending', 'pending', 'pending', 'pending', 'idle', 'idle'], 4),
  6
);
check('liste vide -> 0', enabledUpTo([], 4), 0);
check('10 titres au départ -> 4', enabledUpTo(Array(10).fill('idle'), 4), 4);
check('max par défaut = 4', enabledUpTo(Array(10).fill('idle')), 4);
check('une erreur compte comme terminée', enabledUpTo(['error', 'idle', 'idle', 'idle', 'idle', 'idle'], 4), 5);
check('jamais plus que le nombre de titres', enabledUpTo(['idle', 'idle'], 4), 2);
check('tout terminé -> tout autorisé', enabledUpTo(['success', 'error', 'success'], 4), 3);

// =============================================================================
console.log('\n5. enabledFlags : 4 requêtes actives au plus');
check(
  '10 titres au départ : les 4 premiers seulement',
  enabledFlags(Array(10).fill('idle'), 4),
  [true, true, true, true, false, false, false, false, false, false]
);
check(
  'un titre déjà en cache (frais) en fin de liste ne prend pas de place',
  enabledFlags([...Array(9).fill('idle'), 'success'], 4).filter(Boolean).length,
  5
);
check(
  '… et seules 4 requêtes non terminées sont actives',
  enabledFlags([...Array(9).fill('idle'), 'success'], 4).slice(0, 9).filter(Boolean).length,
  4
);
check('liste vide -> []', enabledFlags([], 4), []);

// Simulation : 10 titres, achèvement dans le désordre, une erreur.
{
  const st = Array(10).fill('idle');
  let maxActive = 0;
  let steps = 0;
  const order = [2, 0, 3, 1, 7, 5, 4, 9, 6, 8];
  for (;;) {
    const flags = enabledFlags(st, 4);
    flags.forEach((on, i) => {
      if (on && st[i] === 'idle') st[i] = 'pending';
    });
    maxActive = Math.max(maxActive, st.filter((s) => s === 'pending').length);
    const next = order.find((i) => st[i] === 'pending');
    if (next === undefined) break;
    st[next] = next === 3 ? 'error' : 'success';
    steps += 1;
    if (steps > 50) break;
  }
  check('simulation : jamais plus de 4 requêtes simultanées', maxActive, 4);
  check('simulation : les 10 titres finissent par être demandés', st.filter((s) => s !== 'idle').length, 10);
  check('simulation : le titre en erreur n’a bloqué personne', st.filter((s) => s === 'success').length, 9);
}

// =============================================================================
console.log('\n6. queryProgressStatus : l’état d’un titre lu dans le cache');
const NOW = Date.parse('2026-11-22T12:00:00Z');
const TEN = 10 * 60 * 1000;
check('aucune entrée -> idle', queryProgressStatus(undefined, TEN, NOW), 'idle');
check('en cours -> pending', queryProgressStatus({ status: 'pending', fetchStatus: 'fetching' }, TEN, NOW), 'pending');
check('jamais lancée -> idle', queryProgressStatus({ status: 'pending', fetchStatus: 'idle' }, TEN, NOW), 'idle');
check(
  'succès frais -> success',
  queryProgressStatus({ status: 'success', fetchStatus: 'idle', dataUpdatedAt: NOW - 60_000 }, TEN, NOW),
  'success'
);
check(
  'succès périmé -> idle (il devra être relu, et attend sa place)',
  queryProgressStatus({ status: 'success', fetchStatus: 'idle', dataUpdatedAt: NOW - TEN - 1 }, TEN, NOW),
  'idle'
);
check(
  'succès en relecture -> pending',
  queryProgressStatus({ status: 'success', fetchStatus: 'fetching', dataUpdatedAt: NOW - TEN - 1 }, TEN, NOW),
  'pending'
);
check(
  'succès lu depuis l’ouverture, devenu périmé -> reste success',
  queryProgressStatus({ status: 'success', fetchStatus: 'idle', dataUpdatedAt: NOW - TEN - 1 }, TEN, NOW, NOW - TEN - 5),
  'success'
);
check(
  'succès périmé lu AVANT l’ouverture -> idle',
  queryProgressStatus({ status: 'success', fetchStatus: 'idle', dataUpdatedAt: NOW - TEN - 1 }, TEN, NOW, NOW - 1000),
  'idle'
);
check(
  'erreur survenue depuis l’ouverture -> error',
  queryProgressStatus({ status: 'error', fetchStatus: 'idle', errorUpdatedAt: NOW }, TEN, NOW, NOW - 1),
  'error'
);
check(
  'erreur ANTÉRIEURE à l’ouverture -> idle (relue au montage, elle attend sa place)',
  queryProgressStatus({ status: 'error', fetchStatus: 'idle', errorUpdatedAt: NOW - 5000 }, TEN, NOW, NOW - 1000),
  'idle'
);
check(
  'erreur antérieure mais déjà vue terminée -> error (collante)',
  queryProgressStatus({ status: 'error', fetchStatus: 'idle', errorUpdatedAt: NOW - 5000 }, TEN, NOW, NOW - 1000, true),
  'error'
);
check(
  'succès vu terminé puis périmé -> success (collant)',
  queryProgressStatus({ status: 'success', fetchStatus: 'idle', dataUpdatedAt: NOW - TEN - 1 }, TEN, NOW, NOW - 1000, true),
  'success'
);
check(
  'collant ne masque pas une lecture en cours',
  queryProgressStatus({ status: 'success', fetchStatus: 'fetching', dataUpdatedAt: NOW }, TEN, NOW, NOW - 1000, true),
  'pending'
);

// =============================================================================
console.log('\n6 bis. Le compteur');
check('0 sur 3 (accord singulier)', progressLabel(0, 3), '0 titre sur 3 chargé');
check('1 sur 10 (accord singulier)', progressLabel(1, 10), '1 titre sur 10 chargé');
check('3 sur 3, une erreur', progressLabel(3, 3, 1), '3 titres sur 3 chargés · 1 en erreur');
check('aucune erreur : rien d’ajouté', progressLabel(2, 2, 0), '2 titres sur 2 chargés');

// =============================================================================
console.log('\n7. Le cache est partagé avec les fiches');
const newsHook = code('hooks/useTickerNewsFull.js');
check('clé du fil complet inchangée', /\['ticker', symbol, 'news', 'full'\]/.test(newsHook), true);
check('staleTime du fil inchangé (10 min)', /staleTime: 10 \* 60 \* 1000/.test(newsHook), true);
check('le hook de la fiche lit les mêmes options', /tickerNewsFullQuery\(symbol\)/.test(newsHook), true);
check('le fil reste brut (aucun select : `tickerNewsView` lit name_search à côté de data)', /select/.test(newsHook), false);
const alertsHook = code('hooks/useTickerFilingAlerts.js');
check('clé des alertes inchangée', /\['ticker', symbol, 'filing-alerts', months, limit\]/.test(alertsHook), true);
check('staleTime des alertes inchangé (6 h)', /staleTime: 6 \* 60 \* 60 \* 1000/.test(alertsHook), true);
check('le hook de la fiche lit les mêmes options', /tickerFilingAlertsQuery\(symbol, \{ months, limit \}\)/.test(alertsHook), true);
const MES = code('components/news/MyTickersNews.jsx');
const DEP = code('components/news/MyTickersFilings.jsx');
const HOOK = code('hooks/useProgressiveTickerQueries.js');
check('Mes titres lit les options du fil complet', /tickerNewsFullQuery/.test(MES), true);
check('Mes titres lit le fil par tickerNewsView (forme plate du back)', /tickerNewsView\(/.test(MES), true);
check('Dépôts lit les options des alertes', /tickerFilingAlertsQuery/.test(DEP), true);
check('Dépôts demande la même fenêtre que la fiche (24 mois, 200)', /months:\s*24,\s*limit:\s*200/.test(DEP), true);
check('le chargement passe par useQueries', /useQueries\(/.test(HOOK), true);
check('et par enabledFlags', /enabledFlags\(/.test(HOOK), true);
check('un titre terminé le reste jusqu’au démontage (ensemble collant)', /doneKeys/.test(HOOK), true);
check('aucune relecture à la reconnexion hors quota', /refetchOnReconnect: false/.test(HOOK), true);
check('aucun refetchInterval', /refetchInterval/.test(MES + DEP + HOOK), false);

// =============================================================================
console.log('\n8. Ce que les panneaux affichent et lient');
check('lien vers la fiche, Événements › Actualités', /\/evenements\/actualites/.test(MES), true);
check('lien vers la fiche, Événements › Alertes', /\/evenements\/alertes/.test(DEP), true);
check('compteur « n titres sur N chargés »', /progressLabel\(/.test(MES), true);
check('compteur aussi dans Dépôts', /progressLabel\(/.test(DEP), true);
check('5 articles au plus par titre', /ARTICLES_PER_TICKER = 5/.test(MES), true);
check('4 alertes au plus par titre', /ALERTS_PER_TICKER = 4/.test(DEP), true);
check('état vide Mes titres', /Aucune position ni liste de suivi/.test(MES), true);
check('état vide Dépôts', /Aucune position/.test(DEP), true);
check('Dépôts ne lit que les positions', /heldTickers\(/.test(DEP) && !/myTickers\(/.test(DEP), true);
check('les titres hors couverture ont leur liste finale', /unavailable/.test(DEP), true);
check('le motif servi est rendu (detail)', /\.detail/.test(DEP), true);
check('la phrase maison « hors de la couverture SEC » n’est pas reprise (view.reason)', /view\.reason\b/.test(DEP), false);
check('fenêtre vide : la phrase du back (disclaimer) est rendue', /view\.disclaimer/.test(DEP), true);
check('aucun nombre de types écrit en dur (le back dit lequel)', /\b(neuf|sept)\b/i.test(DEP), false);
check('Mes titres ne trie pas les articles', /\.sort\(/.test(MES), false);

const PAGE = code('pages/NewsPage.jsx');
check('NewsPage monte Mes titres sous la clé du manifeste', /key: 'mes-titres', Panel: MyTickersNews/.test(PAGE), true);
check('NewsPage monte Dépôts sous la clé du manifeste', /key: 'depots', Panel: MyTickersFilings/.test(PAGE), true);
check('le bandeau du fil Finnhub ne coiffe pas ces deux panneaux', /\{!title && \(/.test(PAGE), true);

// =============================================================================
console.log('\n9. Les corps des vraies routes, lus comme les panneaux les lisent');
const aixa = tickerNewsView(NEWS['AIXA.DE'].body);
check('AIXA.DE : contenu, 20 articles servis, 20 lisibles', [aixa.state, aixa.served, aixa.articles.length], ['content', 20, 20]);
check('AIXA.DE : 5 montrés, 15 laissés à la fiche', [aixa.articles.slice(0, 5).length, aixa.articles.length - 5], [5, 15]);
check('AIXA.DE : la recherche par le nom est nommée', aixa.nameSearch?.query != null, true);
check('EOG : aucune source -> raison servie, pas une erreur', tickerNewsView(NEWS.EOG.body).state, 'no_source');
check('MC.PA : lecture vide de Yahoo, pas une absence d’articles', tickerNewsView(NEWS['MC.PA'].body).state, 'empty_read');
check('corps illisible -> malformed (compté en erreur par le panneau)', tickerNewsView({ source: 'x', data: null }).state, 'malformed');
check('le panneau compte les corps illisibles en erreur', /state === 'malformed'/.test(MES) && /errors \+ results\.filter\(unreadable\)/.test(MES), true);
const aapl = filingAlertsView(ALERTS.AAPL);
check('AAPL : 7 alertes, 4 en aperçu, 3 laissées à la fiche', [aapl.byDate.length, aapl.byDate.slice(0, 4).length], [7, 4]);
check('AAPL : aperçu par date décroissante', aapl.byDate.every((a, i) => i === 0 || String(aapl.byDate[i - 1].filedDate) >= String(a.filedDate)), true);
const rio = filingAlertsView(ALERTS.RIO);
check('RIO : fenêtre vide = contenu, avec sa phrase servie', [rio.state, rio.empty, typeof rio.disclaimer], ['content', true, 'string']);
const refused = filingAlertsView({ unavailable: true, detail: ALERTS['AIXA.DE'].body.detail, symbol: 'AIXA.DE' });
check('AIXA.DE : refus de couverture, motif servi tel quel', [refused.state, refused.detail], ['unavailable', ALERTS['AIXA.DE'].body.detail]);

// =============================================================================
console.log('\n10. Aucun verdict, aucune couleur sémantique (même discipline que check:news)');
const FORBIDDEN = [
  'acheter', 'vendre', 'achat', 'vente', 'attractif', 'surévalué',
  'sous-évalué', 'opportunité', 'recommand', 'conseill', 'surpondér',
  'sous-pondér', 'haussier', 'baissier', 'prometteur', 'dangereux', 'idéal',
  'devrait', 'verdict', 'severity', 'sentiment', 'aucune actualité',
];
const FILES = [
  'utils/myTickers.js',
  'hooks/useProgressiveTickerQueries.js',
  'components/news/MyTickersNews.jsx',
  'components/news/MyTickersFilings.jsx',
];
check('contrôle du contrôle : la liste contient des mots accentués', FORBIDDEN.some((w) => /[éè]/.test(w)), true);
check('témoin accentué positif', new RegExp('(^|[^\\p{L}])surévalué', 'iu').test('titre surévalué'), true);
check('témoin négatif', new RegExp('(^|[^\\p{L}])achat', 'iu').test('rachats'), false);
for (const name of FILES) {
  const body = code(name);
  const hits = FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(body));
  check(`${name} : aucun mot de jugement`, hits, []);
  check(`${name} : aucune teinte positive/négative`, /semantic-(positive|negative|warning)/.test(body), false);
  check(`${name} : aucun hex en dur`, /#[0-9A-Fa-f]{3,8}\b/.test(body), false);
  check(`${name} : aucune icône de tendance`, /TrendingUp|TrendingDown|ArrowUp|ArrowDown|TrendBadge/.test(body), false);
  check(`${name} : aucune grille de 12 colonnes`, /grid-cols-12/.test(body), false);
}

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
