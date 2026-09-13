/**
 * Vérification de l'onglet Watchlist — les six colonnes, et surtout `null` ≠ 0.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance
 * de rendu React n'est installée. La logique de l'onglet vit donc dans
 * `src/utils/watchlist.js`, une fonction PURE, exactement comme `cashCard.js`,
 * `portfolioSeries.js`, `transactionForm.js` et `fees.js`. `WatchlistSection.jsx`
 * n'est qu'un rendu au-dessus.
 *
 * C'est ce découpage qui rend l'écran vérifiable : ce qu'une page ne montre
 * pas, c'est qu'un `null` a pris la branche du zéro, qu'un `0.0` s'est affiché
 * en tiret, ou qu'un tri a remonté les lignes vides en tête.
 *
 * L'entrée est le payload RÉEL, relevé en production le 2026-09-13 sur le back
 * à `84902e7` (`scripts/fixtures/watchlist_2026_09_13.json`). Ses six lignes
 * ont été choisies pour ce qu'elles EXERCENT, et chacune vient d'une mesure
 * back :
 *
 *   EOG, AIXA.DE  fenêtre pleine, les six colonnes servies
 *   TTAN          clôture SUR son plus bas 52 s. -> position_in_52w_pct = 0.0
 *   BHAV          103 séances sur 148 jours -> 1 an et bande 52 s. à null
 *   BCTXL         une seule séance -> variation du jour à null
 *   SBBP          source muette -> unavailable_reason = no_price_series
 *
 *     node scripts/check-watchlist.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  INDISPONIBLE,
  INDISPONIBLE_LABEL,
  WATCHLIST_COLUMNS,
  sortRows,
  truncationNotice,
  watchlistView,
} from '../src/utils/watchlist.js';
import { watchlistUnavailableReasonLabel } from '../src/components/portfolio/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAYLOAD = JSON.parse(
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

const view = watchlistView(PAYLOAD);
const bySymbol = Object.fromEntries(view.rows.map((row) => [row.symbol, row]));

// =============================================================================
// 1. LA FIXTURE EST BIEN CELLE QU'ON CROIT
// =============================================================================

console.log('\nLe payload réel du 2026-09-13');

check('forme du payload', PAYLOAD.shape_version, 'v1');
check('série de prix servie', view.priceSeries, 'close_split_adjusted_only');
check('six lignes servies', view.count, 6);
check('six favoris en base', view.total, 6);
check('plafond du back', view.maxSymbols, 100);
check('la liste n’est pas vide', view.isEmpty, false);
check('la note du back est portée', typeof view.note, 'string');
check(
  'les six symboles mesurés sont là',
  view.rows.map((r) => r.symbol).sort(),
  ['AIXA.DE', 'BCTXL', 'BHAV', 'EOG', 'SBBP', 'TTAN']
);

// =============================================================================
// 2. LES SIX COLONNES, SUR UNE LIGNE COMPLÈTE
// =============================================================================

console.log('\nEOG — fenêtre pleine, les six colonnes servies');

const eog = bySymbol.EOG;
check('1. clôture, format FR', eog.lastClose.display, '147,36');
check('1. la clôture porte SA DATE', eog.lastCloseDate, '11/09/2026');
check('2. variation du jour', eog.change1d.display, '-0,07 %');
check('3. variation 1 mois', eog.change1mo.display, '+2,95 %');
check('4. variation 1 an', eog.change1y.display, '+24,71 %');
check('5. bande 52 semaines', eog.band52w.display, '101,78 – 153,05');
check('6. position dans la bande', eog.position52w.display, '88,90 %');
check('aucune colonne indisponible', [
  eog.lastClose.available,
  eog.change1d.available,
  eog.change1mo.available,
  eog.change1y.available,
  eog.band52w.available,
  eog.position52w.available,
], [true, true, true, true, true, true]);
check('aucune raison sur une ligne complète', eog.unavailableReason, null);

console.log('\nAIXA.DE — une place non US, la virgule décimale FR');

const aixa = bySymbol['AIXA.DE'];
check('clôture', aixa.lastClose.display, '37,54');
check('variation 1 an à trois chiffres', aixa.change1y.display, '+209,74 %');
check('la place est servie', aixa.mic, 'XETR');
// Le signe + n'est PAS décoratif : il distingue une hausse d'une baisse au
// premier coup d'œil sur une colonne dense.
check('le signe est posé sur une hausse', aixa.change1d.display.startsWith('+'), true);

// =============================================================================
// 3. LE PIÈGE — `null` ≠ 0, DANS LES DEUX SENS
// =============================================================================

console.log('\nTTAN — un ZÉRO MESURÉ : clôture sur son plus bas de 52 semaines');

const ttan = bySymbol.TTAN;
check('la valeur brute est bien 0', ttan.position52w.value, 0);
check('elle est DISPONIBLE', ttan.position52w.available, true);
check('elle s’affiche 0,00 %', ttan.position52w.display, '0,00 %');
check('elle ne s’affiche PAS en tiret', ttan.position52w.display === INDISPONIBLE, false);
check('une cellule disponible ne porte aucune raison', ttan.position52w.why, null);
// Le contrôle qui aurait échoué avec `if (!value)` : le zéro serait passé dans
// la branche de l'absence, sur la ligne la plus parlante de l'écran.
check('le reste de la ligne est servi', ttan.change1y.display, '-51,77 %');

console.log('\nBCTXL — une ABSENCE : une seule séance, il n’y a pas de veille');

const bctxl = bySymbol.BCTXL;
check('la clôture, elle, existe', bctxl.lastClose.display, '0,88');
check('et elle porte sa date', bctxl.lastCloseDate, '11/09/2026');
check('la variation du jour est INDISPONIBLE', bctxl.change1d.available, false);
check('elle ne vaut PAS zéro', bctxl.change1d.value, null);
check('elle s’affiche en tiret', bctxl.change1d.display, INDISPONIBLE);
check(
  'et le tiret porte sa raison',
  bctxl.change1d.why,
  `${INDISPONIBLE_LABEL} : une seule séance, il n’y a pas de veille`
);
check('une séance mesurée', bctxl.coverage.sessions, 1);

console.log('\nLes deux cas côte à côte — c’est tout l’enjeu');

check('TTAN : 0 disponible', [ttan.position52w.available, ttan.position52w.value], [true, 0]);
check('BCTXL : null indisponible', [bctxl.change1d.available, bctxl.change1d.value], [false, null]);

// =============================================================================
// 4. FENÊTRE TROP COURTE — LA LIGNE VIT, AMPUTÉE, ET LE DIT
// =============================================================================

console.log('\nBHAV — 103 séances sur 148 jours');

const bhav = bySymbol.BHAV;
check('la ligne existe toujours', bhav.symbol, 'BHAV');
check('le jour est servi', bhav.change1d.display, '+0,10 %');
check('le mois est servi', bhav.change1mo.display, '+0,30 %');
check('l’année est indisponible', bhav.change1y.available, false);
check('la bande 52 s. est indisponible', bhav.band52w.available, false);
check('la position est indisponible', bhav.position52w.available, false);
check(
  'et la raison cite la MESURE, pas un incident',
  bhav.change1y.why,
  `${INDISPONIBLE_LABEL} : fenêtre de 148 jours, 350 requis pour couvrir un an`
);
check('le back sert bien 148 jours', bhav.coverage.span_days, 148);
check('et dit que l’année n’est pas couverte', bhav.coverage.covers_one_year, false);

console.log('\nSBBP — source muette, la ligne reste affichée');

const sbbp = bySymbol.SBBP;
check('la ligne n’a pas disparu', sbbp.symbol, 'SBBP');
check('la raison servie par le back', sbbp.unavailableReason, 'no_price_series');
check(
  'traduite en français',
  watchlistUnavailableReasonLabel(sbbp.unavailableReason),
  'aucune série de prix n’est servie pour ce titre.'
);
check('les six colonnes sont indisponibles', [
  sbbp.lastClose.available,
  sbbp.change1d.available,
  sbbp.change1mo.available,
  sbbp.change1y.available,
  sbbp.band52w.available,
  sbbp.position52w.available,
], [false, false, false, false, false, false]);
check(
  'et chacune porte la raison de la source',
  sbbp.change1y.why,
  `${INDISPONIBLE_LABEL} : la source ne sert aucune série pour ce titre`
);
check('l’identité d’univers reste servie', sbbp.company, 'Strongbridge Biopharma plc');
// Une raison inconnue ne doit jamais atteindre l'écran en identifiant machine.
check('une raison inconnue rend null', watchlistUnavailableReasonLabel('zzz'), null);

// =============================================================================
// 5. LE TRI — `null` EN DERNIER DANS LES DEUX SENS
// =============================================================================

console.log('\nTri sur la variation 1 an');

const parAnDesc = sortRows(view.rows, 'change1y', 'desc').map((r) => r.symbol);
const parAnAsc = sortRows(view.rows, 'change1y', 'asc').map((r) => r.symbol);

check('décroissant : AIXA.DE (+209,74) en tête', parAnDesc[0], 'AIXA.DE');
check('décroissant : TTAN (-51,77) ferme les valeurs servies', parAnDesc[2], 'TTAN');
check(
  'décroissant : les trois lignes sans année sont en DERNIER',
  parAnDesc.slice(3),
  ['BCTXL', 'BHAV', 'SBBP']
);
check('croissant : TTAN (-51,77) en tête', parAnAsc[0], 'TTAN');
check(
  'croissant : les mêmes trois lignes restent en DERNIER',
  parAnAsc.slice(3),
  ['BCTXL', 'BHAV', 'SBBP']
);
// La règle qui compte : un `null` n'est ni le plus grand ni le plus petit. S'il
// remontait en tête d'un tri décroissant, une ligne sans donnée passerait
// devant celle qui a le plus progressé.
check(
  'les absents ne changent pas de camp entre les deux sens',
  JSON.stringify(parAnDesc.slice(3)) === JSON.stringify(parAnAsc.slice(3)),
  true
);

console.log('\nTri sur la distance au plus-haut 52 semaines');

const parPosDesc = sortRows(view.rows, 'position52w', 'desc').map((r) => r.symbol);
const parPosAsc = sortRows(view.rows, 'position52w', 'asc').map((r) => r.symbol);

check('décroissant : EOG (88,90 %) en tête', parPosDesc[0], 'EOG');
check('décroissant : TTAN (0,00 %) ferme les servies', parPosDesc[2], 'TTAN');
// LE contrôle du tri : le zéro mesuré de TTAN se trie comme un nombre, il ne
// tombe pas dans le paquet des absents.
check('croissant : le ZÉRO mesuré passe en tête, pas en dernier', parPosAsc[0], 'TTAN');
check(
  'et les absents restent en dernier dans les deux sens',
  [parPosDesc.slice(3), parPosAsc.slice(3)],
  [['BCTXL', 'BHAV', 'SBBP'], ['BCTXL', 'BHAV', 'SBBP']]
);
check('sans clé de tri, l’ordre du back est conservé',
  sortRows(view.rows, null).map((r) => r.symbol),
  view.rows.map((r) => r.symbol));

// =============================================================================
// 6. TRONCATURE — JAMAIS MUETTE
// =============================================================================

console.log('\nTroncature');

check('sur le payload réel, rien n’est tronqué', view.truncated, false);
check('et aucune phrase n’est affichée', truncationNotice(view), null);

const tronque = watchlistView({ ...PAYLOAD, count: 6, total: 9 });
check('count < total est détecté', tronque.truncated, true);
check('le nombre caché est exact', tronque.hiddenCount, 3);
check(
  'la phrase dit combien et pourquoi',
  truncationNotice(tronque),
  'Liste tronquée : 3 favoris ne sont pas affichés (plafond de 100).'
);

const tronqueUn = watchlistView({ ...PAYLOAD, count: 6, total: 7 });
check(
  'le singulier est traité — « 1 favoris » ferait douter du reste',
  truncationNotice(tronqueUn),
  'Liste tronquée : 1 favori n’est pas affiché (plafond de 100).'
);

// =============================================================================
// 7. ÉTAT VIDE — L'ÉTAT DU PREMIER JOUR, PAS UNE ERREUR
// =============================================================================

console.log('\nÉtat vide');

const vide = watchlistView({ ...PAYLOAD, items: [], count: 0, total: 0 });
check('aucune ligne', vide.rows, []);
check('isEmpty est vrai', vide.isEmpty, true);
check('ce n’est PAS une troncature', vide.truncated, false);
check('aucune phrase de troncature', truncationNotice(vide), null);
check('aucune date de clôture à afficher', vide.lastCloseDate, null);

const absent = watchlistView(null);
check('un payload absent ne casse pas la vue', absent.isEmpty, true);
check('et ne prétend à aucun plafond', absent.maxSymbols, null);

// =============================================================================
// 8. LES COLONNES DÉCLARÉES CORRESPONDENT AUX LIGNES CONSTRUITES
// =============================================================================

console.log('\nColonnes et tri déclarés');

check('huit colonnes, dont l’identité et le secteur', WATCHLIST_COLUMNS.length, 8);
// La fixture du 2026-09-13 est une forme **v1** : elle ne portait pas encore le
// champ `sector`. La ligne le rend donc `null`, et la cellule écrit « non
// classé » — le rendu est le bon, mais le CAS mesuré d'un `sector: null` servi
// par une forme v2 vit dans `check:sector`, sur le payload du 2026-09-14.
check('la forme v1 ne sert aucun secteur', PAYLOAD.items[0].sector, undefined);
check('la ligne le rend null plutôt qu’absent', bySymbol.EOG.sector, null);
check(
  'chaque colonne de donnée existe sur la ligne',
  WATCHLIST_COLUMNS.filter((c) => c.key !== 'symbol').every(
    (c) => Object.prototype.hasOwnProperty.call(bySymbol.EOG, c.key)
  ),
  true
);
// La consigne impose le tri sur ces deux-là au minimum.
check(
  'la variation 1 an est triable',
  WATCHLIST_COLUMNS.some((c) => c.sortKey === 'change1y'),
  true
);
check(
  'la position 52 semaines est triable',
  WATCHLIST_COLUMNS.some((c) => c.sortKey === 'position52w'),
  true
);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
