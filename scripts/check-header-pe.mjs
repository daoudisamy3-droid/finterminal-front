/**
 * Vérification du correctif F20 — le P/E de l'en-tête de la fiche.
 *
 * ## LE DÉFAUT, MESURÉ EN PRODUCTION LE 2026-11-16
 *
 * Sur AAPL, l'en-tête affichait « P/E TTM — » quand la carte Synthèse de la
 * même page affichait 39,7. Les deux ne lisaient pas la même route :
 * l'en-tête lisait `peTtm` dans `extractQuote` (`/quote`), la carte le lisait
 * dans `extractRatios` (`/ratios`). Or `/quote` sert la forme FMP quelle que
 * soit la source, et cette forme ne porte AUCUN champ de P/E. L'en-tête ne
 * pouvait donc rien afficher d'autre que « — », sur tous les titres.
 *
 * ## ENTRÉES — CORPS RÉELS DE PRODUCTION, 2026-11-16
 *
 *   ticker_header_pe_2026_11_16.json
 *       quote.AAPL, quote.EOG    `/quote` : aucun P/E, sous aucun nom
 *       ratios.AAPL              `trailingPE` 39,67372 → « 39,7 »
 *       ratios.EOG               `trailingPE` 10,220788 → « 10,2 »
 *       ratios.RIVN              AUCUN `trailingPE` (seul `forwardPE`, négatif)
 *                                → « — », et jamais le P/E prévisionnel à sa
 *                                place
 *
 * Relus par le MCP FinTerminal (`ticker_quote`, `ticker_ratios`), qui relaie
 * les corps de `GET /api/v1/ticker/{s}/quote` et `/ratios` sans retouche.
 *
 *     node scripts/check-header-pe.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractQuote, extractRatios } from '../src/utils/tickerData.js';
import { formatNumber } from '../src/utils/format.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'ticker_header_pe_2026_11_16.json'), 'utf-8')
);
const read = (...p) => readFileSync(join(HERE, '..', ...p), 'utf-8');
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '');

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

const PE_KEYS = ['trailingPE', 'pe', 'peRatio', 'priceEarningsRatio'];

// 1. La cause : `/quote` ne sert aucun P/E, sous aucun des noms connus.
for (const s of ['AAPL', 'EOG']) {
  const row = FIX.quote[s].data[0];
  check(`/quote ${s} ne porte aucun champ de P/E`, PE_KEYS.filter((k) => k in row), []);
  check(`/quote ${s} sert bien un prix (le payload n'est pas vide)`, typeof row.price, 'number');
  check(`extractQuote ${s} n'expose plus de peTtm`, 'peTtm' in extractQuote(FIX.quote[s]), false);
}

// 2. La source unique : `/ratios`, et ce que l'écran en affiche.
const shown = (s) => formatNumber(extractRatios(FIX.ratios[s])?.peTtm ?? null, 1);
check('AAPL : le P/E servi est lu tel quel', extractRatios(FIX.ratios.AAPL).peTtm, 39.67372);
check('AAPL : l’en-tête affiche 39,7, comme la carte Synthèse', shown('AAPL'), '39,7');
check('EOG : l’en-tête affiche 10,2', shown('EOG'), '10,2');
// Absence réelle : RIVN ne sert pas de P/E historique. Un tiret, et surtout
// pas le P/E prévisionnel (−6,9) qui est un autre chiffre.
check('RIVN : aucun P/E historique servi', extractRatios(FIX.ratios.RIVN).peTtm, null);
check('RIVN : l’en-tête affiche un tiret', shown('RIVN'), '—');
check('RIVN : le prévisionnel n’est pas pris à sa place', extractRatios(FIX.ratios.RIVN).peForward, -6.9106774);

// 3. Le code servi : l'en-tête lit `/ratios`, plus jamais `quote.peTtm`.
const HEADER = strip(read('src', 'components', 'ticker', 'TickerHeader.jsx'));
// F4-a : le P/E de la Synthèse est passé d'`OverviewKPIs` (supprimé) au bloc
// « Valorisation » ; mêmes assertions, au nouvel endroit.
const KPIS = strip(read('src', 'components', 'overview', 'ValuationBlock.jsx'));
check('l’en-tête appelle useTickerRatios', HEADER.includes('useTickerRatios(symbol)'), true);
check('l’en-tête lit ratios.peTtm', HEADER.includes('ratios?.peTtm'), true);
check('l’en-tête ne lit plus quote.peTtm', /quote\??\.peTtm/.test(HEADER), false);
check('la carte Synthèse lit la même source', KPIS.includes('ratios?.peTtm'), true);
check('la carte Synthèse ne lit pas quote.peTtm non plus', /quote\??\.peTtm/.test(KPIS), false);
// Les quatre états : chargement, erreur, absence (infobulle), valeur.
check(
  'l’en-tête traite le chargement et l’erreur des ratios',
  [HEADER.includes('ratiosLoading'), HEADER.includes('ratiosError')],
  [true, true]
);
check(
  'l’absence porte sa raison, pas un tiret nu',
  HEADER.includes('P/E non servi par la source pour ce titre'),
  true
);
// Les hooks restent avant tout retour anticipé (règle des hooks React).
check(
  'useTickerRatios est appelé avant le premier return',
  HEADER.indexOf('useTickerRatios(symbol)') < HEADER.indexOf('return ('),
  true
);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
