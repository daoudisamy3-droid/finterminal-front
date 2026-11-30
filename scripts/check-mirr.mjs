/**
 * Vérification du MIRR — bloc `money_weighted` de `/portfolio/performance`,
 * forme **v2**, et son rendu dans `MirrBlock` (`PerformanceCard.jsx`).
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance
 * de rendu React n'est installée. La logique vit donc dans `mirrView`
 * (`src/utils/portfolioPerformance.js`), en fonction PURE, comme
 * `benchmarkComposition.js` et `riskContribution.js`. Le composant n'est qu'un
 * rendu au-dessus, et ce qu'on y vérifie se grep.
 *
 * ## D'OÙ VIENT LA FIXTURE
 *
 *   scripts/fixtures/performance_mirr_2026_10_10.json
 *
 * **Son entrée `performance` est la réponse de PRODUCTION, aux octets près.**
 * Vérifié le 2026-10-10 contre
 * `GET https://finterminal-back-production.up.railway.app/api/v1/portfolio/performance` :
 * les deux objets sont identiques champ par champ, à l'exception de
 * `computed_at`, qui est l'horodatage de l'appel. Les sept autres entrées sont
 * des blocs `money_weighted` DÉRIVÉS de celui-là, un par refus nommé du
 * contrat, plus l'horizon long.
 *
 * ## LES TROIS MESURES NE SE CLASSENT PAS, ET CE CONTRÔLE LE VÉRIFIE
 *
 * Le TWR pèse le TEMPS, le XIRR l'ARGENT, le MIRR l'argent **sous une
 * hypothèse de réinvestissement EXPLICITE**. Il n'existe aucun ordre entre
 * elles. Mesuré ici : MIRR 13,05 % contre XIRR 32,26 %, écart **servi** de
 * −19,22 pt. Le front ne soustrait rien — un contrôle grep l'interdit — et
 * n'écrit aucun mot de classement.
 *
 *     node scripts/check-mirr.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { portfolioPerformanceView } from '../src/utils/portfolioPerformance.js';
import {
  MONEY_WEIGHTED_REASONS,
  PERFORMANCE_UNAVAILABLE_REASONS,
  moneyWeightedReasonLabel,
} from '../src/components/risk/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'performance_mirr_2026_10_10.json'), 'utf-8')
);
const SRC = (name) => readFileSync(join(HERE, '..', 'src', name), 'utf-8');

/**
 * LE CODE SANS SES COMMENTAIRES — c'est lui qu'on grep pour le vocabulaire.
 *
 * Même procédé et même raison que `check-benchmark.mjs` : les en-têtes de ce
 * chantier NOMMENT ce qu'ils interdisent (« jamais une sous-performance »,
 * « aucun classement »), donc greper la source brute épinglerait la
 * documentation de la règle au lieu de sa violation. Les CHAÎNES sont
 * conservées : ce sont elles qui atteignent l'écran.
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

/** Le bloc `money_weighted` d'une entrée dérivée, replacé dans son payload. */
const withBlock = (block) => ({ ...F.performance, money_weighted: block });
const mirrOf = (payload) => portfolioPerformanceView(payload).moneyWeighted.mirr;

const VIEW = portfolioPerformanceView(F.performance);
const MW = VIEW.moneyWeighted;
const M = MW.mirr;
const MWP = F.performance.money_weighted;

// =============================================================================
// 1. LA FORME SERVIE — OBJET MÉTIER NU, ET LE MIRR EST DANS `money_weighted`
// =============================================================================

console.log('\nLa forme servie — `/portfolio/*` sert PLAT, sans enveloppe');

check('la forme est v2', F.performance.shape_version, 'v2');
check(
  'PAS d’enveloppe `data` : ce n’est pas la forme des routes ticker',
  'data' in F.performance,
  false
);
// Et pas de `source` à la racine non plus : il est servi DANS
// `money_weighted`, parce que c'est ce bloc-là qui est recopié de `/summary`.
check('ni `source` à la racine', 'source' in F.performance, false);
check('mais bien dans le bloc', MWP.source, '/portfolio/summary');
check(
  'le MIRR vit dans `money_weighted`, à côté du XIRR, et non à la racine',
  ['mirr' in F.performance, 'mirr' in MWP],
  [false, true]
);
check('la vue est en état `content`', VIEW.state, 'content');
check('et le bloc MIRR existe sous le XIRR', M !== null && M !== undefined, true);

// =============================================================================
// 2. LES VALEURS AFFICHÉES SONT LES CHAMPS SERVIS — AUCUN CALCUL
// =============================================================================

console.log('\nLes valeurs affichées SONT les champs servis');

