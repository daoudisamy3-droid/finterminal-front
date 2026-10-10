/**
 * Vérification des stress tests historiques — `GET /portfolio/stress/historical`
 * et son rendu dans `StressHistoricalSection.jsx`.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance
 * de rendu React n'est installée. La logique vit donc dans
 * `src/utils/portfolioStress.js`, en fonctions PURES. Le composant n'est qu'un
 * rendu au-dessus, et ce qu'on y vérifie se grep.
 *
 * ## D'OÙ VIENT LA FIXTURE
 *
 *   scripts/fixtures/stress_historical_2026_10_10.json
 *
 * **Son entrée `stress` est la réponse de PRODUCTION, aux octets près.**
 * Vérifié le 2026-10-10 contre
 * `GET https://finterminal-back-production.up.railway.app/api/v1/portfolio/stress/historical` :
 * les deux objets sont identiques, champ par champ, sans exception. Les quatre
 * autres entrées sont des ÉPISODES dérivés de ceux-là, un par chemin nommé du
 * contrat que la production ne traverse pas aujourd'hui.
 *
 * ## LE MOT INTERDIT
 *
 * **« performance » ne doit JAMAIS qualifier ce bloc.** C'est une MESURE
 * D'EXPOSITION HYPOTHÉTIQUE : les poids de la clôture `as_of` appliqués aux
 * rendements d'un épisode, sur une histoire où ce portefeuille n'existait pas.
 * Contrefactuelle par construction. Un test du back l'interdit déjà côté
 * serveur ; ce script fait l'équivalent côté front, et il n'autorise le mot
 * QUE dans le chemin `/portfolio/performance`, qui est l'endroit où l'histoire
 * RÉELLE est mesurée.
 *
 * ## LA COUVERTURE, MESURÉE
 *
 *   crisis_2008        4 lignes / 6 — 53,95 % du poids — 3 sous-jacents / 5
 *   covid_2020         5 lignes / 6 — 76,11 % du poids — 4 sous-jacents / 5
 *   tightening_2022    5 lignes / 6 — 76,11 % du poids — 4 sous-jacents / 5
 *
 * `is_complete_portfolio: false` partout, et `weights_renormalized: false`
 * partout : les poids servis somment à `weight_covered`, jamais à 1, et
 * l'affichage ne les renormalise pas non plus.
 *
 *     node scripts/check-stress-historical.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { historicalStressView } from '../src/utils/portfolioStress.js';
import {
  STRESS_MEASURE_KINDS,
  STRESS_PRICE_SERIES,
  STRESS_REASONS,
  STRESS_WEIGHTS_PRICED_AT,
  stressMeasureKindLabel,
  stressPriceSeriesLabel,
  stressReasonLabel,
  stressWeightsPricedAtLabel,
} from '../src/components/portfolio/stressLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'stress_historical_2026_10_10.json'), 'utf-8')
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

function checkClose(label, actual, expected, epsilon = 1e-9) {
  checks += 1;
  const ok = typeof actual === 'number' && Math.abs(actual - expected) < epsilon;
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${expected} ± ${epsilon}\n         obtenu  ${actual}`
    }`
  );
}

const S = F.stress;
const V = historicalStressView(S);
/** Un épisode dérivé, replacé seul dans le payload RÉEL. */
const withEpisode = (episode) => historicalStressView({ ...S, episodes: [episode] });
const epOf = (key) => V.episodes.find((e) => e.key === key);
const rawOf = (key) => S.episodes.find((e) => e.key === key);

const JSX = code('components/portfolio/StressHistoricalSection.jsx');
const LOGIC = code('utils/portfolioStress.js');

/** Les quatre fichiers du chantier. Déclarés une fois, greppés deux fois. */
const FILES = [
  'utils/portfolioStress.js',
  'components/portfolio/stressLabels.js',
  'components/portfolio/StressHistoricalSection.jsx',
  'hooks/usePortfolioHistoricalStress.js',
];

/** Combien de fois le mot interdit apparaît dans le code SERVI, en tout. */
const FILES_SERVED_TOTAL = () =>
  FILES.reduce((n, f) => n + (code(f).match(/performance/gi) ?? []).length, 0);

// =============================================================================
// 1. LA MESURE EST UNE EXPOSITION HYPOTHÉTIQUE — ET LE MOT INTERDIT
// =============================================================================

console.log('\nLa mesure — exposition HYPOTHÉTIQUE, jamais un rendement obtenu');

check('la forme est v1', S.shape_version, 'v1');
check('PAS d’enveloppe `data`', 'data' in S, false);
check('la vue est en état `content`', V.state, 'content');
check('la nature de la mesure est SERVIE', S.measure.kind, 'hypothetical_exposure');
check('et traduite', V.measure.kind, 'exposition hypothétique');
check('son étiquette rédigée est rendue VERBATIM', V.measure.label, S.measure.label);
check(
  'elle dit elle-même que ce N’EST PAS un rendement obtenu',
  /n’est PAS un rendement réellement obtenu|PAS un rendement/.test(S.measure.label),
  true
);
check(
  'le back renvoie vers la route qui mesure l’histoire RÉELLE',
  V.measure.realHistoryServedBy,
  '/api/v1/portfolio/performance (twr)'
);
check(
  'et déclare qu’aucune réconciliation n’existe',
  V.measure.reconciliation,
  'aucune : deux mesures, deux questions'
);

