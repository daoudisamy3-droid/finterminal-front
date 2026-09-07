/**
 * Vérification de la bascule de `/portfolio/risk` en devise de compte.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. CLAUDE.md) : la vérification s'y
 * fait en ouvrant la page. Mais une page ne dit pas quel CHAMP a produit le
 * nombre qu'elle affiche, et c'est exactement le défaut de ce chantier : les
 * volatilités étaient justes, elles étaient simplement dans la devise d'un
 * autre. 53,67 % et 51,93 % ont l'air aussi vraisemblables l'un que l'autre.
 *
 * Ce script exécute la sélection sur un extrait RÉEL de `/portfolio/risk`
 * (forme v5, `as_of` 2026-09-04) et vérifie les invariants qu'on ne peut pas
 * voir à l'œil.
 *
 *     node scripts/check-risk-currency.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { accountCurrencyBlock, lineVolatilityView } from '../src/components/portfolio/riskViews.js';

const SRC = (relative) =>
  readFileSync(fileURLToPath(new URL(`../src/${relative}`, import.meta.url)), 'utf8');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`
  );
}

// Arrondi d'AFFICHAGE, côté vérification seulement : le front n'arrondit pas
// lui-même, il passe la valeur servie à `formatPercent`. On compare ici ce que
// le lecteur lira, à deux décimales comme le formateur maison.
const shown = (value) => (value === null || value === undefined ? null : value.toFixed(2));

// --- Extrait RÉEL de /portfolio/risk (forme v5, as_of 2026-09-04) ------------
// Les quatre lignes, avec leurs DEUX vues, plus les deux blocs de covariance.
// AIXA est le cas qui compte : cotée en euros, ses deux vues sont identiques au
// bit près.
const RISK = {
  as_of: '2026-09-04',
  shape_version: 'v5',
  base_currency: 'USD',
  account_currency: 'EUR',
  garch_measured_in: 'USD',
  positions: [
    {
      ticker: 'RIO',
      currency: 'USD',
      volatility_annualized_pct: { native: 29.120148500936992, eur: 28.548190693553494 },
      volatility_sessions: { native: 1254, eur: 1242 },
    },
    {
      ticker: 'AIXA',
      currency: 'EUR',
      volatility_annualized_pct: { native: 51.930870800050165, eur: 51.930870800050165 },
      volatility_sessions: { native: 1274, eur: 1274 },
    },
    {
      ticker: 'EOG',
      currency: 'USD',
      volatility_annualized_pct: { native: 32.67007792460199, eur: 33.423361741471716 },
      volatility_sessions: { native: 1254, eur: 1242 },
    },
    {
      ticker: 'TMDX',
      currency: 'USD',
      volatility_annualized_pct: { native: 71.71946020798606, eur: 72.89728712727323 },
      volatility_sessions: { native: 1254, eur: 1242 },
    },
  ],
  portfolio: {
    volatility: { daily_pct: 2.0711176568447485, annualized_pct: 32.877973535796094 },
    tickers: ['RIO', 'AIXA', 'EOG', 'TMDX'],
    correlation: [
      [1, 0.22112373614798717, 0.3164316025541542, 0.09921274947562142],
      [0.22112373614798717, 1, 0.004165857950114587, 0.13540991417328527],
      [0.3164316025541542, 0.004165857950114587, 1, 0.09929449476085767],
      [0.09921274947562142, 0.13540991417328527, 0.09929449476085767, 1],
    ],
  },
  portfolio_eur: {
    volatility: { daily_pct: 2.084161316506455, annualized_pct: 33.08503521370234 },
    tickers: ['RIO', 'AIXA', 'EOG', 'TMDX'],
    correlation: [
      [1, 0.16912215240911926, 0.32158787379113407, 0.0960415514387678],
      [0.16912215240911926, 1, -0.02438751789596153, 0.11585911263835272],
      [0.32158787379113407, -0.02438751789596153, 1, 0.10603458617838082],
      [0.0960415514387678, 0.11585911263835272, 0.10603458617838082, 1],
    ],
  },
};

const view = (ticker) =>
  lineVolatilityView(
    RISK.positions.find((position) => position.ticker === ticker),
    RISK.account_currency
  );

console.log('\n--- Vues par ligne (payload réel du 2026-09-04) ---');

// Les quatre lignes, telles qu'elles doivent s'afficher. Le second nombre est
// le natif ; `null` veut dire « pas de second nombre », pas « nombre absent ».
check('RIO — empirique en euros puis natif', [shown(view('RIO').account), shown(view('RIO').native)], ['28.55', '29.12']);
check('EOG — empirique en euros puis natif', [shown(view('EOG').account), shown(view('EOG').native)], ['33.42', '32.67']);
check('TMDX — empirique en euros puis natif', [shown(view('TMDX').account), shown(view('TMDX').native)], ['72.90', '71.72']);

// LE cas du chantier. AIXA cote en euros : ses deux vues sont la même valeur au
// bit près, et afficher ce nombre deux fois suggérerait un défaut. Ce test
// échoue si la ligne se met à porter un second chiffre.
check('AIXA — un SEUL chiffre, pas deux', [shown(view('AIXA').account), shown(view('AIXA').native)], ['51.93', null]);
check('AIXA — showNative est faux', view('AIXA').showNative, false);
check('AIXA — aucune devise native à afficher', view('AIXA').nativeCurrency, null);
check(
  'AIXA — le back sert bien deux fois la même valeur (la raison du test ci-dessus)',
  RISK.positions[1].volatility_annualized_pct.native ===
    RISK.positions[1].volatility_annualized_pct.eur,
  true
);

// La devise du second chiffre vient de la ligne, jamais d'une constante.
check(
  'la devise native est lue sur la position',
  ['RIO', 'AIXA', 'EOG', 'TMDX'].map((t) => view(t).nativeCurrency),
  ['USD', null, 'USD', 'USD']
);

// L'échantillon est PAR LIGNE : la conversion écarte les séances sans fixing.
check(
  'échantillon de la vue de compte, par ligne',
  ['RIO', 'AIXA', 'EOG', 'TMDX'].map((t) => view(t).accountSessions),
  [1242, 1274, 1242, 1242]
);

console.log('\n--- Bloc portefeuille ---');

check(
  'la bannière lit portfolio_eur, pas portfolio',
  shown(accountCurrencyBlock(RISK).volatility.annualized_pct),
  '33.09'
);
check(
  'et ce n’est PAS la vue dollar',
  shown(RISK.portfolio.volatility.annualized_pct),
  '32.88'
);

// Le changement de teinte annoncé dans la PR : la paire AIXA|EOG change de
// SIGNE entre les deux blocs. Les deux disent « aucune corrélation », mais la
// heatmap bascule — c'est attendu, pas une régression.
const pair = (block, a, b) =>
  block.correlation[block.tickers.indexOf(a)][block.tickers.indexOf(b)];
check('AIXA|EOG en euros est négative', Number(pair(RISK.portfolio_eur, 'AIXA', 'EOG').toFixed(3)), -0.024);
check('AIXA|EOG en dollars était positive', Number(pair(RISK.portfolio, 'AIXA', 'EOG').toFixed(3)), 0.004);

console.log('\n--- Garde-fous de source ---');

// Les gardes qui suivent regardent du CODE, pas de la prose. Sans ce filtre, le
// commentaire qui explique pourquoi `annualize()` a été supprimée déclencherait
// la garde chargée de vérifier qu'elle ne revient pas — un test qui échoue parce
// qu'on a documenté son propre sujet ne dit plus rien de vrai.
const codeOnly = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const table = codeOnly(SRC('components/portfolio/GarchVolatilityTable.jsx'));
const section = codeOnly(SRC('components/portfolio/RiskSection.jsx'));
const views = codeOnly(SRC('components/portfolio/riskViews.js'));

// Le chantier RETIRE le seul calcul financier du composant. Ces trois gardes
// échouent si un `× √252` revient par une porte ou une autre.
check('annualize() a disparu du composant', /function annualize\s*\(/.test(table), false);
check(
  'aucune racine ni puissance dans les fichiers touchés',
  [table, section, views].some((src) => /Math\.(sqrt|pow)/.test(src)),
  false
);
check(
  'annualization_factor n’est plus appliqué, seulement affiché',
  /annualize\(|\*\s*Math\.sqrt/.test(table),
  false
);

// Le champ qui portait la vue dollar par ligne ne doit plus être lu nulle part.
check(
  'volatility_daily_pct_by_ticker n’est plus consommé',
  /volatility_daily_pct_by_ticker\s*\]?\s*\??\.?\?\?|portfolio\?\.volatility_daily_pct_by_ticker/.test(table),
  false
);

// La forme exacte que le défaut prendrait s'il revenait : relire `portfolio`
// (USD) depuis la racine du payload au lieu de passer par le sélecteur.
check(
  'RiskSection ne déstructure PAS `portfolio` depuis `data`',
  /const\s*\{[^}]*\bportfolio\b[^}]*\}\s*=\s*\n?\s*data/.test(section),
  false
);
check('RiskSection passe par accountCurrencyBlock', section.includes('accountCurrencyBlock(data)'), true);

// La mention GARCH vient du champ servi, plus d'une phrase en dur.
check('la devise du GARCH vient de garch_measured_in', section.includes('baseCurrencyLabel(garch_measured_in)'), true);
check(
  'plus de « dollars » écrit en dur dans la note',
  /mesurées en <strong>dollar/.test(section),
  false
);

// Le second chiffre ne s'affiche que sous condition : c'est la garde qui évite
// le doublon sur AIXA, et elle doit vivre dans le JSX, pas seulement en amont.
check('le natif est rendu sous `showNative`', table.includes('view?.showNative &&'), true);

console.log(
  `\n${checks - failures}/${checks} vérifications passées${failures ? ` — ${failures} ÉCHEC(S)` : ''}`
);
process.exit(failures === 0 ? 0 : 1);
