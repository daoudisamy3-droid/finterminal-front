/**
 * Vérification du sous-onglet « Portefeuille › Benchmark ».
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance
 * de rendu React n'est installée. La logique vit donc dans
 * `src/utils/benchmarkComposition.js`, en fonctions PURES, comme `sector.js`,
 * `watchlistMetrics.js`, `peersSelection.js` et `energy.js`. Les composants ne
 * sont qu'un rendu au-dessus.
 *
 * ## D'OÙ VIENT LA FIXTURE, ET POURQUOI ELLE N'EST PAS IMAGINÉE
 *
 *   scripts/fixtures/benchmark_isdw_2026_10_04.json
 *
 * Elle a été PRODUITE par les fonctions du back elles-mêmes —
 * `benchmark_composition.build_composition` et `build_sector_gaps` — nourries
 * des relevés MESURÉS du 2026-10-04
 * (`docs/phase0/benchmark-isdw-composition.md` §1.1, §3, §4.1, §4.2, §5) et du
 * bloc `totals.sector_exposure` RÉEL de `summary_v11_2026_09_14.json`, la
 * fixture `/portfolio/summary` déjà figée dans ce dossier. La forme servie est
 * donc celle du back au caractère près, y compris les sommes flottantes.
 *
 * Onze entrées, et chacune vient d'une mesure ou d'un cas nommé du contrat :
 *
 *   composition                               chemin heureux
 *   composition_not_a_fund                    défaut de CONFIGURATION
 *   composition_symbol_not_found              le symbole n'existe pas
 *   composition_source_unavailable            la SEULE qui mérite un réessai
 *   composition_no_benchmark_sector_weightings
 *   sector_gaps                               11 secteurs, la somme FERME
 *   sector_gaps_unknown                       une ligne sans secteur -> ne ferme PAS
 *   sector_gaps_unmapped                      une clé amont inconnue -> ne ferme PAS
 *   sector_gaps_no_exposure                   aucun dénominateur
 *   sector_gaps_no_weightings                 le fonds muet
 *   sector_gaps_source_unavailable            la raison de la SOURCE prime
 *
 * ## LES DEUX MESURES QUI CONTREDISENT LE BRIEF, ÉPINGLÉES ICI
 *
 * 1. **UN seul secteur du fonds vaut `0.0`** (`financial_services`), pas sept.
 *    Les sept zéros sont du côté PORTEFEUILLE de l'écart sectoriel — sept des
 *    onze secteurs GICS que le portefeuille ne détient pas. Deux mesures
 *    différentes, deux colonnes différentes, et les confondre ferait écrire
 *    « sept secteurs du fonds sont vides » sous un tableau qui en montre un.
 * 2. **L'écart sectoriel FERME sur le portefeuille réel** (`gap_sum_closes:
 *    true`), parce que la part sans secteur connu vaut 0 €. Le cas « ne ferme
 *    pas » est donc dérivé, et il est couvert deux fois — par un inconnu non
 *    nul et par une clé amont non rapprochée. Les deux chemins de l'écran sont
 *    exercés.
 *
 *     node scripts/check-benchmark.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  UNAVAILABILITY,
  assetClassesView,
  closureView,
  compositionView,
  coverageLine,
  feesView,
  formatPoints,
  plainNote,
  refusedFieldsView,
  sectorGapsView,
  sectorWeightingsView,
  sumLine,
  taxonomyNotice,
  topHoldingsView,
  turnoverView,
  unavailabilityView,
  unknownSectorView,
} from '../src/utils/benchmarkComposition.js';
import {
  BENCHMARK_SECTOR_LABELS,
  BENCHMARK_TAXONOMIES,
  BENCHMARK_UNAVAILABLE_REASONS,
  REFUSED_FIELD_LABELS,
  benchmarkSectorLabel,
  benchmarkTaxonomyLabel,
  gapUnavailableReasonLabel,
  refusedFieldLabel,
} from '../src/components/portfolio/benchmarkLabels.js';
import { SECTOR_COLORS } from '../src/utils/sector.js';
import { SECTOR_LABELS } from '../src/components/portfolio/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'benchmark_isdw_2026_10_04.json'), 'utf-8')
);

// Les quatre payloads d'INDISPONIBILITE de la composition, nommes une fois :
// le back sert ses blocs de STRUCTURE meme vides, et c'est ce qu'on verifie.
const INDISPOS = Object.fromEntries(
  Object.entries(F).filter(([k]) => k.startsWith('composition_'))
);
const SRC = (name) =>
  readFileSync(join(HERE, '..', 'src', name), 'utf-8');

/**
 * LE CODE, SANS SES COMMENTAIRES — c'est lui qu'on grep pour le vocabulaire.
 *
 * Les en-têtes de ce chantier NOMMENT ce qu'ils interdisent (« ni `verdict`,
 * ni `severity` », « jamais `toFixed()` », « ne pas écrire "surpondéré" »).
 * Greper la source brute épinglerait donc la documentation de la règle au lieu
 * de sa violation — et la seule issue serait d'écrire une doc qui ne dit pas de
 * quoi elle parle.
 *
 * Les CHAÎNES, elles, sont conservées : ce sont elles qui atteignent l'écran,
 * et c'est exactement ce que le contrôle doit couvrir. La fonction est donc
 * plus sévère que la source brute là où ça compte, et plus permissive
 * uniquement là où rien ne s'affiche.
 *
 * Limite assumée : le découpage est naïf (aucun littéral de ces quatre
 * fichiers ne contient `//` ni `/*`, vérifié ci-dessous par un contrôle qui
 * échouerait si quelqu'un en introduisait un).
 */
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

// =============================================================================
// 1. LA FORME SERVIE EST UN OBJET MÉTIER NU
// =============================================================================

console.log('\nLa forme servie — objet NU, sans enveloppe {source, data}');

const C = F.composition;
const G = F.sector_gaps;

// La composition passe en v2 : `holdings_turnover` était un NOMBRE NU et
// devient un bloc sur le modèle de `fees` (back #146). Un scalaire et un objet
// ne se lisent pas de la même façon, d'où le bump — et `sector_gaps`, que ce
// lot ne touche pas, reste en v1. Les deux versions sont INDÉPENDANTES, et
// c'est ce que ces deux lignes épinglent côte à côte.
check('la composition est en v2', C.shape_version, 'v2');
check('l’écart sectoriel, lui, reste en v1', G.shape_version, 'v1');
check(
  'PAS d’enveloppe `data` : ce n’est pas la forme des routes ticker',
  'data' in C || 'data' in G,
  false
);
check(
  'les blocs métier sont donc à la RACINE',
  ['top_holdings', 'sector_weightings', 'fees', 'asset_classes'].every((k) =>
    Object.hasOwn(C, k)
  ),
  true
);
check('`source` est servi à plat, à côté', [C.source, G.source], ['yfinance', 'yfinance']);
check('le symbole n’est JAMAIS null', [C.benchmark_symbol, G.benchmark_symbol], ['ISDW.L', 'ISDW.L']);
check(
  'les champs de STRUCTURE existent, même là où ils sont vides',
  [
    Array.isArray(C.caveats),
    typeof C.refused_fields,
    Array.isArray(G.gaps),
    typeof G.totals,
    typeof G.unmapped,
  ],
  [true, 'object', true, 'object', 'object']
);
check(
  'un champ de structure VIDE n’est pas une panne',
  [G.unmapped.benchmark_sector_keys, G.unmapped.portfolio_sectors, G.unavailable_reason],
  [[], [], null]
);

// =============================================================================
// 2. LES SIX `unavailable_reason` — ON TESTE LA VALEUR D'ÉCHEC, PAS L'INÉGALITÉ
// =============================================================================

console.log('\nLes six raisons — et SEULE `source_unavailable` se retente');