// LE MOT « PERFORMANCE » EST INTERDIT, SAUF DANS LE CHEMIN DE LA ROUTE QUI
// MESURE L'HISTOIRE RÉELLE. C'est la contrepartie front du test du back.
console.log('\n« performance » — interdit, SAUF dans le chemin `/portfolio/performance`');

/** Les emplois du mot, avec leur contexte. */
const perfHits = (body) => body.match(/.{0,40}performance.{0,25}/gi) ?? [];

// MESURÉ, ET PLUS FORT QUE LE CONTRAT : dans le code SERVI — commentaires
// retirés, littéraux conservés — le mot n'apparaît **AUCUNE FOIS**, pas même
// sous la forme du chemin. Le chemin de la route RÉELLE arrive par le payload
// (`measure.real_history_served_by`), il n'est pas écrit dans le front. Donc
// rien de ce qui atteint l'écran ne porte ce mot, et c'est l'assertion la plus
// serrée possible : zéro, et non « zéro sauf ».
console.log('  (mesuré : ZÉRO occurrence dans le code servi, pas « zéro sauf »)');

check('le mot est ABSENT de la logique servie', perfHits(LOGIC), []);
check('absent de l’écran servi', perfHits(JSX), []);
check('absent de la table de libellés', perfHits(code('components/portfolio/stressLabels.js')), []);
check('absent du hook', perfHits(code('hooks/usePortfolioHistoricalStress.js')), []);
check(
  'et le total sur les quatre fichiers servis vaut bien ZÉRO',
  FILES_SERVED_TOTAL(),
  0
);

// CONTRÔLE DU CONTRÔLE. Un grep qui rend `[]` sur tout annoncerait un succès
// vide — c'est exactement l'erreur du relevé par grep du 05/10. Deux témoins :
// le mot DOIT être vu quand il est là, et il EXISTE bien dans la source brute.
check(
  'témoin POSITIF — un emploi fautif est bien attrapé',
  perfHits('la performance du portefeuille en 2008').length,
  1
);
check(
  'témoin POSITIF — même sous une autre casse',
  perfHits('La PERFORMANCE mesurée').length,
  1
);
check(
  'témoin NÉGATIF — un texte sans le mot ne déclenche rien',
  perfHits('exposition hypothétique mesurée sur la part couverte'),
  []
);
// ET LE MOT EXISTE BIEN DANS LA SOURCE BRUTE, en commentaire uniquement : si
// ce n'était pas le cas, les quatre assertions ci-dessus seraient vraies pour
// la mauvaise raison (un fichier vide, un chemin faux, un `code()` cassé).
const RAW_ALL = FILES.map((f) => SRC(f)).join('\n');
check(
  'le mot existe dans la source BRUTE — donc `code()` retire bien les commentaires',
  perfHits(RAW_ALL).length,
  6
);
check(
  'et chacun de ces six emplois est soit le chemin de la route, soit le nom du composant voisin, soit la phrase qui NOMME l’interdit',
  perfHits(RAW_ALL).filter(
    (slice) =>
      !/portfolio\/performance/i.test(slice) &&
      !/PerformanceCard/.test(slice) &&
      !/interdit le mot/.test(slice)
  ),
  []
);
check(
  'le payload du back ne porte le mot que dans ce chemin, lui aussi',
  perfHits(JSON.stringify(S)).filter((slice) => !/portfolio\/performance/i.test(slice)),
  []
);

// =============================================================================
// 2. LA COUVERTURE EST IMPOSSIBLE À CONTOURNER
// =============================================================================

console.log('\nLa couverture — mesurée, par épisode, en LIGNES et en POIDS');

const COUVERTURE = {
  crisis_2008: { lignes: 4, total: 6, poids: 0.5395189155927187, sj: 3 },
  covid_2020: { lignes: 5, total: 6, poids: 0.7610856383300452, sj: 4 },
  tightening_2022: { lignes: 5, total: 6, poids: 0.7610856383300452, sj: 4 },
};

check('trois épisodes sont servis', V.episodes.map((e) => e.key), [
  'crisis_2008',
  'covid_2020',
  'tightening_2022',
]);
check('et chacun porte son intitulé français servi', V.episodes.map((e) => e.label), [
  'Crise financière de 2008',
  'Choc de mars 2020',
  'Resserrement monétaire de 2022',
]);

