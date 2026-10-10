/**
 * Vérification du bloc « contribution au risque » — `risk_contribution` de
 * `GET /portfolio/risk`, forme **v7**, et son rendu dans
 * `RiskContributionCard.jsx`.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance
 * de rendu React n'est installée. La logique vit donc dans
 * `src/utils/riskContribution.js`, en fonctions PURES, comme
 * `benchmarkComposition.js` et `sector.js`. Le composant n'est qu'un rendu
 * au-dessus, et ce qu'on y vérifie se grep.
 *
 * ## D'OÙ VIENT LA FIXTURE
 *
 *   scripts/fixtures/risk_contribution_2026_10_10.json
 *
 * **Son entrée `risk` est la réponse de PRODUCTION, aux octets près.** Vérifié
 * le 2026-10-10 contre
 * `GET https://finterminal-back-production.up.railway.app/api/v1/portfolio/risk` :
 * les deux objets sont identiques, champ par champ, sans exception. Les cinq
 * autres entrées sont des blocs `risk_contribution` DÉRIVÉS de celui-là, un
 * par chemin nommé du contrat que la production ne traverse pas aujourd'hui.
 *
 * ## LE SUJET DE L'ÉCRAN, MESURÉ
 *
 * `AIXA` et `AIXA.DE` sont le MÊME sous-jacent, porté par deux lignes de
 * **11,65 %** et **11,64 %** de POIDS. Dans le bloc de la devise de COMPTE —
 * celui qui est affiché — elles portent **15,03 %** et **15,01 %** du risque,
 * soit **30,05 %** pour un seul émetteur : la première contribution du
 * portefeuille, invisible à qui trie par poids.
 *
 * **ATTENTION À LA DEVISE DE MESURE, qui DÉPLACE le chiffre.** Dans le bloc en
 * devise de base (dollar), le même groupe vaut **31,79 %**. Les deux sont
 * servis, l'écran affiche celui du compte et nomme sa devise, et `comparison`
 * sert l'autre pour que l'écart se lise au lieu d'être deviné.
 *
 * **LES DEUX AXES VALENT CHACUN 100 % DU MÊME RISQUE ET NE S'ADDITIONNENT
 * JAMAIS ENTRE EUX.** Un seul est rendu à la fois, par un sélecteur : deux
 * colonnes côte à côte dans un même tableau seraient additionnables du regard,
 * et c'est exactement le faux que ce bloc existe pour empêcher.
 *
 *     node scripts/check-risk-contribution.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { formatScientific, riskContributionView } from '../src/utils/riskContribution.js';
import {
  CONTRIBUTION_MEASURED_ON,
  CONTRIBUTION_METHODS,
  CONTRIBUTION_REASONS,
  contributionMeasuredOnLabel,
  contributionMethodLabel,
  contributionReasonLabel,
} from '../src/components/portfolio/riskContributionLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'risk_contribution_2026_10_10.json'), 'utf-8')
);
const SRC = (name) => readFileSync(join(HERE, '..', 'src', name), 'utf-8');

/** Le code sans ses commentaires — même procédé que `check-benchmark.mjs`. */
function code(name) {
  return SRC(name)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, '$1');
}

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

/** Une somme de parts ne tombe jamais sur une valeur ronde au bit près. */
function checkClose(label, actual, expected, epsilon = 1e-12) {
  checks += 1;
  const ok = typeof actual === 'number' && Math.abs(actual - expected) < epsilon;
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${expected} ± ${epsilon}\n         obtenu  ${actual}`
    }`
  );
}

const R = F.risk;
const RC = R.portfolio_eur.risk_contribution; // LE BLOC AFFICHÉ : devise de COMPTE.
const RC_BASE = R.portfolio.risk_contribution; // Le bloc en devise de base.
const V = riskContributionView(R);

/**
 * Un bloc dérivé, replacé dans un payload complet.
 *
 * Les cinq entrées dérivées de la fixture sont des blocs `risk_contribution`
 * NUS, et `riskContributionView` lit le payload entier (`portfolio_eur`,
 * `lines_sharing_a_quote_ticker`, `account_currency`…). Le bloc est donc remis
 * à sa place, dans le payload RÉEL, et c'est volontaire : un payload
 * reconstruit à la main perdrait les champs que la vue lit autour du bloc.
 */
const withBlock = (block, extra = {}) =>
  riskContributionView({
    ...R,
    portfolio_eur: { ...R.portfolio_eur, risk_contribution: block },
    ...extra,
  });

const axisOf = (view, key) => view.axes.find((a) => a.key === key);
const rowOf = (axis, key) => axis.rows.find((r) => r.key === key);

// =============================================================================
// 1. LA FORME SERVIE — v7, OBJET NU, ET LE BLOC EST DANS LES DEUX DEVISES
// =============================================================================

console.log('\nLa forme servie — v7, objet NU, le bloc dans les DEUX devises');

check('la forme est v7', R.shape_version, 'v7');
check('PAS d’enveloppe `data`', 'data' in R, false);
check(
  'le bloc existe dans les deux blocs de devise',
  ['risk_contribution' in R.portfolio, 'risk_contribution' in R.portfolio_eur],
  [true, true]
);
check('la devise de compte est servie', R.account_currency, 'EUR');
check('la devise de base aussi, et elle DIFFÈRE', R.base_currency, 'USD');
check('la vue les nomme toutes les deux', [V.currency, V.baseCurrency], ['EUR', 'USD']);

// LE BLOC AFFICHÉ EST CELUI DU COMPTE, comme tout `RiskSection` depuis la
// forme v5. Lire le bloc de base afficherait la volatilité d'un investisseur en
// dollars sur une page libellée en euros.
console.log('\nLe bloc LU est celui de la devise de COMPTE');