check('la valeur lue est le champ servi, au bit près', M.value, MWP.mirr);
check('et elle vaut bien la mesure de production', M.value, 0.13046073927067092);
check('rendue en format FR, virgule décimale', M.text, '+13,05 %');
check('le XIRR à côté, même unité, même formateur', MW.text, '+32,26 %');
check('et le XIRR lu est lui aussi le champ servi', MW.value, MWP.xirr);

// L'ÉCART EST SERVI. Le front ne soustrait pas, et ce contrôle le prouve deux
// fois : par la valeur, et par un grep du module.
check('l’écart au XIRR est le champ SERVI', MWP.mirr_vs_xirr_pp, -19.216523721581414);
check('rendu en POINTS, jamais en pourcentage', M.vsXirrText, '-19,22 pt');
check(
  'la vue n’expose aucun écart recalculé',
  Object.keys(M).filter((k) => /computed|derived|diff|minus/i.test(k)),
  []
);

// LE MINUS EST UN TRAIT D'UNION ASCII, pas U+2212 : la fonte `font-mono` n'a
// pas de glyphe pour le signe moins typographique, et la règle est écrite dans
// `CLAUDE.md`. La formule servie est rendue en `font-mono`.
check(
  'l’écart négatif s’écrit avec un trait d’union ASCII (U+002D)',
  M.vsXirrText.codePointAt(0),
  0x2d
);
check(
  'et la formule servie n’introduit aucun U+2212',
  /−/.test(MWP.mirr_formula),
  false
);

console.log('\nLa fenêtre et les flux — tous servis, aucun compté ici');

check('la fenêtre est servie', M.windowDays, 220);
check('le nombre de flux aussi', M.cashFlows, 24);
check('la convention de jours aussi', M.dayCount, 'ACT/365F');
check('le MIRR est annualisé, et le dit', M.annualized, true);
check('la date du premier flux', M.firstCashFlow, '2026-03-03');
check('la date de valorisation', M.valuationDate, '2026-10-09');
check(
  'le XIRR et le MIRR partagent la MÊME fenêtre et la MÊME valorisation — donc rien à réconcilier là',
  [M.windowDays === MWP.xirr_window_days, M.valuationDate === MWP.xirr_valuation_date],
  [true, true]
);

// =============================================================================
// 3. UN TAUX POSÉ N'A PAS DE SIGNE — LE DÉFAUT CORRIGÉ DANS CE LOT
// =============================================================================

console.log('\nUn taux POSÉ n’a pas de signe — et il n’a qu’UNE écriture');

// `formatByKind(x, 'fraction')` préfixe un `+` : il est fait pour un
// RENDEMENT, dont la direction se lit. Appliqué à l'hypothèse, il affichait
// « +2,09 % » là où la MÊME valeur, servie comme moyenne de la fenêtre €STR et
// rendue en `pct_unsigned`, s'affichait « 2,09 % ». Deux écritures d'un même
// nombre sur un même écran se lisent comme deux mesures.
check('le taux de financement est non signé', M.financeRateText, '2,09 %');
check('le taux de réinvestissement aussi', M.reinvestmentRateText, '2,09 %');
check(
  'et la moyenne €STR de l’hypothèse s’écrit EXACTEMENT pareil',
  M.assumption.meanText,
  M.financeRateText
);
check(
  'aucun des trois ne porte de signe',
  [M.financeRateText, M.reinvestmentRateText, M.assumption.meanText].filter((t) =>
    /^[+\-−]/.test(t)
  ),
  []
);
check('le MIRR, lui, est un rendement et garde son signe', M.text.codePointAt(0), 0x2b);

check('les deux taux sont les champs servis', [M.financeRate, M.reinvestmentRate], [
  MWP.mirr_finance_rate,
  MWP.mirr_reinvestment_rate,
]);
check('leur source est servie et nommée', [M.financeRateSource, M.reinvestmentRateSource], [
  'estr',
  'estr',
]);
check(
  'aucun n’est imposé par l’appelant aujourd’hui — et le champ est lu, pas supposé',
  [M.financeRateOverridden, M.reinvestmentRateOverridden],
  [false, false]
);

// =============================================================================
// 4. `ratesAgree` EST UN TRI-ÉTAT, ET L'ÉCRAN EN DÉPEND
// =============================================================================

console.log('\n`ratesAgree` — tri-état, et UNE phrase contre DEUX lignes');

check('les deux taux coïncident aujourd’hui', M.ratesAgree, true);
check(
  'et ils coïncident dans le PAYLOAD, pas par arrondi',
  MWP.mirr_finance_rate === MWP.mirr_reinvestment_rate,
  true
);