for (const [key, m] of Object.entries(COUVERTURE)) {
  const c = epOf(key).coverage;
  const raw = rawOf(key).coverage;
  check(`${key} : ${m.lignes} lignes sur ${m.total}`, [c.linesCovered, c.linesTotal], [m.lignes, m.total]);
  checkClose(`  son poids couvert est servi`, raw.weight_covered, m.poids);
  check(`  et jamais complet`, c.isComplete, false);
  check(`  les poids ne sont JAMAIS renormalisés`, c.weightsRenormalized, false);
  check(`  ${m.sj} sous-jacents distincts sur 5`, [c.distinctCovered, c.distinctTotalText], [m.sj, '5']);
  checkClose(
    `  couvert + non couvert = 1 (ils partitionnent le portefeuille, pas la part couverte)`,
    raw.weight_covered + raw.weight_uncovered,
    1
  );
  check(
    `  chaque ligne non couverte porte SA raison, traduite`,
    c.uncovered.filter((u) => typeof u.reason !== 'string'),
    []
  );
}

// LE FAIT LE PLUS DUR DE 2008 : 4 lignes couvertes ne portent que 3 ÉMETTEURS.
// Un lecteur qui compte les lignes croit tenir quatre paris là où il en tient
// trois.
console.log('\n2008 : 4 lignes couvertes, mais 3 SOUS-JACENTS seulement');

const c2008 = epOf('crisis_2008').coverage;
check('4 lignes', c2008.linesCovered, 4);
check('mais 3 sous-jacents', c2008.distinctCovered, 3);
check('et l’écart vient du symbole PARTAGÉ', c2008.duplicated.map((d) => d.quote), ['AIXA.DE']);
check('qui porte deux lignes', c2008.duplicated[0].tickers, ['AIXA', 'AIXA.DE']);
check('et qui EST couvert en 2008', c2008.duplicated[0].covered, true);
check('son poids de groupe est servi', c2008.duplicated[0].weightText, '23,29 %');
check(
  'les deux lignes non couvertes de 2008 sont TMDX et TTAN',
  c2008.uncovered.map((u) => u.ticker),
  ['TMDX', 'TTAN']
);
check(
  'et leur raison est une raison de PROFONDEUR, datée',
  c2008.uncovered.map((u) => u.reasonKey),
  ['no_price_history_before_2007-10-09', 'no_price_history_before_2007-10-09']
);
check(
  'traduite en « rien à retenter »',
  c2008.uncovered.every((u) => /rien à retenter/.test(u.reason)),
  true
);

// LA BARRE DE COUVERTURE — PLEINE LARGEUR, part non couverte HACHURÉE,
// largeurs issues d'un `flexGrow` sur les POIDS SERVIS. Dispositif de
// front #66, règle de front #70.
console.log('\nLa barre — pleine largeur, non couverte HACHURÉE, `flexGrow` sur les POIDS servis');

