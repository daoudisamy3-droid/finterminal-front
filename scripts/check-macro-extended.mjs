/**
 * Vérification de la macro étendue — la logique pure de
 * `src/utils/macroExtended.js` : alignement de courbe, unités, âge de la
 * donnée, centiles, fenêtres.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les composants de
 * `src/components/macro/` ne sont qu'un rendu au-dessus de ces fonctions. Même
 * découpage que `check-risk-quality.mjs` et `check-analysts.mjs`.
 *
 * Entrées : payloads RÉELS relevés en production le 2026-09-17, en LECTURE
 * SEULE (GET), dans `scripts/fixtures/` :
 *
 *   macro_extended_2026_09_17.json       les SEPT groupes, un appel par groupe
 *                                        (`?groups=<un seul>`), historiques
 *                                        12 mois compris
 *   macro_curve_2026_09_17.json          `latest` (séance du 2026-09-15, onze
 *                                        maturités cotées, TIPS complets) et
 *                                        `date_1995_06_15` — celle-ci est la
 *                                        fixture qui compte : le 1 mois n'existe
 *                                        pas encore et les TIPS non plus, donc
 *                                        `missing_tenors: ["1M"]` et trois
 *                                        maturités réelles nulles
 *   macro_net_liquidity_2026_09_17.json  102 mercredis, 2 dates écartées
 *   macro_calendar_2026_09_17.json       17 publications sur 30 jours,
 *                                        `truncated: false`
 *   cftc_positioning_2026_09_17.json     `all` (9 contrats, 2 rapports) et
 *                                        `gc_hg` — le cuivre y est à
 *                                        `percentile_3y: 100.0`, le plus haut
 *                                        net de sa fenêtre de trois ans
 *   macro_dashboards_2026_09_17.json     les deux tableaux de bord historiques,
 *                                        historiques tronqués à trois points
 *                                        (ils ne servent qu'au contrôle des
 *                                        libellés BCE/Fed)
 *
 * Trois cas SYNTHÉTIQUES, faute d'exemple en production ce jour-là — les sept
 * groupes répondaient `ok` et les deux rapports CFTC étaient joignables. Ils
 * suivent les formes documentées par le back : `status: "unavailable"` +
 * `fred_key_missing`, `status: "partial"` avec une série à `null`,
 * `percentile_unavailable_reason: "insufficient_history"`,
 * `net_change_unavailable_reason: "previous_report_missing"`,
 * `truncated: true`.
 *
 *     node scripts/check-macro-extended.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  alignCurve,
  calendarView,
  changeView,
  dataAgeText,
  daysAheadText,
  distinctNotes,
  ecbCorridorText,
  fedTargetRange,
  formatTrillionsFromMillions,
  formatUnitValue,
  groupView,
  historySamplingText,
  indicatorView,
  isRateLike,
  missingTenorsText,
  netLiquidityHeadline,
  netLiquidityView,
  percentileGauge,
  policyRateView,
  positioningView,
  skippedDatesText,
  spreadRows,
} from '../src/utils/macroExtended.js';
import {
  FORBIDDEN_POSITIONING_WORDS,
  GROUP_IDS,
  LATER_GROUP_IDS,
  MACRO_SECTIONS,
  SECTION_INDICATORS,
  UNIT_SUFFIXES,
  cotCategoryLabel,
  cotReasonLabel,
  cotReportLabel,
} from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(HERE, 'fixtures', `${name}_2026_09_17.json`), 'utf-8'));

const EXTENDED = load('macro_extended');
const CURVE = load('macro_curve');
const NETLIQ = load('macro_net_liquidity');
const CALENDAR = load('macro_calendar');
const COT = load('cftc_positioning');
const DASHBOARDS = load('macro_dashboards');
// F185 : les trois groupes servis après le gel de septembre, corps réel des
// vraies routes (`gen_macro_profits_incertitude_2026_12_30.py`).
const LATER = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'macro_profits_incertitude_2026_12_30.json'), 'utf-8')
).EXTENDED;
const servedIndicators = (group) =>
  LATER_GROUP_IDS.includes(group) ? LATER.data[group].indicators : EXTENDED[group].data[group].indicators;

let failures = 0;
let checks = 0;

/**
 * Les séparateurs de milliers et le signe moins sont NORMALISÉS avant
 * comparaison, et c'est délibéré.
 *
 * `Intl.NumberFormat('fr-FR')` sépare les milliers par une espace fine
 * insécable (U+202F) et, selon la version d'ICU, rend le moins en U+2212. Ces
 * caractères sont invisibles dans le source de ce fichier : une attente écrite
 * avec une espace ordinaire échouerait sur une différence que personne ne peut
 * voir en relisant, et l'écrire avec le bon caractère invisible rendrait le
 * test illisible ET fragile au prochain ICU.
 *
 * Ce qui est vérifié ici est le CHIFFRE, son nombre de décimales, son signe et
 * son suffixe d'unité — pas le choix d'espace de la bibliothèque standard. Une
 * vraie régression de format (une décimale de trop, un « Md$ » devenu « M$ »,
 * un signe perdu) échoue toujours.
 */
function normalizeSpacing(value) {
  return JSON.stringify(value)
    .replace(/[\u202F\u00A0\u2009]/g, ' ')
    .replace(/\u2212/g, '-');
}

function check(label, actual, expected) {
  checks += 1;
  const ok = normalizeSpacing(actual) === normalizeSpacing(expected);
  if (!ok) {
    failures += 1;
    console.log(`  ✗ ${label}`);
    console.log(`      attendu : ${normalizeSpacing(expected)}`);
    console.log(`      obtenu  : ${normalizeSpacing(actual)}`);
  } else {
    console.log(`  ✓ ${label}`);
  }
}

const clone = (value) => JSON.parse(JSON.stringify(value));

/* ================================================================ UNITÉS */

console.log('\nUnités — le formateur se choisit sur l’`unit` servie, jamais sur la série voisine');

const rates = EXTENDED.rates.data.rates.indicators;
const liquidity = EXTENDED.liquidity.data.liquidity.indicators;
const cycle = EXTENDED.cycle.data.cycle.indicators;
const commodities = EXTENDED.commodities.data.commodities.indicators;
const credit = EXTENDED.credit.data.credit.indicators;
const stress = EXTENDED.stress.data.stress.indicators;

