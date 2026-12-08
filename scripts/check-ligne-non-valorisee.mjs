/**
 * Pourquoi une ligne du portefeuille n'est pas valorisée (F103) — sur le payload
 * RÉEL.
 *
 * Fixture : `fixtures/ligne_non_valorisee_2026_12_07.json`, produite par les
 * VRAIES routes `/portfolio/summary` et `/portfolio/benchmark` du back (D137)
 * sur des opérations d'EXEMPLE (`gen_ligne_non_valorisee_2026_12_07.py`).
 * F106 : `fixtures/attente_premier_echange_2026_12_08.json`, mêmes routes après
 * D140 (`gen_attente_premier_echange_2026_12_08.py`).
 *
 *     node scripts/check-ligne-non-valorisee.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { missingValueNote, refusePartialRate, soldLineNote, unvaluedLine, unvaluedNotes } from '../src/utils/unvaluedLine.js';
import { NO_RATE, openLineRealizedText, realizedView } from '../src/utils/realizedPnl.js';
import { normalizePortfolioBenchmark } from '../src/utils/portfolioSeries.js';
import { allLinesView } from '../src/utils/allLines.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ligne_non_valorisee_2026_12_07.json'), 'utf-8'));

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

const body = (k) => FX[k].summary.body;
const nvda = (k) => body(k).open_positions.find((p) => p.ticker === 'NVDA');
const bench = (k) => normalizePortfolioBenchmark(FX[k].benchmark.body);
const refused = (k) => refusePartialRate(bench(k), body(k).totals.unpriced_lines);

console.log('La fixture sort des vraies routes');
const KEYS = ['valued', 'split_plan', 'price', 'fx', 'held_split_plan', 'before_v17'];
check('douze réponses à 200', KEYS.flatMap((k) => [FX[k].summary._http_status, FX[k].benchmark._http_status]), Array(12).fill(200));
check('v17, sauf le serveur d’avant', KEYS.map((k) => body(k).shape_version), ['v17', 'v17', 'v17', 'v17', 'v17', 'v16']);
check('la quantité non corrigée est dix fois plus petite', [nvda('valued').quantity, nvda('split_plan').quantity], [100, 10]);

console.log('\nChaque raison a ses mots');
check('raisons courtes', ['valued', 'split_plan', 'price', 'fx', 'before_v17'].map((k) => unvaluedLine(nvda(k))?.short ?? null), [
  null, 'divisions d’actions non lues', 'cours non reçu', 'taux de change non reçu', null,
]);
check('seules les divisions laissent la quantité des ordres', ['split_plan', 'price', 'fx'].map((k) => unvaluedLine(nvda(k)).fromOrders), [true, false, false]);
check('raison inconnue : dite, jamais le code', unvaluedLine({ valuation_unavailable_reason: 'autre_code' }).short, 'raison non précisée');
check('la ligne est nommée sous le tableau', unvaluedNotes(body('price').open_positions), ['NVDA n’est pas valorisée : son cours n’a pas été reçu.']);
check('tout valorisé ou liste absente : rien', [unvaluedNotes(body('valued').open_positions), unvaluedNotes(undefined)], [[], []]);

console.log('\nF106 : une division sans échange depuis (back D140, `v19`)');
const SCALE = JSON.parse(readFileSync(join(HERE, 'fixtures', 'attente_premier_echange_2026_12_08.json'), 'utf-8'));
const scaleBody = (k) => SCALE[k].summary.body;
const osz = scaleBody('split_scale').open_positions.find((p) => p.ticker === '0SZ.F');
check('quatre réponses à 200, en v19', ['split_scale', 'valued'].flatMap((k) => [SCALE[k].summary._http_status, SCALE[k].benchmark._http_status, scaleBody(k).shape_version]), [200, 200, 'v19', 200, 200, 'v19']);
check('la vraie route sert la raison, sans valeur', [osz.valuation_unavailable_reason, osz.current_value_eur], ['split_scale_unknown', null]);
check('raison courte', unvaluedLine(osz).short, 'en attente du premier échange après une division');
check('le plan est lu : pas « d’après les ordres »', unvaluedLine(osz).fromOrders, false);
check('la phrase dit le premier échange', unvaluedNotes(scaleBody('split_scale').open_positions), [
  '0SZ.F n’est pas valorisée : le titre divise ou vient de diviser ses actions, et aucun échange ne prouve encore que son cours et la quantité détenue sont à la même échelle ; sa valeur revient au premier échange après la division.',
]);
check('le total la nomme', missingValueNote(scaleBody('split_scale')), 'Sans 0SZ.F, non valorisée.');
check('le témoin seul : rien', [unvaluedNotes(scaleBody('valued').open_positions), missingValueNote(scaleBody('valued'))], [[], null]);
check('les trois autres raisons inchangées', ['split_plan_unavailable', 'price_unavailable', 'fx_unavailable'].map((c) => unvaluedLine({ valuation_unavailable_reason: c }).short), [
  'divisions d’actions non lues', 'cours non reçu', 'taux de change non reçu',
]);

console.log('\nUn total partiel se dit partiel');
check('lignes manquantes nommées', KEYS.map((k) => missingValueNote(body(k))), [
  null, ...Array(5).fill('Sans NVDA, non valorisée.'),
]);
check('plusieurs lignes', missingValueNote({ open_positions: [{ ticker: 'A', current_value_eur: null }, { ticker: 'B', current_value_eur: null }] }), 'Sans A, B, non valorisées.');
check('zéro est une valeur', missingValueNote({ open_positions: [{ ticker: 'A', current_value_eur: 0 }] }), null);
check('toutes lignes : la raison ne parle plus du seul cours', allLinesView(body('fx').totals).reason, 'Non calculé : une ligne détenue n’est pas valorisée.');

console.log('\nUn taux calculé sans la valeur du portefeuille est refusé');
check('le serveur sert encore ce taux', [bench('price').portfolio.xirr < -0.98, bench('price').portfolio.finalValueEur], [true, null]);
for (const k of ['split_plan', 'price', 'fx', 'held_split_plan']) {
  const b = refused(k);
  check(`${k} : ni taux, ni écart, une raison`, [b.portfolio.xirr, b.deltaAnnualizedPt, b.deltaValueEur, b.portfolio.xirrUnavailableReason], [null, null, null, 'no_valuation']);
  check(`${k} : le taux de l’indice reste`, b.benchmark.xirr, bench(k).benchmark.xirr);
}
check('tout valorisé : rien n’est touché', refused('valued'), bench('valued'));
const soldOut = { ...bench('price') };
check('tout vendu (aucune ligne à valoriser) : le taux reste', refusePartialRate(soldOut, 0).portfolio.xirr, soldOut.portfolio.xirr);
check('comparaison absente', refusePartialRate(undefined, 1), undefined);

console.log('\nLe résultat des ventes');
const ko = (k) => body(k).closed_positions[0];
check('KO non calculée, sa raison', [ko('split_plan').realized_pnl_eur, soldLineNote(ko('split_plan'))], [null, 'divisions d’actions non lues']);
check('KO calculée : rien', soldLineNote(ko('price')), null);
check('le total nomme KO', realizedView(body('split_plan')).reason, 'Non calculé : les divisions d’actions de KO n’ont pas été lues.');
check('une vente sans taux garde sa phrase', realizedView({ shape_version: 'v17', totals: { realized_pnl_eur: null }, closed_positions: [{ ticker: 'X', realized_pnl_eur: null, split_adjusted: false }] }).reason, NO_RATE);
check('ligne détenue allégée, divisions non lues', openLineRealizedText({ realized_pnl_eur: null, split_adjusted: null }), 'Déjà vendu : non calculé');
check('ligne détenue jamais allégée : rien', openLineRealizedText(nvda('split_plan')), null);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