check('la vue est en état `content`', V.state, 'content');
check(
  'la part du symbole partagé lue est celle du bloc de COMPTE',
  rowOf(axisOf(V, 'quote'), 'AIXA.DE').share,
  RC.by_quote_ticker['AIXA.DE'].percent_of_total
);
check('et elle vaut 30,05 % — jamais 31,79 %', rowOf(axisOf(V, 'quote'), 'AIXA.DE').shareText, '+30,05 %');
checkClose(
  'le bloc de BASE sert bien 31,79 % pour le même groupe',
  RC_BASE.by_quote_ticker['AIXA.DE'].percent_of_total,
  31.791093037296307,
  1e-9
);
check(
  'et ce n’est PAS la même valeur : la devise de mesure DÉPLACE le chiffre',
  RC.by_quote_ticker['AIXA.DE'].percent_of_total ===
    RC_BASE.by_quote_ticker['AIXA.DE'].percent_of_total,
  false
);
check(
  '`comparison` sert donc la part de l’AUTRE bloc, à côté, sans calculer d’écart',
  V.comparison.map((c) => [c.quote, c.accountShareText, c.baseShareText]),
  [['AIXA.DE', '+30,05 %', '+31,79 %']]
);

// =============================================================================
// 2. LES DEUX AXES — CHACUN 100 %, JAMAIS ADDITIONNÉS ENTRE EUX
// =============================================================================

console.log('\nDEUX axes, chacun 100 % du MÊME risque');

check('la vue sert exactement deux axes', V.axes.map((a) => a.key), ['line', 'quote']);
check('et chacun porte son propre intitulé', V.axes.map((a) => a.label), [
  'Par ligne',
  'Par symbole de cotation',
]);
check('l’axe par ligne porte les 6 lignes', axisOf(V, 'line').rows.length, 6);
check('l’axe par symbole en porte 5 — une de moins, le doublon fusionné', axisOf(V, 'quote').rows.length, 5);

checkClose(
  'les parts de l’axe par ligne somment à 100',
  Object.values(RC.by_ticker).reduce((a, b) => a + b.percent_of_total, 0),
  100,
  1e-9
);
checkClose(
  'celles de l’axe par symbole aussi — le MÊME 100 %',
  Object.values(RC.by_quote_ticker).reduce((a, b) => a + b.percent_of_total, 0),
  100,
  1e-9
);
check(
  'la fusion ne déplace AUCUN chiffre sur les lignes non partagées',
  ['RIO', 'EOG', 'TMDX', 'TTAN'].filter(
    (t) => RC.by_ticker[t].percent_of_total !== RC.by_quote_ticker[t].percent_of_total
  ),
  []
);
checkClose(
  'et la part du groupe est bien la somme de ses deux membres',
  RC.by_ticker.AIXA.percent_of_total + RC.by_ticker['AIXA.DE'].percent_of_total,
  RC.by_quote_ticker['AIXA.DE'].percent_of_total,
  1e-9
);

// LES DEUX AXES SONT EXCLUSIFS À L'ÉCRAN, et c'est la décision de forme de ce
// bloc. Un seul tableau est monté à la fois, choisi par un sélecteur.
const JSX = code('components/portfolio/RiskContributionCard.jsx');
console.log('\nUn seul axe est RENDU à la fois — jamais deux colonnes côte à côte');