check('`null` veut dire disponible', unavailabilityView(null).available, true);
check('et ne propose aucun réessai', unavailabilityView(null).retryable, false);
check('`undefined` aussi — un champ absent n’est pas une panne', unavailabilityView(undefined).available, true);

check(
  'LA SEULE valeur réessayable est `source_unavailable`',
  Object.entries(UNAVAILABILITY)
    .filter(([, v]) => v.retryable)
    .map(([k]) => k),
  ['source_unavailable']
);
check('elle est bien marquée comme un défaut de SOURCE', unavailabilityView('source_unavailable').kind, 'source');
check('`not_a_fund` n’est PAS réessayable', unavailabilityView('not_a_fund').retryable, false);
check('c’est un défaut de CONFIGURATION', unavailabilityView('not_a_fund').kind, 'config');
check('`symbol_not_found` non plus', unavailabilityView('symbol_not_found').retryable, false);
check('`no_benchmark_sector_weightings` non plus', unavailabilityView('no_benchmark_sector_weightings').retryable, false);
check('et ne touche qu’une PARTIE du sous-onglet', unavailabilityView('no_benchmark_sector_weightings').kind, 'scope');
check('`no_portfolio_sector_exposure` non plus', unavailabilityView('no_portfolio_sector_exposure').retryable, false);
check('même portée', unavailabilityView('no_portfolio_sector_exposure').kind, 'scope');

// LE DÉFAUT DE LA PR #65, REJOUÉ À L'ENVERS. `ScreenerFooter` testait
// `snapshotDateSource !== 'github_commit'` et annonçait « date illisible » dès
// qu'il voyait une valeur PLUS FINE. Ici l'équivalent serait de conclure à la
// panne sur toute valeur différente de `null` : les quatre raisons non
// réessayables le démentent, et une SEPTIÈME valeur inconnue aussi.
console.log('\nUne valeur INCONNUE ne devient jamais une panne par défaut');

const futur = unavailabilityView('some_future_reason');
check('elle est bien indisponible', futur.available, false);
check('mais PAS réessayable', futur.retryable, false);
check('et PAS classée en défaut de source', futur.kind, null);
check('aucun libellé n’est inventé', futur.label, null);
check('l’identifiant machine est conservé pour le diagnostic', futur.reason, 'some_future_reason');
check(
  'et il ne fuite pas par la table de libellés',
  gapUnavailableReasonLabel('some_future_reason'),
  null
);
check(
  'le nombre de raisons réessayables ne dépend PAS du nombre de raisons connues',
  ['not_a_fund', 'symbol_not_found', 'no_benchmark_sector_weightings', 'no_portfolio_sector_exposure', 'zzz']
    .map((r) => unavailabilityView(r).retryable),
  [false, false, false, false, false]
);

console.log('\nLes quatre payloads d’indisponibilité servent bien 200 + raison');

for (const reason of [
  'not_a_fund',
  'symbol_not_found',
  'source_unavailable',
  'no_benchmark_sector_weightings',
]) {
  const payload = F[`composition_${reason}`];
  const view = compositionView(payload);
  check(`${reason} : la raison est servie`, payload.unavailable_reason, reason);
  check(`${reason} : la vue est indisponible`, view.available, false);
  check(
    `${reason} : réessai ${reason === 'source_unavailable' ? 'proposé' : 'refusé'}`,
    view.retryable,
    reason === 'source_unavailable'
  );
  check(`${reason} : le libellé est en français`, typeof view.label, 'string');
  check(
    `${reason} : le squelette est quand même là — rien ne lance`,
    [Array.isArray(payload.caveats), typeof payload.refused_fields],
    [true, 'object']
  );
  check(`${reason} : le symbole reste servi`, view.symbol, 'ISDW.L');
}

check(
  'aucun libellé de raison n’invite à retenter : `retryable` seul porte ça',
  Object.values(BENCHMARK_UNAVAILABLE_REASONS).some((s) =>
    /réessay|retent/i.test(s)
  ),
  false
);
check('les cinq raisons connues sont libellées', Object.keys(BENCHMARK_UNAVAILABLE_REASONS).length, 5);
check(
  'et la table des comportements couvre exactement les mêmes clés',
  Object.keys(UNAVAILABILITY).sort(),
  Object.keys(BENCHMARK_UNAVAILABLE_REASONS).sort()
);

// =============================================================================
// 3. `top_holdings` : 36,43 % DU FONDS, ET L'ÉCART EST LISIBLE
// =============================================================================

console.log('\nLes principales positions — 36,43 % du fonds, pas sa composition');

const th = topHoldingsView(C.top_holdings);

check('dix lignes servies', th.count, 10);
check('et dix lignes dans la vue', th.rows.length, 10);
check('la couverture servie, au bit près', th.covered, 0.364319801);
check('elle s’affiche 36,43 %', th.coveredDisplay, '36,43 %');
check('la part NON servie est servie aussi', th.notCovered, C.top_holdings.weight_not_covered);
check('elle s’affiche 63,57 %', th.notCoveredDisplay, '63,57 %');
check('et ce n’est JAMAIS le portefeuille complet', th.isCompletePortfolio, false);
check(
  'la phrase de couverture porte les DEUX parts',
  th.coverageLine,
  'Ces 10 lignes pèsent 36,43 % du fonds. Les 63,57 % restants du fonds ne sont pas servis.'
);
check(
  'elle n’est pas un avertissement : aucun mot de jugement',
  /attention|risque|prudence|insuffisant/i.test(th.coverageLine),
  false
);
// Le contrôle qui échouerait si quelqu'un normalisait ces dix poids à 100 %.
checkClose(
  'la somme des dix poids N’EST PAS 1 — elle vaut la couverture servie',
  th.rows.reduce((sum, r) => sum + (r.weight ?? 0), 0),
  C.top_holdings.weight_covered,
  1e-12
);
check(
  'couverture + non couverte = 1, et c’est la SEULE somme qui vaut 1 ici',
  Math.abs(th.covered + th.notCovered - 1) < 1e-12,
  true
);
check(
  'la plus grosse ligne d’abord — l’ordre amont est déjà décroissant',
  th.rows.slice(0, 3).map((r) => r.symbol),
  ['MSFT', 'MU', 'TSLA']
);
check(
  'le poids vient de `weight_pct`, l’unité qui correspond au formateur',
  th.rows[0].weightDisplay,
  '13,76 %'
);
check(
  'et il n’est JAMAIS recalculé depuis la fraction côté écran',
  C.top_holdings.holdings[0].weight_pct,
  C.top_holdings.holdings[0].weight * 100
);
check('un symbole porte son suffixe de place', th.rows[4].symbol, 'ASML.AS');
check('et son nom quand il est servi', th.rows[4].name, 'ASML Holding NV');

// `name` peut manquer ; `symbol` est, lui, toujours présent.
const sansNom = topHoldingsView({
  ...C.top_holdings,
  holdings: [{ symbol: 'XXX', name: null, weight: 0.01, weight_pct: 1.0 }],
});
check('un nom absent ne casse rien', sansNom.rows[0].name, null);
check('et le symbole reste lisible', sansNom.rows[0].symbol, 'XXX');

// Aucune ligne servie : `holdings: []` ET `count: 0` ensemble. Ce n'est pas une
// panne, et il n'y a alors aucune couverture à annoncer.
const sansLigne = topHoldingsView(F.composition_not_a_fund.top_holdings);
check('aucune ligne servie : la vue le dit', sansLigne.available, false);
check('aucune couverture à annoncer', sansLigne.coverageLine, null);
check('et surtout pas 0 %', sansLigne.coveredDisplay, '—');
check('ni un portefeuille complet par défaut', sansLigne.isCompletePortfolio, false);