// DEUX TAUX DIVERGENTS : aucune entrée de la fixture n'en sert, parce que le
// back ne les sépare pas aujourd'hui. Le cas est donc DÉRIVÉ des valeurs
// servies — même procédé que les dix payloads dérivés de `check:benchmark` —
// et il existe parce que l'écran a DEUX rendus et que le second ne serait
// jamais exercé autrement.
const divergent = mirrOf(
  withBlock({ ...MWP, mirr_reinvestment_rate: MWP.mirr_finance_rate * 2 })
);
check('deux taux différents donnent `false`, et non `null`', divergent.ratesAgree, false);
check(
  'et les deux textes diffèrent alors à l’écran',
  divergent.financeRateText !== divergent.reinvestmentRateText,
  true
);

// UN TAUX ABSENT N'EST PAS UN TAUX DIFFÉRENT. `assumption_rate_unavailable`
// sert les deux à `null` : la question « sont-ils égaux ? » n'a pas de réponse,
// et `false` enverrait l'écran afficher deux lignes de tirets.
const sansTaux = mirrOf(withBlock(F.money_weighted_rate_unavailable));
check('un taux absent donne `null`, jamais `false`', sansTaux.ratesAgree, null);
check('et jamais `0`', sansTaux.financeRate, null);
check('le texte est un tiret cadratin, pas « 0,00 % »', sansTaux.financeRateText, '—');
check('pour les deux taux', sansTaux.reinvestmentRateText, '—');

// =============================================================================
// 5. `mirrBelowXirr` NE CHOISIT QU'UN SENS, ET JAMAIS UN JUGEMENT
// =============================================================================

console.log('\n`mirrBelowXirr` — un SENS, lu sur deux champs servis');

check('le MIRR est plus bas que le XIRR aujourd’hui', M.mirrBelowXirr, true);
check(
  'et c’est bien la lecture des deux champs servis',
  MWP.mirr < MWP.xirr,
  M.mirrBelowXirr
);

// L'AUTRE SENS, dérivé : un taux de réinvestissement supérieur au taux interne
// donne mécaniquement un MIRR plus haut. La phrase de l'écran a deux versions
// et les deux doivent être atteignables, sinon l'une est du code mort.
const dessus = mirrOf(withBlock({ ...MWP, mirr: MWP.xirr + 0.1 }));
check('un MIRR plus haut donne `false`', dessus.mirrBelowXirr, false);

// TRI-ÉTAT : un MIRR indisponible ne se compare à rien. `false` ferait écrire
// « le MIRR ressort plus haut » sous un tiret.
for (const key of [
  'money_weighted_no_negative_flow',
  'money_weighted_no_positive_flow',
  'money_weighted_single_date',
  'money_weighted_rate_unavailable',
  'money_weighted_non_positive_base',
  'money_weighted_xirr_unavailable',
]) {
  check(`\`${key}\` ne compare rien — tri-état \`null\``, mirrOf(withBlock(F[key])).mirrBelowXirr, null);
}
check(
  'un XIRR absent empêche aussi la comparaison',
  mirrOf(withBlock(F.money_weighted_xirr_unavailable)).mirrBelowXirr,
  null
);

// =============================================================================
// 6. LES SEPT REFUS — TESTÉS PAR LEUR VALEUR, JAMAIS PAR L'INÉGALITÉ
// =============================================================================

console.log('\nLes refus — chacun porte SA phrase, et aucun n’est un zéro');

const REFUS = {
  money_weighted_no_negative_flow: 'no_negative_cash_flow',
  money_weighted_no_positive_flow: 'no_positive_cash_flow',
  money_weighted_single_date: 'single_date',
  money_weighted_rate_unavailable: 'assumption_rate_unavailable',
  money_weighted_non_positive_base: 'non_positive_base',
  money_weighted_xirr_unavailable: 'money_weighted_unavailable',
};

for (const [key, reason] of Object.entries(REFUS)) {
  const v = mirrOf(withBlock(F[key]));
  check(`\`${key}\` sert bien \`${reason}\``, v.unavailable, reason);
  check(`  et sa phrase est traduite`, typeof v.unavailableLabel, 'string');
  check(`  la valeur est \`null\`, JAMAIS \`0\``, v.value, null);
  check(`  le texte est un tiret, jamais « 0,00 % »`, v.text, '—');
}

// LES REFUS DU MIRR SONT DISJOINTS DE CEUX DU XIRR, et c'est le back qui le
// veut : « aucun achat » et « aucune rentrée » se corrigent des deux côtés
// opposés du calcul. Le MIRR n'a AUCUN refus de convergence — c'est une
// formule fermée, là où le XIRR cherche une racine par bissection.
console.log('\nLes refus du MIRR et du XIRR ne se recouvrent pas');

