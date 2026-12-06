/**
 * F82 — la fiche Valorisation, ligne « Debt/Equity ».
 *
 * ## LE DÉFAUT, MESURÉ AU MCP LE 2026-12-06
 *
 * `/ratios` sert `debtToEquity` de yfinance toujours en POURCENTAGE. L'écran
 * devinait l'unité sur la valeur (au-dessus de 5 il divisait par 100, sinon il
 * gardait) : TTAN, 2,877 servi, s'affichait « 2,88 » en rouge pour 0,03 ; MPWR,
 * 0,572, « 0,57 » pour 0,01. L'unité se lit sur la CLÉ servie, jamais sur la
 * valeur.
 *
 * Fixtures : vraie route (`fixtures/gen_ratios_dette_2026_12_06.py`).
 *
 *     node scripts/check-dette-fonds-propres.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractRatios } from '../src/utils/tickerData.js';
import { formatNumber } from '../src/utils/format.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'ratios_dette_2026_12_06.json'), 'utf-8')
);
const TAB = readFileSync(join(HERE, '..', 'src', 'pages', 'ticker-tabs', 'ValuationTab.jsx'), 'utf-8');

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

const shown = (key) => formatNumber(extractRatios(FIX[key]).debtEquity, 2);

// 1. Les titres sous 5 % : ceux que l'écran grossissait cent fois.
check('TTAN : la source sert 2,877', FIX.TTAN.data.debtToEquity, 2.877);
check('TTAN : le ratio est le pourcentage divisé par 100', extractRatios(FIX.TTAN).debtEquity, FIX.TTAN.data.debtToEquity / 100);
check('TTAN : l’écran affiche 0,03', shown('TTAN'), '0,03');
check('MPWR : l’écran affiche 0,01', shown('MPWR'), '0,01');
// 2. Au-dessus de 5, le témoin qui tombait déjà juste.
check('EOG : l’écran affiche 0,25', shown('EOG'), '0,25');
// 3. Négatif servi tel quel, absent jamais fabriqué.
check('fonds propres négatifs : le signe reste', extractRatios(FIX['negative:EOG']).debtEquity, FIX['negative:EOG'].data.debtToEquity / 100);
check('clé absente : null', extractRatios(FIX['absent:TTAN']).debtEquity, null);
check('clé absente : un tiret', shown('absent:TTAN'), '—');
// 4. `debtEquityRatio` est déjà un ratio, au-dessus de 5 compris.
check('debtEquityRatio : tel quel', extractRatios(FIX['ratio_key:TTAN']).debtEquity, 6.2);
// 5. Un zéro mesuré reste un zéro.
const zero = { ...FIX.TTAN, data: { ...FIX.TTAN.data, debtToEquity: 0 } };
check('aucune dette : 0, pas un tiret', extractRatios(zero).debtEquity, 0);
// 6. L'écran ne devine plus l'unité.
check('normalizeDebtEquity a disparu', TAB.includes('normalizeDebtEquity'), false);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