check('percent', formatUnitValue(rates.treasury_10y.value, 'percent'), '5,00 %');
check('percentage_points (règle de Sahm, négative)', formatUnitValue(cycle.sahm_rule.value, 'percentage_points'), '-0,07 pt');
check('binary : USREC à 0 se lit « Non », pas « 0,00 »', formatUnitValue(cycle.nber_recession.value, 'binary'), 'Non');
check('binary : 1 se lit « Oui »', formatUnitValue(1, 'binary'), 'Oui');
check('millions_usd → milliards (bilan de la Fed)', formatUnitValue(liquidity.fed_balance_sheet.value, 'millions_usd'), '6 740,6 Md$');
check('billions_usd sous 10 : deux décimales (ON RRP drainé à 0,276)', formatUnitValue(liquidity.rrp_on.value, 'billions_usd'), '0,28 Md$');
check('millions_usd sous 10 Md$ : deux décimales aussi', formatUnitValue(432, 'millions_usd'), '0,43 Md$');
check('billions_usd au-dessus de 10 : une décimale', formatUnitValue(2300, 'billions_usd'), '2 300,0 Md$');
check('persons (inscriptions hebdomadaires)', formatUnitValue(cycle.initial_claims.value, 'persons'), '196 000');
check('thousands_persons → millions (PAYEMS)', formatUnitValue(cycle.nonfarm_payrolls.value, 'thousands_persons'), '159,1 M');
check('thousands → millions (JOLTS)', formatUnitValue(cycle.job_openings.value, 'thousands'), '7,27 M');
check('index (VIX)', formatUnitValue(stress.vix.value, 'index'), '17,71');
check('usd_per_barrel', formatUnitValue(commodities.wti_spot.value, 'usd_per_barrel'), '107,02 $/bbl');
check('usd_per_mmbtu', formatUnitValue(commodities.henry_hub_spot.value, 'usd_per_mmbtu'), '2,97 $/MMBtu');
check('usd_per_metric_ton (cuivre)', formatUnitValue(commodities.copper_price.value, 'usd_per_metric_ton'), '13 543 $/t');
check('valeur absente : tiret, jamais zéro', formatUnitValue(null, 'percent'), '—');
check('zéro réel : servi, jamais masqué', formatUnitValue(0, 'percent'), '0,00 %');

// LA GARDE QUI COMPTE : une unité que le back ajouterait sans que cette table
// la connaisse tomberait dans le `default` et s'afficherait en nombre nu,
// silencieusement. On énumère donc les unités RÉELLEMENT servies et on exige
// qu'elles soient toutes déclarées.
const servedUnits = new Set();
for (const group of GROUP_IDS) {
  for (const entry of Object.values(EXTENDED[group].data[group].indicators)) {
    if (entry.unit) servedUnits.add(entry.unit);
  }
}
check('12 unités distinctes servies par les sept groupes', servedUnits.size, 12);
check(
  'toutes les unités servies sont déclarées dans UNIT_SUFFIXES',
  [...servedUnits].filter((unit) => !(unit in UNIT_SUFFIXES)),
  []
);

console.log('\nLiquidité nette — millions servis, milliers de milliards affichés');

const netLiq = netLiquidityHeadline(liquidity.net_liquidity);
check('unité servie', liquidity.net_liquidity.unit, 'millions_usd');
check('valeur servie, en millions', liquidity.net_liquidity.value, 5896482);
check('affichée en milliers de milliards', netLiq.valueText, '5,90 Bn $');
check('libellé de l’échelle, en clair', netLiq.unitText, 'milliers de milliards de dollars');
check('formateur direct', formatTrillionsFromMillions(5896482), '5,90 Bn $');
// Le formateur générique des autres séries `millions_usd` est juste, mais pas
// lisible pour cette grandeur : c'est pour ça que les deux coexistent.
check(
  'le formateur générique donnerait autre chose',
  formatUnitValue(5896482, 'millions_usd'),
  '5 896,5 Md$'
);
check('les deux ne se confondent pas', netLiq.valueText === formatUnitValue(5896482, 'millions_usd'), false);

// `RRPONTSYD` est en MILLIARDS quand ses deux voisines sont en millions : la
// composante se formate dans SON unité, et la soustraction se vérifie sur la
// valeur convertie. C'est l'écart qui aurait fait servir 8 125 579 M$ au lieu
// de 5 898 267 M$ au 2023-01-04 côté back.
const [bs, tga, rrp] = netLiq.components;
check('composante bilan en Md$', bs.text, '6 740,6 Md$');
check('composante TGA en Md$', tga.text, '843,7 Md$');
check('l’échelle décide de la précision : trois ordres de grandeur, trois lectures justes', [bs.text, tga.text, rrp.text], ['6 740,6 Md$', '843,7 Md$', '0,43 Md$']);
// LE PIÈGE D'UNITÉ QUE CE CONTRÔLE A ATTRAPÉ. La SÉRIE `rrp_on` du groupe est
// en milliards (0,276 Md$ au 2026-09-17) ; la COMPOSANTE `rrp` de la liquidité
// nette est déjà convertie en millions par le back (432 M$ au 2026-09-09).
// Deux champs, deux unités, un seul nom de mesure — et convertir deux fois
// donnait 5 464 914 M$ au lieu de 5 896 482 M$, soit 7 % d'écart : un chiffre
// parfaitement plausible.
check('composante ON RRP servie en MILLIONS, déjà convertie', [rrp.value, rrp.unit, rrp.text], [432, 'millions_usd', '0,43 Md$']);
check('la SÉRIE rrp_on, elle, est en milliards', [liquidity.rrp_on.value, liquidity.rrp_on.unit], [0.276, 'billions_usd']);
check(
  'la soustraction se recompose SANS reconversion',
  Math.round(bs.value - tga.value - rrp.value),
  5896482
);
check('signes des composantes', netLiq.components.map((c) => c.sign), ['+', '−', '−']);
check('séries FRED nommées', netLiq.components.map((c) => c.seriesId), ['WALCL', 'WDTGAL', 'RRPONTSYD']);

/* ========================================================== VARIATIONS */

console.log('\nVariations — un taux en points, un niveau en pourcentage');

