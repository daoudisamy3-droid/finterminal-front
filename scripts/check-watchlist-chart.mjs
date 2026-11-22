/**
 * Vérification de la courbe comparative — le rebasage lu tel quel, et les null.
 *
 * Le dépôt n'a pas de lanceur de tests et aucune dépendance de rendu React.
 * La logique vit donc dans `src/utils/watchlistChart.js`, pure, et
 * `WatchlistChart.jsx` n'est qu'un rendu au-dessus — même découpage que
 * `portfolioSeries.js`, `watchlist.js` et `watchlistMetrics.js`.
 *
 * L'entrée est le payload RÉEL de production, relevé le 2026-09-13 **EN
 * LECTURE SEULE** sur les trois titres déjà suivis
 * (`scripts/fixtures/watchlist_chart_2026_09_13.json`). Rien n'a été écrit
 * dans la base pour l'obtenir.
 *
 * Ce que les quatre séries réelles couvrent :
 *
 *   EOG, TTAN, ^GSPC   258 séances, **un `null` au premier point**
 *   AIXA.DE            la seule à coter le 2025-09-11 — c'est elle qui crée
 *                      ce `null` chez les trois autres, et c'est l'UNION
 *   ^GSPC              `kind: "index"`, la référence
 *
 * `partial: true` n'est PAS dans le payload : les trois titres suivis
 * couvrent la fenêtre. Fabriquer une série pour l'y mettre serait la donnée
 * synthétique que la consigne interdit — le cas est donc exercé sur la
 * FONCTION, là où la branche vit.
 *
 *     node scripts/check-watchlist-chart.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  CARRIED_TOKEN,
  INDEX_COLOR,
  SERIES_COLORS,
  chartReasonLabel,
  chartView,
  footnote,
  formatBase100,
  safeKey,
  seriesMeta,
  toRows,
  truncationNotice,
} from '../src/utils/watchlistChart.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAYLOAD = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'watchlist_chart_2026_09_13.json'), 'utf-8')
);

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

const view = chartView(PAYLOAD);
const bySymbol = Object.fromEntries(view.metas.map((m) => [m.symbol, m]));

// =============================================================================
// 1. LE PAYLOAD RÉEL
// =============================================================================

console.log('\nLe payload réel du 2026-09-13');

check('forme du payload', PAYLOAD.shape_version, 'v1');
check('258 séances', view.sessions, 258);
check('quatre séries', view.metas.length, 4);
check('trois titres tracés', view.count, 3);
check('aucune troncature', view.truncated, false);
check('fenêtre d’un an', [view.from, view.to], ['2025-09-11', '2026-09-11']);
check('une ligne par date', view.rows.length, view.dates.length);

// =============================================================================
// 2. LE REBASAGE EST LU, JAMAIS RECALCULÉ
// =============================================================================

console.log('\nLe rebasage est servi par le back et recopié tel quel');

const brut = Object.fromEntries(PAYLOAD.series.map((s) => [s.symbol, s.values]));

for (const symbol of ['EOG', 'AIXA.DE', 'TTAN', '^GSPC']) {
  const meta = bySymbol[symbol];
  const colonne = view.rows.map((r) => r[meta.key]);
  check(`${symbol} : la colonne est le tableau servi`, colonne, brut[symbol]);
}

// Les valeurs réelles, telles que la production les a servies.
const dernier = (symbol) => {
  const v = brut[symbol].filter((x) => x !== null);
  return v[v.length - 1];
};
check('AIXA.DE finit à 309,736', dernier('AIXA.DE'), 309.736);
check('EOG finit à 124,712', dernier('EOG'), 124.712);
check('^GSPC finit à 116,292', dernier('^GSPC'), 116.292);
check('TTAN a perdu plus de la moitié', dernier('TTAN') < 50, true);

// Chaque courbe part de 100 exactement — c'est le seul repère du graphe.
for (const symbol of ['EOG', 'AIXA.DE', 'TTAN', '^GSPC']) {
  const premier = brut[symbol].find((v) => v !== null);
  check(`${symbol} part de 100,0`, premier, 100.0);
}

check('l’affichage arrondit à deux décimales', formatBase100(309.736), '309,74');
check('et un null s’affiche en tiret', formatBase100(null), '—');

// =============================================================================
// 3. `null` ≠ 0 — LE PIÈGE DE CET ÉCRAN
// =============================================================================

console.log('\nUn null est une ABSENCE, jamais un zéro');

// Cas RÉEL : le 2025-09-11 est une séance XETRA. AIXA.DE cote, les trois
// autres non — le calendrier UNION garde le jour, et leurs points y sont null.
check('la première date est une séance XETRA', view.dates[0], '2025-09-11');
check('AIXA.DE y cote', view.rows[0][bySymbol['AIXA.DE'].key], 100.0);
for (const symbol of ['EOG', 'TTAN', '^GSPC']) {
  const valeur = view.rows[0][bySymbol[symbol].key];
  check(`${symbol} n’y cote pas : null`, valeur, null);
  check(`${symbol} ne vaut pas 0`, valeur === 0, false);
}

// Le contrôle de fond : AUCUN null n'a été remplacé, nulle part.
const nullsServis = PAYLOAD.series.reduce(
  (n, s) => n + s.values.filter((v) => v === null).length,
  0
);
const nullsVus = view.rows.reduce(
  (n, row) => n + view.metas.filter((m) => row[m.key] === null).length,
  0
);
check('tous les null servis survivent à la bascule', nullsVus, nullsServis);
check('et il y en a bien', nullsServis > 0, true);

// Le pendant : un 0 servi resterait un 0.
const zero = toRows(
  ['2026-01-05'],
  [{ symbol: 'Z', kind: 'equity', values: [0], carried_forward_dates: [] }],
  [seriesMeta({ symbol: 'Z', kind: 'equity', values: [0] }, 0)]
);
check('un 0 servi reste un 0', zero[0].s0, 0);
check('et n’est pas confondu avec null', zero[0].s0 === null, false);

// =============================================================================
// 4. LA SÉRIE PARTIELLE — exercée sur la fonction, absente du payload réel
// =============================================================================

console.log('\nUne série partielle porte sa base et laisse ses points vides');

const partielle = seriesMeta(
  {
    symbol: 'BHAV',
    kind: 'equity',
    values: [null, null, 100.0, 101.5],
    base_date: '2026-04-16',
    partial: true,
    sessions: 103,
    carried_forward_points: 0,
    carried_forward_dates: [],
    unavailable_reason: null,
  },
  1
);
check('elle est marquée partielle', partielle.partial, true);
check('elle porte sa base_date', partielle.baseDate, '2026-04-16');
check('formatée pour l’écran', partielle.baseDateLabel, '16/04/2026');
check('et elle a bien des valeurs à tracer', partielle.hasValues, true);

const lignesPartielles = toRows(
  ['2026-04-14', '2026-04-15', '2026-04-16', '2026-04-17'],
  [{ symbol: 'BHAV', values: [null, null, 100.0, 101.5], carried_forward_dates: [] }],
  [partielle]
);
// Les points antérieurs restent VIDES : la ligne ne descend pas à zéro et ne
// se raccroche pas à l'axe. `connectNulls={false}` fait le reste côté rendu.
check('avant sa base : null', [lignesPartielles[0].s1, lignesPartielles[1].s1], [null, null]);
check('à sa base : 100', lignesPartielles[2].s1, 100.0);
check('aucun zéro n’a été inventé', lignesPartielles.some((r) => r.s1 === 0), false);

// Une série sans aucune valeur ne se trace pas, mais reste en légende.
const muette = seriesMeta(
  {
    symbol: 'SBBP',
    kind: 'equity',
    values: [null, null],
    base_date: null,
    partial: true,
    unavailable_reason: 'no_price_series',
  },
  2
);
check('elle n’a rien à tracer', muette.hasValues, false);
check('sa raison est traduite', chartReasonLabel(muette.unavailableReason),
  'aucune série de prix n’est servie pour ce titre.');
check('une base absente a sa propre raison', chartReasonLabel('no_usable_base'),
  'aucune séance utilisable pour poser la base 100.');
check('une raison inconnue ne rend rien', chartReasonLabel('zzz'), null);

// =============================================================================
// 5. LES POINTS REPORTÉS SONT LUS, JAMAIS RECALCULÉS
// =============================================================================

console.log('\nLes reports viennent de carried_forward_dates');

for (const entry of PAYLOAD.series) {
  const meta = bySymbol[entry.symbol];
  check(
    `${entry.symbol} : le compte du back est repris`,
    meta.carriedCount,
    entry.carried_forward_points
  );
  check(
    `${entry.symbol} : autant de dates que de reports`,
    meta.carriedDates.size,
    entry.carried_forward_points
  );
}

// Le drapeau est posé par date ET par série, depuis la liste servie.
const eog = bySymbol.EOG;
const dateReportee = PAYLOAD.series.find((s) => s.symbol === 'EOG')
  .carried_forward_dates[0];
const ligne = view.rows.find((r) => r.date === dateReportee);
check('la date reportée est dans le calendrier', Boolean(ligne), true);
check('et la ligne porte le drapeau', ligne[`${eog.key}__carried`], true);

const nonReportee = view.rows.find(
  (r) => !eog.carriedDates.has(r.date) && r[eog.key] !== null
);
check('une date non reportée ne le porte pas', nonReportee[`${eog.key}__carried`], false);

// Total des reports sur le payload réel — la trace de l'UNION au travail.
const totalReports = PAYLOAD.series.reduce((n, s) => n + s.carried_forward_points, 0);
check('23 reports sur les quatre séries', totalReports, 23);

// =============================================================================
// 6. L'INDICE EST DISTINGUÉ PAR SON TYPE, PAS PAR SON SYMBOLE
// =============================================================================

console.log('\nLa référence se reconnaît à kind, jamais au symbole');

check('^GSPC est de type index', bySymbol['^GSPC'].kind, 'index');
check('et marqué comme tel', bySymbol['^GSPC'].isIndex, true);
check('il a la teinte sourde', bySymbol['^GSPC'].color, INDEX_COLOR);
// Chaque titre prend la teinte de SA position, pas celle d'une position
// devinée : l'ordre du payload est celui du back (TTAN, AIXA.DE, EOG), et
// `EOG` y est troisième.
check('chaque titre prend la teinte de sa position',
  view.metas.filter((m) => !m.isIndex).map((m) => m.color),
  view.metas.map((m, i) => (m.isIndex ? null : SERIES_COLORS[i])).filter(Boolean));
check('EOG est troisième dans le payload', bySymbol.EOG.key, 's2');
check('donc il porte la troisième teinte', bySymbol.EOG.color, SERIES_COLORS[2]);
check('et deux titres n’ont jamais la même',
  new Set(view.metas.filter((m) => !m.isIndex).map((m) => m.color)).size,
  view.metas.filter((m) => !m.isIndex).length);
check('aucun titre n’a la teinte de la référence',
  view.metas.filter((m) => !m.isIndex).every((m) => m.color !== INDEX_COLOR), true);

// Le contrôle qui compte : un autre symbole servi comme index le serait aussi.
const autreIndice = seriesMeta({ symbol: '^FCHI', kind: 'index', values: [100] }, 5);
check('un autre indice est traité pareil', autreIndice.isIndex, true);
check('et prend la même teinte', autreIndice.color, INDEX_COLOR);
// Et le symbole seul ne suffit pas à faire un indice.
const fauxIndice = seriesMeta({ symbol: '^GSPC', kind: 'equity', values: [100] }, 0);
check('le symbole seul ne décide de rien', fauxIndice.isIndex, false);

// =============================================================================
// 7. LES CLÉS DE TRACÉ — LE PIÈGE DU POINT DANS UN dataKey
// =============================================================================

console.log('\nLes clés de tracé sont sûres');

check('la clé est opaque', safeKey(0), 's0');
check('AIXA.DE n’utilise pas son symbole', bySymbol['AIXA.DE'].key, 's1');
check('^GSPC non plus', bySymbol['^GSPC'].key, 's3');
// `dataKey="AIXA.DE"` serait lu comme un CHEMIN par recharts : `row.AIXA.DE`.
check('aucune clé ne contient de point',
  view.metas.every((m) => !m.key.includes('.')), true);
check('ni de circonflexe',
  view.metas.every((m) => !m.key.includes('^')), true);
check('et les clés sont uniques',
  new Set(view.metas.map((m) => m.key)).size, view.metas.length);
check('le symbole reste lisible à côté', bySymbol['AIXA.DE'].symbol, 'AIXA.DE');

// =============================================================================
// 8. TRONCATURE
// =============================================================================

console.log('\nTroncature');

check('rien n’est tronqué sur le réel', truncationNotice(view), null);

const tronque = chartView({ ...PAYLOAD, count: 10, total: 14 });
check('count < total est détecté', tronque.truncated, true);
check('le compte caché est exact', tronque.hiddenCount, 4);
check(
  'la phrase dit combien et pourquoi',
  truncationNotice(tronque),
  '4 favoris ne sont pas tracés : le graphe est plafonné à 10 courbes.'
);
const tronqueUn = chartView({ ...PAYLOAD, count: 10, total: 11 });
check(
  'le singulier est traité',
  truncationNotice(tronqueUn),
  '1 favori n’est pas tracé : le graphe est plafonné à 10 courbes.'
);

// =============================================================================
// 9. L'ÉTAT DU GRAPHE NE TOUCHE JAMAIS AU TABLEAU
// =============================================================================

console.log('\nLes quatre états, et ce qu’ils produisent');

const pending = chartView(null, { isLoading: true });
const failed = chartView(null, { isError: true });
const absent = chartView(null);
const vide = chartView({ ...PAYLOAD, count: 0, total: 0 });

check('en chargement', pending.state, 'pending');
check('en échec', failed.state, 'failed');
check('payload absent', absent.state, 'pending');
check('watchlist vide', vide.state, 'empty');
// Un état vide n'est PAS un échec : c'est l'état du premier jour.
check('vide n’est pas failed', vide.state === 'failed', false);

for (const [label, state] of [
  ['chargement', pending],
  ['échec', failed],
  ['absent', absent],
]) {
  check(`${label} : aucune ligne`, state.rows, []);
  check(`${label} : aucune série`, state.metas, []);
  check(`${label} : aucune troncature annoncée`, truncationNotice(state), null);
  check(`${label} : aucune note`, footnote(state), null);
}

// =============================================================================
// 10. LA LIGNE SOUS LE GRAPHE
// =============================================================================

console.log('\nLa note dit l’unité, le change, et l’absence du portefeuille');

const note = footnote(view);
check('elle existe sur un graphe servi', typeof note, 'string');
check('elle dit la base', note.includes('Base 100'), true);
check('elle dit la devise locale', note.includes('devise locale'), true);
check('elle dit l’absence de conversion', note.includes('aucune conversion de change'), true);
check('elle dit que le portefeuille n’y est pas', note.includes('portefeuille'), true);
check('et pourquoi, en une ligne', note.includes('monte quand on verse'), true);
// Aucune unité monétaire nulle part : l'axe n'est pas de l'argent.
check('aucun € dans la note', note.includes('€'), false);
check('aucun $ dans la note', note.includes('$'), false);

check('le payload confirme l’absence de conversion', view.fxConverted, false);
check('et le périmètre du rebasage', view.rebaseScope, 'native_currency');
check('la base servie est 100', view.baseValue, 100);
check('le back sert trois décimales', view.valueDecimals, 3);
// F3-b : la teinte n'est plus un hex figé mais le jeton d'avertissement du
// thème, le même que celui de la valeur du portefeuille (sombre #FFB800,
// clair #AB6400). La garde vérifie le jeton, et que l'autre écran le lit aussi.
check('la teinte du report est le jeton d’avertissement du thème', CARRIED_TOKEN, 'warning');
check(
  'et la valeur du portefeuille lit le même jeton',
  /carried:\s*c\.warning/.test(readFileSync(new URL('../src/components/portfolio/PortfolioValueChart.jsx', import.meta.url), 'utf8')),
  true
);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