// Le cas où la couverture n'est pas servie alors que des lignes le sont.
check(
  'des lignes sans couverture servie : la phrase le dit, sans inventer de part',
  coverageLine({ holdings: [{ symbol: 'A', weight: 0.1 }], count: 1, weight_covered: null }),
  '1 lignes servies. La part du fonds qu’elles couvrent n’est pas servie.'
);
check(
  'et `is_complete_portfolio: true` changerait la phrase, pas le reste',
  coverageLine({ ...C.top_holdings, is_complete_portfolio: true }),
  '10 lignes servies, et elles couvrent le fonds entier.'
);

// =============================================================================
// 4. LES FRAIS — DEUX UNITÉS, ZÉRO ARITHMÉTIQUE D'ÉCRAN
// =============================================================================

console.log('\nLes frais — 0,60 %, et on ne multiplie RIEN');

const fees = feesView(C.fees);

check('la fraction est servie', fees.fraction, 0.006);
check('le pourcentage AUSSI', fees.pct, 0.6);
check('les deux concordent exactement', C.fees.expense_ratio * 100, C.fees.expense_ratio_pct);
check('l’unité du payload est nommée', fees.unit, 'fraction');
check('la ligne source est nommée', fees.source, 'yfinance.funds_data.fund_operations:Annual Report Expense Ratio');
check('AFFICHÉ : 0,60 %', fees.pctDisplay, '0,60 %');
check('pas « 0,01 % » — l’erreur qu’un facteur 100 produirait', fees.pctDisplay === '0,01 %', false);
check('pas « 60,00 % » non plus — l’erreur inverse', fees.pctDisplay === '60,00 %', false);
check('pas de signe : un ratio de frais n’est pas une variation', fees.pctDisplay.includes('+'), false);
check('la fraction reste lisible à côté', fees.fractionDisplay, '0,0060');

// `expense_ratio: null` n'est JAMAIS `0.0`.
const sansFrais = feesView({ ...C.fees, expense_ratio: null, expense_ratio_pct: null });
check('un ratio non publié est indisponible', sansFrais.available, false);
check('il s’affiche « — », jamais « 0,00 % »', sansFrais.pctDisplay, '—');
check('et surtout pas 0', sansFrais.pct, null);
check('`unit` et `source` restent remplis : ils décrivent le CHAMP', [sansFrais.unit, typeof sansFrais.source], ['fraction', 'string']);

// LA ROTATION PORTE DÉSORMAIS SON UNITÉ — back #146, mesurée sur 24 fonds.
//
// CE BLOC EST L'INVERSE EXACT DE CE QU'IL VÉRIFIAIT. Il exigeait que la
// rotation sorte NUE et INTERDISAIT le « % », parce que le back servait un
// nombre sans unité : afficher un pourcentage aurait affirmé une échelle que
// personne n'avait mesurée. L'échelle est maintenant mesurée — et c'est
// l'inter-fonds qui l'a établie, pas l'intra-fonds : aucun fonds ne porte les
// deux lectures à la fois, donc rien ne se confronte sur un même symbole, mais
// la MÊME ligne rend 6,35 sur BIL, impossible en pourcentage pour un fonds de
// bons du Trésor à 1-3 mois. Donc le « % » devient EXIGÉ.
// Mesure : `docs/phase0/benchmark-turnover-unit.md` du back.
console.log('\nLa rotation porte son unité — le « % » est désormais EXIGÉ');

const comp = compositionView(C);
const tv = comp.holdingsTurnover;

check('le back sert un BLOC, plus un nombre nu', typeof C.holdings_turnover, 'object');
check('et il déclare son unité, comme `fees`', C.holdings_turnover.unit, 'fraction');
check('la fraction est servie', tv.fraction, 0.32950002);
check('le pourcentage est servi par le BACK, jamais dérivé ici', tv.pct, 32.950002);
check('l’affichage porte le « % »', tv.pctDisplay, '32,95 %');
check('la mention « sans unité déclarée » a disparu', tv.unit, 'fraction');
check('la ligne source est nommée', tv.source, 'yfinance.funds_data.fund_operations:Annual Holdings Turnover');

// AUCUN PLAFOND, et c'est une garde et non une préférence : la même ligne
// amont rend 6,35 sur BIL (635 %). Un `Math.min(x, 1)` ou une barre de
// progression bornée afficherait 100 % là où la donnée dit 635 %.
const rapide = turnoverView({ ...C.holdings_turnover, turnover: 6.35, turnover_pct: 635 });
check('une valeur SUPÉRIEURE à 1 passe telle quelle', rapide.fraction, 6.35);
check('et s’affiche 635 %, jamais plafonnée à 100 %', rapide.pctDisplay, '635,00 %');
check('aucun invariant `<= 1` n’est posé', rapide.available, true);

// `turnover: null` n'est JAMAIS 0 %. Même règle que les frais.
const sansRotation = turnoverView({ ...C.holdings_turnover, turnover: null, turnover_pct: null });
check('une rotation non publiée est indisponible', sansRotation.available, false);
check('elle s’affiche « — », jamais « 0,00 % »', sansRotation.pctDisplay, '—');
check('et surtout pas 0', sansRotation.pct, null);
check('`unit` et `source` restent remplis : ils décrivent le CHAMP', [sansRotation.unit, typeof sansRotation.source], ['fraction', 'string']);

// Le bloc existe dans TOUS les payloads, y compris les indisponibles : le
// front n'a donc pas à tester sa présence avant sa valeur (pas de `?? 0`).
for (const [nom, payload] of Object.entries(INDISPOS)) {
  const v = compositionView(payload).holdingsTurnover;
  check(`${nom} : le bloc est là malgré l’indisponibilité`, [v.available, v.unit], [false, 'fraction']);
}

// =============================================================================
// 5. LES POIDS SECTORIELS — 1,000000004, ET UN ZÉRO MESURÉ
// =============================================================================

console.log('\nLes poids sectoriels — la somme ne vaut PAS 1');

const sw = sectorWeightingsView(C.sector_weightings);

check('onze clés servies', sw.count, 11);
check('et onze lignes', sw.rows.length, 11);
check('la somme MESURÉE', sw.sum, 1.000000004);
check('elle n’est PAS 1', sw.sum === 1, false);
checkClose('l’écart vaut 4e-9', sw.sum - 1, 4e-9, 1e-15);
check('la tolérance est SERVIE, pas écrite ici', sw.tolerance, 1e-6);
check('et elle tient', sw.sumsToOne, true);
check('AFFICHÉ : 100,00 %', sw.sumDisplay, '100,00 %');
check('jamais « 100,0000004 % »', sw.sumDisplay.includes('0000004'), false);
check(
  'la phrase cite la tolérance SERVIE',
  sw.sumLine,
  'Somme des poids servis : 100,00 %, dans la tolérance servie de 0,000100 pt.'
);
check(
  'hors tolérance, la phrase change et ne s’arrondit pas en silence',
  sumLine({ ...C.sector_weightings, sums_to_one: false }),
  'Somme des poids servis : 100,00 % — hors de la tolérance servie. Le payload la sert telle quelle plutôt que de l’arrondir.'
);
check(
  '`sums_to_one` absent : la phrase ne conclut rien',
  sumLine({ ...C.sector_weightings, sums_to_one: null }),
  'Somme des poids servis : 100,00 %'
);
check('une somme absente ne produit aucune phrase', sumLine({ weights: {}, sum: null }), null);

console.log('\nUN SEUL secteur du fonds vaut 0.0 — et c’est un zéro MESURÉ');

