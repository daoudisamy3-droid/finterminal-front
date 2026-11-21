/**
 * Vérification de la page « Actualités générales du marché ».
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance
 * de rendu React n'est installée. La logique vit donc dans
 * `src/utils/marketNews.js`, en fonctions PURES, comme `sector.js`,
 * `energy.js` et `benchmarkComposition.js`. Le composant n'est qu'un rendu
 * au-dessus.
 *
 * ## D'OÙ VIENT LA FIXTURE, ET POURQUOI ELLE N'EST PAS IMAGINÉE
 *
 *   scripts/fixtures/market_news_2026_10_04.json
 *
 * Elle a été PRODUITE par la route du back elle-même — `/api/v1/markets/news`
 * de la branche `feat/market-news` (back PR #148) — exécutée en vrai le
 * 2026-10-04, contre l'API Finnhub réelle. Cinq entrées, et chacune vient d'un
 * chemin de code réellement emprunté :
 *
 *   feed           100 articles, VRAI réseau, VRAIE clé, VRAIE source
 *   key_missing    `app.state.finnhub is None` — court-circuit avant tout appel
 *   rate_limited   le `RateLimitError` du client réel (quota mesuré à
 *                  60 appels/minute, et réellement atteint pendant la session)
 *   unavailable    VRAIE panne réseau : le client réel pointé sur un hôte
 *                  inexistant -> `getaddrinfo failed` -> `SourceUnavailableError`
 *   empty          DÉCLENCHEUR FORCÉ — Finnhub n'a jamais rendu `[]` sur les
 *                  relevés — mais le PAYLOAD est produit par la route réelle.
 *                  Le cas est nommé plutôt que supposé impossible.
 *
 * Aucune valeur n'est écrite à la main dans ce fichier de fixture.
 *
 * ## LES MESURES DU BACK QUI COMMANDENT CETTE PAGE
 *
 * `docs/phase0/market-news.md` (back) :
 *
 * - 100 articles par appel, étalés sur 92,6 heures, dont **3 seulement** de
 *   moins de 24 heures. Le fil n'est PAS une édition du jour -> aucun filtre
 *   « aujourd'hui », date absolue sur chaque carte, bandeau de fenêtre affiché.
 * - **0 doublon** sur 100, par identifiant, par URL et par titre.
 * - `related` vide sur **100 sur 100** -> servi à `null` par le back.
 * - Le plafond de 60 appels/minute est **par endpoint**, pas par compte.
 *
 * ## CE QUE CE CONTRÔLE GARDE EN PRIORITÉ
 *
 * Qu'un refus ne se lise JAMAIS comme une absence d'actualité. Le back a rendu
 * ses quatre raisons disjointes exprès ; une page qui les aplatirait sous un
 * « Données indisponibles » unique annulerait ce travail à la dernière étape.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  FEED_MALFORMED,
  FEED_OK,
  FEED_REFUSED,
  MARKET_NEWS_REASONS,
  UNKNOWN_REASON,
  articleHost,
  countPublishedSince,
  describeWindow,
  formatArticleAge,
  formatArticleDate,
  formatArticleDay,
  formatSpanHours,
  frNumber,
  readArticle,
  readMarketNews,
  readWindow,
} from '../src/utils/marketNews.js';
import {
  MARKET_NEWS_MALFORMED,
  MARKET_NEWS_NETWORK,
  MARKET_NEWS_SOURCE_LINE,
  MARKET_NEWS_TITLE,
  MARKET_NEWS_UNAVAILABLE,
  MARKET_NEWS_WINDOW_WARNING,
} from '../src/components/news/marketNewsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'market_news_2026_10_04.json'), 'utf-8')
);

const SRC = (name) => readFileSync(join(HERE, '..', 'src', ...name.split('/')), 'utf-8');

/**
 * La source privée de ses commentaires, pour que les grep de vocabulaire
 * portent sur ce qui ATTEINT L'ÉCRAN et non sur une explication.
 *
 * Les CHAÎNES sont conservées : ce sont elles qui s'affichent. Même fonction
 * que dans `check-benchmark.mjs`, et même limite assumée — le découpage est
 * naïf, et un contrôle ci-dessous échouerait si l'un de ces fichiers acquérait
 * un littéral contenant une séquence de commentaire.
 */