check('un sélecteur d’axe existe', /useState/.test(JSX), true);
check(
  'et l’axe actif est choisi, pas les deux rendus',
  /axes\.find|axes\[|activeAxis|selectedAxis/.test(JSX),
  true
);
check(
  'aucune ligne de TOTAL n’est écrite dans le tableau — un « 100 % » en pied serait l’addition qu’on refuse',
  /<tfoot|Total<\/|totalRow/i.test(JSX),
  false
);

// =============================================================================
// 3. LE SUJET : LE SYMBOLE PARTAGÉ, ET LA CONCENTRATION QUE LE POIDS CACHE
// =============================================================================

console.log('\nLe symbole PARTAGÉ — le poids cache ce que la part montre');

check(
  'le back sert le dictionnaire au PREMIER niveau du payload',
  R.lines_sharing_a_quote_ticker,
  { 'AIXA.DE': ['AIXA', 'AIXA.DE'] }
);
check('un seul groupe existe aujourd’hui', V.sharedGroups.length, 1);
check('il porte deux lignes', V.sharedGroups[0].tickers, ['AIXA', 'AIXA.DE']);
check('et son intitulé les juxtapose', V.sharedGroups[0].tickersText, 'AIXA + AIXA.DE');
check('la part du groupe est servie, jamais additionnée ici', V.sharedGroups[0].groupShareText, '+30,05 %');
check('son poids aussi', V.sharedGroups[0].groupWeightText, '23,29 %');
check(
  'et chaque membre porte SA part et SON poids',
  V.sharedGroups[0].members.map((m) => [m.ticker, m.shareText, m.weightText]),
  [
    ['AIXA', '+15,03 %', '11,65 %'],
    ['AIXA.DE', '+15,01 %', '11,64 %'],
  ]
);

// LE FAIT QUE L'ÉCRAN EXISTE POUR MONTRER : deux poids de ~11,6 % portent
// 30,05 % du risque. Le POIDS et la PART ne se suivent pas.
checkClose('le poids du groupe vaut 23,29 %', RC.by_quote_ticker['AIXA.DE'].weight * 100, 23.291019530178292, 1e-9);
checkClose('sa part de risque vaut 30,05 %', RC.by_quote_ticker['AIXA.DE'].percent_of_total, 30.045712969913964, 1e-9);
check(
  'la part dépasse le poids — c’est la concentration que le tri par poids ne montre pas',
  RC.by_quote_ticker['AIXA.DE'].percent_of_total > RC.by_quote_ticker['AIXA.DE'].weight * 100,
  true
);
// ⚠ MESURÉ, ET CONTRAIRE AU BRIEF DE CE LOT : dans le bloc AFFICHÉ (devise de
// compte), le groupe partagé n'est **PAS** la première contribution du
// portefeuille. Il est le **TROISIÈME**.
//
//   bloc de BASE (dollar)        AIXA.DE 31,79 · TMDX 30,76 · TTAN 29,64 · RIO 4,72 · EOG 3,09
//   bloc de COMPTE (euro, LU)    TMDX 31,03 · TTAN 30,58 · AIXA.DE 30,05 · RIO 4,23 · EOG 4,12
//
// Le RANG change avec la devise de mesure, et pas seulement la valeur. Le fait
// que l'écran existe pour montrer tient quand même, et il tient sur les deux
// blocs : **23,29 % du poids portent 30,05 % du risque**, et ces 23,29 % sont
// invisibles à qui trie par poids puisqu'ils arrivent en deux lignes de
// ~11,6 %. Mais l'écran ne doit jamais écrire « la première contribution » :
// ce serait vrai en dollar et faux en euro, sur le même payload.
check(
  'sur le bloc de BASE, le groupe est la PREMIÈRE contribution',
  Object.entries(RC_BASE.by_quote_ticker).sort(
    (a, b) => b[1].percent_of_total - a[1].percent_of_total
  )[0][0],
  'AIXA.DE'
);
check(
  'mais sur le bloc AFFICHÉ il est le TROISIÈME — le rang change avec la devise',
  Object.entries(RC.by_quote_ticker)
    .sort((a, b) => b[1].percent_of_total - a[1].percent_of_total)
    .map(([k]) => k),
  ['TMDX', 'TTAN', 'AIXA.DE', 'RIO', 'EOG']
);
check(
  'donc l’écran n’écrit NULLE PART « première contribution »',
  /première contribution|plus grosse contribution|contribution la plus/i.test(JSX),
  false
);
check(
  'et aucune des deux lignes du groupe n’est première sur l’axe par ligne',
  Object.entries(RC.by_ticker).sort((a, b) => b[1].percent_of_total - a[1].percent_of_total)[0][0],
  'TMDX'
);

// LES DEUX LIGNES D'UN MÊME SYMBOLE SONT CONTIGUËS sur l'axe par ligne, qui
// est celui où la concentration se cache. La contiguïté se fait sans lire
// l'autre axe : chaque ligne reçoit la plus grande part de SON groupe comme
// clé de tri.
console.log('\nLes lignes d’un même symbole sont CONTIGUËS sur l’axe par ligne');

const lineKeys = axisOf(V, 'line').rows.map((r) => r.key);
check(
  'les deux membres du groupe se suivent',
  Math.abs(lineKeys.indexOf('AIXA') - lineKeys.indexOf('AIXA.DE')),
  1
);
check('et l’ordre des parts est décroissant par groupe', lineKeys, [
  'TMDX',
  'TTAN',
  'AIXA',
  'AIXA.DE',
  'RIO',
  'EOG',
]);
check(
  'les lignes groupées sont marquées comme telles, les autres non',
  axisOf(V, 'line').rows.map((r) => [r.key, r.grouped]),
  [
    ['TMDX', false],
    ['TTAN', false],
    ['AIXA', true],
    ['AIXA.DE', true],
    ['RIO', false],
    ['EOG', false],
  ]
);
check(
  'et leur symbole de groupe est lu sur le dictionnaire du payload',
  [rowOf(axisOf(V, 'line'), 'AIXA').quote, rowOf(axisOf(V, 'line'), 'RIO').quote],
  ['AIXA.DE', null]
);

// UN PORTEFEUILLE SANS DOUBLON : le bandeau n'existe pas. Un bandeau permanent
// qui dit « aucun » finirait par ne plus être lu.
console.log('\nAucun doublon : le bandeau n’existe simplement pas');

const sansDoublon = withBlock(F.contribution_no_shared_quote, {
  lines_sharing_a_quote_ticker: {},
});
check('aucun groupe', sansDoublon.sharedGroups, []);
check('aucune comparaison inter-devises non plus', sansDoublon.comparison, []);
check(
  'et le lien rang/doublon n’est PAS affirmé sans doublon servi',
  sansDoublon.conditioning.explainedBySharedQuote,
  false
);

// =============================================================================
// 4. LA RECOMPOSITION EST UN CHAMP, PAS UNE PROMESSE
// =============================================================================

console.log('\nLa recomposition — un CHAMP servi, jamais une promesse');

check('la somme recompose dans la tolérance SERVIE', RC.recomposition.within_tolerance, true);
check('et la vue le lit', V.recomposition.withinTolerance, true);
check('la tolérance est RELATIVE et servie', RC.recomposition.tolerance_relative, 1e-12);
check(
  'aucune tolérance n’est écrite dans le front',
  /1e-12|0\.000000000001/.test(code('utils/riskContribution.js')),
  false
);
check('la somme des parts vaut 100,0', RC.recomposition.sum_percent_of_total, 100);
check('et son écart vaut un ZÉRO EXACT', RC.recomposition.sum_percent_of_total_gap, 0);

// UN ZÉRO EXACT SORT « 0 », PAS « 0E0 » : une puissance de dix sur un zéro
// n'apprend rien. Et un écart de 4,44e-16 ne sort PAS « -0,00 », qui se lirait
// comme un zéro arrondi là où l'écart est justement ce qui prouve la fermeture.
console.log('\nLa notation scientifique — un zéro EXACT n’est pas un zéro arrondi');

check('un zéro exact s’écrit « 0 »', formatScientific(0), '0');
check('et jamais « 0E0 »', formatScientific(0).includes('E'), false);
// L'ÉCART DU BLOC AFFICHÉ EST POSITIF (+4,44e-16), celui du bloc de base est
// NÉGATIF (−4,44e-16) : même magnitude, signe opposé. Un troisième endroit où
// la devise de mesure déplace le chiffre, et la raison pour laquelle l'écart
// est servi comme un CHAMP plutôt que promis.
check('4,44e-16 garde son ordre de grandeur', V.recomposition.gapText, '4,44E-16');
check('et ne s’écrit JAMAIS « 0,00 »', V.recomposition.gapText === '0,00', false);
check('l’écart relatif aussi', V.recomposition.gapRelativeText, '2,52E-16');
check(
  'le bloc de base porte le MÊME écart au signe près',
  Math.abs(RC.recomposition.gap_daily_pct) === Math.abs(RC_BASE.recomposition.gap_daily_pct),
  true
);
check(
  'mais de signe OPPOSÉ',
  RC.recomposition.gap_daily_pct > 0 && RC_BASE.recomposition.gap_daily_pct < 0,
  true
);
check('la tolérance servie s’écrit de même', V.recomposition.toleranceText, '1E-12');
check('une absence reste un tiret', formatScientific(null), '—');
check('et la virgule décimale reste française', formatScientific(-4.44e-16).includes(','), true);

// =============================================================================
// 5. LA BARRE NE SE DESSINE QUE SOUS TROIS CONDITIONS SERVIES
// =============================================================================

console.log('\nTrois conditions SERVIES, et la barre n’existe que sous les trois');

for (const axis of V.axes) {
  check(`l’axe « ${axis.label} » recompose`, axis.closes, true);
  check(`  aucune absence`, axis.anyMissing, false);
  check(`  aucune part négative`, axis.anyNegative, false);
  check(`  donc la barre est dessinée`, axis.barDrawable, true);
  check(`  et aucune phrase de refus n’est servie`, axis.barRefusalReason, null);
}

// CONDITION 1 — la recomposition ne ferme pas.
const neFermePas = withBlock({
  ...RC,
  recomposition: { ...RC.recomposition, within_tolerance: false },
});
check('recomposition ouverte : aucune barre', axisOf(neFermePas, 'line').barDrawable, false);
check('et la raison est nommée', typeof axisOf(neFermePas, 'line').barRefusalReason, 'string');
check(
  'la raison parle bien de la tolérance SERVIE',
  /tolérance servie/.test(axisOf(neFermePas, 'line').barRefusalReason),
  true
);

// CONDITION 2 — une ligne manque. `flexGrow` remplit TOUJOURS son conteneur,
// donc une ligne absente ferait gonfler les autres jusqu'à 100 % d'un total
// amputé : la barre mentirait sans qu'aucun chiffre ne soit faux.
const ligneAbsente = withBlock(F.contribution_line_absent);
check('une ligne absente : aucune barre', axisOf(ligneAbsente, 'line').barDrawable, false);
check('l’absence est détectée', axisOf(ligneAbsente, 'line').anyMissing, true);
check(
  'et la raison dit que les parts ne couvrent pas tout',
  /n’est pas décomposée/.test(axisOf(ligneAbsente, 'line').barRefusalReason),
  true
);
// DEUX lignes absentes, et pour DEUX raisons DIFFÉRENTES — c'est ce qui rend
// cette entrée utile : `not_measurable` dit que la ligne est dans la matrice
// mais que sa contribution n'est pas finie, `absent_from_covariance` qu'elle
// n'y est pas du tout. Les deux se corrigent à deux endroits différents.
check(
  'les lignes absentes portent SA raison, jamais un 0',
  axisOf(ligneAbsente, 'line')
    .rows.filter((r) => r.missing)
    .map((r) => [r.key, r.shareText, r.reasonKey])
    .sort(),
  [
    ['AIXA', '—', 'not_measurable'],
    ['TTAN', '—', 'absent_from_covariance'],
  ].sort()
);
check(
  'les deux raisons sont traduites, et DIFFÉREMMENT',
  new Set(
    axisOf(ligneAbsente, 'line')
      .rows.filter((r) => r.missing)
      .map((r) => r.reason)
  ).size,
  2
);
// ET LA TROISIÈME RAISON APPARAÎT SUR L'AUTRE AXE : le groupe du symbole
// partagé devient `incomplete_group` — « la ligne que tu lis va peut-être très
// bien, c'est sa VOISINE qui manque ».
check(
  'l’axe par symbole porte la troisième raison, sur le GROUPE',
  rowOf(axisOf(ligneAbsente, 'quote'), 'AIXA.DE').reasonKey,
  'incomplete_group'
);
check(
  'et sa phrase parle bien de la ligne VOISINE',
  /une des lignes de ce symbole manque/.test(
    rowOf(axisOf(ligneAbsente, 'quote'), 'AIXA.DE').reason
  ),
  true
);

// CONDITION 3 — une part NÉGATIVE. Une décomposition d'Euler n'est PAS bornée
// par zéro, et un `flexGrow` négatif est IGNORÉ par le navigateur, donc
// SILENCIEUX : la barre serait muette sans aucune erreur.
const partNegative = withBlock(F.contribution_negative_share_patched);
check('une part négative : aucune barre', axisOf(partNegative, 'line').barDrawable, false);
check('la négativité est détectée', axisOf(partNegative, 'line').anyNegative, true);
check(
  'et la raison dit qu’une contribution peut COUVRIR le risque',
  /négative/.test(axisOf(partNegative, 'line').barRefusalReason),
  true
);
check(
  'la part négative garde son SIGNE à l’écran',
  axisOf(partNegative, 'line').rows.some((r) => r.shareText.startsWith('-')),
  true
);

// PAS DE PLAFOND, PAS DE PLANCHER, PAS DE LARGEUR EN POURCENTAGE — garde de
// front #67 appliquée à une grandeur qu'on a VÉRIFIÉE bornée au lieu de la
// supposer.
console.log('\nAucun plafonnement, et la largeur vient d’un `flexGrow` sur la part SERVIE');

const LOGIC = code('utils/riskContribution.js');
check('aucun `Math.min` ni `clamp`', /Math\.min|clamp\(/.test(LOGIC + JSX), false);
check('aucun `Math.max`', /Math\.max/.test(LOGIC + JSX), false);
check('aucune largeur en pourcentage', /width:\s*`|style=\{\{\s*width/.test(JSX), false);
check('la largeur vient d’un `flexGrow`', /flexGrow:\s*row\.share/.test(JSX), true);
check('sur la part SERVIE, jamais recalculée', /row\.share/.test(JSX), true);
check(
  'aucune somme ni division dans la logique — elle trie, nomme et formate',
  /\breduce\(|\/\s*(?:total|sum)\b/.test(LOGIC),
  false
);
check(
  'les seules opérations arithmétiques sont des comparaisons et le ×100 des POIDS',
  /weight \* 100/.test(LOGIC),
  true
);
check(
  'et aucune multiplication sur une PART : elle est déjà en pourcentage',
  /percent_of_total\s*[*/]/.test(LOGIC + JSX),
  false
);

// =============================================================================
// 6. LE CONDITIONNEMENT PORTE LE RANG, ET L'ÉCRAN DIT CE QU'IL MESURE
// =============================================================================

console.log('\nLe conditionnement — un RANG, et ce qu’il mesure');

check('la matrice est SINGULIÈRE : rang 5 sur 6 lignes', [RC.conditioning.rank, RC.conditioning.lines], [5, 6]);
check('et le back le déclare', RC.conditioning.full_rank, false);
check('la vue lit le rang servi', [V.conditioning.rankText, V.conditioning.linesText], ['5', '6']);
check('et le tri-état `full_rank` avec `??`', V.conditioning.fullRank, false);

// LA PLUS PETITE VALEUR PROPRE EST SERVIE TELLE QUELLE, NÉGATIVE COMPRISE :
// une covariance empirique de rang incomplet n'est pas semi-définie positive
// en flottant, et borner ce signe à zéro masquerait la dégénérescence mesurée.
// ⚠ MESURÉ : LA VALEUR PROPRE NÉGATIVE EST DANS LE BLOC DE **BASE**, PAS DANS
// CELUI QUI EST AFFICHÉ.
//
//   bloc de BASE (dollar)      smallest_eigenvalue = −5,38e-20   (NÉGATIVE)
//   bloc de COMPTE (euro, LU)  smallest_eigenvalue = +1,73e-19   (POSITIVE)
//
// L'en-tête de `riskContribution.js` cite « −5,38e-20 mesuré » : le chiffre
// est réel et servi, mais il est dans le bloc que l'écran NE lit PAS. La règle
// qu'il justifie reste entièrement valable — il ne faut borner aucun signe,
// puisque le même payload sert les deux signes selon le bloc — et c'est
// exactement ce que ces deux assertions épinglent, pour les deux blocs.
check(
  'dans le bloc AFFICHÉ, la plus petite valeur propre est POSITIVE',
  RC.conditioning.smallest_eigenvalue > 0,
  true
);
check('et elle est affichée telle quelle', V.conditioning.smallestText, '1,73E-19');
check(
  'dans le bloc de BASE, elle est NÉGATIVE — le même payload sert les deux signes',
  RC_BASE.conditioning.smallest_eigenvalue < 0,
  true
);
check(
  'et c’est bien la valeur citée par l’en-tête du module',
  RC_BASE.conditioning.smallest_eigenvalue,
  -5.383555217538591e-20
);
check('aucun bornage du signe dans la logique', /Math\.abs\(.*eigen/i.test(LOGIC), false);
check('aucun `> 0` posé sur une valeur propre non plus', /eigen\w*\s*[<>]/i.test(LOGIC), false);
check('la plus grande est affichée aussi', V.conditioning.largestText, '3,13E-3');
check(
  'le rang, lui, est le MÊME dans les deux blocs — la dégénérescence est structurelle',
  [RC.conditioning.rank, RC_BASE.conditioning.rank],
  [5, 5]
);

// `lines` EST LE NOMBRE DE LIGNES ENTRÉES DANS LA MATRICE, pas le nombre de
// lignes du portefeuille. Ici les deux coïncident ; ils peuvent diverger.
check(
  'les 6 lignes de la matrice sont bien les 6 lignes de l’axe aujourd’hui',
  RC.conditioning.lines === axisOf(V, 'line').rows.length,
  true
);

// LE LIEN RANG INCOMPLET / SYMBOLE PARTAGÉ n'est affirmé que quand les DEUX
// faits sont servis ensemble : un rang incomplet peut avoir d'autres causes.
check(
  'le lien est affirmé ici, car les deux faits sont servis',
  V.conditioning.explainedBySharedQuote,
  true
);
const rangPleinAvecDoublon = withBlock({
  ...RC,
  conditioning: { ...RC.conditioning, rank: 6, full_rank: true },
});
check(
  'un rang PLEIN avec doublon n’affirme rien',
  rangPleinAvecDoublon.conditioning.explainedBySharedQuote,
  false
);

// LE RANG N'EST PAS LISIBLE : une exception, jamais. Mesuré par le back :
// `np.linalg.inv` lève sur une machine et pas sur l'autre face à la MÊME
// dégénérescence — c'est pour cela que le RANG est servi, et pas une inverse.
const sansRang = withBlock(F.contribution_conditioning_unavailable);
check('un rang illisible est une absence NOMMÉE', sansRang.conditioning.missing, true);
check('avec sa phrase', typeof sansRang.conditioning.reason, 'string');
check('et un tiret, jamais un 0', sansRang.conditioning.rankText, '—');
check(
  'la phrase parle de décomposition en valeurs singulières',
  /singulières/.test(sansRang.conditioning.reason),
  true
);

// =============================================================================
// 7. UN `0.0` SERVI EST UNE MESURE — ET `null` N'EST JAMAIS `0`
// =============================================================================

console.log('\nUn `0.0` servi est une MESURE, une absence porte sa RAISON');

check('aucune ligne n’est dégradée en production', RC.degraded_reason, null);
check(
  'et aucune des six non plus',
  Object.values(RC.by_ticker).filter((e) => e.degraded_reason !== null),
  []
);

// UNE CONTRIBUTION DE 0,0 : le back le dit dans sa note, et l'écran l'affiche
// comme un chiffre.
const partZero = withBlock({
  ...RC,
  by_ticker: { ...RC.by_ticker, EOG: { ...RC.by_ticker.EOG, percent_of_total: 0 } },
});
const rowZero = rowOf(axisOf(partZero, 'line'), 'EOG');
check('une part de 0,0 s’affiche « 0,00 % »', rowZero.shareText, '0,00 %');
check('et n’est PAS marquée absente', rowZero.missing, false);
check('sa valeur reste 0, jamais null', rowZero.share, 0);
check(
  'la note du back dit bien qu’un 0,0 est une mesure',
  /0,0 est une MESURE/.test(RC.note),
  true
);

// UNE ABSENCE, EN FACE : `null` + raison.
const partNull = withBlock({
  ...RC,
  by_ticker: {
    ...RC.by_ticker,
    EOG: { ...RC.by_ticker.EOG, percent_of_total: null, degraded_reason: 'not_measurable' },
  },
});
const rowNull = rowOf(axisOf(partNull, 'line'), 'EOG');
check('une absence s’affiche « — »', rowNull.shareText, '—');
check('elle est marquée absente', rowNull.missing, true);
check('sa valeur est null, jamais 0', rowNull.share, null);
check('et sa raison est traduite', typeof rowNull.reason, 'string');
check('aucun `?? 0` dans la logique', /\?\?\s*0[^.\d]/.test(LOGIC), false);
check('aucun `|| 0`', /\|\|\s*0[^.\d]/.test(LOGIC + JSX), false);

// LE BLOC ENTIER DÉGRADÉ : un état, pas une panne.
const degrade = withBlock(F.contribution_degraded);
check('un bloc dégradé passe en état `degraded`', degrade.state, 'degraded');
check('sa raison est servie', typeof degrade.reasonKey, 'string');
check('et traduite', typeof degrade.reason, 'string');

// AUCUN BLOC SERVI : la vue rend `null`, et la carte ne dessine rien. Une forme
// antérieure à v7 ne porte pas `risk_contribution`.
console.log('\nUne forme antérieure à v7 ne rend simplement rien');

check(
  'aucun bloc servi donne `null`',
  riskContributionView({ ...R, portfolio_eur: { ...R.portfolio_eur, risk_contribution: null } }),
  null
);
check('un payload nul aussi', riskContributionView(null), null);
check('un payload sans `portfolio_eur` aussi', riskContributionView({}), null);
check('et la carte sort tôt sur une vue nulle', /if \(!view\) return null;/.test(JSX), true);

// =============================================================================
// 8. LES LIBELLÉS — TABLE-DRIVEN, ET UNE CLÉ INCONNUE NE FUITE PAS
// =============================================================================

console.log('\nLes libellés — une clé inconnue ne fuite JAMAIS');

check('la méthode est traduite', V.method, 'décomposition d’Euler');
check('et c’est bien la méthode servie', RC.method, 'euler');
check('le support de mesure aussi', V.measuredOn, 'covariance empirique du bloc');
check('et il est servi', RC.measured_on, 'empirical_covariance');

check('une méthode inconnue ne rend rien', contributionMethodLabel('risk_parity'), null);
check('un support inconnu non plus', contributionMeasuredOnLabel('garch_covariance'), null);
check('une raison inconnue non plus', contributionReasonLabel('some_future_reason'), null);
check('`null` ne rend rien', contributionReasonLabel(null), null);

// LE VOCABULAIRE DES REFUS EST DISJOINT, et le garder disjoint est le travail
// du fichier de libellés : les trois premiers se corrigent à trois endroits
// différents.
check(
  'les trois refus propres à la décomposition existent',
  ['absent_from_covariance', 'not_measurable', 'incomplete_group'].filter(
    (k) => !(k in CONTRIBUTION_REASONS)
  ),
  []
);
check(
  'et leurs phrases sont toutes différentes',
  new Set(
    ['absent_from_covariance', 'not_measurable', 'incomplete_group'].map(
      (k) => CONTRIBUTION_REASONS[k]
    )
  ).size,
  3
);
check(
  'aucune phrase ne se réduit à « indisponible »',
  Object.values(CONTRIBUTION_REASONS).filter((v) => /^indisponible\.?$/i.test(v.trim())),
  []
);
check('une seule méthode est servie aujourd’hui', Object.keys(CONTRIBUTION_METHODS), ['euler']);
check('un seul support aussi', Object.keys(CONTRIBUTION_MEASURED_ON), ['empirical_covariance']);

// =============================================================================
// 9. LA NOTE DU BACK EST RENDUE VERBATIM — ET ELLE PORTE DES CHIFFRES PÉRIMÉS
// =============================================================================

console.log('\nLa note du back est rendue VERBATIM — et ses chiffres sont à surveiller');

check('la note est servie', typeof RC.note, 'string');
check('et rendue telle quelle, jamais reformulée', V.note, RC.note);
check('la carte la rend', /view\.note|\{note\}/.test(JSX), true);
check(
  'elle déclare elle-même les DEUX AXES et leur non-additivité',
  /JAMAIS ADDITIONNÉS ENTRE EUX/.test(RC.note),
  true
);

// ⚠ MESURÉ, ET C'EST UNE CONTRADICTION DANS LE PAYLOAD LUI-MÊME.
//
// La note du back écrit : « mesuré en production le 2026-10-10, deux lignes
// pesant 11,95 % et 11,93 % portent ensemble 32,89 % du risque de ce bloc ».
// Les chiffres SERVIS dans le même payload, le même jour, sont :
//
//   poids   11,65 % et 11,64 %   (et non 11,95 % / 11,93 %)
//   part    31,79 % en base, 30,05 % en devise de compte   (et non 32,89 %)
//
// Aucune des deux devises ne donne 32,89 %. La phrase est donc un RELEVÉ
// ANTÉRIEUR figé dans la note — la quatrième phrase en dur de ce chantier à
// être devenue fausse (cf. `CLAUDE.md`, « the false hardcoded sentence »), et
// la première qui soit en dur CÔTÉ BACK.
//
// Le front ne la corrige pas : une note servie est rendue verbatim, c'est la
// règle du dépôt, et la réécrire ferait diverger deux descriptions du même
// compromis. Mais ces assertions la MESURENT, et elles échoueront le jour où
// le back la rafraîchira — ce qui est exactement le signal qu'on veut.
console.log('\n  ⚠ les chiffres EN DUR de la note ne sont PAS ceux du payload');

check(
  'la note annonce bien « 32,89 % »',
  RC.note.includes('32,89 %'),
  true
);
check(
  'or AUCUN des deux blocs de devise ne sert cette part pour le groupe',
  [
    RC.by_quote_ticker['AIXA.DE'].percent_of_total,
    RC_BASE.by_quote_ticker['AIXA.DE'].percent_of_total,
  ].filter((v) => Math.abs(v - 32.89) < 0.01),
  []
);
check('la note annonce « 11,95 % » de poids', RC.note.includes('11,95 %'), true);
check(
  'or le poids servi est 11,65 %',
  Math.abs(RC.by_ticker.AIXA.weight * 100 - 11.653426296074611) < 1e-9,
  true
);
check(
  'et aucune ligne ne pèse 11,95 %',
  Object.values(RC.by_ticker).filter((e) => Math.abs(e.weight * 100 - 11.95) < 0.01),
  []
);
check(
  'le front, lui, n’écrit AUCUN de ces chiffres : il lit la note servie',
  /32,89|11,95|11,93/.test(JSX + LOGIC),
  false
);

// =============================================================================
// 10. ZÉRO VERDICT — UNE CONTRIBUTION ÉLEVÉE N'EST NI BONNE NI MAUVAISE
// =============================================================================

console.log('\nZÉRO verdict — 26 mots interdits, par FRONTIÈRE DE MOT');

// Une contribution au risque élevée n'est ni bonne ni mauvaise, et ce n'est
// PAS une « surexposition » : le mot suppose une cible d'allocation que ce
// bloc ne connaît pas. Par frontière de mot : « cher » matcherait
// « affi-cher-ait ».
const FORBIDDEN = [
  'surexposé',
  'surexposition',
  'sous-exposé',
  'sous-exposition',
  'surpondéré',
  'sous-pondéré',
  'overweight',
  'underweight',
  'trop concentré',
  'concentration excessive',
  'à renforcer',
  'à alléger',
  'à réduire',
  'diversifier',
  'verdict',
  'severity',
  'recommand',
  'conseill',
  'acheter',
  'vendre',
  'devrait',
  'idéal',
  'alerte',
  'dangereux',
  'risqué',
  'prudent',
];

const FILES = [
  'utils/riskContribution.js',
  'components/portfolio/riskContributionLabels.js',
  'components/portfolio/RiskContributionCard.jsx',
];
const SOURCES = FILES.map((name) => [name, code(name)]);

check(
  'aucun littéral de ces trois fichiers ne contient de séquence de commentaire',
  FILES.filter((name) => /(['"`])[^'"`\n]*\/\/[^'"`\n]*\1/.test(SRC(name))),
  []
);

for (const word of FORBIDDEN) {
  const pattern = new RegExp(`(^|[^\\p{L}])${word}`, 'iu');
  const hits = SOURCES.filter(([, body]) => pattern.test(body)).map(([n]) => n);
  check(`« ${word} » n’apparaît nulle part`, hits, []);
}

check(
  'les libellés n’en portent aucun',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      [
        ...Object.values(CONTRIBUTION_REASONS),
        ...Object.values(CONTRIBUTION_METHODS),
        ...Object.values(CONTRIBUTION_MEASURED_ON),
      ].join(' ')
    )
  ),
  []
);
check(
  'et le payload du back non plus',
  FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(JSON.stringify(F))),
  []
);

