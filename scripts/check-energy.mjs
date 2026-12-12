/**
 * Vérification de l'énergie EIA — la logique pure de `src/utils/energy.js` :
 * unités, sommes interdites, base négative, âge de la donnée, écart à la
 * moyenne 5 ans, fraîcheur.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les deux composants
 * de section ne sont qu'un rendu au-dessus de ces fonctions. Même découpage que
 * `check-macro-extended.mjs`, `check-risk-quality.mjs` et `check-analysts.mjs`.
 *
 * Entrée : le payload RÉEL des deux routes, relevé en production le 2026-09-17
 * en LECTURE SEULE (GET), dans `scripts/fixtures/energy_2026_09_17.json` :
 *
 *   petroleum    `GET /api/v1/macro/energy/petroleum` — blocs `stocks` (6
 *                séries), `supply` (3), `refining` (1) et `seasonal`, ce dernier
 *                réellement en `unavailable` / `eia_key_missing` en production :
 *                l'état « en attente d'une clé » n'est PAS synthétique ici
 *   gas_storage  `GET /api/v1/macro/energy/gas-storage` — les 8 lignes, dont
 *                trois sont les totaux de trois autres
 *
 * Le bloc `seasonal` REMPLI a sa propre fixture,
 * `energy_seasonal_2026_11_28.json` (F29) : le cas synthétique d'origine
 * supposait une forme que le back ne sert pas.
 *
 *     node scripts/check-energy.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  ageText,
  changeUnitSuffix,
  changeView,
  energyUnitSuffix,
  formatEnergyValue,
  formatSignedEnergy,
  formatSignedPercent,
  gasFreshness,
  gasRegionGroups,
  gasStorageView,
  oneYearAbsolute,
  petroleumFreshness,
  petroleumView,
  portfolioLinks,
  seasonalView,
  sumCheck,
  utcStampText,
} from '../src/utils/energy.js';
import {
  FORBIDDEN_ENERGY_WORDS,
  GAS_SOUTH_CENTRAL_COMPONENTS,
  GAS_TOP_LEVEL_REGIONS,
  GAS_TOTAL_REGION,
  PETROLEUM_BLOCK_ORDER,
  energyReasonLabel,
  gasRegionShortLabel,
  petroleumBlockTitle,
  petroleumShortLabel,
} from '../src/components/macro/energyLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = JSON.parse(readFileSync(join(HERE, 'fixtures', 'energy_2026_09_17.json'), 'utf-8'));

const PETROLEUM = FIXTURE.petroleum;
const GAS = FIXTURE.gas_storage;

let failures = 0;
let checks = 0;

/**
 * Séparateurs de milliers et signe moins NORMALISÉS avant comparaison, même
 * raison que dans `check-macro-extended.mjs` : `Intl.NumberFormat('fr-FR')`
 * sépare par une espace fine insécable (U+202F) et, selon l'ICU, rend le moins
 * en U+2212. Ces caractères sont invisibles dans le source de ce fichier.
 *
 * Ce qui est vérifié ici est le CHIFFRE, ses décimales, son signe et son
 * SUFFIXE D'UNITÉ — pas le choix d'espace de la bibliothèque standard. Une
 * vraie régression (une décimale de trop, un « Bcf » devenu « M bbl », un
 * « pt » devenu « % », un signe perdu) échoue toujours.
 */
