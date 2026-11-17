/**
 * Vérification du bloc « Consultés aussi par les lecteurs de Yahoo » de
 * Valorisation (R37-2), sur `/ticker/{s}/also-viewed` (back #345).
 *
 * Entrées :
 *  - `scripts/fixtures/also_viewed_2026_11_17.json`, sorti de la VRAIE route
 *    `get_also_viewed` du back avec le vrai `YahooDiscoveryService` (réseau
 *    réel) ; table `universe` en SQLite mémoire, lignes RECOPIÉES de la
 *    production ; une ligne retirée (EOG_HORS_UNIVERS), une liste vide et une
 *    panne SIMULÉES, nommées dans la provenance — `gen_also_viewed_2026_11_17.py`.
 *  - `scripts/fixtures/also_viewed_prod_2026_11_17.json`, les corps servis par
 *    la PRODUCTION, lus au MCP le même jour.
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue,
 * base inconnue, forme d'heure inconnue) sont DÉRIVÉS d'un corps réel par une
 * seule modification nommée.
 *
 *     node scripts/check-also-viewed.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { alsoViewedView, readAtText, dayText } from '../src/utils/alsoViewed.js';
import {
  ALSO_VIEWED_REASONS,
  ALSO_VIEWED_TITLE,
  FORBIDDEN_ALSO_VIEWED_WORDS,
  OUTSIDE_UNIVERSE,
  RANKING_LABELS,
} from '../src/components/valuation/alsoViewedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'also_viewed_2026_11_17.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'also_viewed_prod_2026_11_17.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// `fetchTickerAlsoViewed` traduit le 404 `data_unavailable` en valeur : même
// règle ici, pour lire la fixture comme le hook lit la route.
const fetched = (body) =>
  body._http_status === 404 && body.error === 'data_unavailable'
    ? { unknown: true, detail: body.detail ?? null }
    : body;
const view = (body) => alsoViewedView(fetched(body));
const withoutReadAt = (b) => ({ ...b, read_at: null });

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

const REAL = ['EOG', 'NVO', 'AIXA.DE', '6525.T', 'RIO.L'];
check('neuf cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 9);
check('la provenance nomme les simulations', /SIMULEE/.test(FX._provenance) && /DERIVE/.test(FX._provenance), true);
for (const s of REAL) {
  check(`${s} : vraie route = PRODUCTION, champ pour champ (heure de lecture exceptée)`, withoutReadAt(FX[s]), withoutReadAt(PROD[s]));
}
check('symbole inconnu : 404 de la vraie route = 404 de production', FX['ZZQXJWV.XX'], PROD['ZZQXJWV.XX']);
check('Yahoo muet : 503 `source_unavailable`', [FX.EOG_YAHOO_MUET._http_status, FX.EOG_YAHOO_MUET.error], [503, 'source_unavailable']);
check('le libellé servi est le titre du bloc, à la majuscule près',
  PROD.EOG.label, ALSO_VIEWED_TITLE.charAt(0).toLowerCase() + ALSO_VIEWED_TITLE.slice(1));
check('aucun score servi, nulle part', JSON.stringify(PROD).includes('score'), false);

// =============================================================================
section('Le contenu : rang servi, ordre servi, rien de trié');

const e = view(FX.EOG);
check('EOG : état contenu', e.state, 'content');
check('EOG : les cinq symboles dans l’ordre de Yahoo', e.rows.map((r) => r.symbol), ['DVN', 'APA', 'FANG', 'SLB', 'COP']);
check('EOG : rangs 1 à 5, servis', e.rows.map((r) => r.rank), [1, 2, 3, 4, 5]);
check('EOG : DVN nommé, secteur traduit, industrie servie',
  [e.rows[0].name, e.rows[0].sector, e.rows[0].industry, e.rows[0].country],
  ['Devon Energy Corporation', 'Énergie', 'Oil, Gas & Fuels', 'United States']);
check('EOG : aucun symbole hors base', e.outsideCount, 0);
const n = view(PROD.NVO);
check('NVO (production) : LLY d’abord, ASML au rang 3', [n.rows[0].symbol, n.rows[2].symbol, n.rows[2].country], ['LLY', 'ASML', 'Netherlands']);
check('NVO : technologies et santé mêlées — ce n’est pas une industrie',
  [...new Set(n.rows.map((r) => r.sector))], ['Santé', 'Technologies de l’information']);
const r = view(FX['RIO.L']);
check('RIO.L : la cotation de Londres renvoie vers des cotations de Londres', r.rows.map((x) => x.symbol), ['AAL.L', 'GSK.L', 'BHP.L', 'LGEN.L', 'BP.L']);
check('6525.T : secteurs tous traduits', view(FX['6525.T']).rows.every((x) => x.sector === 'Technologies de l’information'), true);
const shuffled = clone(FX.EOG);
shuffled.data.reverse();
check('ordre servi inversé → ordre inversé : rien n’est retrié', view(shuffled).rows.map((x) => x.rank), [5, 4, 3, 2, 1]);
const odd = clone(FX.EOG);
odd.data[0].sector = 'Secteur futur';
check('secteur inattendu : servi tel quel, jamais effacé', view(odd).rows[0].sector, 'Secteur futur');

// =============================================================================
section('Hors de notre base : nommé, jamais deviné');

const h = view(FX.EOG_HORS_UNIVERS);
const apa = h.rows.find((x) => x.symbol === 'APA');
check('APA retiré de la base : in_universe false servi', FX.EOG_HORS_UNIVERS.data[1].in_universe, false);
check('APA : aucun champ deviné', [apa.inUniverse, apa.name, apa.sector, apa.industry, apa.country], [false, null, null, null, null]);
check('APA garde son rang', apa.rank, 2);
check('un symbole hors base est compté', h.outsideCount, 1);
check('libellé hors base distinct de « non classé »', OUTSIDE_UNIVERSE !== 'non classé', true);
const lying = clone(FX.EOG_HORS_UNIVERS);
lying.data[1].sector = 'Energy';
check('in_universe false + secteur servi par erreur → secteur NON montré', view(lying).rows[1].sector, null);

// =============================================================================
section('Inconnu, vide, panne : trois états distincts');

const u = view(FX['ZZQXJWV.XX']);
check('404 data_unavailable → inconnu de Yahoo, avec la phrase du serveur',
  [u.state, u.detail], ['unknown', 'Symbole ZZQXJWV.XX inconnu de Yahoo (recommendationsbysymbol)']);
const v = view(FX.EOG_SANS_RECO);
check('titre connu, liste vide → sa phrase, pas l’inconnu',
  [v.state, v.reasonCode, v.reasonText], ['empty', 'no_recommendation', ALSO_VIEWED_REASONS.no_recommendation]);
const fr = clone(FX.EOG_SANS_RECO);
fr.reason = 'raison_future';
const fv = view(fr);
check('raison inconnue : aucune phrase inventée, code gardé', [fv.state, fv.reasonText, fv.reasonCode], ['empty', null, 'raison_future']);
const bad = clone(FX.EOG);
bad.data = null;
check('`data` illisible → illisible, jamais une liste vide', view(bad).state, 'malformed');
check('rien → null (chargement)', alsoViewedView(null), null);

// =============================================================================
section('Provenance : source, heure de lecture, rang');

check('heure tranchée dans l’ISO, en UTC', e.readAt, readAtText(FX.EOG.read_at));
check('heure de production', view(PROD.EOG).readAt, '17/11/2026 12:29 UTC');
check('forme d’heure inconnue : servie telle quelle', readAtText('2026-11-17 12:29'), '2026-11-17 12:29');
check('date de la base', [e.universeDate, e.universeSource], ['02/08/2026', 'financedatabase']);
check('dayText forme inconnue', dayText('2026-08'), '2026-08');
check('le rang sans score est dit', e.rankingText, RANKING_LABELS.yahoo_order_rank_only);
check('source nommée : API interne non documentée', e.sourceKindText, 'API interne de Yahoo, non documentée');
const rk = clone(FX.EOG);
rk.ranking = 'ordre_futur';
check('ordre inconnu : code gardé, aucune phrase', [view(rk).rankingText, view(rk).rankingCode], [null, 'ordre_futur']);

// =============================================================================
section('L’onglet : à côté des pairs, jamais dedans');

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const tab = code(read('src/pages/ticker-tabs/ValuationTab.jsx'));
check('section montée au défilement', tab.includes('<LazySection id="valuation-also-viewed">'), true);
check('juste après la comparaison aux pairs',
  tab.indexOf('id="valuation-relative"') < tab.indexOf('id="valuation-also-viewed"')
  && tab.indexOf('id="valuation-also-viewed"') < tab.indexOf('id="valuation-shareholder-returns"'), true);
check('hook appelé avec `visible`', tab.includes('useTickerAlsoViewed(symbol, visible)'), true);
const blocks = code(read('src/components/valuation/RelativeValuationBlocks.jsx'));
check('le bloc des pairs ne lit pas cette route', /also.?viewed/i.test(blocks), false);
const card = read('src/components/valuation/AlsoViewedBlock.jsx');
check('chargement d’abord', card.indexOf('isLoading') < card.indexOf("'unknown'"), true);
check('l’inconnu AVANT l’erreur', card.indexOf("'unknown'") < card.indexOf('isError ||'), true);
const logic = code(read('src/utils/alsoViewed.js'));
check('aucun tri, aucune lecture de score', /\.sort\(|score/.test(logic) || /\.sort\(|score/.test(code(card)), false);
check('aucune conversion vers le fuseau du lecteur', /toLocale(Date|Time)?String|getTimezoneOffset|new Date\(/.test(logic), false);
const api = read('src/lib/api.js');
check('le 404 propre est intercepté, et lui seul', /status === 404 && body\?\.error === 'data_unavailable'\) \{\s*return \{ unknown: true/.test(api), true);
const sub = read('src/components/valuation/alsoViewedLabels.js');
check('« pairs » n’apparaît que dans la négation', (code(sub).match(/pairs/g) ?? []).length === 1 && /Ce n’est pas une liste de pairs/.test(sub), true);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const labelsSrc = sub.replace(/export const FORBIDDEN_ALSO_VIEWED_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'alsoViewedLabels.js': labelsSrc,
  'alsoViewed.js': read('src/utils/alsoViewed.js'),
  'AlsoViewedBlock.jsx': card,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('recommandé').test('un titre recommandé ici'), true);
check('témoin négatif (frontière de mot)', wordRe('bon').test('bonjour, carbone'), false);
check('la liste contient des mots accentués', FORBIDDEN_ALSO_VIEWED_WORDS.some((w) => /[éèûà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const c = code(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_ALSO_VIEWED_WORDS.filter((w) => wordRe(w).test(c)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(c), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(c), false);
}
check('les textes SERVIS non plus', FORBIDDEN_ALSO_VIEWED_WORDS.filter((w) => wordRe(w).test(JSON.stringify(PROD))), []);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:also-viewed déclaré dans package.json', pkg.scripts['check:also-viewed'], 'node scripts/check-also-viewed.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
