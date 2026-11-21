/**
 * Mouvements du jour (R56-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/markets_movers_2026_11_17.json`, produite par la vraie
 * route `GET /api/v1/markets/movers` du back et son vrai
 * `YahooDiscoveryService`, réseau réel, le 2026-11-17
 * (`gen_markets_movers_2026_11_17.py`). Rien n'est écrit à la main.
 * Recoupée le même soir au MCP de production : `most_actives` 345 lignes
 * passant le filtre, NVDA, SLS, GRAB en tête, NVDA à 155,46 $.
 *
 *     node scripts/check-markets-movers.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  countLine,
  DEFAULT_SCREEN,
  filtersView,
  MOVER_SCREENS,
  moversPath,
  moversReasonLabel,
  moversView,
  SCREEN_PARAM,
  screenFromParam,
  STRIP_SCREENS,
  STRIP_SIZE,
  stripView,
} from '../src/utils/marketsMovers.js';
import { NAV } from '../src/navigation/manifest.js';
import { formatCurrency, formatLargeNumber, formatPercent } from '../src/utils/format.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'markets_movers_2026_11_17.json'), 'utf-8'));
const FILES = [
  'src/utils/marketsMovers.js',
  'src/components/markets/movers/MoversTab.jsx',
  'src/hooks/useMarketsMovers.js',
  'src/components/markets/movers/MoversStrip.jsx',
  'src/components/markets/movers/SymbolLink.jsx',
  'src/pages/MarketsPage.jsx',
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
const view = (k) => moversView(FX[k], ok);
const SCREENS = ['day_gainers', 'day_losers', 'most_actives', 'most_shorted_stocks'];

console.log('Les quatre écrans');
check('quatre écrans proposés, les clés du back', MOVER_SCREENS.map((s) => s.key), SCREENS);
check('quatre libellés distincts', new Set(MOVER_SCREENS.map((s) => s.label)).size, 4);
for (const s of SCREENS) {
  const v = view(s);
  check(`${s} : prêt, 25 lignes`, [v.state, v.shown], ['ready', 25]);
  check(`${s} : l’écran servi est celui demandé`, v.screen, s);
  check(`${s} : ordre servi, jamais retrié`, v.rows.map((r) => r.symbol), FX[s].data.quotes.map((q) => q.symbol));
  check(`${s} : rang = position servie`, v.rows.map((r) => r.rank), FX[s].data.quotes.map((_, i) => i + 1));
  check(`${s} : filtre servi`, v.filters.served, true);
}

console.log('\nRecoupement avec la production (MCP, 2026-11-17)');
const ma = view('most_actives');
check('plus gros volumes : 345 lignes passent le filtre', ma.matchesTotal, 345);
check('NVDA, SLS, GRAB en tête', ma.rows.slice(0, 3).map((r) => r.symbol), ['NVDA', 'SLS', 'GRAB']);
check('NVDA à 155,46 $', formatCurrency(ma.rows[0].price, ma.rows[0].currency), '$ 155,46');
check('NVDA : capitalisation 3,75 Bn $', formatLargeNumber(ma.rows[0].marketCapUsd, '$'), '3,75 Bn $');

console.log('\nLe filtre passe avant le classement');
const g = view('day_gainers');
check('hausses : 37 lignes passent le filtre', g.matchesTotal, 37);
check('hausses : SLS en tête à +156,36 %',
  [g.rows[0].symbol, formatPercent(g.rows[0].changePercent, { alreadyPercent: true })], ['SLS', '+156,36 %']);
check('hausses : le filtre en phrases, dans l’ordre servi', g.filters.lines, [
  'cotations américaines seulement',
  'variation du jour : plancher +3,00 %',
  'capitalisation : plancher 2,00 Md $',
  'cours : plancher $ 5,00',
  // Séparateur de milliers de `fr-FR` : l'espace fine insécable U+202F.
  'volume du jour : plancher 15 000',
]);
check('hausses : aucun plancher manquant', g.filters.missingFloors, []);
check('compte : affichées sur total', countLine(g), '25 lignes affichées sur 37 qui passent le filtre');
const l = view('day_losers');
check('baisses : plafond de variation signé', l.filters.lines[1], 'variation du jour : plafond -2,50 %');
check('baisses : 388 lignes passent le filtre', l.matchesTotal, 388);

console.log('\nUn plancher absent se dit (mesuré)');
check('plus gros volumes : aucun plancher de cours dans le filtre servi', ma.filters.missingFloors, ['price']);
check('plus gros volumes : des titres sous 5 $ y sont bien servis',
  ma.rows.filter((r) => r.price !== null && r.price < 5).length > 0, true);
const sh = view('most_shorted_stocks');
check('vendus à découvert : ni plancher de capitalisation… ', sh.filters.missingFloors, ['market_cap']);
check('… et la phrase du back traduite', sh.filters.lines.includes('aucun plancher de capitalisation'), true);
check('vendus à découvert : plancher de cours 1 $', sh.filters.lines.includes('cours : plancher $ 1,00'), true);
check('vendus à découvert : DKI en tête, 69 518 $ de capitalisation',
  [sh.rows[0].symbol, sh.rows[0].marketCapUsd], ['DKI', 69518]);
check('vendus à découvert : 3 760 lignes passent le filtre', sh.matchesTotal, 3760);
check('vendus à découvert : aucune part de short servie par ligne, et l’écran le dit',
  [FX.most_shorted_stocks.data.quotes.some((q) => Object.keys(q).some((k) => /short/i.test(k))),
    /part vendue à découvert n’est pas servie/.test(SRC[1])], [false, true]);
check('clé de filtre inconnue gardée telle quelle',
  filtersView({ region: 'us', min_beta: 1.5 }).lines, ['cotations américaines seulement', 'min_beta : 1.5']);
check('filtre absent : dit non servi', filtersView(null), { served: false, lines: [], missingFloors: [] });

console.log('\nÉcran vide, Yahoo muet, service absent, requête');
const e = view('ECRAN_VIDE');
check('écran vide : état empty, pas une panne', e.state, 'empty');
check('écran vide : le filtre reste montré', e.filters.served, true);
check('écran vide : total 0 servi, mesuré', e.matchesTotal, 0);
const m = view('YAHOO_MUET');
check('Yahoo muet : none, raison traduite', [m.state, m.reason], ['none', 'Yahoo n’a pas répondu pour cet écran']);
const n = view('SANS_SERVICE');
check('service absent : none, raison traduite',
  [n.state, n.reasonCode], ['none', 'service_not_configured']);
check('raison inconnue : code gardé', moversReasonLabel('quota_epuise'), 'quota_epuise');
check('422 (écran hors liste) : servi par la vraie route', FX.ECRAN_INCONNU._http_status, 422);
check('chargement → pending', moversView(undefined, { isLoading: true }).state, 'pending');
check('requête en erreur → failed', moversView(undefined, { isError: true }).state, 'failed');
check('corps sans liste → failed, jamais vide', moversView({ source: 'yahoo', data: {} }, ok).state, 'failed');

console.log('\nZéro est une mesure, null une absence');
const base = FX.most_actives;
const derived = moversView(
  { ...base, data: { ...base.data, matches_total: null, quotes: [{ ...base.data.quotes[0], change_percent: 0, volume: null, market_cap_usd: null }] } },
  ok
);
check('variation 0 reste 0', derived.rows[0].changePercent, 0);
check('variation 0 affichée « 0,00 % », sans signe', formatPercent(0, { alreadyPercent: true }), '0,00 %');
check('volume null reste null', derived.rows[0].volume, null);
check('capitalisation null → « — »', formatLargeNumber(derived.rows[0].marketCapUsd, '$'), '—');
check('total null : dit non servi, jamais 0',
  countLine(derived), '1 ligne affichée · nombre total de lignes qui passent le filtre non servi');

console.log('\nL’écran vit dans l’adresse (F2-b)');
check('paramètre « classement »', SCREEN_PARAM, 'classement');
check('écran par défaut : le premier de la liste', DEFAULT_SCREEN, 'day_gainers');
for (const s of SCREENS) check(`« ${s} » lu tel quel`, screenFromParam(s), s);
check('paramètre absent → premier écran', screenFromParam(null), 'day_gainers');
check('paramètre inconnu → premier écran, jamais envoyé au back', screenFromParam('top_gainers'), 'day_gainers');
check('lien vers l’onglet sur un écran', moversPath('day_losers'), '/marches/mouvements?classement=day_losers');
check('lien vers l’onglet : un écran inconnu n’y entre pas', moversPath('x'), '/marches/mouvements?classement=day_gainers');
check('l’onglet lit l’adresse, plus aucun useState d’écran',
  [/useSearchParams/.test(SRC[1]), /useState\('day_gainers'\)/.test(SRC[1])], [true, false]);
check('le symbole ouvre la fiche', /\/actions\/\$\{encodeURIComponent\(symbol\)\}\/synthese/.test(SRC[4]), true);
const marches = NAV.find((t) => t.key === 'marches');
check('Marchés › Aperçu en tête du manifeste', marches.subs[0].key, 'apercu');
check('l’Aperçu déclare la route des mouvements',
  marches.subs[0].backRoutes.some((r) => /\/markets\/movers$/.test(r)), true);
check('la sous-adresse de l’onglet existe dans le manifeste', marches.subs.some((s) => s.key === 'mouvements'), true);

console.log('\nLa bande de l’Aperçu : cinq lignes coupées, jamais retriées');
check('deux écrans : hausses et baisses', STRIP_SCREENS, ['day_gainers', 'day_losers']);
check('cinq lignes', STRIP_SIZE, 5);
for (const s of STRIP_SCREENS) {
  const full = view(s);
  const strip = stripView(full);
  check(`${s} : cinq premières lignes servies, dans l’ordre`,
    strip.rows.map((r) => r.symbol), FX[s].data.quotes.slice(0, 5).map((q) => q.symbol));
  check(`${s} : rangs 1 à 5, la position servie`, strip.rows.map((r) => r.rank), [1, 2, 3, 4, 5]);
  check(`${s} : même filtre que l’onglet`, strip.filters, full.filters);
  check(`${s} : même total servi`, strip.matchesTotal, full.matchesTotal);
}
check('hausses : le compte dit la coupe', countLine(stripView(g)), '5 lignes affichées sur 37 qui passent le filtre');
check('baisses : le compte dit la coupe', countLine(stripView(l)), '5 lignes affichées sur 388 qui passent le filtre');
check('hausses : SLS, +156,36 %, en tête de la bande',
  [stripView(g).rows[0].symbol, formatPercent(stripView(g).rows[0].changePercent, { alreadyPercent: true })], ['SLS', '+156,36 %']);
check('écran vide, muet, en chargement : la bande ne touche pas l’état',
  [stripView(e).state, stripView(m).state, stripView({ state: 'pending' }).state], ['empty', 'none', 'pending']);
check('la bande lit la même requête que l’onglet (même limite, même clé)',
  [/useMarketsMovers\(screen, \{ enabled \}\)/.test(SRC[3]), /limit/.test(SRC[3])], [true, false]);
check('la bande est montée au défilement, sous les indices',
  /<IndicesTab \/>\s*<LazySection id="apercu-mouvements">/.test(SRC[5]), true);
check('le filtre est montré dans la bande', /Filtre de Yahoo/.test(SRC[3]), true);

console.log('\nAucun verdict, aucune couleur de gain ou de perte, aucun tri');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripComments).join('\n');
const JUDGMENT = ['signal', 'opportunité', 'haussier', 'baissier', 'bullish', 'bearish', 'alerte', 'danger',
  'acheter', 'vendre', 'achat', 'vente', 'recommande', 'gagnant', 'perdant', 'palmarès', 'flop', 'surperformance'];
// « top » n'est pas dans la liste : la classe Tailwind `align-top` le contient.
const hits = JUDGMENT.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').test(code));
check('aucun mot de jugement dans ce qui atteint l’écran', hits, []);
check('témoin : la recherche voit un mot accentué', /(?<![\p{L}])opportunité(?![\p{L}])/iu.test('une opportunité'), true);
check('témoin : « vendus » n’est pas « vendre »', /(?<![\p{L}])vendre(?![\p{L}])/iu.test('vendus'), false);
check('aucune couleur sémantique positive/négative, aucun badge de tendance',
  /semantic-(positive|negative)|TrendBadge|TrendingUp|TrendingDown/.test(code), false);
check('aucun tri du classement servi', /\.sort\(/.test(code), false);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);
check('le disclaimer servi est rendu tel quel', typeof g.disclaimer === 'string' && g.disclaimer === FX.day_gainers.disclaimer, true);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
