/**
 * F83 — fiche Valorisation et barres de position : des couleurs à seuils.
 *
 * ## LE DÉFAUT
 *
 * Les cartes peignaient en vert ou en rouge le PEG (< 1 / > 2), le ROE
 * (> 15 % / < 0), la marge nette (> 10 % / < 0), la dette sur fonds propres
 * (< 0,5 / > 2), le current ratio (> 1,5 / < 1), le rendement (> 3 %) et la
 * croissance du dividende (> 5 % / < 0) ; la barre de position sur 52 semaines
 * changeait de teinte à 80 / 50 / 20 %. Aucun de ces seuils n'a de source : une
 * teinte de gain ou de perte est un verdict. Seul le SIGNE d'une variation
 * garde la sienne.
 *
 * F85 étend la règle à la variation des positions courtes, où le signe lui-même
 * ne se colore pas (une hausse n'est ni un gain ni une perte).
 *
 *     node scripts/check-couleurs-sans-source.mjs
 */

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const TAB = readFileSync(join(SRC, 'pages', 'ticker-tabs', 'ValuationTab.jsx'), 'utf-8');
const BAR = readFileSync(join(SRC, 'components', 'markets', 'shared', 'PositionBar.jsx'), 'utf-8');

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

const TINT = /semantic-(positive|negative|warning)/;

// 1. Les cartes : aucune teinte écrite, aucun seuil sur un ratio.
check('Valorisation : aucune teinte de gain ou de perte écrite', TINT.test(TAB), false);
for (const key of ['peg', 'roe', 'netMargin', 'currentRatio', 'dividendYield']) {
  check(`aucun seuil sur ratios.${key}`, new RegExp(`ratios\\.${key}\\s*[<>]`).test(TAB), false);
}
check('aucun seuil sur debtEquity', /debtEquity\s*[<>]/.test(TAB), false);
// F84 : la croissance est devenue `growth5Y.rate` (deux années terminées) ; les
// deux gardes sur elle suivent le champ.
check('aucun seuil sur la croissance du dividende', /growth\??\.rate\s*[<>]/.test(TAB), false);

// 2. La barre de position : une seule teinte, aucune borne.
check('barre : aucune teinte de gain, de perte ou d’alerte', TINT.test(BAR), false);
check('barre : aucune borne 80 / 50 / 20', />=\s*(80|50|20)\b/.test(BAR), false);

// 3. Seul le signe d'une variation garde sa couleur.
const helper = join(SRC, 'utils', 'signTone.js');
check('utils/signTone.js existe', existsSync(helper), true);
if (existsSync(helper)) {
  const { signTone } = await import(pathToFileURL(helper).href);
  check('hausse', signTone(0.0001), 'text-semantic-positive');
  check('baisse', signTone(-0.0001), 'text-semantic-negative');
  check('hausse forte et faible : la même teinte', signTone(0.4), signTone(0.01));
  check('zéro mesuré : aucune teinte', signTone(0) ?? null, null);
  check('absent : aucune teinte', [signTone(null) ?? null, signTone(undefined) ?? null, signTone(NaN) ?? null], [null, null, null]);
}
check('Valorisation : la croissance passe par signTone', TAB.includes('signTone(growth?.rate)'), true);

// 4. F85 : les positions courtes. Une hausse sortait en rouge, une baisse en
// vert : la teinte disait qu'une hausse des ventes à découvert est mauvaise.
const shortSrc = (name) => readFileSync(join(SRC, 'components', 'smart-money', name), 'utf-8');
const CARD = shortSrc('ShortInterestCard.jsx');
const CHART = shortSrc('ShortInterestChart.jsx');
const GAIN_LOSS = /semantic-(positive|negative)/;
check('positions courtes, carte : aucune teinte de gain ou de perte', GAIN_LOSS.test(CARD), false);
check('positions courtes, graphique : aucune teinte de gain ou de perte', GAIN_LOSS.test(CHART), false);
check('positions courtes, graphique : aucun trait en teinte de gain ou de perte', /\bc\.(positive|negative)\b/.test(CHART), false);

// 5. F88 : les cartes d'inflation. L'IPCH passait du vert au rouge à 1 et 2 points
// de la cible (bornes sans source), et la ligne « vs an dernier » était peinte à
// l'envers de son signe : toute inflation positive sortait en rouge.
const INFLATION = readFileSync(join(SRC, 'components', 'macro', 'InflationCard.jsx'), 'utf-8');
const INFLATION_SECTION = readFileSync(join(SRC, 'components', 'macro', 'InflationSection.jsx'), 'utf-8');
check('inflation : aucune teinte verte, orange ou rouge', /C\.(greenMid|redMid|amber|green|red)\b/.test(INFLATION), false);
check('inflation : aucun écart à la cible de 2 %', /Math\.abs\([^)]*-\s*2(\.0)?\)/.test(INFLATION), false);
check('inflation : aucune variation peinte à l’envers (invert)', /invert/.test(INFLATION), false);
check('inflation : la section ne demande plus la teinte de proximité', /highlightProximityTo2/.test(INFLATION + INFLATION_SECTION), false);
check('inflation : les cibles restent écrites', ['Cible BCE : 2,00 %', 'Cible Fed : 2,00 %'].every((t) => INFLATION_SECTION.includes(t)), true);

// 6. F89 : le taux de résultats au-dessus de l'attendu passait au vert au-dessus
// de 75 % et au rouge sous 50 % (bornes sans source), et ses en-têtes étaient en
// anglais.
const SURPRISES = readFileSync(join(SRC, 'components', 'analysts', 'EarningsSurprisesTable.jsx'), 'utf-8');
check('surprises : aucune teinte de gain ou de perte sur le taux', /beatRateColor/.test(SURPRISES), false);
check('surprises : aucun seuil sur le taux', /beatRate\s*[<>]/.test(SURPRISES), false);
check('surprises : aucun libellé anglais', /Beat Rate|EPS Estimé|EPS Réel|Historique earnings/.test(SURPRISES), false);

// 7. F90 : la variation du nombre d'institutions détentrices était verte à la
// hausse et rouge à la baisse. Or la variation brute dérive vers le haut d'un
// trimestre à l'autre (médiane +3,37 %) : une hausse sous la médiane sortait
// verte sans en être une. Le compte garde sa flèche et son signe, sans teinte ;
// le verdict de la source reste sur la carte « breadth ».
const HOLDERS = shortSrc('HoldersAggregateStats.jsx');
check('institutions détentrices : aucune teinte de gain ou de perte', GAIN_LOSS.test(HOLDERS), false);
check('institutions détentrices : plus de fonction de teinte du compte', /countClass/.test(HOLDERS), false);
check('institutions détentrices : la flèche et le signe restent', HOLDERS.includes('signedCount(') && /[▲▼]/.test(HOLDERS), true);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