check('un taux est `rate_like` (change_*_pct tous nuls)', isRateLike(rates.treasury_10y), true);
check('un niveau ne l’est pas', isRateLike(cycle.initial_claims), false);
check('la liquidité nette ne l’est pas', isRateLike(liquidity.net_liquidity), false);
check('taux 10 ans, 1 an : en POINTS', changeView(rates.treasury_10y, '1y').text, '+0,95 pt');
check('taux 10 ans, 3 mois', changeView(rates.treasury_10y, '3mo').text, '+0,53 pt');
check('EFFR, 1 an : baisse en points', changeView(rates.effr, '1y').text, '-0,70 pt');
// Un zéro RÉEL est servi, jamais masqué — mais il ne prend PAS de « + » : un
// « +0,00 » annoncerait une hausse là où il n'y a pas de mouvement.
check('EFFR, 3 mois : zéro réel, sans signe', changeView(rates.effr, '3mo').text, '0,00 pt');
check('inscriptions, 1 an : en POURCENTAGE', changeView(cycle.initial_claims, '1y').text, '-24,32 %');
check('liquidité nette, 1 an : en POURCENTAGE', changeView(liquidity.net_liquidity, '1y').text, '-0,43 %');
check('WTI, 1 an', changeView(commodities.wti_spot, '1y').text, '+68,11 %');
check('horizon inconnu : rien', changeView(rates.treasury_10y, '5y'), null);
check(
  'les deux termes absents : texte nul, pas « 0 »',
  changeView({ change_1y_abs: null, change_1y_pct: null }, '1y').text,
  null
);

/* =================================================== ÉCHANTILLONNAGE */

console.log('\nÉchantillonnage — une sparkline quotidienne n’est PAS quotidienne');

check('weekly_last', historySamplingText(rates.treasury_10y), '12 mois · dernier point de chaque semaine');
check('native, hebdomadaire', historySamplingText(liquidity.fed_balance_sheet), '12 mois · hebdomadaire');
check('native, mensuel', historySamplingText(cycle.nonfarm_payrolls), '12 mois · mensuel');
check('native, trimestriel (SLOOS)', historySamplingText(credit.sloos_ci_large), '12 mois · trimestriel');

// LA GARDE DU POINT 4 DU CHANTIER. 39 séries sur 64 sont quotidiennes ET
// échantillonnées à la semaine : aucune de leurs légendes ne doit contenir le
// mot « quotidien », sans quoi la légende contredirait la courbe.
const dailySeries = [];
for (const group of GROUP_IDS) {
  for (const [key, entry] of Object.entries(EXTENDED[group].data[group].indicators)) {
    if (entry.frequency === 'daily') dailySeries.push([group, key, entry]);
  }
}
check('39 séries quotidiennes servies', dailySeries.length, 39);
check(
  'toutes échantillonnées à la semaine par le back',
  dailySeries.filter(([, , entry]) => entry.history_sampling !== 'weekly_last').map(([g, k]) => `${g}/${k}`),
  []
);
check(
  'AUCUNE légende de série quotidienne ne dit « quotidien »',
  dailySeries
    .filter(([, , entry]) => (historySamplingText(entry) ?? '').includes('quotidien'))
    .map(([g, k]) => `${g}/${k}`),
  []
);
// Et l'inverse : une série réellement quotidienne dans son historique natif
// aurait bien le droit de le dire. La branche existe et est atteignable.
check(
  'une série native quotidienne le dirait',
  historySamplingText({ history_sampling: 'native', frequency: 'daily' }),
  '12 mois · quotidien'
);

/* ============================================================== COURBE */

console.log('\nCourbe des taux — alignement PAR MATURITÉ, jamais par index');

const curve = alignCurve(CURVE.latest);
const TENORS = ['1M', '3M', '6M', '1Y', '2Y', '3Y', '5Y', '7Y', '10Y', '20Y', '30Y'];

check('onze maturités', curve.rows.length, 11);
check('triées par années croissantes', curve.rows.map((r) => r.tenor), TENORS);
check('séance de référence', [curve.asOf, curve.referenceTenor], ['2026-09-15', '10Y']);
check('trois courbes nominales', curve.curves.map((c) => c.key), ['as_of', '1m_ago', '1y_ago']);
check('libellés', curve.curves.map((c) => c.label), ['Aujourd’hui', '−1 mois', '−1 an']);
check('champs de données distincts', curve.curves.map((c) => c.field), ['asOf', 'm1', 'y1']);

// L'INVARIANT CENTRAL : la valeur posée sur la ligne « 10Y » est bien celle du
// 10 ans de chaque courbe, et pas celle d'un voisin décalé.
const FIELD_BY_KEY = { as_of: 'asOf', '1m_ago': 'm1', '1y_ago': 'y1' };
const misaligned = [];
for (const curveKey of ['as_of', '1m_ago', '1y_ago']) {
  for (const point of CURVE.latest.data.curves[curveKey].nominal) {
    const row = curve.rows.find((r) => r.tenor === point.tenor);
    const served = point.value === null ? null : point.value;
    if (!row || row[FIELD_BY_KEY[curveKey]] !== served) misaligned.push(`${curveKey}/${point.tenor}`);
  }
}
check('chaque valeur servie retrouve SA maturité, sur les trois courbes', misaligned, []);
check('10 ans aujourd’hui', curve.rows.find((r) => r.tenor === '10Y').asOf, 5.0);
check('10 ans il y a un mois', curve.rows.find((r) => r.tenor === '10Y').m1, 4.68);
check('10 ans il y a un an', curve.rows.find((r) => r.tenor === '10Y').y1, 4.05);

// Les TIPS ne sont cotés QU'À 5, 10 et 30 ans : les lignes intermédiaires
// portent `real: null`, et c'est une absence de COTATION, pas un trou.
check('TIPS présents', curve.hasReal, true);
check(
  'TIPS cotés à 5, 10 et 30 ans seulement',
  curve.rows.filter((r) => r.real !== null).map((r) => [r.tenor, r.real]),
  [['5Y', 2.42], ['10Y', 2.62], ['30Y', 3.07]]
);
check(
  'le 7 ans et le 20 ans n’ont pas de TIPS',
  curve.rows.filter((r) => ['7Y', '20Y'].includes(r.tenor)).map((r) => r.real),
  [null, null]
);

