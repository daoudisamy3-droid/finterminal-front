/**
 * Vérification des trois colonnes payantes — et de ce qu'elles ne cassent pas.
 *
 * Le dépôt n'a pas de lanceur de tests et aucune dépendance de rendu React
 * n'est installée. La logique vit donc dans `src/utils/watchlistMetrics.js`,
 * pure, et `WatchlistSection.jsx` n'est qu'un rendu au-dessus — même découpage
 * que `watchlist.js`, `cashCard.js` et `portfolioSeries.js`.
 *
 * L'entrée est le payload RÉEL de production, relevé le 2026-09-13 **EN
 * LECTURE SEULE** sur ce qui était déjà suivi
 * (`scripts/fixtures/watchlist_metrics_2026_09_13.json`). Rien n'a été écrit
 * dans la base pour l'obtenir : la PR #50 avait peuplé la watchlist de prod
 * pour se fabriquer une fixture, et ça ne se reproduit pas.
 *
 * Les trois titres suivis couvrent deux des trois raisons de `null` :
 *
 *   EOG, AIXA.DE   les trois colonnes servies, deux devises différentes
 *   TTAN           `insufficient_history` sur la volatilité,
 *                  `not_published` sur le PER et le rendement
 *
 * `source_unavailable` **n'est pas dans le payload**, parce qu'aucun titre
 * suivi n'a de source muette aujourd'hui — et fabriquer une ligne pour l'y
 * mettre serait exactement la donnée synthétique que la consigne interdit. Il
 * est donc exercé au niveau de la FONCTION, sur la branche qui le produit.
 *
 *     node scripts/check-watchlist-metrics.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { watchlistView } from '../src/utils/watchlist.js';
import {
  PAID_COLUMNS,
  REASON_INSUFFICIENT_HISTORY,
  REASON_NON_POSITIVE_EARNINGS,
  REASON_NOT_PUBLISHED,
  REASON_SOURCE_UNAVAILABLE,
  applyCurrency,
  mergeMetrics,
  metricReasonLabel,
  metricsBySymbol,
  metricsRow,
  metricsView,
  pendingCell,
} from '../src/utils/watchlistMetrics.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAID = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'watchlist_metrics_2026_09_13.json'), 'utf-8')
);
const FREE = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'watchlist_2026_09_13.json'), 'utf-8')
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

const bySymbol = metricsBySymbol(PAID);

// =============================================================================
// 1. LA FIXTURE RÉELLE
// =============================================================================

console.log('\nLe payload payant réel du 2026-09-13');

check('forme du payload', PAID.shape_version, 'v1');
check('trois titres suivis', PAID.count, 3);
check('aucune troncature', PAID.count, PAID.total);
check(
  'les trois symboles',
  Object.keys(bySymbol).sort(),
  ['AIXA.DE', 'EOG', 'TTAN']
);

// =============================================================================
// 2. LES TROIS COLONNES, FORMAT FR
// =============================================================================

console.log('\nEOG — les trois colonnes servies');

const eog = bySymbol.EOG;
check('PER, deux décimales FR', eog.peRatio.display, '11,47');
check('rendement, DÉJÀ en %', eog.dividendYield.display, '2,77 %');
check('volatilité annualisée', eog.volatility.display, '28,33 %');
check('devise de cotation', eog.currency, 'USD');
check('aucune cellule indisponible', [
  eog.peRatio.available,
  eog.dividendYield.available,
  eog.volatility.available,
], [true, true, true]);
check('et aucune raison', [
  eog.peRatio.reason,
  eog.dividendYield.reason,
  eog.volatility.reason,
], [null, null, null]);

console.log('\nAIXA.DE — une autre devise, un PER à trois chiffres');

const aixa = bySymbol['AIXA.DE'];
check('PER', aixa.peRatio.display, '72,19');
check('rendement sous 1 %', aixa.dividendYield.display, '0,40 %');
check('volatilité', aixa.volatility.display, '55,91 %');
check('devise EUR', aixa.currency, 'EUR');

console.log('\nLe piège du rendement — il est DÉJÀ en pourcentage');

// Le back sert 2,77 pour EOG. Un `* 100` afficherait 277 %, et le contrôle
// d'ordre de grandeur est la seule façon de l'attraper sans relire le code.
check('EOG reste sous 10 %', PAID.items.find((i) => i.symbol === 'EOG').dividend_yield_pct < 10, true);
check('et s’affiche 2,77 %, pas 277,00 %', eog.dividendYield.display, '2,77 %');
check('un rendement n’a pas de signe +', eog.dividendYield.display.includes('+'), false);
check('une volatilité non plus', eog.volatility.display.includes('+'), false);

// =============================================================================
// 3. LES TROIS RAISONS, DISTINCTES
// =============================================================================

console.log('\nTTAN — deux raisons différentes sur la même ligne');

const ttan = bySymbol.TTAN;
check('volatilité indisponible', ttan.volatility.available, false);
check('…pour historique trop court', ttan.volatility.reason, REASON_INSUFFICIENT_HISTORY);
check(
  '…traduit en français',
  ttan.volatility.why,
  'indisponible : historique trop court pour l’estimer'
);
check('PER indisponible', ttan.peRatio.available, false);
check('…pour une autre raison', ttan.peRatio.reason, REASON_NOT_PUBLISHED);
check(
  '…et une autre phrase',
  ttan.peRatio.why,
  'indisponible : la source ne publie pas cette valeur'
);
check('rendement, même raison que le PER', ttan.dividendYield.reason, REASON_NOT_PUBLISHED);
// LE contrôle : deux absences sur une ligne, deux explications différentes.
check(
  'les deux raisons ne se confondent pas',
  ttan.volatility.why === ttan.peRatio.why,
  false
);
check('la devise est servie malgré tout', ttan.currency, 'USD');

console.log('\nLa troisième raison — absente du payload, exercée sur la fonction');

check(
  'source muette, traduite',
  metricReasonLabel(REASON_SOURCE_UNAVAILABLE),
  'la source n’a pas répondu'
);
check(
  'les trois phrases sont distinctes',
  new Set([
    metricReasonLabel(REASON_NOT_PUBLISHED),
    metricReasonLabel(REASON_INSUFFICIENT_HISTORY),
    metricReasonLabel(REASON_SOURCE_UNAVAILABLE),
  ]).size,
  3
);
check('une raison inconnue ne rend rien', metricReasonLabel('zzz'), null);
check('et une raison absente non plus', metricReasonLabel(null), null);

// =============================================================================
// 3 bis. F69 — LE P/E VIDE D'UNE SOCIÉTÉ EN PERTE
// =============================================================================

console.log('\nF69 — société en perte, vraie route après back #874');

const PE = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'watchlist_metrics_pe_2026_12_05.json'), 'utf-8')
).NOMINAL;
const peRows = metricsBySymbol(PE);

check('forme du payload', PE.shape_version, 'v3');
for (const symbol of ['TTAN', 'ARDX', 'NAVN']) {
  check(`${symbol} : la raison servie`, peRows[symbol].peRatio.reason, REASON_NON_POSITIVE_EARNINGS);
  check(
    `${symbol} : sa phrase`,
    peRows[symbol].peRatio.why,
    'indisponible : société sans bénéfice (bénéfice par action nul ou négatif)'
  );
  check(`${symbol} : aucune valeur fabriquée`, peRows[symbol].peRatio.value, null);
}
check('un PER servi ne porte aucune phrase', peRows.RS.peRatio.why, null);
check(
  'la phrase ne parle pas d’une source muette',
  metricReasonLabel(REASON_NON_POSITIVE_EARNINGS).includes('source'),
  false
);
check(
  'et reste distincte de « non publié »',
  metricReasonLabel(REASON_NON_POSITIVE_EARNINGS) === metricReasonLabel(REASON_NOT_PUBLISHED),
  false
);

// =============================================================================
// 4. `null` ≠ 0, DANS LES DEUX SENS
// =============================================================================

console.log('\nLe zéro mesuré contre l’absence');

// Aucun titre suivi ne rend 0 aujourd'hui : le contrôle porte sur la FONCTION,
// c'est-à-dire sur la branche qui déciderait. `if (!value)` y aurait transformé
// la mesure en absence.
const zero = metricsRow({
  symbol: 'ZERO',
  currency: 'USD',
  pe_ratio: 0,
  pe_ratio_unavailable_reason: null,
  dividend_yield_pct: 0,
  dividend_yield_unavailable_reason: null,
  volatility_annualized_pct: 0,
  volatility_unavailable_reason: null,
  volatility_as_of: '2026-09-11',
});
check('un PER de 0 est DISPONIBLE', zero.peRatio.available, true);
check('et s’affiche 0,00', zero.peRatio.display, '0,00');
check('un rendement de 0 s’affiche 0,00 %', zero.dividendYield.display, '0,00 %');
check('une volatilité de 0 s’affiche 0,00 %', zero.volatility.display, '0,00 %');
check('aucune des trois ne porte de raison', [
  zero.peRatio.reason,
  zero.dividendYield.reason,
  zero.volatility.reason,
], [null, null, null]);

check('…là où un null reste indisponible', ttan.volatility.available, false);
check('et ne vaut pas 0', ttan.volatility.value, null);

// =============================================================================
// 5. LA FUSION PAR SYMBOLE
// =============================================================================

console.log('\nFusion par symbole');

const free = watchlistView(FREE);
const merged = mergeMetrics(free.rows, bySymbol, { loaded: true });

check('aucune ligne perdue', merged.length, free.rows.length);
check(
  'l’ordre du tableau est INTACT',
  merged.map((r) => r.symbol),
  free.rows.map((r) => r.symbol)
);
// La fixture gratuite porte SIX titres, la payante TROIS : la fusion par index
// aurait collé les métriques d'EOG sur SBBP.
check('la fixture gratuite en a plus que la payante', free.rows.length > PAID.count, true);

const mergedBySymbol = Object.fromEntries(merged.map((r) => [r.symbol, r]));
check('EOG reçoit bien SES métriques', mergedBySymbol.EOG.peRatio.display, '11,47');
check('TTAN reçoit bien LES SIENNES', mergedBySymbol.TTAN.volatility.reason, REASON_INSUFFICIENT_HISTORY);
check(
  'un titre sans métriques n’en invente pas',
  mergedBySymbol.BHAV.peRatio.reason,
  REASON_SOURCE_UNAVAILABLE
);
check(
  'et garde ses colonnes gratuites',
  mergedBySymbol.BHAV.change1d.display,
  '+0,10 %'
);
check(
  'les six colonnes gratuites d’EOG sont intactes',
  [
    mergedBySymbol.EOG.change1d.display,
    mergedBySymbol.EOG.change1y.display,
    mergedBySymbol.EOG.position52w.display,
  ],
  ['-0,07 %', '+24,71 %', '88,90 %']
);

// =============================================================================
// 6. LA DEVISE SUR LES CLÔTURES — ET LE SYMBOLE JAMAIS DEVINÉ
// =============================================================================

console.log('\nLa devise répare les clôtures de la PR #50');

check('EOG, dollar PRÉFIXÉ', mergedBySymbol.EOG.lastClose.display, '$ 147,36');
check('AIXA.DE, euro SUFFIXÉ', mergedBySymbol['AIXA.DE'].lastClose.display, '37,54 €');
check('la date de clôture survit à la fusion', mergedBySymbol.EOG.lastCloseDate, '11/09/2026');

// LE contrôle : `formatCurrency` retombe sur le dollar quand la devise est
// inconnue. L'appeler sans devise afficherait « $ 10,03 » sur une ligne dont on
// ne sait rien — un symbole deviné, ce que la PR #50 avait refusé de faire.
check(
  'sans devise, le nombre reste NU',
  mergedBySymbol.BHAV.lastClose.display,
  '10,03'
);
check('et aucun dollar n’est deviné', mergedBySymbol.BHAV.lastClose.display.includes('$'), false);
check(
  'applyCurrency sans devise ne touche à rien',
  applyCurrency({ available: true, value: 10, display: '10,00' }, null).display,
  '10,00'
);
check(
  'applyCurrency sur une cellule absente non plus',
  applyCurrency({ available: false, value: null, display: '—' }, 'USD').display,
  '—'
);

// =============================================================================
// 7. LE TABLEAU SURVIT À L'ABSENCE TOTALE DE RÉPONSE PAYANTE
// =============================================================================

console.log('\nAucune réponse payante — le tableau reste entier');

for (const [label, state] of [
  ['en chargement', metricsView(null, { isLoading: true })],
  ['en échec', metricsView(null, { isError: true })],
  ['payload absent', metricsView(null)],
]) {
  const rows = mergeMetrics(free.rows, state.bySymbol, {
    loaded: state.state === 'ready',
  });
  check(`${label} : aucune ligne perdue`, rows.length, free.rows.length);
  check(
    `${label} : l’ordre est intact`,
    rows.map((r) => r.symbol),
    free.rows.map((r) => r.symbol)
  );
  check(
    `${label} : les six colonnes gratuites sont intactes`,
    rows.find((r) => r.symbol === 'EOG').change1y.display,
    '+24,71 %'
  );
  check(
    `${label} : la clôture garde son affichage`,
    rows.find((r) => r.symbol === 'EOG').lastClose.display,
    '147,36'
  );
}

check('en chargement, l’état est `pending`', metricsView(null, { isLoading: true }).state, 'pending');
check('en échec, l’état est `failed`', metricsView(null, { isError: true }).state, 'failed');
check('une cellule en attente n’est PAS indisponible', pendingCell().state, 'pending');
check('et ne porte aucune raison', pendingCell().reason, null);

// Le point qui distingue cet écran du précédent : « pas encore demandé » et
// « demandé et absent » ne s'affichent pas pareil.
const pendingRows = mergeMetrics(free.rows, {}, { loaded: false });
const loadedRows = mergeMetrics(free.rows, {}, { loaded: true });
check(
  'avant la réponse : en attente',
  pendingRows[0].volatility.state,
  'pending'
);
check(
  'après une réponse sans la ligne : indisponible',
  loadedRows[0].volatility.state,
  'missing'
);

// =============================================================================
// 8. LES COLONNES DÉCLARÉES
// =============================================================================

console.log('\nColonnes payantes déclarées');

// R21-2 : une quatrième colonne, l'état de séance (valeur brute), NON triable
// à dessein ; son détail est dans `check-watchlist-session.mjs`.
check('quatre colonnes', PAID_COLUMNS.length, 4);
check(
  'chacune existe sur une ligne fusionnée',
  PAID_COLUMNS.every((c) => Object.prototype.hasOwnProperty.call(mergedBySymbol.EOG, c.key)),
  true
);
check(
  'les trois premières sont triables, l’état de séance non',
  PAID_COLUMNS.map((c) => Boolean(c.sortKey)),
  [true, true, true, false]
);
check(
  'les libellés sont français',
  PAID_COLUMNS.map((c) => c.label),
  ['PER', 'Rendement', 'Volatilité', 'État de séance']
);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