check(
  'le back le NOMME, et il n’y en a qu’un',
  C.sector_weightings.zero_weight_sectors,
  ['financial_services']
);
// LA CONTRADICTION AVEC LE BRIEF, ÉPINGLÉE. « Sept secteurs à 0,0 » décrit le
// côté PORTEFEUILLE de l'écart sectoriel (§7 ci-dessous), pas le fonds.
check(
  'ce n’est PAS sept : sept est le compte côté portefeuille, autre colonne',
  C.sector_weightings.zero_weight_sectors.length,
  1
);
check(
  'et le compte de poids réellement nuls le confirme',
  Object.values(C.sector_weightings.weights).filter((v) => v === 0).length,
  1
);
check(
  'la liste servie et les poids nuls sont D’ACCORD',
  Object.entries(C.sector_weightings.weights)
    .filter(([, v]) => v === 0)
    .map(([k]) => k)
    .sort(),
  [...C.sector_weightings.zero_weight_sectors].sort()
);

const fin = sw.rows.find((r) => r.key === 'financial_services');
check('le drapeau vient de la LISTE servie, pas d’un test `pct === 0`', fin.isMeasuredZero, true);
check('sa part brute est 0', fin.pct, 0);
check('elle s’affiche « 0,00 % »', fin.pctDisplay, '0,00 %');
check('JAMAIS « — »', fin.pctDisplay === '—', false);
check('et jamais vide', fin.pctDisplay === '', false);
check('le libellé est en français', fin.label, 'Services financiers');
check('la ligne reste dans la liste dessinée', sw.rows.filter((r) => r.pct === 0).length, 1);
check('les dix autres ne sont pas marqués', sw.rows.filter((r) => r.isMeasuredZero).length, 1);
check('et le libellé du zéro est nommé pour la phrase', sw.zeroWeightLabels, ['Services financiers']);

check(
  'les trois plus gros poids, par part décroissante',
  sw.rows.slice(0, 3).map((r) => [r.key, r.pctDisplay]),
  [
    ['technology', '43,51 %'],
    ['industrials', '13,02 %'],
    ['healthcare', '12,26 %'],
  ]
);
check(
  'et le float32 élargi s’affiche proprement',
  sw.rows.find((r) => r.key === 'healthcare').pct,
  0.122600004
);
check('la taxonomie est servie', sw.taxonomy, 'yahoo_fund_sector');
check('et mise en français', sw.taxonomyLabel, 'référentiel sectoriel Yahoo');

// Pas de poids servis : `{}` + `sum: null` n'est PAS « tous les poids à zéro ».
const sansPoids = sectorWeightingsView(F.composition_not_a_fund.sector_weightings);
check('aucun poids servi : indisponible', sansPoids.available, false);
check('aucune ligne', sansPoids.rows, []);
check('la somme est `null`, pas 0', sansPoids.sum, null);
check('et `sums_to_one` ne conclut rien', sansPoids.sumsToOne, null);

// =============================================================================
// 6. CLASSES D'ACTIFS ET CHAMPS REFUSÉS
// =============================================================================

console.log('\nLes classes d’actifs — quatre zéros mesurés sur six postes');

const ac = assetClassesView(C.asset_classes);
check('six postes', ac.rows.length, 6);
check('les clés sont normalisées en snake_case par le BACK', Object.keys(C.asset_classes.weights).includes('stock_position'), true);
check('et pas laissées en camelCase', Object.keys(C.asset_classes.weights).includes('stockPosition'), false);
check('la somme vaut 1 ici', ac.sum, 1);
check('et s’affiche 100,00 %', ac.sumDisplay, '100,00 %');
check('les actions dominent', ac.rows[0].pctDisplay, '99,68 %');
check('les liquidités suivent', ac.rows[1].pctDisplay, '0,32 %');
check('quatre postes à 0,00 %, affichés tels quels', ac.rows.filter((r) => r.pctDisplay === '0,00 %').length, 4);
check('aucun en « — »', ac.rows.filter((r) => r.pctDisplay === '—').length, 0);
check('tous les libellés sont traduits', ac.rows.every((r) => typeof r.label === 'string'), true);

console.log('\nCe que le back REFUSE de servir — nommé, jamais affiché');

const refused = refusedFieldsView(C.refused_fields);
check('huit refus servis', refused.count, 8);
check(
  'l’encours en fait partie',
  refused.rows.some((r) => r.field === 'net_assets'),
  true
);
check(
  'et les quatre multiples d’equity_holdings aussi',
  ['price_earnings', 'price_book', 'price_sales', 'price_cashflow'].every((f) =>
    refused.rows.some((r) => r.field === f)
  ),
  true
);
check(
  'chaque raison cite un NOMBRE — un refus sans mesure est un oubli',
  refused.rows.every((r) => /\d/.test(r.reason ?? '')),
  true
);
check(
  'la raison est celle du payload, VERBATIM',
  refused.rows.find((r) => r.field === 'price_earnings').reason,
  C.refused_fields.price_earnings
);
check('chaque champ a son libellé français', refused.rows.every((r) => r.label !== r.field), true);
check(
  'AUCUNE valeur refusée n’est servie dans le payload',
  ['net_assets', 'price_earnings', 'price_book', 'price_sales', 'price_cashflow', 'total_net_assets', 'equity_holdings'].some(
    (k) => Object.hasOwn(C, k)
  ),
  false
);
check(
  'ni `bond_holdings` ni `bond_ratings` — absents, et NON comptés comme refusés',
  [Object.hasOwn(C, 'bond_holdings'), Object.hasOwn(C.refused_fields, 'bond_holdings')],
  [false, false]
);
check('un objet de refus vide ne produit aucune ligne', refusedFieldsView({}).count, 0);
check('et un `undefined` non plus', refusedFieldsView(undefined).rows, []);
check('les huit clés refusées ont toutes un libellé', Object.keys(C.refused_fields).every((k) => refusedFieldLabel(k) !== null), true);
check('la table de libellés n’en porte pas plus', Object.keys(REFUSED_FIELD_LABELS).length, 8);

console.log('\nLes deux champs `null` MESURÉS de `fund_overview`');

check('la description est `null` — la chaîne vide amont, normalisée', comp.overview.description, null);
check('la catégorie aussi — deux témoins concordants à la source', comp.overview.categoryName, null);
check('et elle n’est PAS comblée par le nom du fonds', comp.overview.categoryName === comp.name, false);
check('la famille, elle, est servie', comp.overview.family, 'BlackRock Asset Management Ireland - ETF');
check('et le type juridique', comp.overview.legalType, 'Exchange Traded Fund');
check('le nom vient de la configuration du back', comp.name, 'iShares MSCI World Islamic UCITS ETF USD');
check('la raison du choix est servie', typeof comp.rationale, 'string');
check('la devise aussi', comp.currency, 'USD');
// SIX depuis back #146 : la reserve sur l'unite de la rotation s'y ajoute.
check('six réserves servies sur la composition', comp.caveats.length, 6);
check(
  'et les accents graves du Markdown sautent, rien d’autre',
  plainNote(comp.caveats[0]),
  C.caveats[0].replaceAll('`', '')
);
check('aucun accent grave ne reste', comp.caveats.map(plainNote).some((s) => s.includes('`')), false);

// =============================================================================
// 7. L'ÉCART SECTORIEL — LES ONZE SECTEURS, ET SEPT ZÉROS CÔTÉ PORTEFEUILLE
// =============================================================================

console.log('\nL’écart sectoriel — les ONZE secteurs, toujours');

const gaps = sectorGapsView(G);