// Écarts recalculés SUR LA COURBE SERVIE, donc sur la même séance que le
// graphique — et ils diffèrent des séries T10Y2Y / T10Y3M de FRED, qui portent
// une autre séance. Les deux sont affichés et nommés.
check('écarts recalculés sur la courbe', spreadRows(curve.spreads).map((s) => s.text), ['+0,33 pt', '+0,89 pt']);
check(
  '10Y − 2Y se recompose depuis la courbe servie',
  Number((curve.rows.find((r) => r.tenor === '10Y').asOf - curve.rows.find((r) => r.tenor === '2Y').asOf).toFixed(2)),
  curve.spreads['10Y_2Y']
);
check(
  'la série T10Y2Y du groupe porte une AUTRE séance et une autre valeur',
  [rates.spread_10y_2y.date, rates.spread_10y_2y.value, curve.asOf, curve.spreads['10Y_2Y']],
  ['2026-09-16', 0.27, '2026-09-15', 0.33]
);

// La séance est calée sur le 10 ans : le −1 mois visait le 2026-08-15 (un
// samedi) et rend le 2026-08-14. Ce décalage est DIT, pas corrigé.
check('−1 mois : séance décalée, et signalée', [curve.curves[1].targetDate, curve.curves[1].date, curve.curves[1].shifted], ['2026-08-15', '2026-08-14', true]);
check('aujourd’hui : aucun décalage', curve.curves[0].shifted, false);
check('aucune maturité manquante à cette séance', curve.curves.map((c) => missingTenorsText(c)), [null, null, null]);

console.log('\nCourbe de 1995 — la fixture qui attrape un alignement par index');

const curve1995 = alignCurve(CURVE.date_1995_06_15);
check('même axe de onze maturités', curve1995.rows.map((r) => r.tenor), TENORS);
// Le 1 mois n'est publié qu'à partir de 2001 : les TROIS séances le rendent
// nul. Un `zip` par index aurait décalé toute la courbe d'un cran, et le
// résultat aurait été plausible — c'est exactement ce que ce cas verrouille.
check(
  'le 1 mois est nul sur les trois séances',
  (({ tenor, asOf, m1, y1 }) => ({ tenor, asOf, m1, y1 }))(curve1995.rows[0]),
  { tenor: '1M', asOf: null, m1: null, y1: null }
);
check('le 3 mois porte bien SA valeur, non décalée', curve1995.rows[1].asOf, 5.65);
check('le 30 ans porte bien SA valeur', curve1995.rows[10].asOf, 6.61);
check('aucun TIPS en 1995', curve1995.hasReal, false);
check('maturités réelles manquantes, servies par le back', curve1995.missingRealTenors, ['5Y', '10Y', '30Y']);
check(
  'la phrase nomme les maturités absentes des deux courbes',
  missingTenorsText(curve1995.curves[0]),
  'Aujourd’hui — maturités non cotées à cette séance (nominale : 1M ; réelle (TIPS) : 5Y, 10Y, 30Y).'
);
check('date demandée relayée', [curve1995.asOf, curve1995.requestedDate], ['1995-06-15', '1995-06-15']);
check('courbe absente : rien, pas une exception', alignCurve({ data: {} }), null);

/* ================================================== FOURCHETTE CIBLE FED */

console.log('\nFourchette cible de la Fed — deux séries, une tuile');

const range = fedTargetRange(rates);
check('bornes', [range.lower, range.upper], [3.75, 4.0]);
check('affichage', range.text, '3,75 – 4,00 %');
check('même date pour les deux bornes', range.dateText, '17/09/2026');
check('séries nommées', range.seriesIds, ['DFEDTARL', 'DFEDTARU']);
check(
  'une borne absente : tiret, jamais une fourchette à moitié inventée',
  fedTargetRange({ fed_target_lower: { value: 3.75, date: '2026-09-17' }, fed_target_upper: { value: null, date: '2026-09-17' } }).text,
  '—'
);
check('aucune des deux : rien', fedTargetRange({}), null);

/* ============================================================== GROUPES */

console.log('\nGroupes — état lu AVANT toute erreur de transport');

for (const group of GROUP_IDS) {
  check(`${group} : status ok`, EXTENDED[group].data[group].status, 'ok');
}
check(
  'un appel par groupe : chaque réponse ne porte QUE son groupe',
  GROUP_IDS.map((group) => Object.keys(EXTENDED[group].data)),
  GROUP_IDS.map((group) => [group])
);

const creditView = groupView(EXTENDED.credit, 'credit', SECTION_INDICATORS.credit);
check('crédit : 12 tuiles', creditView.indicators.length, 12);
check('crédit : état', creditView.state, 'ok');
check('crédit : aucune valeur manquante', creditView.missingCount, 0);
check('enveloppe : source et cache relayés', [creditView.source, creditView.cached], ['fred', true]);

const ratesView = groupView(EXTENDED.rates, 'rates', SECTION_INDICATORS.courbe);
check(
  'la section Courbe ne tuile PAS les onze maturités (elles sont le graphique)',
  ratesView.indicators.map((i) => i.key),
  ['effr', 'sofr', 'iorb', 'spread_10y_2y', 'spread_10y_3m']
);

// `unavailable` est un 200 et une limite, jamais un incident à retenter.
const unavailable = groupView(
  { source: 'none', data: { cycle: { label: 'Cycle', status: 'unavailable', unavailable_reason: 'fred_key_missing', indicators: {} } } },
  'cycle',
  SECTION_INDICATORS.cycle
);
check('clé FRED absente : état `unavailable`', unavailable.state, 'unavailable');
check(
  'et la raison est traduite, pas relayée en machine',
  unavailable.unavailableReasonLabel,
  'La clé FRED n’est pas configurée côté back : aucune série n’a été demandée.'
);

// `partial` n'efface PAS le contenu : une série en panne ne doit pas cacher les
// autres.
const partialPayload = clone(EXTENDED.stress);
partialPayload.data.stress.status = 'partial';
partialPayload.data.stress.indicators.stlfsi.value = null;
const partial = groupView(partialPayload, 'stress', SECTION_INDICATORS.stress);
check('partiel : l’état reste `ok`, le contenu vit', partial.state, 'ok');
check('partiel : les quatre tuiles restent', partial.indicators.length, 4);
check('partiel : la valeur nulle est comptée', partial.missingCount, 1);
check('partiel : la phrase est là', partial.statusLabel, 'Groupe partiel : une série au moins est indisponible chez FRED.');
check('partiel : la tuile nulle affiche un tiret', partial.indicators.find((i) => i.key === 'stlfsi').valueText, '—');