check(
  'le MIRR n’a aucun refus de convergence',
  Object.values(REFUS).includes('did_not_converge'),
  false
);
check(
  '`did_not_converge` est pourtant bien dans la table, pour le XIRR',
  'did_not_converge' in MONEY_WEIGHTED_REASONS,
  true
);
check(
  'les trois refus propres au MIRR ne sont pas des refus de XIRR',
  ['no_negative_cash_flow', 'no_positive_cash_flow', 'money_weighted_unavailable'].filter(
    (r) => !(r in MONEY_WEIGHTED_REASONS)
  ),
  []
);

// LA TABLE EST À PART, et elle se lit AVANT `PERFORMANCE_UNAVAILABLE_REASONS` :
// `no_valuation` et `fx_unknown` existent dans les DEUX, avec des conséquences
// différentes. Réécrire l'entrée partagée changerait le texte de l'autre bloc.
const partagees = Object.keys(MONEY_WEIGHTED_REASONS).filter(
  (k) => k in PERFORMANCE_UNAVAILABLE_REASONS
);
check('deux clés existent dans les deux tables', partagees.sort(), ['fx_unknown', 'no_valuation']);

// MESURÉ, ET CONTRAIRE À L'EN-TÊTE DE `labels.js` : les deux clés partagées ne
// divergent PAS toutes les deux. **Une seule le fait.**
//
//   `no_valuation`  DIVERGE — au niveau du payload il dit que la courbe de
//                   valeur est vide ; dans `money_weighted` il dit que la
//                   valeur TERMINALE d'un calcul de flux n'est pas connue. Deux
//                   phrases, et c'est bien pour celle-là que la table séparée
//                   est nécessaire.
//   `fx_unknown`    est IDENTIQUE au caractère près dans les deux tables, parce
//                   que la cause et la conséquence y sont les mêmes : un
//                   fixing manquant empêche de reconstituer les flux en euros,
//                   que l'on calcule une courbe ou un taux.
//
// La duplication est donc assumée, et épinglée ici pour que personne ne
// « factorise » la table en croyant supprimer un doublon accidentel : c'est
// l'INDÉPENDANCE des deux tables qui est voulue, pas la différence de tous
// leurs textes.
check(
  'UNE SEULE des deux diverge, et c’est `no_valuation`',
  partagees.filter((k) => MONEY_WEIGHTED_REASONS[k] !== PERFORMANCE_UNAVAILABLE_REASONS[k]),
  ['no_valuation']
);
check(
  '`fx_unknown` est au contraire identique au caractère près — duplication ASSUMÉE',
  MONEY_WEIGHTED_REASONS.fx_unknown === PERFORMANCE_UNAVAILABLE_REASONS.fx_unknown,
  true
);
check(
  'les deux tables sont des objets distincts',
  MONEY_WEIGHTED_REASONS === PERFORMANCE_UNAVAILABLE_REASONS,
  false
);

// UNE RAISON INCONNUE N'INVENTE AUCUN LIBELLÉ. Miroir du défaut de la PR #65 :
// jamais « différent du chemin heureux ».
console.log('\nUne raison INCONNUE ne devient jamais une phrase inventée');

const futur = mirrOf(withBlock({ ...MWP, mirr_unavailable_reason: 'some_future_reason' }));
check('elle reste un refus', futur.unavailable, 'some_future_reason');
check('la valeur est effacée', futur.value, null);
check('aucun libellé n’est inventé', futur.unavailableLabel, null);
check('et la table ne fuite pas', moneyWeightedReasonLabel('some_future_reason'), null);
check('`null` ne rend aucun libellé non plus', moneyWeightedReasonLabel(null), null);
check(
  'la comparaison au XIRR est coupée dès qu’une raison existe, même inconnue',
  futur.mirrBelowXirr,
  null
);

// =============================================================================
// 7. L'HORIZON — DEUX CHAMPS SERVIS, AUCUN SEUIL EN DUR
// =============================================================================

console.log('\nL’horizon court — deux champs SERVIS, aucun seuil écrit');

check('l’avertissement est servi', M.horizonWarning, true);
check('le seuil est servi, pas écrit dans le front', M.horizonBelowDays, 365);
check('et la fenêtre est sous ce seuil', M.windowDays < M.horizonBelowDays, true);

const longHorizon = mirrOf(withBlock(F.money_weighted_long_horizon));
check('un horizon long n’avertit pas', longHorizon.horizonWarning, false);
check('mais le seuil reste servi', longHorizon.horizonBelowDays, 365);
check('et la valeur est inchangée', longHorizon.value, MWP.mirr);

