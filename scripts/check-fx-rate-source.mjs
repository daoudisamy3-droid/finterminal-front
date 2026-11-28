/**
 * F31 — le registre des transactions dit d'où vient chaque taux de change.
 * Fixture : sortie des vraies routes (`gen_transactions_fx_source_2026_11_28.py`).
 *
 *     node scripts/check-fx-rate-source.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { fxRateSource } from '../src/components/portfolio/labels.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, p), 'utf8');
const { rows } = JSON.parse(read('fixtures/transactions_fx_source_2026_11_28.json'));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}

const usd = Object.fromEntries(rows.filter((r) => r.currency === 'USD').map((r) => [r.ticker, r]));

console.log('\nLa fixture — les quatre provenances servies');
check('sources servies en dollars', [usd.RIO, usd.NVO, usd.EOG, usd.CRWD].map((r) => r.fx_rate_source),
  ['auto', 'manual', 'auto_bce', 'auto_cours']);

console.log('\nLes libellés');
check('fixing BCE', fxRateSource(usd.EOG.fx_rate_source).label, 'BCE');
check('cours courant', fxRateSource(usd.CRWD.fx_rate_source).label, 'cours du moment');
check('taux fourni', fxRateSource(usd.NVO.fx_rate_source).label, 'saisi');
check('ligne ancienne', fxRateSource(usd.RIO.fx_rate_source).label, 'auto');
for (const r of Object.values(usd)) {
  check(`${r.ticker} : une explication au survol`, fxRateSource(r.fx_rate_source).title.length > 0, true);
}
check('source absente : rien', fxRateSource(null), null);
check('code inconnu : rien', fxRateSource('autre_chose'), null);

console.log('\nLe tableau');
const table = read('../src/components/portfolio/TransactionsTable.jsx');
check('la colonne Change passe par la table de libellés', table.includes('fxRateSource(row.fx_rate_source)'), true);
check('plus de « manual sinon auto »', table.includes("fx_rate_source === 'manual'"), false);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