// Cascade des libellés : court local → servi → rien.
check('libellé court local', indicatorView(rates.treasury_10y, 'treasury_10y').label, '10 ans');
check('libellé servi conservé en entier', indicatorView(rates.treasury_10y, 'treasury_10y').fullLabel, 'Rendement du Trésor US à 10 ans');
check(
  'clé inconnue MAIS libellé servi : rendue avec le libellé du back',
  indicatorView({ value: 1, date: '2026-09-17', unit: 'percent', label: 'Série neuve du back' }, 'serie_neuve').label,
  'Série neuve du back'
);
check(
  'clé inconnue ET libellé absent : rien, jamais l’identifiant machine',
  indicatorView({ value: 1, date: '2026-09-17', unit: 'percent' }, 'serie_muette'),
  null
);
check('entrée absente : rien', indicatorView(undefined, 'treasury_10y'), null);

/* ========================================================= LICENCE ICE */

console.log('\nLicence ICE — dite là où elle mord, y compris sur la série déjà affichée');

const iceNotes = distinctNotes(creditView.indicators);
check('une seule phrase distincte, pas douze', iceNotes.length, 1);
check(
  'la phrase est celle du back, verbatim',
  iceNotes[0].text,
  'Série ICE BofA : depuis avril 2026, FRED ne diffuse que 3 ans d’historique (licence ICE). Premier point mesuré : 2023-09-18.'.replace('’', "'")
);
check('six séries concernées', iceNotes[0].keys.length, 6);
// LE POINT DU CHANTIER : `high_yield_spread` est la clé HISTORIQUE, déjà
// affichée par la page d'avant, qui taisait sa limite de trois ans.
check('dont `high_yield_spread`, déjà affichée avant ce chantier', iceNotes[0].keys.includes('high_yield_spread'), true);
check(
  'les six, nommées',
  iceNotes[0].keys,
  ['ig_oas', 'bbb_oas', 'high_yield_spread', 'ccc_oas', 'em_corp_oas', 'euro_hy_oas']
);
check(
  'les séries Moody’s et SLOOS ne portent pas la note ICE',
  ['moodys_aaa', 'moodys_baa', 'sloos_ci_large'].map((key) => credit[key].note ?? null),
  [null, null, null]
);
check('aucune note ailleurs que dans le crédit', groupView(EXTENDED.rates, 'rates').notes.length, 0);

/* =============================================== LIQUIDITÉ, SÉRIE LONGUE */

console.log('\nSérie longue de liquidité nette — la soustraction se vérifie point par point');

const longSeries = netLiquidityView(NETLIQ);
check('état', longSeries.state, 'ok');
check('102 mercredis', [longSeries.count, longSeries.points.length], [102, 102]);
check('fenêtre servie', [longSeries.firstText, longSeries.lastText], ['18/09/2024', '09/09/2026']);
// Chaque point recompose sa propre valeur, ON RRP converti de milliards en
// millions. Un point qui ne recompose pas signalerait une conversion perdue.
const badPoints = longSeries.points.filter((p) => p.recomputed === null || Math.abs(p.recomputed - p.value) > 0.5);
check('les 102 points recomposent leur valeur', badPoints.length, 0);
check('échelle du graphique, en milliers de milliards', Number(longSeries.points.at(-1).trillions.toFixed(6)), 5.896482);
check('deux mercredis écartés dans la fenêtre', longSeries.datesSkipped, ['2024-12-25', '2025-01-01']);
check(
  'et ils sont DITS',
  longSeries.skippedText,
  '2 mercredis écartés faute des trois composantes au même jour : 01/01/2025, 25/12/2024.'
);
check('méthode relayée verbatim', longSeries.method.startsWith('WALCL (niveau du mercredi, M$)'), true);

// La liste du GROUPE couvre tout l'historique, presque entièrement d'avant la
// facilité ON RRP permanente. On sert le compte et les plus récentes, jamais
// les 353 dates.
check('321 mercredis écartés sur tout l’historique', netLiq.datesSkipped.length, 321);
check(
  'le résumé donne le compte et les plus récents, pas la liste',
  netLiq.skippedText,
  '321 mercredis écartés faute des trois composantes au même jour, dont les plus récents : 05/03/2025, 26/02/2025, 19/02/2025.'
);
check('aucune date écartée : rien', skippedDatesText([]), null);
check(
  'un seul mercredi : le singulier',
  skippedDatesText(['2025-01-01']),
  '1 mercredi écarté faute des trois composantes au même jour : 01/01/2025.'
);

/* =========================================================== CALENDRIER */

console.log('\nCalendrier — « dans N jours », et AUCUNE heure');

const calendar = calendarView(CALENDAR);
check('17 publications', calendar.rows.length, 17);
check('fenêtre', calendar.windowText, 'du 17/09/2026 au 17/10/2026');
check('11 releases suivies', calendar.trackedCount, 11);
check('aujourd’hui', daysAheadText(0), 'aujourd’hui');
check('demain', daysAheadText(1), 'demain');
check('dans 7 jours', daysAheadText(7), 'dans 7 jours');
check('valeur absente', daysAheadText(null), '—');
check('première ligne', [calendar.rows[0].dateText, calendar.rows[0].daysAheadText], ['17/09/2026', 'aujourd’hui']);
check('libellé français servi par le back', calendar.rows[0].label, 'Mises en chantier (New Residential Construction)');
// `days_ahead` VIENT DU BACK. Le recalculer depuis l'horloge du navigateur
// ferait diverger les deux d'un jour selon le fuseau — la même règle que
// `data_age_days`.
check(
  'chaque « dans N jours » dérive du `days_ahead` servi',
  calendar.rows.every((row, i) => row.daysAhead === CALENDAR.data.releases[i].days_ahead),
  true
);
// AUCUNE HEURE, nulle part. L'API FRED n'en sert pas.
const TIME_PATTERN = /\b\d{1,2}\s?[:h]\s?\d{2}\b/;
check(
  'aucune heure dans les lignes rendues',
  calendar.rows.filter((row) => TIME_PATTERN.test(`${row.dateText} ${row.label} ${row.daysAheadText}`)).map((r) => r.label),
  []
);
check('non tronqué : aucune phrase de troncature', [calendar.truncated, calendar.truncatedText], [false, null]);