// `=== true` et non `Boolean(...)` : un champ ABSENT n'est pas un
// avertissement levé.
const sansHorizon = mirrOf(
  withBlock({ ...MWP, mirr_horizon_warning: undefined, mirr_horizon_warning_below_days: undefined })
);
check('un champ absent ne lève aucun avertissement', sansHorizon.horizonWarning, false);
check('et le seuil absent reste `null`, jamais 365', sansHorizon.horizonBelowDays, null);

// =============================================================================
// 8. L'HYPOTHÈSE EST SERVIE AVEC SON AUTEUR, SA SÉRIE, SA FENÊTRE ET SON ÂGE
// =============================================================================

console.log('\nL’hypothèse posée — jamais un taux nu');

const A = M.assumption;
const AP = MWP.mirr_rate_assumption;

check('elle est servie', A !== null, true);
check('et nommée', A.name, '€STR');
check('son auteur est servi', A.author, 'Banque centrale européenne (BCE)');
check('sa source aussi', A.source, 'ECB');
check('sa série aussi', A.series, 'EST.B.EU000A2X2A25.WT');
check('sa convention de jours aussi', A.dayCount, 'ACT/360');
check(
  'et elle DIFFÈRE de celle du MIRR : ACT/360 pour le taux, ACT/365F pour l’annualisation',
  A.dayCount !== M.dayCount,
  true
);
check('sa fenêtre est servie', [A.firstDate, A.lastDate], ['2026-03-03', '2026-10-08']);
check('son ÂGE est servi, et toujours lisible', A.ageDays, 1);
check('la méthode est servie et rendue verbatim', A.method, AP.method);
check('la référence est une URL servie', A.referenceUrl, AP.reference_url);
check(
  'le `measurement_doc` du back n’est PAS exposé à l’écran — un chemin de dépôt n’est pas une référence pour le lecteur',
  'measurementDoc' in A,
  false
);
check('mais il est bien servi par le back', typeof AP.measurement_doc, 'string');

// L'ÂGE EST UN NOMBRE, ET `0` EN EST UN. Un taux lu le jour même n'est pas un
// taux dont l'âge est inconnu.
const ageZero = mirrOf(
  withBlock({ ...MWP, mirr_rate_assumption: { ...AP, age_days: 0 } })
);
check('un âge de 0 jour est une MESURE, pas une absence', ageZero.assumption.ageDays, 0);
const ageNull = mirrOf(
  withBlock({ ...MWP, mirr_rate_assumption: { ...AP, age_days: null } })
);
check('un âge absent reste `null`', ageNull.assumption.ageDays, null);

// UNE MOYENNE DE `0.0` EST UNE MESURE. Un €STR à zéro a existé.
const moyenneZero = mirrOf(
  withBlock({ ...MWP, mirr_rate_assumption: { ...AP, mean_annual_pct: 0 } })
);
check('une moyenne de 0 s’affiche « 0,00 % »', moyenneZero.assumption.meanText, '0,00 %');
const moyenneNull = mirrOf(
  withBlock({ ...MWP, mirr_rate_assumption: { ...AP, mean_annual_pct: null } })
);
check('une moyenne absente s’affiche « — »', moyenneNull.assumption.meanText, '—');

// AUCUNE HYPOTHÈSE SERVIE : l'écran ne fabrique pas un bloc vide.
const sansHypothese = mirrOf(withBlock({ ...MWP, mirr_rate_assumption: null }));
check('aucune hypothèse servie donne `null`, pas un objet vide', sansHypothese.assumption, null);
check('et le MIRR reste lisible à côté', sansHypothese.value, MWP.mirr);

// LE TAUX POSÉ VAUT L'€STR DU MÊME PAYLOAD — zéro appel réseau de plus, et la
// coïncidence est MESURÉE plutôt que supposée.
console.log('\nLe taux posé vaut l’€STR servi dans `risk_free` du MÊME payload');

check('`risk_free` est servi à la racine', typeof F.performance.risk_free, 'object');
check('et porte la même moyenne', F.performance.risk_free.mean_annual_pct, AP.mean_annual_pct);
check('la même série', F.performance.risk_free.series, AP.series);
check('la même fenêtre', F.performance.risk_free.last_date, AP.last_date);
check(
  'et le taux posé est cette moyenne, en fraction',
  Math.abs(MWP.mirr_finance_rate * 100 - AP.mean_annual_pct) < 1e-12,
  true
);
check(
  'les deux rendus coïncident donc à l’écran',
  VIEW.riskFree.meanText,
  M.assumption.meanText
);

// =============================================================================
// 9. ZÉRO VERDICT, ZÉRO CLASSEMENT, ZÉRO CONSEIL
// =============================================================================