check('les deux poids servis sont exposés à l’écran', [
  typeof c2008.weightCovered,
  typeof c2008.weightUncovered,
], ['number', 'number']);
check('la largeur couverte vient du poids servi', /flexGrow:\s*cov\.weightCovered/.test(JSX), true);
check('la largeur non couverte aussi', /flexGrow:\s*cov\.weightUncovered/.test(JSX), true);
check('la part non couverte est HACHURÉE', /repeating-linear-gradient/.test(JSX), true);
check(
  'et la hachure tire sa teinte de `currentColor`, jamais d’une couleur littérale',
  /repeating-linear-gradient\([^)]*currentColor/.test(JSX),
  true
);
check('aucune largeur en pourcentage', /width:\s*`|style=\{\{\s*width/.test(JSX), false);
check('aucun `Math.min` ni `clamp`', /Math\.min|clamp\(/.test(JSX + LOGIC), false);
check('aucun `Math.max`', /Math\.max/.test(JSX + LOGIC), false);

// LA SECONDE BARRE, celle qui montre le chiffre caché : un segment par ligne
// couverte, largeur sur le POIDS SERVI, lignes d'un même symbole CONTIGUËS.
console.log('\nLa seconde barre — les deux lignes d’un symbole sont CONTIGUËS');

const seg2008 = c2008.coveredSegments.map((s) => s.ticker);
check('elle a un segment par ligne couverte', c2008.coveredSegments.length, 4);
check('et sa largeur vient du poids servi', /flexGrow:\s*segment\.weight/.test(JSX), true);
check(
  'les deux lignes du symbole partagé se suivent',
  Math.abs(seg2008.indexOf('AIXA') - seg2008.indexOf('AIXA.DE')),
  1
);
// L'ORDRE EST CELUI DES POIDS DÉCROISSANTS DE GROUPE, et le groupe partagé
// arrive donc EN DERNIER sur cet épisode : EOG 16,02 % puis RIO 14,64 %
// l'emportent sur les 11,65 % du plus gros membre du groupe. La contiguïté est
// ce qui compte, pas le rang.
check('dans l’ordre mesuré : poids de GROUPE décroissant', seg2008, ['EOG', 'RIO', 'AIXA', 'AIXA.DE']);
check(
  'et la clé de tri du groupe est bien le plus GROS de ses membres',
  Math.max(
    rawOf('crisis_2008').lines.find((l) => l.ticker === 'AIXA').weight,
    rawOf('crisis_2008').lines.find((l) => l.ticker === 'AIXA.DE').weight
  ) < rawOf('crisis_2008').lines.find((l) => l.ticker === 'RIO').weight,
  true
);

// LE REFUS VOLONTAIRE D'ÉCRIRE « 43,17 % DE LA PART COUVERTE ». Ce nombre
// n'est pas servi : il faudrait diviser 23,29 % par 53,95 %, et le front ne
// divise pas. La géométrie des deux segments contigus le donne à lire.
checkClose(
  'le quotient existe bien — 43,17 % — mais il n’est PAS servi',
  rawOf('crisis_2008').coverage.duplicated_underlyings[0].weight /
    rawOf('crisis_2008').coverage.weight_covered,
  0.43169977654241537
);
check(
  'aucun champ du payload ne le porte',
  Object.keys(rawOf('crisis_2008').coverage).filter((k) => /share_of_covered|ratio|part_couverte/i.test(k)),
  []
);
check(
  'et le front ne l’écrit nulle part',
  /43,17|43\.17/.test(JSX + LOGIC),
  false
);
check(
  'ni ne calcule aucun quotient de poids',
  /weight(?:Covered)?\s*\/\s*|\/\s*cov\.weight/.test(JSX + LOGIC),
  false
);

// LA COUVERTURE EST DEVANT LE TABLEAU, impossible à contourner.
check(
  'la barre de couverture est montée AVANT le tableau des lignes',
  JSX.indexOf('<CoverageBars') < JSX.indexOf('<LinesTable'),
  true
);
check(
  'et elle est montée inconditionnellement, sans disclosure',
  /\{.*&&\s*<CoverageBars|<CoverageBars[^>]*\/>\s*\}/.test(JSX) === false ||
    /<CoverageBars\s+coverage=\{[^}]+\}\s*\/>/.test(JSX),
  true
);

// =============================================================================
// 3. LES DEUX GRANDEURS D'IMPACT VONT TOUJOURS ENSEMBLE
// =============================================================================

console.log('\nLes DEUX grandeurs d’impact — jamais l’une sans l’autre');

const IMPACTS = {
  crisis_2008: { entier: -27.520090608974705, couvert: -51.008574145618184 },
  covid_2020: { entier: -28.82127085944228, couvert: -37.8686305560583 },
  tightening_2022: { entier: 51.26962961244262, couvert: 67.36381167950712 },
};

for (const [key, m] of Object.entries(IMPACTS)) {
  const e = epOf(key);
  check(`${key} : les deux grandeurs existent`, [e.whole !== null, e.onCovered !== null], [true, true]);
  check(`  l’impact sur le portefeuille entier est le champ servi`, e.whole.value, m.entier);
  check(`  celui sur la part couverte aussi`, e.onCovered.value, m.couvert);
  check(`  le premier est SOUS-ESTIMÉ par construction, et le dit`, e.whole.understated, true);
  check(`  le second ne l’est pas`, e.onCovered.understated, false);
  check(`  chacun porte SON étiquette servie`, [typeof e.whole.label, typeof e.onCovered.label], ['string', 'string']);
  check(`  et la phrase de sous-estimation est rendue verbatim`, e.whole.understatement, rawOf(key).portfolio_eur.impact_pct.understatement);
  check(`  les poids de la somme ne sont pas renormalisés`, e.whole.weightsRenormalized, false);
}

check(
  'l’écran monte TOUJOURS les deux tuiles d’impact ensemble',
  (JSX.match(/<ImpactTile/g) ?? []).length >= 2,
  true
);
check(
  'et aucune n’est derrière une condition qui pourrait n’en montrer qu’une',
  /\{\s*episode\.(whole|onCovered)\s*&&\s*<ImpactTile/.test(JSX),
  false
);

// LE BLOC LU EST CELUI DE LA DEVISE DE COMPTE, et le choix DÉPLACE le chiffre.
console.log('\nLe bloc LU est celui de la devise de COMPTE — et ça change le chiffre');

check('la devise de compte est servie', S.account_currency, 'EUR');
check('la devise de base aussi, et elle DIFFÈRE', S.base_currency, 'USD');
check('la vue lit le bloc de compte', epOf('tightening_2022').currency, 'EUR');
check('et nomme la devise de base à côté', epOf('tightening_2022').baseCurrency, 'USD');
check(
  '2022 : +51,27 % en devise de compte contre +32,77 % en base',
  [epOf('tightening_2022').whole.value, epOf('tightening_2022').baseWhole.value],
  [51.26962961244262, 32.771466601298435]
);
check(
  'et l’écart entre les deux n’est JAMAIS calculé — deux chiffres servis, côte à côte',
  /baseWhole\.value\s*-|whole\.value\s*-\s*base/.test(LOGIC + JSX),
  false
);

// =============================================================================
// 4. UN RENDEMENT DE LIGNE — TROIS VUES, ET LE SIGNE CHANGE AVEC LA DEVISE
// =============================================================================

console.log('\nUn rendement de ligne — TROIS vues, et le SIGNE change avec la devise');

const lignes2022 = epOf('tightening_2022').lines;
const ligne = (t) => lignes2022.find((l) => l.ticker === t);

// ⚠ MESURÉ, ET CONTRAIRE AU BRIEF DE CE LOT. Le brief dit « en 2022 EOG
// +43,16 % et RIO −7,44 %, deux lignes de matières premières en sens opposé ».
// Ces deux chiffres sont les rendements NATIFS. L'écran lit la devise de
// COMPTE, et dans cette devise :
//
//   RIO   natif −7,44 %   →   euro **+8,28 %**     LE SIGNE S'INVERSE
//   EOG   natif +43,16 %  →   euro **+67,48 %**
//
// Les deux lignes de matières premières ne sont donc PAS en sens opposé dans la
// devise que le porteur subit : elles montent toutes les deux. C'est
// exactement pourquoi `lineView` affiche la vue de compte EN PREMIER et la vue
// native à côté — et pourquoi l'écran n'écrit aucune phrase sur « deux lignes
// en sens opposé », qui serait vraie en dollar et fausse en euro.
check('RIO 2022 : −7,44 % en NATIF', ligne('RIO').nativeReturn, -7.441526058426195);
check('mais +8,28 % en devise de COMPTE', ligne('RIO').accountReturn, 8.283687575373033);
check('LE SIGNE S’INVERSE avec la devise de mesure', ligne('RIO').nativeReturn < 0 && ligne('RIO').accountReturn > 0, true);
check('EOG 2022 : +43,16 % en natif', ligne('EOG').nativeReturn, 43.15815456146803);
check('et +67,48 % en devise de compte', ligne('EOG').accountReturn, 67.4799963986678);
check(
  'donc les deux lignes de matières premières montent TOUTES LES DEUX en euro',
  ligne('RIO').accountReturn > 0 && ligne('EOG').accountReturn > 0,
  true
);
check(
  'et l’écran n’écrit AUCUNE phrase sur un sens opposé',
  /sens opposé|sens contraire|en sens inverse/i.test(JSX + LOGIC),
  false
);

// LA PLUS FORTE HAUSSE : TMDX, et là encore les deux devises divergent.
check('TMDX 2022 : +104,13 % en natif', ligne('TMDX').nativeReturn, 104.12776480020499);
check('et +138,81 % en devise de compte', ligne('TMDX').accountReturn, 138.808033103887);
check(
  'c’est la plus forte hausse de l’épisode dans les DEUX devises',
  [
    lignes2022.filter((l) => l.covered).sort((a, b) => b.accountReturn - a.accountReturn)[0].ticker,
    lignes2022.filter((l) => l.covered).sort((a, b) => b.nativeReturn - a.nativeReturn)[0].ticker,
  ],
  ['TMDX', 'TMDX']
);

// LA VUE NATIVE N'EST AFFICHÉE QUE QUAND ELLE APPREND QUELQUE CHOSE : afficher
// deux fois la même valeur suggérerait un défaut là où il y a une identité.
check('une ligne en USD montre sa vue native', ligne('RIO').showNative, true);
check('une ligne en EUR ne la montre pas — ce serait la même valeur', ligne('AIXA').showNative, false);
check('et son texte natif est donc `null`, pas un doublon', ligne('AIXA').nativeReturnText, null);
check(
  'vérifié : les deux valeurs SONT identiques sur cette ligne',
  rawOf('tightening_2022').lines.find((l) => l.ticker === 'AIXA').return_pct.native ===
    rawOf('tightening_2022').lines.find((l) => l.ticker === 'AIXA').return_pct.eur,
  true
);

// UNE LIGNE NON COUVERTE A UN RENDEMENT `null`, JAMAIS « 0,00 % ».
console.log('\nUne ligne non couverte : une ABSENCE NOMMÉE, jamais « 0,00 % »');

check('TTAN n’est pas couverte en 2022', ligne('TTAN').covered, false);
check('son rendement est `null`', ligne('TTAN').accountReturn, null);
check('et s’affiche « — »', ligne('TTAN').accountReturnText, '—');
check('avec SA raison traduite', typeof ligne('TTAN').reason, 'string');
check('aucun `?? 0` dans la logique', /\?\?\s*0[^.\d]/.test(LOGIC), false);
check('aucun `|| 0`', /\|\|\s*0[^.\d]/.test(LOGIC + JSX), false);

// UN RENDEMENT DE 0,0 SERVI EST UNE MESURE.
const zeroServi = withEpisode({
  ...rawOf('tightening_2022'),
  lines: rawOf('tightening_2022').lines.map((l) =>
    l.ticker === 'EOG' ? { ...l, return_pct: { ...l.return_pct, eur: 0 } } : l
  ),
});
check(
  'un rendement de 0,0 servi s’affiche « +0,00 % », jamais « — »',
  zeroServi.episodes[0].lines.find((l) => l.ticker === 'EOG').accountReturnText,
  '0,00 %'
);

// =============================================================================
// 5. LES SEPT RAISONS — TROIS SONT PARAMÉTRÉES PAR UNE DATE
// =============================================================================

console.log('\nLes raisons — trois sont DATÉES, et ne peuvent pas être des clés de table');

check('quatre raisons fixes sont tabulées', Object.keys(STRESS_REASONS).length, 4);
check(
  'et les trois formes datées sont reconnues par FORME',
  [
    stressReasonLabel('no_price_history_before_2007-10-09'),
    stressReasonLabel('no_session_on_or_before_2020-03-23'),
    stressReasonLabel('no_fx_fixing_on_2020-02-19'),
  ].map((s) => typeof s),
  ['string', 'string', 'string']
);
check(
  'elles ne disent PAS la même chose — profondeur, calendrier, change',
  new Set([
    stressReasonLabel('no_price_history_before_2007-10-09'),
    stressReasonLabel('no_session_on_or_before_2020-03-23'),
    stressReasonLabel('no_fx_fixing_on_2020-02-19'),
  ]).size,
  3
);
check(
  'la profondeur dit « rien à retenter »',
  /rien à retenter/.test(stressReasonLabel('no_price_history_before_2007-10-09')),
  true
);
check(
  'le calendrier dit que la ligne COTE',
  /la ligne cote/.test(stressReasonLabel('no_session_on_or_before_2020-03-23')),
  true
);
check(
  'et le change dit « jamais interpolée »',
  /jamais interpolée/.test(stressReasonLabel('no_fx_fixing_on_2020-02-19')),
  true
);
check(
  'la DATE de la raison est rendue au format FR, jamais ISO',
  /09\/10\/2007|9 oct/.test(stressReasonLabel('no_price_history_before_2007-10-09')),
  true
);

// UNE RAISON INCONNUE NE FUITE JAMAIS. Miroir du défaut de la PR #65.
check('une raison inconnue rend `null`', stressReasonLabel('some_future_reason'), null);
check('`null` rend `null`', stressReasonLabel(null), null);
check(
  'une forme datée MALFORMÉE ne rend rien non plus',
  stressReasonLabel('no_price_history_before_pas-une-date'),
  null
);
check('un `kind` inconnu rend `null`', stressMeasureKindLabel('real_return'), null);
check('une série de prix inconnue aussi', stressPriceSeriesLabel('open_price'), null);
check('une base de poids inconnue aussi', stressWeightsPricedAtLabel('intraday'), null);

// =============================================================================
// 6. LES QUATRE CHEMINS DÉRIVÉS DU CONTRAT
// =============================================================================

console.log('\nLes quatre chemins que la production ne traverse pas aujourd’hui');

// AUCUNE LIGNE COUVERTE : il n'y a rien à mesurer, et ce n'est PAS une panne.
const sansCouverture = withEpisode(F.episode_no_coverage).episodes[0];
check('aucune ligne couverte', sansCouverture.coverage.linesCovered, 0);
check('le poids couvert est 0', rawOf('crisis_2008') && F.episode_no_coverage.coverage.weight_covered, 0);
check('l’impact est `null`, JAMAIS 0', sansCouverture.whole.value, null);
check('et s’affiche « — »', sansCouverture.whole.text, '—');
check('aucun segment couvert à dessiner', sansCouverture.coverage.coveredSegments, []);
check('les six lignes portent toutes leur raison', sansCouverture.coverage.uncovered.length, 6);
check(
  'et la barre est alors entièrement hachurée — largeur couverte nulle',
  sansCouverture.coverage.weightCovered,
  0
);

// LA RÉFÉRENCE N'A PAS PU ÊTRE DATÉE : l'épisode entier est refusé.
const sansReference = withEpisode(F.episode_no_reference).episodes[0];
check('la référence porte sa raison', sansReference.reference.reasonKey, 'no_reference_session_in_search_window');
check('et elle est traduite', typeof sansReference.reference.reason, 'string');
check('l’épisode n’est pas daté', sansReference.reference.dated, false);
check('aucun impact n’est servi', sansReference.whole.value, null);
check(
  'la phrase dit que RIEN n’a pu être mesuré',
  /rien n’a pu être mesuré/.test(sansReference.reference.reason),
  true
);

// UNE SÉANCE MANQUE SUR UNE PLACE : la ligne cote, son calendrier n'a pas la
// date. C'est un fait de CALENDRIER, et il ne se confond pas avec la
// profondeur — les deux apparaissent dans le MÊME épisode dérivé.
const sansSeance = withEpisode(F.episode_no_session).episodes[0];

// ⚠ LIMITE CONNUE DE CETTE ENTRÉE DÉRIVÉE, mesurée et nommée plutôt que
// masquée. Elle a été construite en posant la raison de CALENDRIER sur la
// LIGNE `RIO` (`lines[].reason`) sans toucher aux compteurs de
// `coverage` : elle annonce donc `lines_covered: 5` alors que seules 4 de ses
// lignes portent `covered: true`, et `lines_uncovered` n'en liste qu'une sur
// deux. Ce n'est pas une forme que le back sert.
//
// L'entrée reste utile pour ce qu'elle exerce — la raison DATÉE de calendrier,
// distincte de celle de profondeur, sur une LIGNE — et c'est donc la seule
// chose qu'on lui demande ici. L'invariant de cohérence, lui, est vérifié plus
// bas sur les TROIS épisodes RÉELS, là où il attraperait une régression du
// back.
check(
  'la raison de CALENDRIER est portée par la ligne RIO',
  sansSeance.lines.find((l) => l.ticker === 'RIO').reasonKey,
  'no_session_on_or_before_2020-03-23'
);
check(
  'elle est traduite, et parle bien du calendrier de la PLACE',
  /son calendrier n’a simplement pas cette date/.test(
    sansSeance.lines.find((l) => l.ticker === 'RIO').reason
  ),
  true
);
check(
  'et elle ne se confond pas avec la raison de PROFONDEUR de TTAN',
  sansSeance.lines.find((l) => l.ticker === 'TTAN').reason !==
    sansSeance.lines.find((l) => l.ticker === 'RIO').reason,
  true
);
check(
  'LIMITE CONNUE : les compteurs de cette entrée dérivée ne suivent pas ses lignes',
  [
    F.episode_no_session.coverage.lines_covered,
    F.episode_no_session.lines.filter((l) => l.covered).length,
  ],
  [5, 4]
);

// L'INVARIANT, SUR LES TROIS ÉPISODES RÉELS. `coverageView` lit DEUX sources :
// les compteurs viennent de `coverage`, les segments de la seconde barre
// viennent de `lines.filter(covered)`. Si les deux divergeaient, la barre
// montrerait un segment de moins que ce que le compteur annonce juste à côté —
// deux chiffres servis qui se contredisent à l'écran, sans qu'aucun soit faux.
console.log('\nL’invariant des DEUX sources — compteurs et segments doivent concorder');

for (const e of S.episodes) {
  check(
    `${e.key} : \`lines_covered\` est le nombre de lignes \`covered\``,
    e.coverage.lines_covered,
    e.lines.filter((l) => l.covered).length
  );
  check(
    `  et \`lines_uncovered\` liste exactement les autres`,
    e.coverage.lines_uncovered.map((u) => u.ticker).sort(),
    e.lines.filter((l) => !l.covered).map((l) => l.ticker).sort()
  );
  check(
    `  le nombre de segments de la barre égale le compteur affiché`,
    epOf(e.key).coverage.coveredSegments.length,
    epOf(e.key).coverage.linesCovered
  );
  check(`  et \`lines_total\` est bien le nombre de lignes servies`, e.coverage.lines_total, e.lines.length);
}