const truncatedPayload = clone(CALENDAR);
truncatedPayload.data.truncated = true;
truncatedPayload.data.fred_rows_read = 3000;
truncatedPayload.data.fred_rows_total = 4210;
check(
  'tronqué : la phrase dit combien elle cache',
  calendarView(truncatedPayload).truncatedText,
  'Le calendrier FRED a été lu sur trois pages au plus : 3 000 lignes sur 4 210. Des publications plus lointaines peuvent manquer.'
);
check('fenêtre vide : état vide, pas une erreur', calendarView({ data: { releases: [], window: null } }).state, 'empty');

/* ======================================================== POSITIONNEMENT */

console.log('\nPositionnement COT — centile, fenêtre, âge de la donnée');

const positioning = positioningView(COT.all);
check('neuf contrats', positioning.contracts.length, 9);
check('tous servis', [positioning.servedCount, positioning.unavailableCount], [9, 0]);
check('deux rapports lus', positioning.reports.length, 2);
check(
  'et nommés, catégorie comprise',
  positioning.reports.map((r) => [r.label, r.categoryLabel]),
  [
    ['Traders in Financial Futures, futures seuls', 'Fonds à levier (leveraged funds)'],
    ['Disaggregated, futures seuls', 'Gérants de capitaux (managed money)'],
  ]
);

const es = positioning.contracts.find((c) => c.key === 'ES');
const gc = positioning.contracts.find((c) => c.key === 'GC');
const hg = positioning.contracts.find((c) => c.key === 'HG');

check('ES : catégorie servie nommée', es.categoryLabel, 'Fonds à levier (leveraged funds)');
check('ES : rapport nommé', es.reportLabel, 'Traders in Financial Futures, futures seuls');
check('ES : net', [es.net, es.netText], [-341104, '-341 104']);
check('ES : variation hebdomadaire', [es.netChange, es.netChangeText], [-23540, '-23 540']);
check('ES : part de l’intérêt ouvert', es.netPctOiText, '-16,46 %');
check('ES : rattachement au portefeuille', es.yahooSymbol, 'ES=F');
// Le Legacy a été écarté côté back parce que son net non-commercial écrase
// deux catégories opposées. La seconde catégorie est donc SERVIE et affichée.
check('ES : seconde catégorie servie', [es.secondary.categoryLabel, es.secondary.netText], ['Gérants d’actifs (asset managers)', '+912 361']);
check('GC : rapport Disaggregated, donc aucune seconde catégorie', [gc.reportLabel, gc.secondary], ['Disaggregated, futures seuls', null]);
check('GC : catégorie servie', gc.categoryLabel, 'Gérants de capitaux (managed money)');

console.log('\n  Centiles et fenêtres');
check('ES : centile 49,0', [es.gauge.percentile, es.gauge.fraction, es.gauge.text], [49.0, 0.49, '49,0 / 100']);
// 100 se produit RÉELLEMENT : le cuivre est au plus haut net de sa fenêtre de
// trois ans au 2026-09-08. Ce n'est pas une saturation à écrêter.
check('HG : centile 100 — plus haut net de la fenêtre', [hg.gauge.percentile, hg.gauge.fraction], [100.0, 1]);
check('HG : et le net courant EST le maximum de la fenêtre', [hg.net, hg.gauge.window.net_max], [82154, 82154]);
check('ES : fenêtre', es.gauge.windowText, '157 rapports depuis le 09/09/2023');
check('ES : bornes de la fenêtre', es.gauge.rangeText, '-515 520 à -188 500 contrats');
check(
  'les neuf contrats partagent la même fenêtre de 157 rapports',
  [...new Set(positioning.contracts.map((c) => c.gauge.window.reports))],
  [157]
);
check(
  'historique insuffisant : jauge nulle et raison traduite',
  (() => {
    const g = percentileGauge({ percentile_3y: null, percentile_unavailable_reason: 'insufficient_history', window_3y: null });
    return [g.fraction, g.text, g.reasonLabel];
  })(),
  [null, '—', 'Moins de 150 rapports sur trois ans : le centile n’est pas calculé.']
);
check(
  'rapport précédent absent : variation nulle et raison traduite',
  cotReasonLabel('previous_report_missing'),
  'Rapport précédent absent : la variation hebdomadaire n’est pas calculée.'
);

console.log('\n  Âge de la donnée — mardi arrêté, vendredi publié');
check('ES : phrase d’âge complète', es.ageText, 'arrêté le 08/09/2026 (mardi) · publication habituelle le 11/09/2026 · 9 jours');
check('ES : âge servi par le back, pas recalculé', es.dataAgeDays, COT.all.data.contracts[0].data_age_days);
check(
  'les neuf contrats portent le même âge et la même date de rapport',
  [
    [...new Set(positioning.contracts.map((c) => c.dataAgeDays))],
    [...new Set(positioning.contracts.map((c) => c.reportDateText))],
  ],
  [[9], ['08/09/2026']]
);
check('âge d’un jour : le singulier', dataAgeText({ report_date: '2026-09-15', typical_release_date: '2026-09-18', data_age_days: 1 }).endsWith('· 1 jour'), true);
check('date de rapport absente : rien', dataAgeText({ data_age_days: 9 }), null);

// Un rapport en panne met ses SEULS contrats en `unavailable` : le reste vit.
const brokenPayload = clone(COT.all);
brokenPayload.data.contracts[0].status = 'unavailable';
brokenPayload.data.contracts[0].unavailable_reason = 'report_unreachable';
const broken = positioningView(brokenPayload);
check('un contrat en panne : les huit autres restent servis', [broken.servedCount, broken.unavailableCount], [8, 1]);
check(
  'et sa raison est traduite',
  broken.contracts.find((c) => c.key === 'ES').unavailableReasonLabel,
  'Rapport CFTC injoignable.'
);
check('aucun contrat : état vide', positioningView({ data: { contracts: [] } }).state, 'empty');
check('catégorie inconnue : rien, jamais la clé machine', cotCategoryLabel('producers'), null);
check('rapport inconnu : rien', cotReportLabel('legacy'), null);