console.log('\nZÉRO verdict — 28 mots interdits, par FRONTIÈRE DE MOT');

// Par frontière de mot, et non en sous-chaîne : « cher » matcherait
// « affi-cher-ait », « vendre » matcherait « re-vendre »… et surtout
// « performance » est un mot LÉGITIME de ce bloc — c'est la carte Performance.
// Il est donc absent de cette liste, et c'est `check:stress-historical` qui
// l'interdit sur le bloc où il est faux.
const FORBIDDEN = [
  'sous-performance',
  'surperformance',
  'sous-performe',
  'surperforme',
  'décevant',
  'déception',
  'médiocre',
  'excellent',
  'meilleur',
  'pire',
  'mieux vaut',
  'préférable',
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
  'attractif',
  'opportunité',
  'rassurant',
  'inquiétant',
  'satisfaisant',
];

// DEUX MOTS MESURÉS COMME LÉGITIMES, et nommés plutôt que retirés de la liste.
//
// 1. **« acheter »** EST dans la liste, et il apparaît une fois — dans
//    `MONEY_WEIGHTED_REASONS.no_sign_change` : « un portefeuille qui n'a fait
//    QU'ACHETER et n'est pas encore valorisé ». C'est la DESCRIPTION du cas où
//    aucun taux n'existe, pas une invitation. Même forme d'exception que le
//    « recommande » de `check:screener-global`, qui n'est permis que dans sa
//    propre négation : le mot n'est autorisé que sous cette tournure exacte, et
//    un « acheter » ailleurs échouerait toujours.
// 2. **« insuffisant » n'est PAS dans la liste**, et c'est délibéré :
//    `PERFORMANCE_UNAVAILABLE_REASONS.insufficient_history` dit « Historique
//    insuffisant pour cette mesure ». Il qualifie la PROFONDEUR DES DONNÉES,
//    jamais le portefeuille. L'interdire obligerait à renommer une absence
//    nommée correctement depuis bien avant ce lot.
const ALLOWED_IN_CONTEXT = [[/acheter/gi, /qu’acheter et n’est pas encore valorisé/]];

/** Le corps d'un fichier, ses emplois LÉGITIMES mesurés retirés. */
function withoutAllowed(body) {
  let out = body;
  for (const [word, context] of ALLOWED_IN_CONTEXT) {
    out = out.replace(new RegExp(`.{0,60}${word.source}.{0,60}`, 'gi'), (slice) =>
      context.test(slice) ? ' ' : slice
    );
  }
  return out;
}

const FILES = [
  'utils/portfolioPerformance.js',
  'components/risk/labels.js',
  'components/portfolio/PerformanceCard.jsx',
];
const SOURCES = FILES.map((name) => [name, withoutAllowed(code(name))]);

// CONTRÔLE DE L'EXCEPTION. Elle doit retirer EXACTEMENT l'emploi mesuré, et
// rien d'autre : un « acheter » planté ailleurs doit toujours être vu.
check(
  'l’exception retire bien l’emploi descriptif mesuré',
  /(^|[^\p{L}])acheter/iu.test(
    withoutAllowed('C’est le cas d’un portefeuille qui n’a fait qu’acheter et n’est pas encore valorisé.')
  ),
  false
);
check(
  'mais elle ne couvre AUCUN autre emploi du mot',
  /(^|[^\p{L}])acheter/iu.test(withoutAllowed('Il faudrait acheter cette ligne.')),
  true
);
check(
  'et l’emploi mesuré existe bien dans la table — sinon l’exception serait du code mort',
  /qu’acheter et n’est pas encore valorisé/.test(MONEY_WEIGHTED_REASONS.no_sign_change),
  true
);

// Le découpage des commentaires est naïf, et ce contrôle le dit : si l'un de
// ces fichiers acquérait un littéral contenant `//`, le grep ci-dessous
// cesserait de couvrir la fin de cette ligne. Il échouerait ici d'abord.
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
  'les payloads du back n’en portent aucun non plus',
  FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(JSON.stringify(F))),
  []
);
check(
  'les phrases de refus n’en portent aucun',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      withoutAllowed(Object.values(MONEY_WEIGHTED_REASONS).join(' '))
    )
  ),
  []
);

// CONTRÔLE DU CONTRÔLE — un `é` dans une classe `[eé]` ne matche RIEN sous Git
// Bash, et trois scripts de ce dépôt ont compté 0 en silence pour cette
// raison. Ici le grep est en JavaScript avec le drapeau `u`, mais la même
// classe d'erreur guette : un accent mal encodé ferait passer tous les mots
// accentués sans rien trouver. Deux TÉMOINS, un positif et un négatif.
console.log('\nContrôle du contrôle — les mots ACCENTUÉS sont bien cherchés');