// CONTRÔLE DU CONTRÔLE — un `é` mal encodé ferait passer tous les mots
// accentués en silence. Trois scripts de ce dépôt ont compté 0 pour cette
// raison. Deux témoins, un positif et un négatif.
console.log('\nContrôle du contrôle — les mots ACCENTUÉS sont bien cherchés');

check(
  'un témoin accentué POSITIF est attrapé',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test('Ce portefeuille est surexposé et trop risqué.')
  ).sort(),
  ['risqué', 'surexposé'],
);
check(
  'un témoin sans mot interdit ne déclenche rien',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      'Deux lignes portent 30,05 % du risque mesuré de ce bloc.'
    )
  ),
  []
);
check(
  'la liste contient bien des mots accentués',
  FORBIDDEN.filter((w) => /[àâéèêëîïôöùûüç]/.test(w)).length > 0,
  true
);
check(
  'et le grep les voit DANS une chaîne accentuée — témoin inversé',
  new RegExp('(^|[^\\p{L}])surexposé', 'iu').test('le portefeuille est surexposé'),
  true
);

// AUCUNE CLÉ DE VUE NE PORTE UN VOCABULAIRE DE JUGEMENT.
const clesVue = [
  ...Object.keys(V),
  ...Object.keys(V.axes[0]),
  ...Object.keys(V.axes[0].rows[0]),
  ...Object.keys(V.recomposition),
  ...Object.keys(V.conditioning),
];
check(
  'aucune clé de vue ne porte un vocabulaire de jugement',
  clesVue.filter((k) =>
    /verdict|severity|alert|rating|danger|score|grade|threshold|seuil/i.test(k)
  ),
  []
);
// `grade` est EXCLU de ce grep, et c'est mesuré : il matche « deGRADEd », le
// nom que le back donne à ses absences nommées (`degraded_reason`). Une
// absence qui porte sa raison est l'opposé d'un jugement, et l'interdire
// obligerait à renommer un champ du contrat.
check(
  'et le back n’en sert aucune',
  [...Object.keys(RC), ...Object.keys(RC.by_ticker.RIO), ...Object.keys(RC.conditioning)].filter(
    (k) => /verdict|severity|alert|rating|score/i.test(k)
  ),
  []
);
check(
  'les seules clés qui matchent « grade » sont les `degraded_reason` servis',
  [...Object.keys(RC), ...Object.keys(RC.by_ticker.RIO), ...Object.keys(RC.conditioning)].filter(
    (k) => /grade/i.test(k)
  ),
  ['degraded_reason', 'degraded_reason', 'degraded_reason']
);

