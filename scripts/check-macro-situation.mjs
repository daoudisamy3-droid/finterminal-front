/**
 * Bandeau « Situation macro globale » (F81) : des mesures datées, aucun
 * qualificatif. Corps des VRAIES routes `/macro/us/dashboard` et
 * `/macro/eu/dashboard` (`macro_dashboards_2026_09_17.json`).
 */
import { readFileSync } from 'node:fs';

import { situationCards } from '../src/utils/macroSituation.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf-8');
const FX = JSON.parse(read('./fixtures/macro_dashboards_2026_09_17.json'));
const eu = FX.eu.data;
const us = FX.us.data;

let failures = 0;
let total = 0;
function check(label, actual, expected) {
  total += 1;
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    failures += 1;
    console.log(`✗ ${label}\n    attendu ${JSON.stringify(expected)}\n    obtenu  ${JSON.stringify(actual)}`);
  }
}
const byKey = (cards) => Object.fromEntries(cards.map((c) => [c.key, c]));

const cards = byKey(situationCards(eu, us));
check('quatre cartes, dans l’ordre', situationCards(eu, us).map((c) => c.label), [
  'Taux directeur BCE', 'Fed Funds, moyenne du mois', 'Inflation zone euro', 'Taux US 10 ans − 2 ans',
]);
// Z4-10 (F166) : FEDFUNDS est une moyenne mensuelle, le label servi le dit.
check('Fed : le label servi dit « moyenne mensuelle »', /moyenne mensuelle/.test(us.fed_funds_rate.label ?? ''), true);
check('BCE : taux', cards.ecb.value, '2,50 %');
check('BCE : date et écart sur un an', cards.ecb.lines, ['Au 17/09/2026', '+0,50 pts sur un an']);
check('Fed : taux', cards.fed.value, '3,63 %');
check('Fed : mois et écart sur un an', cards.fed.lines, ['août 2026', '-0,70 pts sur un an']);
check('inflation : valeur', cards.hicp.value, '3,20 %');
check('inflation : mois et écart à la cible', cards.hicp.lines, ['août 2026', '+1,20 pts par rapport à la cible BCE de 2,00 %']);
check('écart de taux : en points', cards.spread.value, '+0,27 pts');
check('écart de taux : le signe seul', cards.spread.lines, ['Au 16/09/2026', 'Écart positif']);

const withValue = (data, key, patch) => ({ ...data, [key]: { ...data[key], ...patch } });
const inverted = byKey(situationCards(eu, withValue(us, 'spread_10y_2y', { value: -0.15 })));
check('écart négatif : courbe inversée', inverted.spread.lines[1], 'Écart négatif : courbe inversée');
const flat = byKey(situationCards(eu, withValue(us, 'spread_10y_2y', { value: 0 })));
check('écart nul : ni positif ni négatif', [flat.spread.value, flat.spread.lines[1]], ['0,00 pts', 'Écart nul']);

const still = byKey(situationCards(eu, withValue(us, 'fed_funds_rate', { change_1y_abs: 0 })));
check('un écart nul est une mesure', still.fed.lines[1], '0,00 pts sur un an');
const noYear = byKey(situationCards(eu, withValue(us, 'fed_funds_rate', { change_1y_abs: null })));
check('écart sur un an non servi : pas de ligne', noYear.fed.lines, ['août 2026']);

const empty = byKey(situationCards(undefined, {}));
for (const key of ['ecb', 'fed', 'hicp', 'spread']) {
  check(`${key} absent : un tiret et aucune ligne`, [empty[key].value, empty[key].lines], ['—', []]);
}

const JUGEMENTS = /restrictif|accommodant|neutre|régime|récession|sous cible|proche cible|au-dessus|élevée|spread (normal|inversé)|greenMid|redMid|\.amber|>= ?[245](\.0)?\b|< ?[235](\.0)?\b/i;
check('témoin : le motif reconnaît les anciens textes',
  ['Restrictif', 'Récession US', 'au-dessus', 'Spread normal', 'C.greenMid', 'rate >= 4.0'].every((t) => JUGEMENTS.test(t)), true);
for (const path of ['../src/components/macro/MacroSituationBanner.jsx', '../src/utils/macroSituation.js']) {
  const src = read(path);
  check(`${path} : ni qualificatif, ni seuil, ni teinte`, JUGEMENTS.exec(src)?.[0] ?? null, null);
}
check('le bandeau lit le module pur', read('../src/components/macro/MacroSituationBanner.jsx').includes('situationCards('), true);

console.log(failures ? `${failures}/${total} vérifications en échec` : `OK — ${total}/${total} vérifications passent`);
process.exit(failures ? 1 : 0);