check('la vue est disponible', gaps.available, true);
check('onze écarts servis', gaps.rows.length, 11);
check('et onze, pas quatre : on compare DEUX répartitions', G.gaps.length, 11);
check('les onze libellés GICS sont couverts', gaps.rows.length, Object.keys(SECTOR_LABELS).length);
check(
  'ordonnés par libellé servi — l’ordre est stable d’un appel à l’autre',
  gaps.rows.slice(0, 3).map((r) => r.sector),
  ['Communication Services', 'Consumer Discretionary', 'Consumer Staples']
);
check('la base est servie', gaps.basis, 'current_value_eur');
check('les DEUX taxonomies sont servies', [gaps.portfolioTaxonomy, gaps.benchmarkTaxonomy], ['gics_sector_level_1', 'yahoo_fund_sector']);
check('la RÈGLE de rapprochement est nommée', gaps.mappingRule, 'explicit_table_yahoo_fund_sector_to_gics_sector_level_1');
check(
  'mais l’identifiant machine n’atteint pas l’écran',
  taxonomyNotice(gaps).includes('explicit_table'),
  false
);
check(
  'la phrase dit les deux référentiels et la table',
  taxonomyNotice(gaps),
  'Portefeuille classé en GICS niveau 1 · fonds en référentiel sectoriel Yahoo — les deux référentiels sont rapprochés par une table explicite du back.'
);
check('la date des PRIX est servie', gaps.valuationDate, '2026-10-02');

console.log('\nSEPT secteurs à 0,0 côté PORTEFEUILLE — et c’est un zéro mesuré');

check('sept des onze', gaps.portfolioZeroCount, 7);
check('donc quatre secteurs détenus', gaps.rows.filter((r) => r.portfolioPct > 0).length, 4);
check(
  '`portfolio_pct` n’est JAMAIS null : le contrat le garantit',
  G.gaps.every((g) => g.portfolio_pct !== null),
  true
);
check('et la vue ne le met jamais à null non plus', gaps.rows.every((r) => r.portfolioPct !== null), true);

const industrie = gaps.rows.find((r) => r.sector === 'Industrials');
check('Industrials : rien en portefeuille', industrie.portfolioPct, 0);
check('affiché « 0,00 % », jamais « — »', industrie.portfolioDisplay, '0,00 %');
check('contre 13,02 % dans le fonds', industrie.benchmarkDisplay, '13,02 %');
check('soit un écart parfaitement défini', industrie.gapDisplay, '-13,02 pt');
check('et il n’est pas incomplet', industrie.gapIncomplete, false);

const it = gaps.rows.find((r) => r.sector === 'Information Technology');
check('Information Technology est rapproché de `technology`', it.benchmarkSectorKey, 'technology');
check('le libellé Yahoo est DISTINCT du libellé GICS', [it.label, it.benchmarkSectorLabel], ['Technologies de l’information', 'Technologie']);
check('part du portefeuille', it.portfolioDisplay, '43,89 %');
check('part du fonds', it.benchmarkDisplay, '43,51 %');
check('ÉCART en points, avec son signe', it.gapDisplay, '+0,38 pt');
check('ce n’est pas « 0,38 % » — la fraction exprime des POINTS', it.gapDisplay.includes('%'), false);
check('et pas « 0,00 » — la fraction n’est pas servie telle quelle', it.gapDisplay, '+0,38 pt');
check('sans signe, un écart perdrait toute son information', formatPoints(-0.0401), '-4,01 pt');
check('un écart NUL porte son zéro, pas un tiret', formatPoints(0), '0,00 pt');
check('un écart absent porte « — »', formatPoints(null), '—');
check('et un `undefined` aussi', formatPoints(undefined), '—');

const fs = gaps.rows.find((r) => r.sector === 'Financials');
check('Financials : le FONDS vaut zéro, cohérent avec son filtre AAOIFI', fs.benchmarkPct, 0);
check('affiché « 0,00 % »', fs.benchmarkDisplay, '0,00 %');
check('et le portefeuille aussi', fs.portfolioDisplay, '0,00 %');
check('donc un écart de zéro point, affiché', fs.gapDisplay, '0,00 pt');
check('ce n’est PAS un écart incomplet', fs.gapIncomplete, false);
check('chaque ligne porte la teinte GICS de l’autre écran', it.color, SECTOR_COLORS['Information Technology']);
// Teintes du gain et de la perte LUES dans tokens.css (F1-a), plus les deux
// anciennes : épinglées en dur, la garde serait restée verte sur des teintes
// que l'écran n'affiche plus.
const TOKENS_CSS = readFileSync(join(HERE, '../src/theme/tokens.css'), 'utf8');
const SEMANTIC_HUES = ['--ft-positive', '--ft-negative']
  .map((n) => (TOKENS_CSS.match(new RegExp(`${n}:\\s*(#[0-9A-Fa-f]{6})`)) || [])[1])
  .concat(['#00D395', '#FF3B5C']);
check('les deux teintes sémantiques se lisent dans tokens.css', SEMANTIC_HUES.slice(0, 2), ['#2FC580', '#F0544F']);
check('et aucune teinte sémantique de gain ou de perte', gaps.rows.some((r) => SEMANTIC_HUES.includes(String(r.color).toUpperCase())), false);

console.log('\nLa barre d’écart : UNE teinte, la position portant le signe');

check('le côté est dérivé du signe', [it.barSide, industrie.barSide], ['right', 'left']);
check(
  'un écart absent n’a pas de côté — donc aucune barre à dessiner',
  sectorGapsView({ ...G, gaps: [{ sector: 'Utilities', gap_pct: null, portfolio_pct: 0 }] })
    .rows[0].barSide,
  null
);
check('l’échelle est rapportée au plus grand écart ABSOLU', industrie.barPct, 1);
check('et elle reste dans [0, 1]', gaps.rows.every((r) => r.barPct >= 0 && r.barPct <= 1), true);

console.log('\n`gap_pct: null` N’EST PAS zéro — un des deux termes manque');

const avecTrou = sectorGapsView(F.sector_gaps_unmapped);
const utilites = avecTrou.rows.find((r) => r.sector === 'Utilities');
check('la clé amont a disparu, donc le poids du fonds manque', utilites.benchmarkPct, null);
check('affiché « — » côté fonds', utilites.benchmarkDisplay, '—');
check('l’écart est donc `null`', utilites.gapPct, null);
check('affiché « — », PAS « 0,00 pt »', utilites.gapDisplay, '—');
check('et le drapeau dit pourquoi', utilites.gapIncomplete, true);
check('le terme manquant est NOMMÉ', utilites.missingTerm, 'benchmark');
check('mais la part du PORTEFEUILLE reste servie, et elle est nulle', utilites.portfolioDisplay, '0,00 %');
check(
  'un zéro mesuré et un terme manquant sont donc DEUX cellules distinctes sur la même ligne',
  [utilites.portfolioDisplay, utilites.gapDisplay],
  ['0,00 %', '—']
);
check('un seul écart incomplet', avecTrou.incompleteGapCount, 1);
check('et aucun sur le chemin heureux', gaps.incompleteGapCount, 0);

// =============================================================================
// 8. LA PART SANS SECTEUR CONNU — SERVIE, NOMMÉE, AFFICHÉE
// =============================================================================

console.log('\nLa part sans secteur connu — HORS des onze, et toujours affichée');

const inconnu = gaps.unknown;

check('le poste est servi', inconnu.served, true);
check('il vaut 0 % aujourd’hui : un ZÉRO MESURÉ', inconnu.pct, 0);
check('et il n’est PAS null', inconnu.pct === null, false);
check('affiché « 0,00 % », jamais « — »', inconnu.pctDisplay, '0,00 %');
check('zéro ligne concernée', inconnu.lines, 0);
check('aucun ticker à nommer, donc aucune phrase', inconnu.namedLine, null);
check(
  '`benchmark_counterpart` est `null`, et c’est une INFORMATION',
  inconnu.benchmarkCounterpart,
  null
);
check(
  'elle se rend par une phrase, jamais par un tiret',
  inconnu.counterpartLine,
  'Aucun poids du fonds ne répond à ce poste : « sans secteur connu » n’est pas un secteur du référentiel du fonds.'
);
check(
  'le poste n’est PAS un douzième secteur : il est hors de `gaps`',
  G.gaps.some((g) => g.sector === null || /inconnu|unknown/i.test(g.sector)),
  false
);