function normalizeSpacing(value) {
  // `JSON.stringify(undefined)` rend `undefined` et non une chaîne : on le
  // nomme, plutôt que de laisser le comparateur lever sur un champ absent.
  return String(JSON.stringify(value) ?? 'undefined')
    .replace(/[   ]/g, ' ')
    .replace(/−/g, '-');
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

/** Source d'un composant, commentaires retirés — comme `check:macro-extended`. */
function strippedSource(...paths) {
  return paths
    .map((path) => readFileSync(join(HERE, '..', 'src', ...path), 'utf-8'))
    .join('\n')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .toLowerCase();
}

/* ========================================================== UNITÉS */

console.log('\nUnités — le formateur se choisit sur l’unité SERVIE, jamais sur la série voisine');

check('stocks en millions de barils', formatEnergyValue(423.429, 'million barrels'), '423,43 M bbl');
check('offre en milliers de barils par jour', formatEnergyValue(13944, 'thousand barrels per day'), '13 944 kb/j');
check('stockage de gaz en Bcf', formatEnergyValue(3298, 'billion cubic feet'), '3 298 Bcf');
check('taux d’utilisation en pourcent', formatEnergyValue(96.8, 'percent'), '96,8 %');
check('unité inconnue → nombre nu, jamais un suffixe deviné', formatEnergyValue(12.5, 'furlongs'), '12,50');
check('valeur absente → tiret, jamais zéro', formatEnergyValue(null, 'million barrels'), '—');
check('un vrai zéro se sert', formatEnergyValue(0, 'billion cubic feet'), '0 Bcf');

/**
 * LE FACTEUR 1 000, DÉJÀ RÉSOLU CÔTÉ BACK — le contrôle qui l'ancre.
 *
 * La fiche EIA de `WCESTUS1` annonce des MILLIERS de barils quand le tableau 4
 * du même rapport sert des MILLIONS. Le back porte la conversion et sert
 * « million barrels » ; si une échelle était remise côté front, la valeur
 * servie s'afficherait à 423 429 — un chiffre parfaitement plausible.
 */
check(
  'le stock de brut commercial s’affiche en millions, pas en milliers',
  petroleumView(PETROLEUM).blocks[0].series[0].valueText,
  '423,43 M bbl'
);
check(
  'et 423 429 n’apparaît nulle part dans le rendu du bloc stocks',
  JSON.stringify(petroleumView(PETROLEUM).blocks[0]).includes('423 429'),
  false
);

/**
 * LA VARIATION D'UN POURCENTAGE EST EN POINTS.
 *
 * `refinery_utilization` vaut 96,8 % et sa variation hebdomadaire −1,0 POINT
 * (96,8 contre 97,8), tandis que `change_1w_pct` vaut −1,02 POUR CENT. Deux
 * nombres proches d'un : les suffixer tous deux « % » mettrait deux grandeurs
 * différentes sous un même signe dans la même cellule.
 */
check('la variation d’un niveau en pourcent est en points', changeUnitSuffix('percent'), 'pt');
check('la variation d’un stock reste dans son unité', changeUnitSuffix('million barrels'), 'M bbl');
check('variation signée d’un pourcentage, en points', formatSignedEnergy(-1.0, 'percent'), '-1,0 pt');
check('variation signée d’un stock, avec le signe rendu', formatSignedEnergy(0.794, 'million barrels'), '+0,79 M bbl');
check('suffixe d’unité seul, pour une légende', energyUnitSuffix('billion cubic feet'), 'Bcf');

/* ============================================ BASE NÉGATIVE */

console.log('\nBase négative — jamais un pourcentage qui se lit à l’envers');

const PET = petroleumView(PETROLEUM);
const supply = PET.blocks.find((block) => block.id === 'supply');
const netImports = supply.series.find((entry) => entry.key === 'net_imports_total');

check('les importations nettes sont négatives : les États-Unis exportent', netImports.value, -3740);
check('le niveau est servi dans son unité', netImports.valueText, '-3 740 kb/j');

/**
 * LE CŒUR DE LA RÈGLE. Passer de −3 759 à −3 740, c'est exporter MOINS ; le
 * quotient sort à −0,5 %, qui se lit comme une baisse. Le back met `null` avec
 * `negative_base` et sert la variation ABSOLUE (+19), qui est juste.
 */
check('le pourcentage hebdomadaire n’est pas servi', netImports.week.pct, null);
check('et le front ne le rend pas', netImports.week.pctText, null);
check('la raison servie est nommée', netImports.week.reason, 'negative_base');
check('le refus est reconnu comme tel, pas comme une donnée manquante', netImports.week.percentRefused, true);
check('la variation ABSOLUE est servie, et elle est juste', netImports.week.absoluteText, '+19 kb/j');
check(
  'la raison est traduite pour l’écran',
  netImports.week.reasonLabel,
  'Base négative : le pourcentage se lirait à l’envers.'
);

// Même refus sur un an, et la même sortie.
check('le pourcentage sur un an est refusé aussi', netImports.year.pct, null);
check('sur un an également, la raison est servie', netImports.year.reason, 'negative_base');
check('la variation absolue sur un an est calculée depuis les deux niveaux servis', netImports.year.absolute, 57);
check('et rendue dans l’unité de la série', netImports.year.absoluteText, '+57 kb/j');

/**
 * LE POURCENTAGE N'EST JAMAIS RECONSTRUIT. Le back l'a refusé sur une mesure ;
 * le recalculer côté front annulerait la décision en la rendant invisible. Le
 * contrôle : le quotient « naïf » vaut bien quelque chose, et ce quelque chose
 * n'apparaît nulle part dans la vue.
 */
const naive = ((netImports.value - netImports.previous) / Math.abs(netImports.previous)) * 100;
check('le quotient naïf est calculable (et trompeur)', Math.abs(naive - 0.5054) < 0.001, true);
check(
  'aucun pourcentage de variation n’est reconstruit dans la vue des importations nettes',
  [netImports.week.pctText, netImports.year.pctText],
  [null, null]
);
check(
  'la section nomme les séries dont le pourcentage est refusé',
  PET.negativeBaseKeys,
  ['net_imports_total']
);

// Une série à base POSITIVE garde son pourcentage : la règle ne mord que là où
// elle doit.
const commercial = PET.blocks[0].series.find((entry) => entry.key === 'crude_commercial');
check('une base positive garde son pourcentage', commercial.week.pctText, '-0,15 %');
check('et n’est pas marquée comme refusée', commercial.week.percentRefused, false);
check('signe positif rendu, sans couleur', formatSignedPercent(1.94), '+1,94 %');
check('pourcentage absent → tiret, jamais « 0,00 % »', formatSignedPercent(null), '—');

/* ======================================== SOMMES INTERDITES */

console.log('\nSommes interdites — trois des huit lignes du gaz sont les totaux de trois autres');

const sums = sumCheck(GAS.data.regions);

check('salines + hors-salines = Centre-Sud, EXACTEMENT', sums.southCentralComponentsSum, 1039);
check('et le Centre-Sud servi vaut la même chose', sums.southCentral, 1039);
check('donc les additionner avec lui compterait deux fois', sums.southCentralIsTheirTotal, true);

check('les cinq régions de premier niveau = 48 États, EXACTEMENT', sums.topLevelSum, 3298);
check('et le total servi vaut la même chose', sums.lower48, 3298);
check('donc les additionner avec lui compterait deux fois', sums.lower48IsTheirTotal, true);

/**
 * LA SOMME QU'UNE GRILLE DE HUIT TUILES PRODUIRAIT — chiffrée, pour que
 * l'interdit ne soit pas une précaution abstraite.
 */
const allEight = GAS.data.regions.reduce((acc, region) => acc + region.stocks, 0);
check('sommer les huit lignes dépasserait le DOUBLE du stock réel', allEight, 7635);
check('le stock réel est celui que l’EIA publie', sums.lower48, 3298);
check('soit un facteur 2,32', Math.round((allEight / sums.lower48) * 100) / 100, 2.32);

/**
 * LA HIÉRARCHIE EST DANS LA MISE EN PAGE. Les cinq régions additives dans la
 * grille, les deux composantes en retrait, le total seul en pied.
 */
const groups = gasRegionGroups(GAS.data.regions);
check('cinq régions de premier niveau dans la grille', groups.topLevel.map((r) => r.key), GAS_TOP_LEVEL_REGIONS);
check(
  'deux composantes du Centre-Sud, à part',
  groups.southCentralComponents.map((r) => r.key),
  GAS_SOUTH_CENTRAL_COMPONENTS
);
check('le total, seul', groups.total.key, GAS_TOTAL_REGION);
check('aucune région servie n’est perdue par la mise en page', groups.unplaced, []);
check('les trois groupes couvrent les huit lignes servies', 5 + 2 + 1, GAS.data.regions.length);

/** Et la vue ne somme RIEN : elle sert le total publié. */
const GASV = gasStorageView(GAS);
check('la vue sert le total de l’EIA, pas une somme', GASV.groups.total.stocks, 3298);
check('et la vue expose le contrôle des sommes plutôt que de les faire', GASV.sums.lower48IsTheirTotal, true);

/* ============================== ÉCART À LA MOYENNE 5 ANS */

console.log('\nÉcart à la moyenne 5 ans — en niveau ET en pourcentage, publié par l’EIA');

const east = GASV.groups.topLevel.find((r) => r.key === 'east');
check('la fenêtre est servie, et elle est GLISSANTE', GASV.fiveYearWindow, '2021-25');
check('écart en NIVEAU', east.deviationText, '+43 Bcf');
check('écart en POURCENTAGE', east.deviationPctText, '+5,7 %');
check('la moyenne 5 ans elle-même est servie', east.fiveYearAverageText, '752 Bcf');
check('le stock', east.stocksText, '795 Bcf');
check('la variation hebdomadaire', east.netChange1wText, '+22 Bcf');

/**
 * LES DEUX LECTURES SONT NÉCESSAIRES, et deux régions le prouvent : le
 * Centre-Sud est à −2 Bcf (−0,2 %) et les Rocheuses à +17 Bcf (+7,6 %). Le
 * niveau seul ferait croire que le second écart est moindre ; le pourcentage
 * seul effacerait l'ordre de grandeur.
 */
const mountain = GASV.groups.topLevel.find((r) => r.key === 'mountain');
const southCentral = GASV.groups.topLevel.find((r) => r.key === 'south_central');
check('Rocheuses : petit niveau, gros pourcentage', [mountain.deviationText, mountain.deviationPctText], ['+17 Bcf', '+7,6 %']);
check('Centre-Sud : petit niveau, petit pourcentage', [southCentral.deviationText, southCentral.deviationPctText], ['-2 Bcf', '-0,2 %']);
check(
  'le niveau seul classerait les deux écarts à l’envers du pourcentage',
  Math.abs(mountain.deviation) < Math.abs(east.deviation) && mountain.deviationPct > east.deviationPct,
  true
);

/** L'écart n'est pas recalculé : celui du back est relayé tel quel. */
check(
  'l’écart servi est bien stocks − moyenne 5 ans (contrôle, pas recalcul)',
  GASV.groups.topLevel.every((r) => Math.abs(r.stocks - r.fiveYearAverage - r.deviation) <= 0.5),
  true
);
check('le total porte aussi ses deux lectures', [GASV.groups.total.deviationText, GASV.groups.total.deviationPctText], ['+118 Bcf', '+3,7 %']);

/* ======================================= ÂGE ET FRAÎCHEUR */

console.log('\nFraîcheur — l’âge est visible, et une heure de publication ne se fabrique pas');

check('âge en jours, depuis le back', ageText(6), 'donnée vieille de 6 jours');
check('un jour, au singulier', ageText(1), 'donnée vieille d’1 jour');
check('le jour même', ageText(0), 'publié aujourd’hui');
check('âge absent → rien, jamais « 0 jour »', ageText(null), null);

const pf = petroleumFreshness(PETROLEUM.data);
const gf = gasFreshness(GAS.data);

check('les deux rapports portent sur la semaine close le vendredi', [pf.periodEnd, gf.periodEnd], ['2026-09-11', '2026-09-11']);
check('la donnée a 6 jours au relevé', [pf.ageDays, gf.ageDays], [6, 6]);

/**
 * PÉTROLE — UN EN-TÊTE HTTP, RELAYÉ TEL QUEL ET JAMAIS CONVERTI.
 *
 * `Last-Modified` vaut 13:36 UTC, soit 09:36 ET : 54 minutes AVANT la
 * publication annoncée de 10:30 ET, parce que les fichiers sont écrits avant
 * d'être publiés. L'instant est donc rendu en UTC, et le calendrier annoncé
 * SÉPARÉMENT. Afficher « publié à 10:30 ET » serait fabriquer une heure que
 * personne n'a mesurée.
 */
check('l’instant servi est rendu en UTC, sans conversion', pf.publishedAtText, '16/09/2026 à 13:36 UTC');
check('et il vient du payload, non recalculé', pf.publishedAt, '2026-09-16T13:36:18Z');
check('le calendrier ANNONCÉ est une autre information', [pf.releaseWeekday, pf.releaseTimeEt], ['mercredi', '10:30']);
check(
  'l’heure de l’en-tête et l’heure annoncée ne coïncident pas — c’est pourquoi on ne convertit pas',
  pf.publishedAtText.includes('10:30'),
  false
);
check('les trois tableaux lus sont nommés', pf.tablesRead, [1, 2, 4]);
check('et ils portent la même semaine', pf.tablesAligned, true);
// Le WPSR n'écrit pas sa date, donc il n'a AUCUNE date de parution suivante à
// servir : le champ est absent de sa vue de fraîcheur, pas présent et nul, ce
// qui promettrait une date qu'on n'a pas.
check('le pétrole n’a PAS de date de publication suivante à servir', 'nextReleaseDate' in pf, false);
check('là où le gaz en a une, écrite par le fichier', 'nextReleaseDate' in gf, true);

/**
 * GAZ — LA SOURCE LA PLUS SOLIDE : le fichier écrit ses trois faits.
 */
check('le gaz porte sa date de publication', gf.releasedDateText, '17/09/2026');
check('son heure, telle que le fichier l’écrit', gf.releasedTimeEt, '10:30 a.m.');
check('et la publication SUIVANTE', gf.nextReleaseDateText, '24/09/2026');
check('le jeudi, à 10:30 ET', [gf.releaseWeekday, gf.releaseTimeEt], ['jeudi', '10:30']);
check('sept jours exactement entre deux parutions', (new Date(gf.nextReleaseDate) - new Date(gf.releasedDate)) / 86400000, 7);
check('la fenêtre 5 ans est portée par le bloc de fraîcheur aussi', gf.fiveYearWindow, '2021-25');

check('un instant mal formé est relayé tel quel plutôt que deviné', utcStampText('pas-une-date'), 'pas-une-date');
check('un instant absent ne fabrique rien', utcStampText(null), null);

/* ================================== BLOC SAISONNIER PÉTROLE */

console.log('\nBloc saisonnier du pétrole — EN ATTENTE D’UNE CLÉ, pas une panne');

const seasonal = PET.seasonal;
check('le statut servi est « unavailable »', seasonal.status, 'unavailable');
check('la raison est une CONFIGURATION absente', seasonal.unavailableReason, 'eia_key_missing');
check('et elle est traduite en attente, pas en incident', seasonal.unavailableReasonLabel, 'En attente d’une clé EIA — ce n’est pas une panne.');
check('l’état « en attente » est reconnu explicitement', seasonal.pending, true);
check('aucune série n’est servie aujourd’hui', seasonal.hasSeries, false);

/** Le `detail` du back est rendu VERBATIM : il nomme la variable et l'URL. */
check('le detail du back nomme la variable à poser', seasonal.detail.includes('EIA_API_KEY'), true);
check('et l’URL d’inscription gratuite', seasonal.detail.includes('https://www.eia.gov/opendata/register.php'), true);
check('et rappelle que le gaz reste servi sans clé', seasonal.detail.includes('/api/v1/macro/energy/gas-storage'), true);
check(
  'le detail est relayé sans réécriture',
  seasonal.detail,
  PETROLEUM.data.blocks.seasonal.detail
);
// Le libellé NIE explicitement la panne plutôt que de taire le mot : « en
// attente d'une clé » seul laisserait le lecteur conclure à un incident.
check('le libellé nie explicitement la panne', seasonal.unavailableReasonLabel.includes('ce n’est pas une panne'), true);
check('et aucun vocabulaire d’incident ne s’y ajoute', /erreur|incident|échec|indisponible temporairement/i.test(JSON.stringify(seasonal)), false);

/**
 * LE BLOC REMPLI (F29), SUR LA MESURE. La clé a été posée et le bloc sort avec
 * `five_year_average`, `deviation` et `deviation_pct` — PAS avec `value`, la
 * forme que ce fichier avait supposée : l'écran affichait sept tirets sous un
 * contrôle vert. Fixture : la vraie route nourrie des CSV publics et de
 * l'historique EIA, recoupée avec la production sur les sept séries
 * (`finterminal-back/docs/phase0/eia-saisonnier.md`).
 */
const SEASONAL_PAYLOAD = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'energy_seasonal_2026_11_28.json'), 'utf-8')
).petroleum;
const filled = petroleumView(SEASONAL_PAYLOAD).seasonal;
const bySeries = Object.fromEntries(filled.entries.map((e) => [e.key, e]));
check('un bloc saisonnier rempli sort de l’attente', filled.pending, false);
check('et rend les sept séries servies', filled.entries.map((e) => e.key), Object.keys(SEASONAL_PAYLOAD.data.blocks.seasonal.series));
check('sept, aucune avalée', filled.entries.length, 7);
check(
  'aucune carte ne reste vide ni en tiret',
  filled.entries.filter((e) => [e.deviationText, e.deviationPctText, e.averageText].some((t) => !t || t === '—')).map((e) => e.key),
  []
);
check('stocks : écart en millions de barils', bySeries.crude_commercial.deviationText, '-13,64 M bbl');
check('et sa proportion', bySeries.crude_commercial.deviationPctText, '-3,15 %');
check('et la moyenne dont il part', bySeries.crude_commercial.averageText, '432,54 M bbl');
check('avec ses années', bySeries.crude_commercial.window, '2021-2025');
check('un écart positif porte son signe', bySeries.gasoline.deviationText, '+5,22 M bbl');
check('production : en milliers de barils par jour', bySeries.domestic_production.deviationText, '+1 261 kb/j');
check('raffinage : écart en POINTS', bySeries.refinery_utilization.deviationText, '+6,9 pt');
check('et proportion relative à côté, distincte', bySeries.refinery_utilization.deviationPctText, '+7,58 %');
check('libellé court local', bySeries.distillate.label, petroleumShortLabel('distillate'));
check('la règle de calcul est relayée telle quelle', filled.method, SEASONAL_PAYLOAD.data.blocks.seasonal.method);
check('le bloc dit que les noms de route sont mesurés', filled.routeNamesVerified, true);