function code(name) {
  return SRC(name)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, '$1');
}

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok
        ? ''
        : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

// =============================================================================
// 1. LA FIXTURE EST BIEN CELLE DU BACK, PAS UNE INVENTION
// =============================================================================

console.log('\nLa fixture vient de la route réelle');

check('cinq entrées, une par chemin de code', Object.keys(FIXTURE).sort(), [
  'empty',
  'feed',
  'key_missing',
  'rate_limited',
  'unavailable',
]);
check("l'enveloppe du back est complète", Object.keys(FIXTURE.feed).sort(), [
  'cached',
  'data',
  'source',
  'unavailable_reason',
]);
check('le chemin heureux vient de Finnhub', FIXTURE.feed.source, 'finnhub');
check('et ne porte aucun refus', FIXTURE.feed.unavailable_reason, null);
check('100 articles servis — ce que la source rend par appel', FIXTURE.feed.data.count, 100);
check(
  'et autant rendus par la source : rien n’a été écarté',
  FIXTURE.feed.data.returned_by_source,
  100
);
check('aucun article écarté par le back', FIXTURE.feed.data.dropped, 0);
check(
  '0 doublon — la mesure du back, par identifiant, URL et titre',
  FIXTURE.feed.data.duplicates_removed,
  0
);

// `related` vide sur 100/100 côté source -> `null` sur 100/100 côté payload.
check(
  '`related` est null sur TOUS les articles (la source ne le remplit jamais)',
  FIXTURE.feed.data.articles.filter((a) => a.related !== null).length,
  0
);
check(
  'les neuf champs attendus, sur chaque article',
  [...new Set(FIXTURE.feed.data.articles.flatMap((a) => Object.keys(a)))].sort(),
  [
    'category',
    'headline',
    'id',
    'image',
    'published_at',
    'related',
    'source_name',
    'summary',
    'url',
  ]
);

// LE FAIT QUI COMMANDE LA PAGE : le lot n'est pas du jour.
const SPAN = FIXTURE.feed.data.window.span_hours;
check('la fenêtre servie dépasse 48 heures — le lot n’est pas du jour', SPAN > 48, true);
check(
  'et elle est bien celle mesurée, à près de quatre jours',
  SPAN > 90 && SPAN < 100,
  true
);

// =============================================================================
// 2. UNE LISTE VIDE N'EXISTE PAS — LES QUATRE REFUS SONT DISJOINTS
// =============================================================================

console.log('\nUn refus n’est JAMAIS une absence d’actualité');

check('quatre raisons, nommées', MARKET_NEWS_REASONS.length, 4);
check('et toutes distinctes', new Set(MARKET_NEWS_REASONS).size, 4);

for (const [key, reason] of [
  ['key_missing', 'finnhub_key_missing'],
  ['rate_limited', 'finnhub_rate_limited'],
  ['unavailable', 'finnhub_unavailable'],
  ['empty', 'source_returned_empty'],
]) {
  const payload = FIXTURE[key];
  check(`${key} : le back sert bien « ${reason} »`, payload.unavailable_reason, reason);
  // LE POINT CENTRAL : `data` est null, pas `[]`.
  check(`${key} : data est null, JAMAIS une liste vide`, payload.data, null);
  check(`${key} : source vaut « none »`, payload.source, 'none');

  const view = readMarketNews(payload);
  check(`${key} : la vue le lit comme un REFUS`, view.status, FEED_REFUSED);
  check(`${key} : et conserve la raison servie`, view.servedReason, reason);
  check(`${key} : aucune liste d’articles n’est fabriquée`, view.articles, undefined);
  // Chaque refus a son libellé PROPRE.
  check(`${key} : un libellé existe`, typeof MARKET_NEWS_UNAVAILABLE[reason].title, 'string');
}