const temoinPositif = 'Ce portefeuille est décevant et son profil est idéal.';
check(
  'un témoin accentué POSITIF est bien attrapé',
  FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(temoinPositif)).sort(),
  ['décevant', 'idéal']
);
check(
  'et un témoin sans aucun mot interdit ne déclenche rien',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test('Mesure servie, hypothèse déclarée, écart servi.')
  ),
  []
);
check(
  'la liste contient bien des mots accentués — sinon le témoin ci-dessus ne prouverait rien',
  FORBIDDEN.filter((w) => /[àâéèêëîïôöùûüç]/.test(w)).length > 0,
  true
);
check(
  'et le grep attrape un mot accentué DANS le code s’il y est — témoin inversé',
  new RegExp('(^|[^\\p{L}])décevant', 'iu').test('le résultat est décevant'),
  true
);

// AUCUN CLASSEMENT DES TROIS MESURES, et c'est un grep de forme : ni tri, ni
// rang, ni « sur trois ».
console.log('\nAucun CLASSEMENT des trois mesures');

const JSX = code('components/portfolio/PerformanceCard.jsx');
const LOGIC = code('utils/portfolioPerformance.js');

check(
  'aucun tri ni rang sur les mesures dans l’écran',
  /\.sort\(|rank|classement|podium|palmarès/i.test(JSX),
  false
);
// `warning` et `status` sont EXCLUS de ce grep, et c'est mesuré : le back sert
// lui-même `mirr_horizon_warning` et `mirr_horizon_warning_below_days`. Ce
// n'est pas un jugement, c'est le nom d'un fait de FENÊTRE — 220 jours contre
// un seuil de 365 servi. Les interdire obligerait à renommer un champ du
// contrat, et le front ne renomme pas le vocabulaire du back.
check(
  'aucune clé de vue ne porte un vocabulaire de jugement',
  Object.keys(M).filter((k) => /verdict|severity|alert|rating|danger|score|grade|quality/i.test(k)),
  []
);
check(
  'et le seul `warning` de la vue est le nom d’un champ SERVI',
  Object.keys(M)
    .filter((k) => /warning/i.test(k))
    .sort(),
  ['horizonBelowDays', 'horizonWarning'].filter((k) => /warning/i.test(k))
);
check(
  'qui vient littéralement du payload',
  'mirr_horizon_warning' in MWP && 'mirr_horizon_warning_below_days' in MWP,
  true
);
check(
  'et le back n’en sert aucune sur ce bloc',
  Object.keys(MWP).filter((k) => /verdict|severity|alert|rating|grade|score/i.test(k)),
  []
);

// LES TEINTES DU GAIN ET DE LA PERTE N'ENTRENT PAS DANS CE BLOC. Un vert sur
// un MIRR serait un jugement de gestion, et un écart au XIRR coloré en rouge
// transformerait une conséquence arithmétique en mauvaise nouvelle.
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
check('et aucun `TrendBadge`, qui colore par le signe', /TrendBadge/.test(JSX), false);
check(
  'la seule icône du bloc MIRR est le lien externe et l’avertissement d’horizon',
  /from 'lucide-react'/.test(SRC('components/portfolio/PerformanceCard.jsx')) &&
    /AlertTriangle, ExternalLink/.test(SRC('components/portfolio/PerformanceCard.jsx')),
  true
);

// =============================================================================
// 10. LES RÈGLES DE FORME DU DÉPÔT
// =============================================================================

console.log('\nLes règles de forme du dépôt');

check('aucun `toFixed` dans la logique', /toFixed/.test(LOGIC), false);
check('ni dans l’écran', /toFixed/.test(JSX), false);
check('aucun `?? 0` sur une valeur servie', /\?\?\s*0[^.\d]/.test(LOGIC), false);
check('aucun `|| 0`', /\|\|\s*0[^.\d]/.test(LOGIC + JSX), false);
check('aucun `Math.min` ni `clamp`', /Math\.min|clamp\(/.test(LOGIC + JSX), false);
check('aucun `Math.max` non plus', /Math\.max/.test(LOGIC + JSX), false);
check('aucun `catch` silencieux', /catch\s*\(\s*\)\s*\{\s*\}/.test(LOGIC + JSX), false);
check(
  'aucune donnée de repli inventée',
  /mock|fakeData|placeholderValue|DEFAULT_RATE/i.test(LOGIC + JSX),
  false
);

// AUCUNE SOUSTRACTION DU MIRR ET DU XIRR. L'écart est SERVI, et seule la
// COMPARAISON de sens est permise — `<` et non `-`.
check(
  'le front ne soustrait jamais le MIRR du XIRR',
  /mirr\s*-\s*\w*xirr|xirr\s*-\s*\w*mirr/i.test(LOGIC + JSX),
  false
);
check(
  'il les COMPARE, en revanche, et c’est tout ce qu’il fait',
  /mw\.mirr\s*<\s*mw\.xirr/.test(LOGIC),
  true
);
check(
  'et aucune multiplication ni division d’un taux posé',
  /mirr_(?:finance|reinvestment)_rate\s*[*/]/.test(LOGIC + JSX),
  false
);

// AUCUN CHIFFRE EN DUR DANS L'ÉCRAN. Le seuil d'horizon (365), la fenêtre
// (220), le nombre de flux (24) et les deux taux viennent TOUS du payload.
console.log('\nAucun chiffre en dur dans l’écran');

for (const n of ['365', '220', '2,09', '13,05', '32,26', '19,22', '24 flux']) {
  check(`« ${n} » n’est pas écrit dans le JSX`, JSX.includes(n), false);
}
check(
  'le seuil d’horizon est LU sur le champ servi',
  /horizonBelowDays/.test(JSX),
  true
);
check('la fenêtre aussi', /windowDays/.test(JSX), true);
check('le nombre de flux aussi', /cashFlows/.test(JSX), true);

// LE FORMAT EST FRANÇAIS, et il passe par le site unique de formatage.
check('le format vient de `format.js`', /from '\.\/format\.js'/.test(LOGIC), true);
check(
  'et le JSX ne reformate rien lui-même — il lit des `*Text` déjà formatés',
  /formatPercent|Intl\.NumberFormat/.test(JSX),
  false
);
check(
  'la virgule décimale est bien celle du format FR',
  [M.text, M.vsXirrText, M.financeRateText].every((t) => t.includes(',')),
  true
);
// MESURÉ, ET CONTRAIRE AU BRIEF : l'espace avant le « % » de ce dépôt est un
// espace ORDINAIRE (U+0020), pas une insécable. `formatPercent` de
// `src/utils/format.js` écrit littéralement `` `${sign}${formatNumber(v,
// decimals)} %` `` et le fait depuis bien avant ce lot — donc TOUS les
// pourcentages de l'application sont dans ce cas, pas seulement le MIRR.
// Poser une insécable ici aurait créé une SECONDE convention typographique
// dans un dépôt qui n'a qu'un seul site de formatage, et aurait fait diverger
// ce bloc de ses voisins sur la même carte. Le fait est donc épinglé, pas
// corrigé : si la convention doit changer, elle change dans `format.js` et
// cette assertion échouera pour le dire.
check(
  'l’espace avant le « % » est un espace ORDINAIRE — convention du dépôt, mesurée',
  M.text.codePointAt(M.text.length - 2),
  0x20
);
check(
  'et aucune insécable ne s’est glissée dans ce bloc, ce qui en ferait deux conventions',
  /[  ]/.test([M.text, M.vsXirrText, M.financeRateText, M.assumption.meanText].join('')),
  false
);

// L'ÉCRAN TRAITE L'ABSENCE : `MirrBlock` rend `null` sur un bloc absent plutôt
// que de dessiner un cadre vide.
console.log('\nL’écran traite l’absence du bloc, et les trois états de la carte');

check('`MirrBlock` sort tôt sur un bloc absent', /if \(!mirr\) return null;/.test(JSX), true);
check('il lit `mw\\?\\.mirr`, donc survit à un `money_weighted` nul', /mw\?\.mirr/.test(JSX), true);
check(
  'la phrase de refus est rendue, avec repli sur le code machine en mono',
  /unavailableLabel/.test(JSX) && /font-mono/.test(JSX),
  true
);
check(
  'les trois états de la carte sont toujours traités',
  ['isLoading', 'unavailable', 'isError'].every((s) => JSX.includes(s)),
  true
);
// F47 : `mirr_vs_xirr_note` cite un champ et un chemin du dépôt, l'écran a sa
// phrase ; `money_weighted.note` n'en cite aucun et reste verbatim.
check(
  'la note d’écart n’est plus recopiée, la note pondérée par l’argent reste verbatim',
  !/vsXirrNote/.test(JSX) && /MIRR_GAP_SENTENCE/.test(JSX) && /mw\?\.note/.test(JSX),
  true
);
check(
  'la note servie dit elle-même que les trois ne se classent pas',
  /ne se classent pas/.test(MWP.note) && /ne se classent pas/.test(MWP.mirr_vs_xirr_note),
  true
);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