/** Dérivé de la mesure : une série injoignable sort seule, avec sa raison. */
const partial = seasonalView({
  ...SEASONAL_PAYLOAD.data.blocks.seasonal,
  series: {
    crude_cushing: { key: 'crude_cushing', status: 'unavailable', unavailable_reason: 'series_unreachable' },
    gasoline: { key: 'gasoline', status: 'unavailable', unavailable_reason: 'insufficient_history' },
  },
});
check('une série injoignable ne fait pas tomber le bloc', [partial.status, partial.entries[0].status], ['ok', 'unavailable']);
check('et sa raison est traduite', partial.entries[0].unavailableReasonLabel, 'Série non servie par l’API v2 de l’EIA.');
check('un historique trop court a sa phrase', partial.entries[1].unavailableReasonLabel, 'Historique trop court pour une moyenne sur 5 ans.');
check('et aucun chiffre n’est fabriqué', [partial.entries[0].deviationText, partial.entries[0].averageText], ['—', '—']);

/* ======================================== PORTEFEUILLE, SANS SIGNAL */

console.log('\nRattachement au portefeuille — factuel, et AUCUN verdict');

check('EOG est rattaché au pétrole', PET.portfolioLinks.map((l) => l.ticker), ['EOG']);
check('par le WTI et le Brent', PET.portfolioLinks[0].commodities.map((c) => c.symbol), ['CL=F', 'BZ=F']);
check('rendus avec leur libellé', PET.portfolioLinks[0].text, 'WTI (CL=F) · Brent (BZ=F)');
check('EOG est rattaché au gaz', GASV.portfolioLinks.map((l) => l.ticker), ['EOG']);
check('par le Henry Hub', GASV.portfolioLinks[0].commodities.map((c) => c.symbol), ['NG=F']);