/* ============================================ VOCABULAIRE DU POSITIONNEMENT */

console.log('\nVocabulaire — le COT est une MESURE, pas un avis');

// Les commentaires sont retirés avant le grep : un commentaire n'est pas rendu
// à l'écran, et les docstrings de ce chantier EXPLIQUENT précisément pourquoi
// ces mots sont bannis — les y interdire rendrait la règle indocumentable. Ce
// qui est greppé est ce que le lecteur peut lire.
function strippedSource(...paths) {
  return paths
    .map((path) => readFileSync(join(HERE, '..', 'src', ...path), 'utf-8'))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .toLowerCase();
}

const POSITIONING_SOURCE = strippedSource(
  ['components', 'macro', 'PositioningSection.jsx'],
  ['components', 'macro', 'PercentileGauge.jsx']
);
const POSITIONING_LABELS = JSON.stringify([
  cotCategoryLabel('managed_money'),
  cotCategoryLabel('leveraged_funds'),
  cotCategoryLabel('asset_managers'),
  cotReportLabel('traders_in_financial_futures_futures_only'),
  cotReportLabel('disaggregated_futures_only'),
  cotReasonLabel('report_unreachable'),
  cotReasonLabel('insufficient_history'),
  cotReasonLabel('previous_report_missing'),
]).toLowerCase();

for (const word of FORBIDDEN_POSITIONING_WORDS) {
  check(
    `« ${word} » absent des libellés et du rendu`,
    POSITIONING_LABELS.includes(word) || POSITIONING_SOURCE.includes(word),
    false
  );
}
// Et aucune couleur directionnelle : `pnlTextHex` et `heatmapColors` sont les
// deux fonctions du dépôt qui peignent un signe en vert ou en rouge.
check(
  'aucune couleur de signe dans le panneau de positionnement',
  ['pnltexthex', 'heatmapcolors', 'greenmid', 'redmid', 'greenstrong', 'redstrong'].filter((token) =>
    POSITIONING_SOURCE.includes(token)
  ),
  []
);
// Même règle sur les tuiles d'indicateur : soixante-quatre séries dont aucune
// n'a de convention de sens universelle.
check(
  'aucune couleur de signe sur les tuiles d’indicateur',
  ['pnltexthex', 'heatmapcolors'].filter((token) =>
    strippedSource(['components', 'macro', 'IndicatorTile.jsx'], ['components', 'macro', 'Sparkline.jsx']).includes(token)
  ),
  []
);

/* ======================================== POLITIQUE MONÉTAIRE (CONTRÔLE) */

console.log('\nPolitique monétaire — la section existante relue contre le back d’aujourd’hui');

const eu = DASHBOARDS.eu.data;
const us = DASHBOARDS.us.data;
const dfr = policyRateView(eu.ecb_main_rate, { fallbackLabel: 'Taux directeur BCE' });
const mrr = policyRateView(eu.ecb_mrr);
const fedFunds = policyRateView(us.fed_funds_rate, { fallbackLabel: 'Taux des fonds fédéraux' });

// `ecb_main_rate` ne pointe PLUS sur la MRR : le back a changé la série sous
// une clé stable. Le libellé servi est ce qui rend le consommateur juste.
check('la clé `ecb_main_rate` sert la FACILITÉ DE DÉPÔT', dfr.seriesId, 'FM.D.U2.EUR.4F.KR.DFR.LEV');
check('et son libellé servi le dit', dfr.label, 'Taux directeur BCE : facilité de dépôt (DFR)');
check('DFR au 2026-09-17', [dfr.valueText, dfr.dateText], ['2,50 %', '17/09/2026']);
check('la MRR est servie À PART, sous sa propre clé', mrr.seriesId, 'FM.D.U2.EUR.4F.KR.MRR_FR.LEV');
check('MRR au 2026-09-17', mrr.valueText, '2,65 %');
check('les deux ne sont PAS le même taux', dfr.value === mrr.value, false);
check(
  'le corridor se lit : 15 points de base',
  ecbCorridorText(eu.ecb_main_rate, eu.ecb_mrr),
  'MRR 2,65 % · +15 pb au-dessus de la facilité de dépôt'
);
check('MRR absente : aucun corridor inventé', ecbCorridorText(eu.ecb_main_rate, undefined), null);

// `fed_funds_rate` est FEDFUNDS, la MOYENNE MENSUELLE : son libellé servi le
// dit, et sa date est en retard d'un mois et demi sur le taux du jour.
check('la clé `fed_funds_rate` sert FEDFUNDS', fedFunds.seriesId, 'FEDFUNDS');
check('et son libellé servi dit « moyenne mensuelle »', fedFunds.label, 'Taux effectif des fonds fédéraux (moyenne mensuelle)');
check('sa dernière observation date du mois précédent', fedFunds.dateText, '01/08/2026');
check(
  'le taux du JOUR est EFFR, servi par le groupe `rates`, et plus récent',
  [rates.effr.date > us.fed_funds_rate.date, rates.effr.value, us.fed_funds_rate.value],
  [true, 3.63, 3.63]
);
check('les deux taux directeurs sont `rate_like`', [dfr.rateLike, fedFunds.rateLike], [true, true]);
check('entrée absente : rien', policyRateView(undefined), null);

/* ============================================================ STRUCTURE */

console.log('\nStructure de la page — une requête par section, jamais plus');