console.log('\nUn inconnu NON NUL : il s’affiche, et l’écart ne ferme plus');

const avecInconnu = sectorGapsView(F.sector_gaps_unknown);
const ri = avecInconnu.unknown;

check('il pèse 16,32 %', ri.pctDisplay, '16,32 %');
check('sur une ligne', ri.lines, 1);
check('et elle est NOMMÉE — une part anonyme ne se corrige pas', ri.namedLine, 'Ligne concernée : EOG.');
check('le montant en euros est servi', Math.round(ri.valueEur * 100) / 100, 48.18);
check('toujours onze écarts : la ligne n’est pas répartie sur eux', avecInconnu.rows.length, 11);
check(
  'et AUCUNE part de secteur n’a bougé — pas de prorata',
  avecInconnu.rows
    .filter((r) => r.sector !== 'Energy')
    .map((r) => r.portfolioPct),
  gaps.rows.filter((r) => r.sector !== 'Energy').map((r) => r.portfolioPct)
);
check('l’Énergie, elle, est passée à zéro côté portefeuille', avecInconnu.rows.find((r) => r.sector === 'Energy').portfolioPct, 0);
check('et elle n’a PAS disparu du tableau', avecInconnu.rows.some((r) => r.sector === 'Energy'), true);
check(
  'la part rapprochée ne fait plus 100 % : la preuve que rien n’est retiré du total',
  avecInconnu.closure.mappedDisplay,
  '83,68 %'
);
checkClose(
  'rapproché + inconnu = 100 %',
  avecInconnu.closure.mappedPct + avecInconnu.closure.unknownPct,
  1,
  1e-12
);

// =============================================================================
// 9. L'IDENTITÉ DE CLÔTURE — VÉRIFIABLE, ET SES TROIS CAUSES NOMMÉES
// =============================================================================

console.log('\nLa clôture — les trois termes servis, et ils se revérifient');

const cl = gaps.closure;

check('`gap_sum_closes` est SERVI', G.totals.gap_sum_closes, true);
check('et la vue le relaie sans le recalculer', cl.closes, true);
check('la somme du fonds vaut 1,000000004, pas 1', cl.benchmarkPct, 1.000000004);
check('et elle s’affiche 100,00 %', cl.benchmarkDisplay, '100,00 %');
check('la part rapprochée vaut 100 %', cl.mappedDisplay, '100,00 %');
check('l’inconnu 0 %', cl.unknownDisplay, '0,00 %');
check('la somme des écarts, en POINTS', cl.gapSumDisplay, '-0,00 pt');
checkClose('soit -4e-9 en fraction', cl.gapSumPct, -4e-9, 1e-15);
checkClose(
  'et l’identité se revérifie : somme = rapproché − fonds',
  cl.gapSumPct - (cl.mappedPct - cl.benchmarkPct),
  0,
  1e-12
);
check('la tolérance est SERVIE', cl.tolerance, 1e-6);
check('et affichée en points', cl.toleranceDisplay, '0,000100 pt');
check('aucune cause de non-clôture à nommer', cl.causes, []);

// LA CONTRADICTION AVEC LE BRIEF, ÉPINGLÉE : sur le portefeuille réel l'écart
// FERME, parce que l'inconnu vaut 0 €. Le cas « ne ferme pas » est donc dérivé,
// et il est couvert par les DEUX causes qui peuvent le produire.
console.log('\nL’écart NE FERME PAS — deux causes, chacune nommée avec sa mesure');

const clInconnu = avecInconnu.closure;
check('inconnu non nul : la somme ne ferme plus', clInconnu.closes, false);
check('une seule cause présente', clInconnu.causes.length, 1);
check('et c’est la bonne', clInconnu.causes[0].kind, 'portfolio_unknown');
check(
  'elle est nommée avec sa mesure, et dit pourquoi la somme ne ferme pas',
  clInconnu.causes[0].text,
  '16,32 % du portefeuille n’a pas de secteur connu. Cette part n’est ni répartie sur les onze secteurs ni retirée du total, donc la somme des écarts ne ferme pas.'
);
check('aucune clé amont en cause ici', clInconnu.unmappedBenchmarkKeys, []);
check('aucun libellé de portefeuille hors taxonomie non plus', clInconnu.unmappedPortfolioSectors, []);

const clUnmapped = avecTrou.closure;
check('clé amont non rapprochée : la somme ne ferme plus non plus', clUnmapped.closes, false);
check('une cause', clUnmapped.causes.length, 1);
check('et c’est l’autre', clUnmapped.causes[0].kind, 'benchmark_unmapped');
check(
  'la clé est nommée AVEC son poids',
  clUnmapped.causes[0].text,
  '1 clé(s) sectorielle(s) du fonds ne sont pas rapprochées de la taxonomie du portefeuille, pour 0,82 % du fonds.'
);
check('le poids non rapproché est servi', F.sector_gaps_unmapped.unmapped.benchmark_weight_unmapped, 0.0082);
check(
  'la clé inconnue n’atteint pas l’écran en identifiant machine',
  clUnmapped.unmappedBenchmarkKeys[0].label,
  null
);
check('mais elle reste disponible pour le diagnostic', clUnmapped.unmappedBenchmarkKeys[0].key, 'crypto_assets');
check('l’inconnu du portefeuille, lui, reste nul', clUnmapped.unknownDisplay, '0,00 %');

// Les trois causes PEUVENT cumuler, et la vue les rend toutes.
const troisCauses = closureView({
  totals: { ...F.sector_gaps_unknown.totals, gap_sum_closes: false },
  unmapped: {
    benchmark_sector_keys: ['crypto_assets'],
    benchmark_weight_unmapped: 0.0082,
    portfolio_sectors: ['Crypto'],
    portfolio_weight_unmapped: 0.05,
  },
});
check('les trois causes cumulent et sont toutes rendues', troisCauses.causes.map((c) => c.kind), [
  'benchmark_unmapped',
  'portfolio_unmapped',
  'portfolio_unknown',
]);
check(
  'un libellé de portefeuille hors taxonomie est rendu TEL QUEL — pas escamoté',
  troisCauses.unmappedPortfolioSectors[0].label,
  'Crypto'
);

// L'inconnu SOUS la tolérance ne compte pas comme une cause : c'est exactement
// le cas réel (0 %), et le traiter comme une cause ferait dire à l'écran que la
// somme ne ferme pas alors que `gap_sum_closes` dit l'inverse.
const sousTolerance = closureView({
  totals: { ...G.totals, portfolio_unknown_pct: 1e-9 },
  unmapped: G.unmapped,
});
check('un inconnu sous la tolérance servie n’est pas une cause', sousTolerance.causes, []);

// =============================================================================
// 10. LES DEUX INDISPONIBILITÉS PROPRES À L'ÉCART SECTORIEL
// =============================================================================

console.log('\nLes deux indisponibilités propres à l’écart sectoriel');

const sansDeno = sectorGapsView(F.sector_gaps_no_exposure);
check('aucune ligne valorisée : la raison est servie', sansDeno.reason, 'no_portfolio_sector_exposure');
check('la vue est indisponible', sansDeno.available, false);
check('et PAS réessayable', sansDeno.retryable, false);
check('aucun écart servi — plutôt que onze écarts égaux au fonds', sansDeno.rows, []);
check('les trois termes de clôture sont `null` ENSEMBLE', [sansDeno.closure.closes, sansDeno.closure.gapSumPct, sansDeno.closure.benchmarkPct], [null, null, null]);
check('et aucune cause n’est inventée', sansDeno.closure.causes, []);
check('la tolérance reste servie — elle décrit le CHAMP', sansDeno.closure.tolerance, 1e-6);