/** RIO est adossée aux métaux : elle ne sort sur aucune des deux routes. */
const allTickers = [...PET.portfolioLinks, ...GASV.portfolioLinks].map((l) => l.ticker);
check('RIO, adossée aux métaux, ne sort sur aucune des deux routes', allTickers.includes('RIO'), false);
check('aucun lien absent ne fabrique de ligne', portfolioLinks(null), []);
check('aucun lien absent ne fabrique de ligne (liste vide)', portfolioLinks([]), []);

/**
 * AUCUN SIGNAL, AUCUN VERDICT. Le COT est un quatrième vocabulaire de mesure ;
 * les stocks EIA n'en sont PAS un cinquième, parce qu'ils ne rendent aucun
 * verdict. Le back sert la phrase, on la rend verbatim.
 */
check('le pétrole porte la phrase du back', PET.noSignal, PETROLEUM.data.no_signal);
check('le gaz aussi', GASV.noSignal, GAS.data.no_signal);
check('et elle dit qu’un stock n’est pas un avis sur un titre', PET.noSignal.includes('pas un avis sur un titre'), true);

/**
 * LE VOCABULAIRE INTERDIT, greppé dans les libellés ET dans les deux
 * composants de section — même mécanique que `check:macro-extended` sur le
 * positionnement. Le vocabulaire de PRÉVISION y est aussi : le back écarte le
 * Short-Term Energy Outlook et verrouille par test l'absence de ces mots dans
 * ses payloads ; les afficher côté front annulerait la décision.
 */