// UN ÉPISODE INCOMPLET dont l'agrégat est refusé : une somme à laquelle une
// ligne manque se lirait comme une somme complète.
const incomplet = withEpisode(F.episode_incomplete).episodes[0];
check('5 lignes couvertes', incomplet.coverage.linesCovered, 5);
check('mais l’agrégat est REFUSÉ plutôt que servi amputé', incomplet.whole.value, null);
check('et s’affiche « — »', incomplet.whole.text, '—');
check(
  'le poids couvert reste servi, lui — la couverture se lit même sans agrégat',
  incomplet.coverage.weightCoveredText,
  '76,11 %'
);

// =============================================================================
// 7. LES DEUX SÉRIES DE PRIX NE SE COMPARENT PAS TERME À TERME
// =============================================================================

console.log('\nDeux séries de prix — un indice ne sert aucun détachement');

check('les lignes sont en rendement TOTAL', S.price_series.lines, 'close_total_return');
check('la référence en PRIX seul', S.price_series.reference, 'close_price_only');
check('et les deux sont traduites différemment', V.priceSeries.lines !== V.priceSeries.reference, true);
check('la note du back est rendue verbatim', V.priceSeries.note, S.price_series.note);
check(
  'elle dit elle-même que les deux ne se comparent pas',
  /ne se comparent pas/.test(S.price_series.note),
  true
);
check('le drawdown de référence de 2008 est servi', rawOf('crisis_2008').reference.drawdown_pct, -56.77538774277282);
check('et affiché signé', epOf('crisis_2008').reference.drawdownText, '-56,78 %');
check('les dates de pic et de creux sont MESURÉES, pas constantes', [
  rawOf('crisis_2008').reference.peak_date,
  rawOf('crisis_2008').reference.trough_date,
], ['2007-10-09', '2009-03-09']);
check(
  'la fenêtre, elle, est la seule CONSTANTE de l’épisode, et le back le dit',
  /SEULE constante/.test(rawOf('crisis_2008').search_window.note),
  true
);
check('le pic n’est pas sur le bord de la fenêtre', epOf('crisis_2008').reference.peakOnWindowEdge, false);
check(
  'et le tri-état est lu avec `??`, jamais `Boolean(...)`',
  withEpisode({
    ...rawOf('crisis_2008'),
    reference: { ...rawOf('crisis_2008').reference, peak_on_window_edge: undefined },
  }).episodes[0].reference.peakOnWindowEdge,
  null
);