const fondsMuet = sectorGapsView(F.sector_gaps_no_weightings);
check('fonds sans poids sectoriels : la raison est servie', fondsMuet.reason, 'no_benchmark_sector_weightings');
check('aucun écart contre zéro, qui se lirait « le fonds ne détient rien »', fondsMuet.rows, []);
check('mais le poste inconnu du portefeuille reste servi', fondsMuet.unknown.served, true);
check('et il vaut toujours 0 %', fondsMuet.unknown.pctDisplay, '0,00 %');

const sourceKo = sectorGapsView(F.sector_gaps_source_unavailable);
check(
  'la raison de la SOURCE prime sur celle du portefeuille',
  sourceKo.reason,
  'source_unavailable'
);
check('et c’est la seule qui propose un réessai', sourceKo.retryable, true);
check(
  'ce que `no_benchmark_sector_weightings` ne fait pas, sur le MÊME payload par ailleurs',
  [fondsMuet.retryable, sourceKo.retryable],
  [false, true]
);

console.log('\nAucune vue ne lance, jamais');

check('un payload absent', compositionView(undefined).served, false);
check('et il n’est pas « disponible » par défaut', compositionView(undefined).available, true);
check('ses blocs sont vides sans lancer', compositionView(undefined).holdings.rows, []);
check('l’écart aussi', sectorGapsView(null).rows, []);
check('`unknownSectorView` sur rien', unknownSectorView(undefined).served, false);
check('et ne prétend à aucune part', unknownSectorView(undefined).pctDisplay, '—');
check('`closureView` sur rien', closureView(undefined).causes, []);
check('`feesView` sur rien', feesView(undefined).available, false);
check('`sectorWeightingsView` sur rien', sectorWeightingsView(undefined).rows, []);
check('`assetClassesView` sur rien', assetClassesView(undefined).available, false);
check('`topHoldingsView` sur rien', topHoldingsView(undefined).available, false);
check('`taxonomyNotice` sur rien', taxonomyNotice(undefined), null);

// =============================================================================
// 11. LES LIBELLÉS — AUCUN IDENTIFIANT MACHINE À L'ÉCRAN, ET AUCUN RAPPROCHEMENT
// =============================================================================

console.log('\nLes libellés — et les deux nomenclatures ne FUSIONNENT pas');

check('les onze clés Yahoo servies sont toutes traduites', Object.keys(C.sector_weightings.weights).every((k) => benchmarkSectorLabel(k) !== null), true);
check('les six clés d’`asset_classes` aussi', Object.keys(C.asset_classes.weights).every((k) => benchmarkSectorLabel(k) !== null), true);
check('la table en porte dix-sept', Object.keys(BENCHMARK_SECTOR_LABELS).length, 17);
check('une clé inconnue ne fuite pas', benchmarkSectorLabel('crypto_assets'), null);
check('ni une absence', benchmarkSectorLabel(null), null);

// AUCUNE FUSION DES DEUX TABLES. Si les libellés Yahoo et GICS se recouvraient
// mot pour mot à l'écran, un lecteur conclurait qu'ils classent les mêmes
// sociétés — et c'est exactement la limite que les `caveats` du back nomment.
const yahooKeysOfGaps = new Set(G.gaps.map((g) => g.benchmark_sector_key));
const yahooLabels = [...yahooKeysOfGaps]
  .map((key) => BENCHMARK_SECTOR_LABELS[key])
  .filter(Boolean);
check('les onze clés Yahoo de l’écart sont bien celles de la table', yahooLabels.length, 11);
// MESURE : SIX des onze libellés français coïncident entre les deux
// référentiels, pas quatre comme côté anglais. `realestate` → « Immobilier » et
// `healthcare` → « Santé » rejoignent les quatre que l'heuristique anglaise
// réussit, parce que la césure qui les séparait en anglais (`realestate` contre
// `real estate`, `healthcare` contre `health care`) n'existe pas en français.
//
// Les renommer pour forcer une différence serait INVENTER : « Immobilier » est
// le mot des deux côtés. Ce qui compte est que les CINQ libellés réellement
// distincts le restent — dont les deux faux amis de la consommation, qui sont
// la paire la plus traîtresse du rapprochement.
check(
  'six libellés coïncident réellement entre les deux référentiels',
  yahooLabels.filter((label) => Object.values(SECTOR_LABELS).includes(label)).sort(),
  [
    'Immobilier',
    'Industrie',
    'Santé',
    'Services aux collectivités',
    'Services de communication',
    'Énergie',
  ]
);
check(
  'et CINQ restent distincts, dont les deux faux amis',
  yahooLabels.filter((label) => !Object.values(SECTOR_LABELS).includes(label)).sort(),
  [
    'Consommation cyclique',
    'Consommation défensive',
    'Matériaux de base',
    'Services financiers',
    'Technologie',
  ]
);
check(
  'les deux faux amis portent bien des mots DIFFÉRENTS',
  [benchmarkSectorLabel('consumer_cyclical'), benchmarkSectorLabel('consumer_defensive')],
  ['Consommation cyclique', 'Consommation défensive']
);
check(
  'et le GICS garde les siens',
  [SECTOR_LABELS['Consumer Discretionary'], SECTOR_LABELS['Consumer Staples']],
  ['Consommation discrétionnaire', 'Consommation de base']
);
check(
  '`technology` n’est pas écrit comme « Technologies de l’information »',
  benchmarkSectorLabel('technology') === SECTOR_LABELS['Information Technology'],
  false
);
check(
  '`financial_services` non plus comme « Finance »',
  benchmarkSectorLabel('financial_services') === SECTOR_LABELS.Financials,
  false
);
// LE FRONT NE PORTE AUCUNE TABLE DE RAPPROCHEMENT. Le contrôle porte sur le
// CODE (les commentaires d'en-tête, eux, expliquent pourquoi la table n'est pas
// là, et doivent pouvoir la nommer).
check(
  'aucun rapprochement Yahoo → GICS écrit dans le code du front',
  /YAHOO_TO_GICS|yahooToGics|YAHOO_GICS/.test(
    code('utils/benchmarkComposition.js') +
      code('components/portfolio/benchmarkLabels.js') +
      code('components/portfolio/BenchmarkSection.jsx')
  ),
  false
);
check(
  'et aucun libellé Yahoo ne vaut un nom de secteur GICS — pas même en anglais',
  Object.values(BENCHMARK_SECTOR_LABELS).filter((v) =>
    Object.hasOwn(SECTOR_LABELS, v)
  ),
  []
);
check(
  'le rapprochement vient du payload, ligne par ligne',
  G.gaps.every((g) => typeof g.benchmark_sector_key === 'string' && typeof g.sector === 'string'),
  true
);

check('les deux taxonomies sont libellées', Object.keys(BENCHMARK_TAXONOMIES).length, 2);
check('une taxonomie inconnue ne fuite pas', benchmarkTaxonomyLabel('gics_sector_level_9'), null);

// =============================================================================
// 12. AUCUN VERDICT — ET LE CONTRÔLE EST MÉCANIQUE
// =============================================================================

console.log('\nAucun verdict, ni dans la logique, ni dans les libellés, ni à l’écran');