// Les quatre titres sont DIFFÉRENTS : c'est ce qui empêche l'aplatissement.
const TITLES = MARKET_NEWS_REASONS.map((r) => MARKET_NEWS_UNAVAILABLE[r].title);
check('les quatre libellés de refus sont distincts', new Set(TITLES).size, 4);
check(
  'aucun ne se contente d’un « données indisponibles » générique',
  TITLES.filter((t) => /^donn[ée]es indisponibles$/i.test(t.trim())),
  []
);
check(
  'le plafond d’appels est dit réessayable, la clé absente ne l’est pas',
  [
    MARKET_NEWS_UNAVAILABLE.finnhub_rate_limited.retryable,
    MARKET_NEWS_UNAVAILABLE.finnhub_key_missing.retryable,
  ],
  [true, false]
);
check(
  'le libellé du quota dit explicitement que ce n’est pas une absence d’actualité',
  /n[’']est pas une absence/i.test(MARKET_NEWS_UNAVAILABLE.finnhub_rate_limited.detail),
  true
);

// Une CINQUIÈME raison, que le front ne connaît pas encore.
const future = readMarketNews({
  source: 'none',
  data: null,
  cached: false,
  unavailable_reason: 'finnhub_teapot',
});
check('une raison inconnue reste un refus', future.status, FEED_REFUSED);
check('rangée sous « unknown_reason »', future.reason, UNKNOWN_REASON);
check('mais le code servi est conservé', future.servedReason, 'finnhub_teapot');
check(
  'et un libellé existe pour elle',
  typeof MARKET_NEWS_UNAVAILABLE[UNKNOWN_REASON].title,
  'string'
);

// =============================================================================
// 3. LE PAYLOAD MALFORMÉ N'EST PAS UN FIL VIDE
// =============================================================================

console.log('\nUn payload inexploitable se dit, il ne s’affiche pas en liste vide');

check('null', readMarketNews(null).status, FEED_MALFORMED);
check('undefined', readMarketNews(undefined).status, FEED_MALFORMED);
check('une chaîne', readMarketNews('nope').status, FEED_MALFORMED);
check('un tableau nu', readMarketNews([]).status, FEED_MALFORMED);
check(
  'sans refus et sans data',
  readMarketNews({ source: 'finnhub', data: null, unavailable_reason: null }).status,
  FEED_MALFORMED
);
check(
  'data sans tableau `articles`',
  readMarketNews({ data: { count: 3 }, unavailable_reason: null }).status,
  FEED_MALFORMED
);
// Et le cas limite qui compte : un tableau d'articles VIDE que le back ne sert
// jamais. S'il arrivait, il serait lu comme un succès à zéro article — pas
// comme un refus. La page afficherait alors un lot vide, ce qui est la
// lecture correcte d'une réponse bien formée.
const emptyList = readMarketNews({
  source: 'finnhub',
  data: { articles: [], count: 0, window: null, note: null },
  cached: false,
  unavailable_reason: null,
});
check('un tableau `articles` vide reste un succès bien formé', emptyList.status, FEED_OK);
check('à zéro article', emptyList.articles.length, 0);

// =============================================================================
// 4. LA LECTURE DU CHEMIN HEUREUX
// =============================================================================

console.log('\nLe fil servi, lu');

const feed = readMarketNews(FIXTURE.feed);
check('statut', feed.status, FEED_OK);
check('aucune raison', feed.reason, null);
check('les 100 articles survivent à la lecture', feed.articles.length, 100);
check('le compte du back est conservé', feed.servedCount, 100);
check('le compte du back et la liste concordent', feed.servedCount, feed.articles.length);
check('le drapeau de cache est booléen', typeof feed.cached, 'boolean');
check('la note du back est servie', typeof feed.note, 'string');
check('et elle nomme son document de mesure', /docs\/phase0\/market-news\.md/.test(feed.note), true);

// L'ordre : chronologique décroissant. Ce n'est PAS un classement éditorial.
const stamps = feed.articles.map((a) => a.date.getTime());
check(
  'les articles sont du plus récent au plus ancien',
  stamps.every((t, i) => i === 0 || stamps[i - 1] >= t),
  true
);

// Les trois champs obligatoires, sur chacun.
check(
  'chaque article a une URL, un titre et une date',
  feed.articles.filter((a) => !a.url || !a.headline || !a.publishedAt).length,
  0
);
check(
  'chaque date est réellement analysable',
  feed.articles.filter((a) => Number.isNaN(a.date.getTime())).length,
  0
);
check(
  'chaque identifiant est unique — la mesure dit 0 doublon',
  new Set(feed.articles.map((a) => a.id)).size,
  100
);
check(
  'chaque URL est unique aussi',
  new Set(feed.articles.map((a) => a.url)).size,
  100
);

// Les champs facultatifs deviennent `null`, jamais `""`.
check(
  'aucun résumé vide servi comme chaîne',
  feed.articles.filter((a) => a.summary === '').length,
  0
);
check(
  'aucune image vide servie comme chaîne',
  feed.articles.filter((a) => a.image === '').length,
  0
);

// =============================================================================
// 5. UN ARTICLE INCOMPLET N'EST PAS AFFICHÉ
// =============================================================================

console.log('\nUn lien vide est un lien cassé : l’article n’est pas affiché');

const REAL = FIXTURE.feed.data.articles[0];
check('un article réel est lisible', readArticle(REAL) !== null, true);
check('sans URL', readArticle({ ...REAL, url: '' }), null);
check('URL nulle', readArticle({ ...REAL, url: null }), null);
check('sans titre', readArticle({ ...REAL, headline: '' }), null);
check('sans date', readArticle({ ...REAL, published_at: null }), null);
check('date illisible', readArticle({ ...REAL, published_at: 'pas-une-date' }), null);
check('pas un objet', readArticle('nope'), null);
check('null', readArticle(null), null);
// Et la liste les écarte sans se casser.
check(
  'un article cassé est retiré de la liste, pas propagé',
  readMarketNews({
    unavailable_reason: null,
    data: { articles: [REAL, { ...REAL, url: '' }], count: 2, window: null },
  }).articles.length,
  1
);

// =============================================================================
// 6. FORMAT FR — DATES ET NOMBRES
// =============================================================================

console.log('\nFormat français, et la minute est affichée');

// La date est rendue dans le fuseau du LECTEUR, pas en UTC : « 19:53 » est
// l'heure à laquelle il aurait vu passer la dépêche. Cette vérification ne
// peut donc pas épingler un horaire en dur — elle l'a fait, et elle a échoué
// sur une machine en UTC+2 en annonçant un faux défaut. Elle épingle
// maintenant la FORME (jour/mois/année, puis l'heure et la minute) et la
// COHÉRENCE avec le même instant lu localement.
const SAMPLE = '2026-10-04T17:53:11+00:00';
const sampleDate = new Date(SAMPLE);
const two = (n) => String(n).padStart(2, '0');
check(
  'date complète au format FR jj/mm/aaaa hh:mm',
  formatArticleDate(SAMPLE),
  `${two(sampleDate.getDate())}/${two(sampleDate.getMonth() + 1)}/${sampleDate.getFullYear()} ` +
    `${two(sampleDate.getHours())}:${two(sampleDate.getMinutes())}`
);
check(
  'et elle respecte strictement ce gabarit',
  /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(formatArticleDate(SAMPLE)),
  true
);
// Le jour vient AVANT le mois : un 30/09 est impossible à lire en mm/jj, ce
// qui rend ce contrôle sans ambiguïté sur l'ordre.
check('jour seul FR, jour avant mois', formatArticleDay('2026-09-30T12:00:00+00:00'), '30/09/2026');
check('date absente', formatArticleDate(null), null);
check('date illisible', formatArticleDate('n’importe quoi'), null);
check('jour absent', formatArticleDay(null), null);
check('un âge relatif est produit', typeof formatArticleAge('2026-10-04T17:53:11+00:00'), 'string');
check('âge sur une date absente', formatArticleAge(null), null);

check('virgule décimale, jamais le point', frNumber(92.6, 1), '92,6');
check('et deux décimales si demandé', frNumber(3.891, 2), '3,89');
check('un non-nombre ne produit rien', frNumber('92.6'), null);
check('NaN non plus', frNumber(Number.NaN), null);

// L'amplitude : au-delà de 48 h, en JOURS. « 92,6 heures » demande une
// division mentale pour comprendre qu'il s'agit de presque quatre jours.
check('amplitude mesurée rendue en jours', formatSpanHours(92.6), '3,9 jours');
check('sous 48 h, en heures', formatSpanHours(3.89), '3,9 h');
check('sous une heure, en minutes', formatSpanHours(0.5), '30 min');
check('exactement 48 h passe en jours', formatSpanHours(48), '2,0 jours');
check('zéro', formatSpanHours(0), '0 min');
check('négatif refusé', formatSpanHours(-1), null);
check('non-nombre refusé', formatSpanHours('92,6'), null);

// =============================================================================
// 7. LA FENÊTRE SERVIE, ET CE QU'ELLE DIT
// =============================================================================

console.log('\nLa fenêtre dit l’amplitude RÉELLE du lot');

const win = readWindow(FIXTURE.feed.data.window);
check('les deux bornes sont lues', win.oldest !== null && win.newest !== null, true);
check('et l’amplitude est un nombre', typeof win.spanHours, 'number');
check('fenêtre absente : les clés subsistent à null', readWindow(null), {
  oldest: null,
  newest: null,
  spanHours: null,
});
check('fenêtre partielle', readWindow({ span_hours: null }), {
  oldest: null,
  newest: null,
  spanHours: null,
});

const described = describeWindow(win);
check('la fenêtre se décrit', described !== null, true);
check('deux bornes FR distinctes sur ce lot', described.oldest !== described.newest, true);
check('et le lot n’est pas d’un seul jour', described.sameDay, false);
check('son amplitude est en jours', /jours$/.test(described.span), true);
check('une fenêtre non servie ne se décrit pas', describeWindow(null), null);
check(
  'une fenêtre sans amplitude non plus',
  describeWindow({ oldest: null, newest: null, spanHours: null }),
  null
);
// Un lot d'un seul jour : la phrase change, et ne prétend pas à une plage.
const sameDay = describeWindow({
  oldest: '2026-10-04T08:00:00+00:00',
  newest: '2026-10-04T18:00:00+00:00',
  spanHours: 10,
});
check('un lot d’un seul jour est signalé comme tel', sameDay.sameDay, true);

// =============================================================================
// 8. COMPTER LA FRAÎCHEUR, SANS LA JUGER
// =============================================================================

console.log('\nOn compte, on ne qualifie pas');

// Le relevé a été pris le 2026-10-04 vers 17h52 UTC. Le back a mesuré
// 3 articles de moins de 24 h sur les 100. On rejoue ce décompte sur la
// fixture, avec une horloge INJECTÉE — une fonction qui lit l'heure courante
// ne serait pas vérifiable.
const AS_OF = new Date('2026-10-04T18:10:00Z');
check(
  'une poignée d’articles seulement a moins de 24 heures',
  countPublishedSince(feed.articles, AS_OF, 24) < 10,
  true
);
check(
  'et la grande majorité du lot est plus ancienne',
  countPublishedSince(feed.articles, AS_OF, 24) < feed.articles.length / 2,
  true
);
check(
  'sur 96 heures, le lot est presque entier',
  countPublishedSince(feed.articles, AS_OF, 96) > 90,
  true
);
check('une fenêtre nulle ne compte rien', countPublishedSince(feed.articles, AS_OF, 0), 0);
check('sans horloge, aucun décompte', countPublishedSince(feed.articles, null), null);
check('sans liste, aucun décompte', countPublishedSince(null, AS_OF), null);

// =============================================================================
// 9. LE DOMAINE DU LIEN
// =============================================================================

console.log('\nLe domaine du lien, sans `www.`');

check('domaine simple', articleHost('https://www.cnbc.com/2026/10/04/a.html'), 'cnbc.com');
check('sans www', articleHost('https://finance.yahoo.com/news/x'), 'finance.yahoo.com');
check('URL tordue ne lève pas', articleHost('pas une url'), null);
check('URL nulle', articleHost(null), null);
check('URL non-chaîne', articleHost(42), null);
check(
  'chaque article de la fixture a un domaine lisible',
  feed.articles.filter((a) => !a.host).length,
  0
);

// =============================================================================
// 10. AUCUN VERDICT — ET LE CONTRÔLE EST MÉCANIQUE
// =============================================================================

console.log('\nUne actualité est une actualité, pas un signal');

// Les mots de jugement, cherchés par FRONTIÈRE DE MOT comme `check:benchmark`
// et `check:valuation`. La raison est mesurée : en sous-chaîne, « cher »
// matche « affi-cher-ait » et « achat » matche « rachats ».
const FORBIDDEN = [
  'acheter', 'vendre', 'achat', 'vente', 'attractif', 'surévalué',
  'sous-évalué', 'opportunité', 'recommand', 'conseill', 'surpondér',
  'sous-pondér', 'haussier', 'baissier', 'prometteur', 'dangereux', 'idéal',
  'devrait', 'verdict', 'severity', 'sentiment', 'alerte',
];
const FILES = [
  'utils/marketNews.js',
  'components/news/marketNewsLabels.js',
  'pages/NewsPage.jsx',
  'hooks/useMarketNews.js',
];
const SOURCES = FILES.map((name) => [name, code(name)]);

// Contrôle de contrôle : le découpage des commentaires est naïf, et il cesse
// de couvrir une ligne si un littéral de ces fichiers contient `//`.
check(
  'aucun littéral de ces quatre fichiers ne contient de séquence de commentaire',
  FILES.filter((name) => /(['"`])[^'"`\n]*\/\/[^'"`\n]*\1/.test(SRC(name))),
  []
);

for (const word of FORBIDDEN) {
  const pattern = new RegExp(`(^|[^\\p{L}])${word}`, 'iu');
  const hits = SOURCES.filter(([, body]) => pattern.test(body)).map(([n]) => n);
  check(`« ${word} » n’apparaît nulle part`, hits, []);
}

// Les libellés affichés, isolément : ce sont eux qui atteignent l'écran.
const SHOWN = [
  MARKET_NEWS_TITLE,
  MARKET_NEWS_SOURCE_LINE,
  MARKET_NEWS_WINDOW_WARNING,
  MARKET_NEWS_MALFORMED.title,
  MARKET_NEWS_MALFORMED.detail,
  MARKET_NEWS_NETWORK.title,
  MARKET_NEWS_NETWORK.detail,
  ...Object.values(MARKET_NEWS_UNAVAILABLE).flatMap((v) => [v.title, v.detail]),
].join(' ');
check(
  'aucun libellé affiché ne porte un mot de jugement',
  FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(SHOWN)),
  []
);

// Aucune clé de vue ne porte un vocabulaire de jugement.
check(
  'aucune clé de la vue ne juge',
  Object.keys(feed).filter((k) =>
    /verdict|direction|severity|alert|threshold|seuil|rating|score|sentiment|trend/i.test(k)
  ),
  []
);
check(
  'ni aucune clé d’article',
  Object.keys(feed.articles[0]).filter((k) =>
    /verdict|direction|severity|alert|threshold|rating|score|sentiment|trend/i.test(k)
  ),
  []
);
check(
  'et le back n’en sert aucune',
  Object.keys(FIXTURE.feed.data).filter((k) =>
    /verdict|direction|severity|alert|rating|score|sentiment|trend/i.test(k)
  ),
  []
);

// LES TEINTES DU GAIN ET DE LA PERTE N'ENTRENT PAS DANS CETTE PAGE. Un vert
// ou une flèche sur un titre de presse serait un jugement.
const JSX = code('pages/NewsPage.jsx');
check('aucune teinte positive', /semantic-positive/.test(JSX), false);
check('aucune teinte négative', /semantic-negative/.test(JSX), false);
check('aucun hex en dur dans le JSX', /#[0-9A-Fa-f]{3,8}\b/.test(JSX), false);
check(
  'ni rgb/rgba/hsl, ni nom de couleur CSS',
  /\brgba?\(|\bhsla?\(|:\s*['"](?:red|green|blue|orange|grey|gray|white|black)['"]/i.test(JSX),
  false
);
check(
  'aucune icône de tendance',
  /TrendingUp|TrendingDown|ArrowUp|ArrowDown|ChevronUp|ChevronDown/.test(JSX),
  false
);
check('et aucun composant de badge de tendance', /TrendBadge/.test(JSX), false);

// Aucun classement, aucun regroupement, aucun résumé fabriqué.
check(
  'la page ne trie ni ne regroupe',
  /\.sort\(|groupBy|reduce\(.*group/i.test(JSX),
  false
);
check(
  'la logique ne fabrique aucun résumé',
  /slice\(0,\s*\d+\)\s*\+\s*['"]…|substring|truncate/i.test(code('utils/marketNews.js')),
  false
);

// =============================================================================
// 11. LE LIEN EXTERNE, ET LA MISE EN PAGE ÉTROITE
// =============================================================================

console.log('\nUn lien externe s’ouvre proprement, et rien ne déborde à 400 px');

check('le lien est une vraie balise <a href>', /<a\s[\s\S]*?href=\{/.test(JSX), true);
check('il s’ouvre dans un nouvel onglet', /target="_blank"/.test(JSX), true);
check('avec rel="noopener noreferrer"', /rel="noopener noreferrer"/.test(JSX), true);
// Autant de `rel` que de `target` : un seul lien oublié suffit.
check(
  'chaque target="_blank" a son rel',
  (JSX.match(/target="_blank"/g) || []).length ===
    (JSX.match(/rel="noopener noreferrer"/g) || []).length,
  true
);
check(
  'aucun window.open à la place du lien',
  /window\.open/.test(JSX),
  false
);

// Le débordement de 69 px déjà payé sur ce dépôt venait de 330 px de
// gouttières `grid-cols-12 gap-6` pour 255 px disponibles.
check('aucune grille de 12 colonnes', /grid-cols-12/.test(JSX), false);
check('aucune grande gouttière non conditionnée', /(^|[^:])gap-[6-9]\b/.test(JSX), false);
check(
  'la carte passe en colonne sous sm',
  /flex-col\s+sm:flex-row/.test(JSX),
  true
);
check(
  'aucune largeur fixe en pixels qui dépasse 400 px',
  (JSX.match(/\bw-\[(\d+)px\]/g) || []).filter(
    (m) => Number(m.match(/(\d+)/)[1]) > 400
  ),
  []
);
check('aucun min-w en pixels', /min-w-\[\d+px\]/.test(JSX), false);
check(
  'la vignette est pleine largeur en étroit, bornée au-delà',
  /w-full\s+sm:w-\d+/.test(JSX),
  true
);
check('les textes longs peuvent se couper', /break-words/.test(JSX), true);
check('et le conteneur autorise le rétrécissement', /min-w-0/.test(JSX), true);

// =============================================================================
// 12. LE HOOK NE MARTÈLE PAS LA SOURCE
// =============================================================================

console.log('\nLe hook est calé sur le cache du back, et ne rafraîchit pas tout seul');

const HOOK = code('hooks/useMarketNews.js');
check('aucun rafraîchissement automatique', /refetchInterval/.test(HOOK), false);
check('aucun rafraîchissement au focus', /refetchOnWindowFocus:\s*true/.test(HOOK), false);
check('aucun réessai', /retry:\s*false/.test(HOOK), true);
check('un staleTime est posé', /staleTime/.test(HOOK), true);
// 15 minutes = les 900 s du back. Le hook ne doit pas redemander plus vite que
// le cache serveur ne se renouvelle.
check('et il vaut les 900 s du back', /15\s*\*\s*60\s*\*\s*1000/.test(HOOK), true);

const API = code('lib/api.js');
check(
  'la couche API ne traduit aucun refus en liste vide',
  /fetchMarketNews[\s\S]{0,400}?\[\]/.test(API),
  false
);

// =============================================================================
// 13. LA ROUTE EST BRANCHÉE
// =============================================================================

console.log('\nLa page est atteignable');

const MAIN = code('main.jsx');
// F1-c : l'écran est au registre de main.jsx, l'adresse vient du manifeste.
check('la route /news existe', /'\/news': NewsPage,/.test(MAIN), true);
check('et rend NewsPage', /useRoutes\(routes\)/.test(MAIN) && /const routes = buildRoutes\(SCREENS, AppShell\);/.test(MAIN), true);
// F16 : les écrans se chargent à la demande ; l'import statique a laissé la place à `lazy`.
check('NewsPage est importée (à la demande)', /const NewsPage = lazy\(\(\) => import\('\.\/pages\/NewsPage'\)\)/.test(MAIN), true);

// F1-d : la barre latérale est partie ; l'onglet vient du manifeste, que la
// coquille lit (MainTabs), et il monte NewsPage.
const MANIFEST = code('navigation/manifest.js');
check('la navigation porte une entrée', /key: 'actualites',\s*num: 6,/.test(MANIFEST), true);
check('elle monte NewsPage', /screens: \[\{ path: '\/news'/.test(MANIFEST) && /NAV\.map/.test(code('components/shell/MainTabs.jsx')), true);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