const ENERGY_SOURCE = strippedSource(
  ['components', 'macro', 'PetroleumSection.jsx'],
  ['components', 'macro', 'GasStorageSection.jsx'],
  ['components', 'macro', 'EnergyShared.jsx']
)
  /**
   * `no_signal` / `noSignal` est le nom du CHAMP DU BACK dont la valeur
   * affirme l'ABSENCE de verdict — le contraire exact d'un mot de signal. Il
   * est retiré avant le grep pour que le nom du champ reste fidèle au contrat
   * back au lieu d'être renommé pour satisfaire une recherche de sous-chaîne.
   */
  .replace(/no_?signal/g, 'aucunverdict');

const ENERGY_LABELS = JSON.stringify([
  petroleumShortLabel('crude_commercial'),
  petroleumShortLabel('crude_cushing'),
  petroleumShortLabel('crude_spr'),
  petroleumShortLabel('net_imports_total'),
  petroleumShortLabel('refinery_utilization'),
  gasRegionShortLabel('south_central_salt'),
  gasRegionShortLabel('south_central_nonsalt'),
  gasRegionShortLabel('lower_48'),
  petroleumBlockTitle('stocks'),
  petroleumBlockTitle('seasonal'),
  energyReasonLabel('eia_key_missing'),
  energyReasonLabel('negative_base'),
  energyReasonLabel('series_unreachable'),
  energyReasonLabel('insufficient_history'),
  energyReasonLabel('current_value_missing'),
]).toLowerCase();

