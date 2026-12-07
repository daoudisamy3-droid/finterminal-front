/**
 * La performance depuis l'origine, lignes vendues comprises (F98) — sur le
 * payload RÉEL.
 *
 * Fixture : `fixtures/summary_toutes_lignes_2026_12_07.json`, produite par la
 * VRAIE route `GET /api/v1/portfolio/summary` du back (D131) sur des opérations
 * d'EXEMPLE (`gen_summary_toutes_lignes_2026_12_07.py`).
 *
 *     node scripts/check-toutes-lignes.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { allLinesView } from '../src/utils/allLines.js';
import { formatCurrency } from '../src/utils/format.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'summary_toutes_lignes_2026_12_07.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');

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
const totals = (k) => FX[k].body.totals;
const view = (k) => allLinesView(totals(k));
const signed = (v) => `${v > 0 ? '+' : ''}${formatCurrency(v, 'EUR')}`;

console.log('La fixture sort de la vraie route');
const CASES = ['sold', 'open_only', 'all_sold', 'no_valuation', 'fx_unknown', 'before_v15'];
check('six réponses à 200', CASES.map((k) => FX[k]._http_status), CASES.map(() => 200));
check('v15, sauf le serveur d’avant', CASES.map((k) => FX[k].body.shape_version), ['v15', 'v15', 'v15', 'v15', 'v15', 'v14']);

console.log('\nLe total est celui de TOUTES les lignes');
const sold = view('sold');
const block = totals('sold').all_lines;
check('montant et pourcentage servis, rien de recalculé', [sold.pnlEur, sold.pnlPct], [block.pnl_eur, block.pnl_pct]);
check('ce n’est pas le total des seules lignes ouvertes', sold.pnlEur === totals('sold').total_pnl_eur, false);
check('les deux parts, servies', sold.parts, [
  { label: 'Lignes détenues', value: block.open_lines_eur, text: signed(block.open_lines_eur) },
  { label: 'Lignes vendues', value: block.closed_lines_eur, text: signed(block.closed_lines_eur) },
]);
check('les deux parts font le total', Math.abs(block.open_lines_eur + block.closed_lines_eur - block.pnl_eur) < 1e-9, true);
check('la base du pourcentage est dite', sold.basis, `du total acheté (${formatCurrency(block.purchases_eur, 'EUR')})`);
check('les lignes au dividende non saisi sont nommées', sold.unrecorded, 'Dividendes détachés mais pas saisis, donc pas comptés : AIXA.DE, RIO.');
check('aucune raison quand le total est servi', sold.reason, null);

console.log('\nUn zéro mesuré reste un zéro');
check('aucune vente : 0,00 €, pas « — »', view('open_only').parts[1].text, formatCurrency(0, 'EUR'));
check('tout vendu : le total est celui des ventes', view('all_sold').pnlEur, totals('all_sold').all_lines.closed_lines_eur);
check('tout vendu : rien à signaler', view('all_sold').unrecorded, null);

console.log('\nUne absence a sa raison en français');
const mute = view('no_valuation');
check('ligne sans cours : total absent', [mute.pnlEur, mute.pnlPct, mute.parts[0].text], [null, null, '—']);
check('ligne sans cours : la part vendue reste connue', mute.parts[1].value, totals('no_valuation').all_lines.closed_lines_eur);
check('ligne sans cours : la raison', mute.reason, 'Non calculé : une ligne détenue n’a pas de cours.');
const fx = view('fx_unknown');
check('ordre sans change : tout est absent', [fx.pnlEur, fx.pnlPct, ...fx.parts.map((p) => p.text), fx.basis], [null, null, '—', '—', null]);
check('ordre sans change : la raison', fx.reason, 'Non calculé : une opération n’a pas de taux de change enregistré.');
const reasonOf = (code) => allLinesView({ all_lines: { pnl_eur: null, unavailable_reason: code } }).reason;
check('aucun mouvement', reasonOf('no_cash_flow'), 'Non calculé : aucun achat ni vente saisi.');
check('code inconnu ou absent : jamais le code à l’écran', [reasonOf('nouveau_code'), reasonOf(null)], ['Non calculé.', 'Non calculé.']);

console.log('\nUn serveur d’avant D131 ne prête pas son ancien chiffre');
for (const [name, t] of [['bloc absent', totals('before_v15')], ['totaux absents', undefined]]) {
  const v = allLinesView(t);
  check(`${name} : aucun montant`, [v.pnlEur, v.pnlPct, v.parts, v.basis], [null, null, [], null]);
  check(`${name} : dit`, v.reason, 'Non servi par cette version du serveur.');
}

console.log('\nUne base de pourcentage inconnue n’est pas nommée');
check('autre base : pas de « du total acheté »', allLinesView({ all_lines: { ...block, pnl_pct_basis: 'autre' } }).basis, null);

console.log('\nLes deux écrans lisent ce bloc, et plus l’ancien total');
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const home = strip(read('src/pages/DashboardHome.jsx'));
const page = strip(read('src/pages/PortfolioPage.jsx'));
check('accueil et portefeuille', [home, page].map((s) => s.includes('allLinesView(totals)')), [true, true]);
check('plus de totals.total_pnl_*', [home, page].some((s) => /totals\?*\.total_pnl_/.test(s)), false);
const util = strip(read('src/utils/allLines.js'));
check('aucune somme dans la vue', /\.reduce\(|total_pnl|realized_pnl|\?\? 0/.test(util), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