// Les 18 mots que le back interdit dans ses deux payloads, plus ce que la
// version française d'un verdict donnerait à l'écran. Recherche par FRONTIÈRE
// DE MOT, comme `check:valuation` : la `note` du back écrit « rachats », et une
// recherche de sous-chaîne y verrait « achat ».
const FORBIDDEN = [
  'surpondéré', 'sous-pondéré', 'sous-exposé', 'surexposé', 'à renforcer',
  'à alléger', 'overweight', 'underweight', 'opportunité', 'attractif',
  'verdict', 'severity', 'recommand', 'conseill', 'acheter', 'vendre',
  'trop concentré', 'alerte', 'dangereux', 'idéal', 'devrait',
];
const FILES = [
  'utils/benchmarkComposition.js',
  'components/portfolio/benchmarkLabels.js',
  'components/portfolio/BenchmarkSection.jsx',
  'hooks/useBenchmarkComposition.js',
];
const SOURCES = FILES.map((name) => [name, code(name)]);

// Le découpage des commentaires est naïf, et ce contrôle le dit : si l'un de
// ces quatre fichiers acquérait un littéral contenant `//`, le grep ci-dessous
// cesserait de couvrir la fin de cette ligne. Il échouerait ici d'abord.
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
  'les payloads du back n’en portent pas non plus',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(JSON.stringify(F))
  ),
  []
);

// ET LES MÊMES MOTS SONT INTERDITS DANS LES CHAÎNES, commentaires compris ou
// non : `code()` conserve les littéraux, et ce sont eux qui atteignent l'écran.
// Contrôle de contrôle : la source BRUTE du JSX, elle, ne porte aucun de ces
// mots en dehors d'un commentaire — sinon le grep précédent l'aurait vu.
check(
  'les libellés d’indisponibilité n’en portent aucun',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      Object.values(BENCHMARK_UNAVAILABLE_REASONS).join(' ')
    )
  ),
  []
);
check(
  'les libellés sectoriels et de champs refusés non plus',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      [
        ...Object.values(BENCHMARK_SECTOR_LABELS),
        ...Object.values(REFUSED_FIELD_LABELS),
        ...Object.values(BENCHMARK_TAXONOMIES),
      ].join(' ')
    )
  ),
  []
);

const clesVue = [
  ...Object.keys(gaps),
  ...Object.keys(gaps.rows[0]),
  ...Object.keys(gaps.closure),
  ...Object.keys(comp),
];
check(
  'aucune clé de vue ne porte un vocabulaire de jugement',
  clesVue.filter((k) =>
    /verdict|direction|severity|alert|threshold|seuil|rating|status|danger|warning/i.test(k)
  ),
  []
);
check(
  'et le back n’en sert aucune',
  [...Object.keys(G), ...Object.keys(G.gaps[0]), ...Object.keys(G.totals)].filter((k) =>
    /verdict|direction|severity|alert|threshold|rating/i.test(k)
  ),
  []
);

// LES TEINTES DU GAIN ET DE LA PERTE N'ENTRENT PAS DANS CE SOUS-ONGLET. Une
// flèche ou un vert sur un écart sectoriel serait un jugement de gestion.
const JSX = code('components/portfolio/BenchmarkSection.jsx');
check('aucune teinte positive sur un écart', /semantic-positive/.test(JSX), false);
check('aucune teinte négative non plus', /semantic-negative/.test(JSX), false);
check('aucun hex en dur dans le JSX', /#[0-9A-Fa-f]{3,8}\b/.test(JSX), false);
// Ni une couleur écrite autrement. La seule couleur littérale du composant
// était une `rgba()` dans les hachures de la barre de couverture : elle est
// maintenant `currentColor`, donc tirée du token Tailwind posé à côté.
check(
  'ni rgb/rgba/hsl, ni aucun nom de couleur CSS',
  /\brgba?\(|\bhsla?\(|:\s*['"](?:red|green|blue|orange|grey|gray|white|black)['"]/i.test(
    JSX
  ),
  false
);
check(
  'et le seul dégradé du composant tire sa teinte de `currentColor`',
  /repeating-linear-gradient\([^)]*currentColor/.test(JSX),
  true
);
check(
  'les teintes viennent des tokens Tailwind et de la palette sectorielle servie',
  /bg-semantic-(info|premium)/.test(JSX) && /row\.color/.test(JSX),
  true
);
check(
  'aucune flèche directionnelle',
  /ArrowUp|ArrowDown|TrendingUp|TrendingDown/.test(JSX),
  false
);
check('et aucun `TrendBadge`, qui colore par le signe', /TrendBadge/.test(JSX), false);

console.log('\nLes règles de forme du dépôt');

const LOGIC = code('utils/benchmarkComposition.js');
check('aucun `toFixed` dans la logique', /toFixed/.test(LOGIC), false);
check('ni dans le JSX', /toFixed/.test(JSX), false);
check('aucun `?? 0` sur une valeur servie dans la logique', /\?\?\s*0[^.\d]/.test(LOGIC), false);
check('aucun `|| 0`', /\|\|\s*0[^.\d]/.test(LOGIC + JSX), false);
check(
  'aucune égalité exacte à 1 sur une somme de poids',
  /(sum|total)\s*===?\s*1\b/.test(LOGIC),
  false
);
check(
  'et aucune tolérance écrite en dur : elle est SERVIE',
  /1e-6|0\.000001/.test(LOGIC),
  false
);
// AUCUNE ARITHMÉTIQUE SUR LES FRAIS. Le contrôle porte sur les deux champs par
// leur nom : `fraction * 100` existe bien dans ce module, mais c'est la
// conversion d'un ÉCART en points (`formatPoints`), pas celle d'un ratio de
// frais — et les deux assertions de valeur ci-dessus le prouvent au bit près.
check(
  'aucune multiplication ni division d’un champ de frais',
  /expense_?[rR]atio\w*\s*[*/]|\*\s*100[^,)\s]*\s*;?\s*\/\/?\s*frais/i.test(
    LOGIC + JSX
  ),
  false
);
check('la valeur affichée EST le champ servi, au bit près', fees.pct, C.fees.expense_ratio_pct);
check('et la fraction aussi', fees.fraction, C.fees.expense_ratio);
check(
  'les trois états sont tous traités dans le composant',
  ['isLoading', 'isError', 'available'].every((s) => JSX.includes(s)),
  true
);
check(
  'l’erreur de transport est lue avant l’indisponibilité servie — les deux routes font 200, donc `isError` est un vrai incident',
  JSX.indexOf('isError') < JSX.indexOf('!data.available'),
  true
);
// LA ROTATION À L'ÉCRAN — et surtout ce qui ne doit JAMAIS y être écrit.
check(
  'le composant lit le pourcentage servi',
  JSX.includes('holdingsTurnover.pctDisplay'),
  true
);
check(
  'les anciens champs du nombre nu ont disparu des deux fichiers',
  /holdingsTurnoverDisplay|holdingsTurnover !== null/.test(LOGIC + JSX),
  false
);
check(
  'la mention « sans unité déclarée » a disparu de l’écran',
  /sans unité déclarée/.test(JSX),
  false
);
// AUCUN PLAFOND. La fraction n'est pas bornée par 1 (6,35 mesuré sur BIL), donc
// ni `Math.min`, ni `clamp`, ni une largeur de jauge en pourcentage ne peuvent
// toucher ce champ : les trois afficheraient 100 % là où la donnée dit 635 %.
check(
  'aucun plafonnement n’est écrit dans le lecteur ni dans l’écran',
  /Math\.min|clamp\(/.test(LOGIC + JSX),
  false
);
check(
  'aucun invariant `<= 1` sur la rotation',
  /turnover[^\n]*<=\s*1|<=\s*1[^\n]*turnover/i.test(LOGIC),
  false
);
check('aucun `catch` silencieux', /catch\s*\(\s*\)\s*\{\s*\}/.test(LOGIC + JSX), false);
check('aucune donnée de repli inventée', /mock|fakeData|placeholderValue|DEFAULT_WEIGHT/i.test(LOGIC + JSX), false);
check('le format est français via `format.js`', /from '\.\/format\.js'/.test(LOGIC), true);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
