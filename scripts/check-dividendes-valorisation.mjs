/**
 * F84 — la fiche Valorisation, carte « Dividendes ».
 *
 * ## LE DÉFAUT, MESURÉ AU MCP LE 2026-12-06
 *
 * Yahoo sert `data.dividends` en dictionnaire date → montant ; la carte ne lisait
 * qu'une liste : « Croissance 5A », « Années consécutives », « Dernier
 * dividende » et « Date ex-div » sortaient « — » sur EOG. La croissance prenait
 * aussi l'année en cours, incomplète, comme point d'arrivée.
 *
 * Fixtures : vraies routes (`fixtures/gen_dividendes_valorisation_2026_12_06.py`).
 *
 *     node scripts/check-dividendes-valorisation.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { computeDividendStats } from '../src/utils/tickerData.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'dividendes_valorisation_2026_12_06.json'), 'utf-8')
);

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? 'OK ' : 'KO '} ${label}`);
  if (!ok) {
    console.log(`     attendu : ${JSON.stringify(expected)}`);
    console.log(`     obtenu  : ${JSON.stringify(actual)}`);
  }
}

const NOW = new Date('2026-12-06T12:00:00Z');
const stats = (key, now = NOW) => computeDividendStats(FIX[key], now);
const cents = (v) => (v == null ? v : Math.round(v * 1000) / 1000);

// 1. La forme Yahoo se lit.
check('EOG : la source est yfinance, un dictionnaire', [FIX.EOG.source, Array.isArray(FIX.EOG.data.dividends)], ['yfinance', false]);
const eog = stats('EOG');
check('EOG : dernier versement', [eog?.lastExDate, eog?.lastAmount], ['2026-10-16', 1.02]);
check('EOG : années civiles consécutives depuis 1990', eog?.yearsConsecutive, 37);

// 2. La croissance va d'une année terminée à une année terminée.
const g = eog?.growth5Y;
check('EOG : de 2020 à 2025', [g?.fromYear, g?.toYear], [2020, 2025]);
check('EOG : montants versés', [cents(g?.fromAmount), cents(g?.toAmount)], [1.413, 3.945]);
check('EOG : 22,8 % par an', cents(g?.rate), 0.228);
check('EOG : en janvier suivant, rien de neuf n’interrompt la série', stats('EOG', new Date('2027-01-05T12:00:00Z'))?.yearsConsecutive, 37);

// 3. Un versement annuel, des années sans rien.
const aixa = stats('AIXA.DE');
check('AIXA : dernier versement', [aixa?.lastExDate, aixa?.lastAmount], ['2026-05-14', 0.15]);
check('AIXA : 2020 sans versement, donc pas de croissance', [aixa?.growth5Y, aixa?.yearsConsecutive], [null, 6]);
check('AIXA : deux ans sans versement, la série vaut zéro', stats('AIXA.DE', new Date('2028-06-01T12:00:00Z'))?.yearsConsecutive, 0);

// 4. La première année de l'historique peut être entamée : elle ne sert pas de départ.
const tronque = (depuis) => ({
  ...FIX.EOG,
  data: { dividends: Object.fromEntries(Object.entries(FIX.EOG.data.dividends).filter(([d]) => d >= depuis)) },
});
check('historique ouvert en octobre 2020 : pas de croissance', computeDividendStats(tronque('2020-10-01'), NOW)?.growth5Y, null);

// 5. La forme liste de FMP rend la même chose.
check('liste FMP : mêmes statistiques', stats('liste:EOG'), eog);

// 6. Rien à lire : rien d'inventé.
check('TTAN : aucun versement', stats('TTAN'), null);
check('jambe non lue', computeDividendStats({ source: 'fmp', data: { dividends: null, splits: [] } }, NOW), null);
check('aucune réponse', computeDividendStats(undefined, NOW), null);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