for (const word of FORBIDDEN_ENERGY_WORDS) {
  check(
    `« ${word} » absent des libellés et du rendu`,
    ENERGY_LABELS.includes(word) || ENERGY_SOURCE.includes(word),
    false
  );
}

/**
 * AUCUNE COULEUR DIRECTIONNELLE. `pnlTextHex` et `heatmapColors` sont les deux
 * fonctions du dépôt qui peignent un signe en vert ou en rouge. Un stock qui
 * monte, un stockage au-dessus de sa normale et un taux d'utilisation qui monte
 * ne se lisent pas dans le même sens — il n'existe pas de convention qui vaille
 * pour les dix séries du pétrole et les huit régions du gaz.
 */
check(
  'aucune couleur de signe dans les deux sections énergie',
  [
    'pnltexthex',
    'heatmapcolors',
    'greenmid',
    'redmid',
    'greenstrong',
    'redstrong',
    'semantic-positive',
    'semantic-negative',
    'text-green',
    'text-red',
  ].filter((token) => ENERGY_SOURCE.includes(token)),
  []
);

/* ================================================= STRUCTURE */

console.log('\nStructure — deux sections, une requête chacune');

const energySections = MACRO_SECTIONS.filter((s) => s.id === 'petrole' || s.id === 'gaz');
check('les deux sections sont déclarées dans la navigation', energySections.map((s) => s.id), ['petrole', 'gaz']);
check('aucune ne demande de groupe étendu FRED', energySections.map((s) => s.group), [null, null]);
check('leurs libellés courts tiennent dans la barre d’ancres', energySections.map((s) => s.short), ['Pétrole', 'Gaz']);
check(
  'et le libellé court est plus court que le long, comme partout',
  energySections.every((s) => s.short.length <= s.label.length),
  true
);
check('elles suivent les matières premières', MACRO_SECTIONS.findIndex((s) => s.id === 'petrole') - MACRO_SECTIONS.findIndex((s) => s.id === 'matieres'), 1);
// R60-2 (2026-11-18) range les DÉTROITS entre le gaz et les publications : les
// routes par lesquelles l'énergie passe suivent ses stocks. Ce qui est gardé
// ici reste vrai : les deux sections énergie sont contiguës et viennent avant
// les publications, et seule la section des détroits s'intercale.
// F119 : le risque géopolitique suit les détroits, avant les publications.
check('et précèdent les détroits, le risque géopolitique puis les publications', [
  MACRO_SECTIONS.findIndex((s) => s.id === 'detroits') - MACRO_SECTIONS.findIndex((s) => s.id === 'gaz'),
  MACRO_SECTIONS.findIndex((s) => s.id === 'geopolitique') - MACRO_SECTIONS.findIndex((s) => s.id === 'gaz'),
  MACRO_SECTIONS.findIndex((s) => s.id === 'publications') - MACRO_SECTIONS.findIndex((s) => s.id === 'gaz'),
], [1, 2, 3]);