// Le compteur a bougé 12 → 14 avec les deux sections énergie (pétrole et gaz),
// délibérément : deux rapports EIA, deux routes, deux régimes de fraîcheur, donc
// deux sections d'une requête chacune. Leur logique propre est vérifiée par
// `npm run check:energy` ; ici on ne verrouille que la STRUCTURE de la page.
// Puis 14 → 16 avec les deux axes du RÉGIME (F8, 2026-11-16) : deux routes
// `/macro/us/regime/*`, donc deux sections d'une requête chacune, et aucune ne
// demande de groupe étendu — la garde du budget FRED ci-dessous est intacte.
// Leur logique propre est vérifiée par `npm run check:macro-regime`.
// Puis 16 → 17 avec la courbe des taux ZONE EURO (F10, 2026-11-16) : une route
// `/macro/eu/curve` (BCE, pas FRED), une section d'une requête, aucun groupe
// étendu. Logique propre vérifiée par `npm run check:macro-eu-curve`.
// Puis 17 → 18 avec GDPNow (R24-2, 2026-11-17) : une route `/macro/us/gdpnow`,
// une ESTIMATION DE MODÈLE (deux appels FRED cachés 1 h et le classeur de la
// Fed d'Atlanta, aucun groupe étendu). Logique propre vérifiée par
// `npm run check:macro-gdpnow`.
// Puis 18 → 19 avec les primary dealers (R55-2, 2026-11-17) : une route
// `/macro/primary-dealers/positions` (NY Fed, pas FRED), une section d'une
// requête, aucun groupe étendu — la garde du budget FRED ci-dessous est
// intacte. Logique propre vérifiée par `npm run check:macro-primary-dealers`.
// Puis 19 → 20 avec les détroits (R60-2, 2026-11-18) : une route
// `/macro/portwatch/chokepoints` (FMI PortWatch, pas FRED), une section d'une
// requête, aucun groupe étendu — la garde du budget FRED ci-dessous est
// intacte. Logique propre vérifiée par `npm run check:macro-chokepoints`.
// Puis 20 → 21 avec les révisions des chiffres publiés (R61-2, 2026-11-18) :
// une route `/macro/us/revisions/{clé}` (UN appel FRED par série choisie, en
// temps réel), aucun groupe étendu — la garde du budget FRED ci-dessous est
// intacte. Logique propre vérifiée par `npm run check:macro-revisions`.
// Puis 21 → 22 avec les titres détenus par la Fed (R59-2, 2026-11-18) : une
// route `/macro/soma/holdings` (NY Fed, pas FRED), une section d'une requête,
// aucun groupe étendu — la garde du budget FRED ci-dessous est intacte.
// Logique propre vérifiée par `npm run check:macro-fed-holdings`.
// Puis 22 → 23 avec les positions vendeuses déclarées au Royaume-Uni et au
// Danemark (F112) : une route `/short-positions/aggregated` (pas FRED), une
// section d'une requête, aucun groupe étendu.
// Puis 23 → 24 avec le risque géopolitique (F119) : une route
// `/macro/geopolitical-risk` (fichiers des auteurs, pas FRED), une section d'une
// requête, aucun groupe étendu. Logique vérifiée par `check:macro-geopolitical`.
// Puis 25 → 27 avec la BRI (back #1450) : `/macro/bis/policy-rates` et
// `/macro/bis/credit` (notre base, pas FRED), deux sections d'une requête,
// aucun groupe étendu. Puis 27 → 29 avec le Trésor américain (P25/R127) et
// l'OFR (R128) : deux routes hors FRED, aucun groupe étendu, vérifiés par
// `tests/liquiditeTresorOfr.test.jsx`. Puis 29 → 32 avec F185 : profits,
// incertitude et incertitude par sujet, UN groupe étendu chacune (les trois
// groupes servis après le gel de septembre, `LATER_GROUP_IDS`).
check('trente-deux sections', MACRO_SECTIONS.length, 32);
check(
  'vingt-deux sections ne demandent AUCUN groupe étendu (tableaux de bord et panneaux propres)',
  MACRO_SECTIONS.filter((s) => s.group === null).map((s) => s.id),
  [
    'politique',
    'courbe-euro',
    'inflation',
    'taux-directeurs',
    'credit-pib',
    'titres-fed',
    'tresor-us',
    'activite',
    'eurostat-pays',
    'pib-temps-reel',
    'revisions',
    'regime-stress',
    'regime-inflation',
    'ofr',
    'petrole',
    'gaz',
    'detroits',
    'geopolitique',
    'publications',
    'positionnement',
    'primary-dealers',
    'vendeuses-europe',
  ]
);
check(
  'les dix groupes sont demandés par dix sections distinctes',
  MACRO_SECTIONS.filter((s) => s.group).map((s) => s.group).sort(),
  [...GROUP_IDS, ...LATER_GROUP_IDS].sort()
);
// LA GARDE DU BUDGET : aucune section ne demande deux groupes, donc aucune ne
// peut coûter les 63 appels du « tout d'un coup ».
check(
  'aucune section ne porte plus d’un groupe',
  MACRO_SECTIONS.filter((s) => Array.isArray(s.group)).length,
  0
);
check(
  'chaque section identifiée par un ancrage unique',
  new Set(MACRO_SECTIONS.map((s) => s.id)).size,
  MACRO_SECTIONS.length
);
check(
  'chaque section a un libellé court pour les écrans étroits',
  MACRO_SECTIONS.filter((s) => !s.short || s.short.length > s.label.length).length,
  0
);
// Les clés tuilées doivent exister dans le groupe correspondant : une clé
// fantôme ferait disparaître une tuile en silence.
const phantom = [];
for (const section of MACRO_SECTIONS) {
  if (!section.group) continue;
  const served = servedIndicators(section.group);
  for (const key of SECTION_INDICATORS[section.id] ?? []) {
    if (!(key in served)) phantom.push(`${section.id}/${key}`);
  }
}
check('aucune clé tuilée absente du groupe servi', phantom, []);
// Et l'inverse : une série servie que la page n'affiche nulle part. Seules
// `net_liquidity` (rendue en tête de section, dans son unité) et les onze
// maturités du Trésor (qui sont le graphique de courbe) sont dans ce cas.
const unrendered = [];
for (const section of MACRO_SECTIONS) {
  if (!section.group) continue;
  const served = Object.keys(servedIndicators(section.group));
  const shown = new Set(SECTION_INDICATORS[section.id] ?? []);
  for (const key of served) if (!shown.has(key)) unrendered.push(key);
}
check(
  'les seules séries hors grille sont les onze maturités, la fourchette cible et la liquidité nette',
  unrendered.sort(),
  [
    'fed_target_lower',
    'fed_target_upper',
    'net_liquidity',
    'treasury_10y',
    'treasury_1m',
    'treasury_1y',
    'treasury_20y',
    'treasury_2y',
    'treasury_30y',
    'treasury_3m',
    'treasury_3y',
    'treasury_5y',
    'treasury_6m',
    'treasury_7y',
  ]
);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