// =============================================================================
// 8. L'ÉTAT « PORTEFEUILLE VIDE » EST UNE VALEUR, PAS UNE PANNE
// =============================================================================

console.log('\nLes trois états de la route');

check(
  '`unavailable` intercepté dans `api.js` devient un état',
  historicalStressView({ unavailable: true, detail: 'aucune position' }),
  { state: 'unavailable', detail: 'aucune position' }
);
check('un payload nul rend `null`', historicalStressView(null), null);
check('un payload sans `episodes` rend `null`', historicalStressView({ as_of: '2026-10-09' }), null);
check(
  'le 404 `out_of_coverage` est bien intercepté, et LUI SEUL',
  /out_of_coverage/.test(code('lib/api.js')),
  true
);
check(
  'un 503 remonte en erreur — il se retente, lui',
  /throw error/.test(code('lib/api.js')),
  true
);
check(
  'et la section traite les trois états de rendu',
  ['isLoading', 'unavailable', 'isError'].every((s) => JSX.includes(s)),
  true
);

// LA SECTION EST AUTONOME : une panne n'emporte pas la page.
check('elle a son propre hook', /usePortfolioHistoricalStress/.test(JSX), true);
check(
  'et c’est la route la plus chère de la page à froid — donc son propre appel',
  /staleTime/.test(code('hooks/usePortfolioHistoricalStress.js')),
  true
);
check(
  'montée APRÈS le risque, dont elle partage la base de poids',
  code('pages/PortfolioPage.jsx').indexOf('<RiskSection') <
    code('pages/PortfolioPage.jsx').indexOf('<StressHistoricalSection'),
  true
);
check(
  'et le back déclare lui-même que la base est la MÊME que `/portfolio/risk`',
  S.weights.same_basis_as,
  '/api/v1/portfolio/risk'
);
check('le caveat des poids est rendu verbatim', V.weightsCaveat, S.weights.caveat);

