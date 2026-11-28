/**
 * Portefeuille — taux EUR/USD du jour et indices et matières des positions
 * (F2-f) — sur le payload RÉEL.
 *
 * Fixtures : `fixtures/portfolio_fx_2026_11_28.json`, la VRAIE route
 * `GET /api/v1/portfolio/fx/eurusd` après le back `#646` (vrai `FXService`,
 * réseau réel ; heure absente et source muette simulées) —
 * `gen_portfolio_fx_2026_11_28.py` ; `portfolio_fx_macro_2026_11_22.json`, la
 * VRAIE route `GET /api/v1/portfolio/macro-context` (vrai `YFinanceService`,
 * cinq lignes d'EXEMPLE, puis un portefeuille vide) —
 * `gen_portfolio_fx_macro_2026_11_22.py`.
 *
 *     node scripts/check-fx-macro.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { readEurUsd, eurUsdView, macroContextView, fxProvenance } from '../src/utils/fxEurUsd.js';
import { NAV } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'portfolio_fx_macro_2026_11_22.json'), 'utf-8'));
const SPOT = JSON.parse(readFileSync(join(HERE, 'fixtures', 'portfolio_fx_2026_11_28.json'), 'utf-8'));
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
const ok = { isLoading: false, isError: false };

console.log('— Taux EUR/USD : lu tel que servi');
check('statut 200', SPOT.fx._http_status, 200);
check('rate servi au bit près', readEurUsd(SPOT.fx.body)?.rate, 1.0938525);
check('usd_to_eur servi au bit près', readEurUsd(SPOT.fx.body)?.usdToEur, 0.9142000406819019);
check('objet vide → null', readEurUsd({}), null);
check('undefined → null', readEurUsd(undefined), null);
check('rate chaîne → null (jamais converti)', readEurUsd({ rate: '1.1' }), null);
check('usd_to_eur absent → null, rate gardé', readEurUsd({ rate: 1.1 }), { rate: 1.1, usdToEur: null });

console.log('— Taux EUR/USD : quatre états');
check('source muette : 200', SPOT.fx_silent._http_status, 200);
check('source muette : rate null servi', SPOT.fx_silent.body.rate, null);
check('source muette → silent', eurUsdView(SPOT.fx_silent.body, ok).state, 'silent');
check('chargement', eurUsdView(undefined, { isLoading: true }).state, 'loading');
check('erreur', eurUsdView(SPOT.fx.body, { isError: true }).state, 'failed');
check('corps absent → failed', eurUsdView(undefined, ok).state, 'failed');
check('contenu', eurUsdView(SPOT.fx.body, ok), { state: 'ok', rate: 1.0938525, usdToEur: 0.9142000406819019 });

console.log('— Taux EUR/USD : source et heure');
check('source et heure servies, tranchées', fxProvenance(SPOT.fx.body), {
  source: 'spot yfinance',
  asOf: '27/11/2026 à 22:29 UTC',
});
check('heure absente → « — », la source reste', fxProvenance(SPOT.fx_no_time.body), { source: 'spot yfinance', asOf: '—' });
check('source muette → deux « — »', fxProvenance(SPOT.fx_silent.body), { source: '—', asOf: '—' });
check('serveur d’avant #646 → deux « — »', fxProvenance(FX.fx.body), { source: '—', asOf: '—' });
check('source inconnue : aucun code machine', fxProvenance({ fx_source: 'autre' }).source, '—');
check('sans décalage servi, « UTC » n’est pas écrit', fxProvenance({ fx_as_of: '2026-11-27T22:29:46' }).asOf, '27/11/2026 à 22:29');
check('autre décalage : heure telle quelle, sans « UTC »', fxProvenance({ fx_as_of: '2026-11-27T23:29:46+01:00' }).asOf, '27/11/2026 à 23:29');

console.log('— Contexte macro');
const v = macroContextView(FX.macro.body, ok);
check('statut 200', FX.macro._http_status, 200);
check('cinq lignes servies', v.count, 5);
check('trois avec indice', v.withIndex, 3);
check('deux avec matières', v.withCommodities, 2);
check('sans indice ni matière, ordre servi', v.bare, ['AIXA.DE', 'TMDX']);
check('portefeuille vide → empty', macroContextView(FX.macro_empty.body, ok).state, 'empty');
check('corps sans liste → malformed', macroContextView({}, ok).state, 'malformed');
check('erreur', macroContextView(FX.macro.body, { isError: true }).state, 'failed');
check('chargement', macroContextView(undefined, { isLoading: true }).state, 'loading');
const eog = FX.macro.body.positions_with_index.find((p) => p.ticker === 'EOG');
check('EOG : indice S&P 500 servi', eog.index_ref?.name, 'S&P 500');
check('EOG : trois matières servies', eog.commodities.map((c) => c.name), ['WTI', 'Brent', 'Gaz naturel']);

console.log('— Câblage');
const portfolio = NAV.find((t) => t.key === 'portefeuille');
const sub = (k) => portfolio.subs.find((s) => s.key === k);
check('Transactions déclare /fx/eurusd', sub('transactions').backRoutes.includes('GET /api/v1/portfolio/fx/eurusd'), true);
check('Synthèse ne lit pas /fx/eurusd', sub('synthese').backRoutes.includes('GET /api/v1/portfolio/fx/eurusd'), false);
check('Risque déclare /macro-context', sub('risque').backRoutes.includes('GET /api/v1/portfolio/macro-context'), true);
const page = read('src/pages/PortfolioPage.jsx');
check('taux sous LazySection', /<LazySection id="transactions-taux-eurusd">/.test(page), true);
check('contexte macro sous LazySection', /<LazySection id="risque-indices-matieres">/.test(page), true);
check(
  'contexte macro après le stress',
  page.indexOf('<StressHistoricalSection />') < page.indexOf('risque-indices-matieres'),
  true
);
const util = read('src/utils/fxEurUsd.js');
check('aucune division de taux côté front', /1\s*\/\s*|\/\s*rate/.test(util.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')), false);
const card = read('src/components/portfolio/MacroContextCard.jsx');
check('aucune cause inventée pour une ligne sans indice', /non (mappé|rapproché)|introuvable/i.test(card), false);

console.log(failures === 0 ? `\nTOUT PASSE — ${checks} vérifications` : `\n${failures} échec(s) sur ${checks}`);
process.exit(failures === 0 ? 0 : 1);
