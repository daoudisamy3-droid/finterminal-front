/**
 * Contrôle des positions vendeuses déclarées au Royaume-Uni et au Danemark
 * (`/short-positions/aggregated`, back `#1010`).
 *
 * Entrée : `scripts/fixtures/short_positions_europe_2026_12_12.json`, sorti de
 * la VRAIE route avec les vrais registres
 * (`gen_short_positions_europe_2026_12_12.py`). Les valeurs de Rio Tinto et de
 * Novo Nordisk sont celles lues au MCP le 2026-12-12.
 *
 *     node scripts/check-short-positions-europe.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { shortPositionsParams, shortPositionsView } from '../src/utils/shortPositionsEurope.js';
import { FORBIDDEN_SP_WORDS, SP_CAVEATS, SP_EMPTY_SEARCH } from '../src/components/macro/shortPositionsEuropeLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(read('scripts/fixtures/short_positions_europe_2026_12_12.json'));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);
// Intl fr-FR sépare « 0,40 % » par une espace ordinaire ou insécable selon la version.
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);

section('La saisie choisit la requête');
check('rien → les 15 plus importantes', shortPositionsParams(''), { limit: 15 });
check('une lettre → pas de recherche (la route répondrait 422)', shortPositionsParams(' r '), { limit: 15 });
check('un nom', shortPositionsParams('  rio tinto '), { q: 'rio tinto', limit: 50 });
check('un ISIN, en minuscules aussi', shortPositionsParams('dk0062498333'), { isin: 'DK0062498333', limit: 50 });
check('nom long coupé à 80', shortPositionsParams('a'.repeat(100)).q.length, 80);

section('Les corps de la route');
const top = shortPositionsView(FX.top);
check('15 lignes sur 479, coupée', [top.rows.length, top.total, top.truncated], [15, 479, true]);
check('ordre servi conservé', top.rows.map((r) => r.isin), FX.top.data.positions.map((p) => p.isin));
check('les deux registres', top.registers.map((r) => [r.country, r.ok]), [['Royaume-Uni', true], ['Danemark', true]]);
check(
  'le résumé dit combien de lignes datent du dernier jour',
  top.registers[0].text,
  '429 sociétés, dont 7 datées du dernier jour du fichier (10/12/2026)'
);

const rio = shortPositionsView(FX.search_name).rows;
check(
  'Rio Tinto : 0,40 % depuis le 03/12, sans heure',
  rio.map((r) => [r.issuer, sp(r.pctText), r.dateText, r.publishedText, r.country]),
  [['RIO TINTO PLC', '0,40 %', '03/12/2026', null, 'Royaume-Uni']]
);
const nvo = shortPositionsView(FX.search_isin).rows;
check(
  'Novo Nordisk : 0,40 %, publié à 09:16',
  nvo.map((r) => [r.issuer, sp(r.pctText), r.dateText, r.publishedText]),
  [['NOVO NORDISK A/S', '0,40 %', '11/12/2026', '11/12/2026 à 09:16']]
);

const none = shortPositionsView(FX.search_none);
check('société absente : aucune ligne, jamais 0 %', [none.state, none.rows.length, none.total], ['ready', 0, 0]);
check('… et la phrase le dit', /pas une position nulle/.test(SP_EMPTY_SEARCH), true);

const dkDown = shortPositionsView(FX.dk_down);
check('registre danois muet : nommé', dkDown.registers.map((r) => [r.ok, r.text])[1], [false, 'registre injoignable']);
check('… les lignes britanniques restent', [dkDown.rows.length, dkDown.total], [15, 429]);

const down = shortPositionsView(FX.all_down);
check('deux registres muets : indisponible avec sa raison', [down.state, down.unavailableReason], ['unavailable', 'registers_unreachable']);
check('… libellée en français', typeof down.unavailableReasonLabel, 'string');
check('client absent : indisponible', shortPositionsView(FX.client_missing).state, 'unavailable');
check('corps illisible → malformed', shortPositionsView({ source: 'x', data: {} }).state, 'malformed');
check('rien du tout → malformed', shortPositionsView(null).state, 'malformed');
const holed = shortPositionsView({
  source: 'x',
  data: { registers: {}, positions: [{ isin: 'X', issuer: 'X', position_pct: null, position_date: null, register: 'zz' }] },
}).rows[0];
check('valeur et date absentes → tirets, registre inconnu → tiret', [holed.pctText, holed.dateText, holed.country], ['—', '—', '—']);

section('Branchement');
const ids = MACRO_SECTIONS.map((x) => x.id);
check('la section suit les primary dealers', ids.indexOf('vendeuses-europe') - ids.indexOf('primary-dealers'), 1);
check('montée sous LazySection', read('src/pages/MacroPage.jsx').includes('<LazySection id="vendeuses-europe">'), true);
check('fetcher : la route', read('src/lib/api.js').includes("'/api/v1/short-positions/aggregated'"), true);
check('le hook relaie `enabled`', (read('src/hooks/useShortPositionsEurope.js').match(/\benabled,/g) || []).length, 1);

section('Aucun verdict, aucune couleur directionnelle');
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const FILES = {
  'shortPositionsEuropeLabels.js': read('src/components/macro/shortPositionsEuropeLabels.js').replace(/export const FORBIDDEN_SP_WORDS = \[[\s\S]*?\];/, ''),
  'shortPositionsEurope.js': read('src/utils/shortPositionsEurope.js'),
  'ShortPositionsEuropeSection.jsx': read('src/components/macro/ShortPositionsEuropeSection.jsx'),
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('élevé').test('un niveau élevé ici'), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_SP_WORDS.filter((w) => wordRe(w).test(code)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|pnlTextHex|heatmapColors|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
check('quatre réserves affichées', SP_CAVEATS.length, 4);
check('aucun tri à l’écran', /\.sort\(/.test(FILES['shortPositionsEurope.js']), false);

section('Déclaration');
check(
  'check:short-positions-europe déclaré dans package.json',
  JSON.parse(read('package.json')).scripts['check:short-positions-europe'],
  'node scripts/check-short-positions-europe.mjs'
);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