/**
 * UNE SECTION, UNE REQUÊTE — vérifié sur le source, pas sur une intention.
 * Chaque composant de section appelle EXACTEMENT un hook, et le passe en
 * `enabled: visible` pour ne rien coûter tant que la section n'est pas atteinte.
 */
const PET_SRC = strippedSource(['components', 'macro', 'PetroleumSection.jsx']);
const GAS_SRC = strippedSource(['components', 'macro', 'GasStorageSection.jsx']);
check('la section pétrole n’appelle qu’un hook', (PET_SRC.match(/useenergy(petroleum|gasstorage)\(/g) ?? []).length, 1);
check('la section gaz n’appelle qu’un hook', (GAS_SRC.match(/useenergy(petroleum|gasstorage)\(/g) ?? []).length, 1);
check('et chacune conditionne sa requête à son affichage', [PET_SRC.includes('enabled: visible'), GAS_SRC.includes('enabled: visible')], [true, true]);

/* =============================== COUVERTURE DU RENDU */

console.log('\nCouverture — aucune série servie n’est avalée par la page');

const servedPetroleum = Object.entries(PETROLEUM.data.blocks)
  .filter(([id]) => id !== 'seasonal')
  .flatMap(([, block]) => Object.keys(block.series ?? {}));
const renderedPetroleum = PET.blocks.flatMap((block) => block.series.map((entry) => entry.key));
check('les dix séries servies sont toutes rendues', renderedPetroleum.slice().sort(), servedPetroleum.slice().sort());
check('dix séries, comme le contrat back l’annonce', servedPetroleum.length, 10);
check('aucune série hors de l’ordre local (le back n’en a pas ajouté)', PET.blocks.flatMap((b) => b.extraKeys), []);

/** Cushing est MIS EN AVANT : deuxième du bloc stocks, jamais noyé. */
check('Cushing est la deuxième tuile du bloc stocks', PET.blocks[0].series[1].key, 'crude_cushing');
check('et son libellé dit ce qu’il est', petroleumShortLabel('crude_cushing'), 'Cushing — livraison du WTI');

/** La SPR ferme la liste, après le total hors SPR. */
check('la SPR ferme le bloc stocks', PET.blocks[0].series.at(-1).key, 'crude_spr');
check('juste après le total hors SPR', PET.blocks[0].series.at(-2).key, 'total_ex_spr');
check('et son libellé la désigne comme une décision publique', petroleumShortLabel('crude_spr'), 'Réserve stratégique (SPR)');
check(
  'la SPR a bien reculé de 29,8 % sur un an — ce qui explique l’écart du total',
  PET.blocks[0].series.at(-1).year.pctText,
  '-29,77 %'
);
check('l’ordre local couvre exactement les dix séries', Object.values(PETROLEUM_BLOCK_ORDER).flat().length, 10);

/** Le raffinage a son bloc : sans lui, deux informations se lisent comme une. */
const refining = PET.blocks.find((block) => block.id === 'refining');
check('le taux d’utilisation des raffineries est servi', refining.series[0].key, 'refinery_utilization');
check('en pourcent', refining.series[0].valueText, '96,8 %');
check('et sa variation hebdomadaire en POINTS', refining.series[0].week.absoluteText, '-1,0 pt');
check('avec la variation relative à côté, distincte', refining.series[0].week.pctText, '-1,02 %');

/** Provenance : le tableau et la ligne du rapport, comme le `series_id` FRED. */
check('chaque série dit de quel tableau du WPSR elle vient', PET.blocks[0].series[0].wpsrTable, 4);
check('et de quelle ligne', PET.blocks[0].series[0].wpsrRow, 'Commercial (Excluding SPR)');

/* ================================================= ÉTATS VIDES */

console.log('\nÉtats — une absence n’est jamais une panne, ni un zéro');

check('payload absent → état vide, pas une exception', petroleumView(null), { state: 'empty' });
check('payload gaz absent → état vide', gasStorageView(null), { state: 'empty' });
check('régions vides → état vide', gasStorageView({ data: { regions: [] } }), { state: 'empty' });
check('bloc saisonnier absent → rien, pas un faux bloc', seasonalView(null), null);
check('sommes sur une liste vide → null, jamais 0', sumCheck([]).southCentral, null);
check('variation sur une entrée absente → null', changeView(null), null);
check('un an sans valeur de référence → null, jamais une soustraction partielle', oneYearAbsolute({ value: 10, year_ago: null }), null);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