// AUCUNE TEINTE SÉMANTIQUE, AUCUNE FLÈCHE, AUCUN HEX. Un vert sur une petite
// contribution et un rouge sur une grande seraient un jugement de gestion.
console.log('\nAucune teinte sémantique, aucune flèche, aucun hex');

check('aucune teinte positive', /semantic-positive/.test(JSX), false);
check('aucune teinte négative', /semantic-negative/.test(JSX), false);
check('aucune teinte d’avertissement', /semantic-warning/.test(JSX), false);
check('aucun hex en dur', /#[0-9A-Fa-f]{3,8}\b/.test(JSX), false);
check(
  'ni rgb/rgba/hsl, ni aucun nom de couleur CSS',
  /\brgba?\(|\bhsla?\(|:\s*['"](?:red|green|blue|orange|grey|gray|white|black)['"]/i.test(JSX),
  false
);
check('aucune flèche directionnelle', /ArrowUp|ArrowDown|TrendingUp|TrendingDown/.test(JSX), false);
check('aucun `TrendBadge`', /TrendBadge/.test(JSX), false);
check(
  'les teintes viennent des tokens Tailwind',
  /bg-semantic-(info|premium)|bg-text-/.test(JSX),
  true
);

// =============================================================================
// 11. LES RÈGLES DE FORME DU DÉPÔT
// =============================================================================

console.log('\nLes règles de forme du dépôt');

check('aucun `toFixed` dans la logique', /toFixed/.test(LOGIC), false);
check('ni dans l’écran', /toFixed/.test(JSX), false);
check('aucun `catch` silencieux', /catch\s*\(\s*\)\s*\{\s*\}/.test(LOGIC + JSX), false);
check(
  'aucune donnée de repli inventée',
  /mock|fakeData|placeholderValue|DEFAULT_WEIGHT/i.test(LOGIC + JSX),
  false
);
check('le format vient de `format.js`', /from '\.\/format\.js'/.test(LOGIC), true);
check(
  'et le JSX ne reformate rien — il lit des `*Text` déjà formatés',
  /formatPercent|Intl\.NumberFormat/.test(JSX),
  false
);
check(
  'aucune égalité exacte à 100 sur une somme de parts',
  /(sum|total)\w*\s*===?\s*100\b/.test(LOGIC),
  false
);
check(
  'la carte est montée sous la bannière de volatilité qu’elle découpe',
  code('components/portfolio/RiskSection.jsx').indexOf('RiskVolatilityBanner') <
    code('components/portfolio/RiskSection.jsx').indexOf('<RiskContributionCard'),
  true
);
check(
  'et elle ne coûte AUCUN appel réseau de plus : le même payload que la volatilité',
  /useQuery|fetch/.test(JSX),
  false
);

// AUCUN CHIFFRE EN DUR DANS L'ÉCRAN NI DANS LA LOGIQUE.
console.log('\nAucun chiffre en dur dans l’écran ni dans la logique');

// Aucune MESURE n'est écrite dans le front. Les parts, les poids, le rang, la
// tolérance et l'écart viennent tous du payload à l'exécution.
for (const n of ['30,05', '31,79', '23,29', '15,03', '11,65', '4,72', '4,44', '1,73']) {
  check(`« ${n} » n’est pas écrit dans le front`, (JSX + LOGIC).includes(n), false);
}

// « 100 % » EST écrit, et c'est VOULU : ce n'est pas une mesure, c'est
// l'INVARIANT de l'écran — « chacun des deux axes vaut 100 % du même risque ».
// La phrase est vraie par construction sous les trois conditions servies,
// jamais lue dans le payload, et c'est elle qui interdit l'addition des deux
// axes. L'interdire aurait rendu l'écran muet sur sa seule règle.
check('« 100 % » est bien écrit — c’est l’INVARIANT, pas une mesure', JSX.includes('100 %'), true);
check(
  'et jamais sous la forme d’une valeur lue : aucun « 100 » comparé à une somme',
  /===?\s*100\b/.test(JSX + LOGIC),
  false
);
check('le rang est LU sur le champ servi', /rankText/.test(JSX), true);
check('la tolérance aussi', /toleranceText/.test(JSX), true);
check('et les parts aussi', /shareText/.test(JSX), true);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