// =============================================================================
// 9. ZÉRO VERDICT — UN ÉPISODE N'EST NI BON NI MAUVAIS
// =============================================================================

console.log('\nZÉRO verdict — 26 mots interdits, par FRONTIÈRE DE MOT');

const FORBIDDEN = [
  'surexposé',
  'surexposition',
  'sous-exposé',
  'trop concentré',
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
  'catastrophe',
  'désastre',
  'effondrement',
  'krach',
  'résiste',
  'résilient',
  'vulnérable',
];

const SOURCES = FILES.map((name) => [name, code(name)]);

check(
  'aucun littéral de ces quatre fichiers ne contient de séquence de commentaire',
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
        ...Object.values(STRESS_REASONS),
        ...Object.values(STRESS_MEASURE_KINDS),
        ...Object.values(STRESS_PRICE_SERIES),
        ...Object.values(STRESS_WEIGHTS_PRICED_AT),
      ].join(' ')
    )
  ),
  []
);
check(
  'et le payload du back non plus',
  FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(JSON.stringify(S))),
  []
);

// CONTRÔLE DU CONTRÔLE — deux témoins, un positif et un négatif.
console.log('\nContrôle du contrôle — les mots ACCENTUÉS sont bien cherchés');

check(
  'un témoin accentué POSITIF est attrapé',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      'Le portefeuille est vulnérable et trop risqué, un désastre.'
    )
  ).sort(),
  ['désastre', 'risqué', 'vulnérable'],
);
check(
  'un témoin sans mot interdit ne déclenche rien',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      'Exposition hypothétique mesurée sur 53,95 % du poids, part non couverte comprise.'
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
  new RegExp('(^|[^\\p{L}])résilient', 'iu').test('un portefeuille résilient'),
  true
);

// AUCUNE TEINTE SÉMANTIQUE, AUCUNE FLÈCHE, AUCUN HEX. Un rouge sur −56,78 %
// transformerait une mesure contrefactuelle en mauvaise nouvelle.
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
  'aucune clé de vue ne porte un vocabulaire de jugement',
  [
    ...Object.keys(V),
    ...Object.keys(V.episodes[0]),
    ...Object.keys(V.episodes[0].coverage),
    ...Object.keys(V.episodes[0].whole),
    ...Object.keys(V.episodes[0].lines[0]),
  ].filter((k) => /verdict|severity|alert|rating|score|danger|threshold|seuil/i.test(k)),
  []
);

// =============================================================================
// 10. LES RÈGLES DE FORME DU DÉPÔT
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
  'aucune renormalisation des poids',
  /renormalis|\/\s*weight_covered|\/\s*weightCovered/i.test(LOGIC.replace(/weightsRenormalized|weights_renormalized/g, '')),
  false
);

// AUCUN CHIFFRE EN DUR. La couverture, les poids, les impacts et les dates
// viennent tous du payload à l'exécution.
console.log('\nAucun chiffre en dur dans l’écran ni dans la logique');

for (const n of ['53,95', '76,11', '51,27', '56,78', '43,17', '104,13', '138,81', '23,29']) {
  check(`« ${n} » n’est pas écrit dans le front`, (JSX + LOGIC).includes(n), false);
}
check('la couverture est LUE sur les champs servis', /weightCoveredText/.test(JSX), true);
check('les compteurs de lignes aussi', /linesCoveredText/.test(JSX), true);
check('les sous-jacents distincts aussi', /distinctCoveredText/.test(JSX), true);
check('et les deux impacts aussi', /whole|onCovered/.test(JSX), true);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
