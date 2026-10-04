/**
 * Vérification du bloc « Écart ROIC − WACC » de l'onglet Valorisation.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance
 * de rendu React n'est installée. La logique vit donc dans
 * `src/utils/valuation.js`, en fonctions PURES ; le composant n'est qu'un rendu
 * au-dessus, et ce script le relit comme du texte.
 *
 * ## D'OÙ VIENT LA FIXTURE, ET POURQUOI ELLE N'EST PAS IMAGINÉE
 *
 *   scripts/fixtures/roic_wacc_spread_2026_10_04.json
 *
 * Elle a été **PRODUITE par les fonctions du back elles-mêmes** —
 * `dcf.build_cost_of_capital` et `dcf.value_creation_spread` de la branche
 * `feat/roic-wacc-spread` (back #150) — exécutées en vrai le 2026-10-04 sur les
 * companyfacts versionnés du dépôt back. La forme servie est donc celle du back
 * au caractère près, flottants non arrondis compris. Aucune valeur n'y a été
 * écrite à la main.
 *
 * Sept entrées, et chacune est un chemin NOMMÉ du contrat :
 *
 *   computed              AAPL — les deux jambes
 *   computed_small        EOG  — un écart d'ordre de grandeur usuel
 *   wacc_unavailable      RIO  — déposant privé étranger, pas de capitalisation
 *   not_applicable        JPM  — bilan non classé, les DEUX endpoints refusent
 *   roic_unavailable      la jambe mesurée retirée
 *   fiscal_year_mismatch  deux exercices divergents → `undefined`
 *   both_legs_missing     les deux jambes manquent, `missing_legs` les nomme
 *
 * ## CE QUE CE SCRIPT GARDE EN PRIORITÉ
 *
 * 1. **L'unité.** `value` est une FRACTION qui compte des POINTS. La rendre
 *    avec un formateur de pourcentage écrirait « 77,91 % » là où il faut lire
 *    « +77,91 pt » — la classe de défaut du taux de rotation (back #146).
 * 2. **Aucun verdict.** Un écart positif est le chiffre le plus tentant à
 *    commenter du terminal. 23 mots interdits par FRONTIÈRE DE MOT, aucune
 *    teinte sémantique, aucune flèche, aucun hex.
 * 3. **Aucun tiret nu.** Chaque refus affiche sa RAISON SERVIE.
 * 4. **La phrase fausse de `QualityBlocks.jsx` a disparu.**
 *
 *     node scripts/check-roic-wacc-spread.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { dcfView, formatValuation } from '../src/utils/valuation.js';
import {
  SPREAD_BASIS_LABELS,
  SPREAD_LEG_LABELS,
  SPREAD_POSITION_LABELS,
  SPREAD_REASONS,
  spreadBasisLabel,
  spreadLegLabel,
  spreadPositionLabel,
  spreadReasonLabel,
} from '../src/components/valuation/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'roic_wacc_spread_2026_10_04.json'), 'utf-8')
);

const SRC = (name) => readFileSync(join(HERE, '..', 'src', name), 'utf-8');

/** Source sans ses commentaires : ce qui reste atteint l'écran. */
function code(name) {
  return SRC(name)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, ' ')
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

/** Une différence de deux flottants ne tombe jamais sur une valeur ronde. */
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

/**
 * La vue, lue par le MÊME chemin que l'écran : `dcfView` sur une enveloppe
 * `/dcf` minimale. Lire `costOfCapitalView` directement contournerait le
 * filtre de clés de `build_dcf`, et c'est exactement le bug que back #147 a
 * payé sur `value_per_share_currency`.
 */
function spread(key) {
  const entry = F[key];
  const view = dcfView({
    source: 'edgar',
    data: {
      symbol: entry.symbol,
      currency: entry.currency,
      fiscal_year: entry.fiscal_year,
      shape_version: entry.shape_version,
      status: entry.status,
      reason: entry.reason,
      params: {},
      cost_of_capital: {
        status: entry.status,
        reason: entry.reason,
        currency: entry.currency,
        fiscal_year: entry.fiscal_year,
        wacc: entry.wacc,
        value_creation_spread: entry.value_creation_spread,
      },
      free_cash_flow: null,
      reverse_dcf: null,
      dcf_fcff: null,
    },
  });
  return view.costOfCapital.valueCreationSpread;
}

// =============================================================================
// 1. LA FORME SERVIE, ET LE CHEMIN JUSQU'À L'ÉCRAN
// =============================================================================

console.log('\nLa forme servie — produite par les fonctions du back, pas écrite à la main');

check('la fixture dit par quoi elle a été produite', /build_cost_of_capital/.test(F._produced_by), true);
check('la forme du payload est celle de back #150', F._shape_version, 'v5');
check('les sept chemins nommés sont là', Object.keys(F).filter((k) => !k.startsWith('_')).length, 7);
check(
  'et chacun porte un bloc `value_creation_spread`',
  Object.keys(F)
    .filter((k) => !k.startsWith('_'))
    .filter((k) => !F[k].value_creation_spread),
  []
);

// Le filtre de clés de `build_dcf` ne doit PAS perdre le bloc en route : le
// front n'appelle QUE `/dcf`, donc un champ perdu là serait invisible à
// l'écran tout en passant tous les tests du back.
check('le bloc survit au chemin `dcfView`', spread('computed') !== null, true);

// =============================================================================
// 2. L'UNITÉ — DES POINTS, JAMAIS DES POURCENTS
// =============================================================================

console.log('\nL’unité — une FRACTION qui compte des POINTS');

const C = spread('computed');
const SMALL = spread('computed_small');

check('l’unité vient du back, elle n’est pas devinée', C.unit, 'percentage_points');
check('elle est servie telle quelle', C.unit, F.computed.value_creation_spread.unit);
check('la valeur est le champ servi, au bit près', C.value, F.computed.value_creation_spread.value);
check('et elle est rendue en POINTS', C.valueText, formatValuation(C.value, 'points'));
check('ce qui donne « +77,91 pt » sur AAPL', C.valueText, '+77,91 pt');
check('et « +7,11 pt » sur EOG', SMALL.valueText, '+7,11 pt');
// LE DÉFAUT QU'ON EMPÊCHE : la même fraction passée à un formateur de taux.
check('un formateur de taux en ferait un pourcentage FAUX', formatValuation(C.value, 'rate'), '77,91 %');
check('les deux rendus diffèrent, donc le choix d’unité compte', C.valueText !== formatValuation(C.value, 'rate'), true);
// L'unité est servie MÊME SUR LES REFUS : un appelant qui range un `null` doit
// savoir dans quelle unité le trou se trouve.
check('l’unité survit au refus WACC', spread('wacc_unavailable').unit, 'percentage_points');
check('et au bilan non classé', spread('not_applicable').unit, 'percentage_points');

// =============================================================================
// 3. L'ÉCART EST LA DIFFÉRENCE DES DEUX JAMBES AFFICHÉES
// =============================================================================

console.log('\nL’écart est la soustraction des deux nombres affichés à côté');

checkClose('value === roic − wacc sur AAPL', C.value, C.roic.value - C.wacc, 1e-12);
checkClose('et sur EOG', SMALL.value, SMALL.roic.value - SMALL.wacc, 1e-12);
check('la jambe WACC affichée est celle du payload', C.wacc, F.computed.wacc.value);
check('la jambe ROIC aussi', C.roic.value, F.computed.value_creation_spread.roic.value);
// Le ROIC est rendu comme un TAUX (il en est un), l'écart comme des POINTS.
check('le ROIC est rendu en taux', C.roic.text, formatValuation(C.roic.value, 'rate'));
check('le WACC aussi', C.waccText, formatValuation(C.wacc, 'rate'));

// =============================================================================
// 4. LA SENSIBILITÉ — ET UNE SEULE JAMBE BOUGE
// =============================================================================

console.log('\nLa sensibilité à ±1 point de prime, et le ROIC qui ne bouge pas');

check('le pas est servi, pas écrit en dur', C.sensitivity.stepPp, 1);
check('l’axe est nommé', C.sensitivity.axis, 'equity_risk_premium');
check('et le back dit que le ROIC n’en dépend pas', C.sensitivity.roicInvariant, true);
check('le ROIC est identique dans les deux cellules', C.sensitivity.minus1pp.roic, C.sensitivity.plus1pp.roic);
check('et il vaut celui de la jambe', C.sensitivity.minus1pp.roic, C.roic.value);
checkClose('la cellule −1 pt est roic − wacc(−1 pt)', C.sensitivity.minus1pp.value, C.roic.value - C.sensitivity.minus1pp.wacc, 1e-12);
checkClose('la cellule +1 pt aussi', C.sensitivity.plus1pp.value, C.roic.value - C.sensitivity.plus1pp.wacc, 1e-12);
// Une prime PLUS élevée fait un WACC plus élevé, donc un écart plus BAS.
check('une prime plus haute donne un écart plus bas', C.sensitivity.plus1pp.value < C.value, true);
check('et une prime plus basse un écart plus haut', C.sensitivity.minus1pp.value > C.value, true);
check('les deux cellules sont rendues en POINTS', C.sensitivity.plus1pp.valueText, formatValuation(C.sensitivity.plus1pp.value, 'points'));
// Sans sensibilité servie, rien n'est inventé.
// MESURÉ : le back sert TOUJOURS la structure, avec des cellules NULLES. C'est
// le bon contrat — un appelant sait dans quelle forme le trou se trouve — et
// c'est l'inverse de ce que ce contrôle attendait d'abord.
const BLIND = spread('both_legs_missing').sensitivity;
check('la structure de sensibilité est servie même sans jambes', BLIND !== null, true);
check('mais aucune cellule n’est inventée', [BLIND.minus1pp.value, BLIND.plus1pp.value], [null, null]);
check('ni aucun WACC', [BLIND.minus1pp.wacc, BLIND.plus1pp.wacc], [null, null]);
check('ni aucun ROIC', [BLIND.minus1pp.roic, BLIND.plus1pp.roic], [null, null]);
check('et les cellules rendent « — »', BLIND.plus1pp.valueText, '—');

// =============================================================================
// 5. LES DEUX BASES — ÉTIQUETÉES, PAS CORRIGÉES
// =============================================================================

console.log('\nLes deux bases, nommées dans le payload et libellées à l’écran');

check('le capital du ROIC est comptable, à la clôture', C.bases.roicCapitalCode, 'book_value_closing_balances');
check('les fonds propres du WACC sont à la valeur de marché', C.bases.waccEquityCode, 'market_value');
check('le ROIC porte sur l’exercice écoulé', C.bases.roicTime, SPREAD_BASIS_LABELS.trailing_fiscal_year);
check('le WACC est un coût du jour', C.bases.waccTime, SPREAD_BASIS_LABELS.spot);
check('l’asymétrie est ÉTIQUETÉE et non corrigée', C.bases.asymmetryHandling, SPREAD_BASIS_LABELS.labeled_not_corrected);
check('et sa phrase vient du back', C.bases.asymmetry, F.computed.value_creation_spread.bases.asymmetry);
check('la convention aussi', C.bases.convention, F.computed.value_creation_spread.bases.convention);
// Les bases sont nommées MÊME QUAND L'ÉCART EST REFUSÉ : c'est ce qui dit au
// lecteur ce qu'il AURAIT comparé.
check('les bases survivent au refus', spread('wacc_unavailable').bases.waccTime, SPREAD_BASIS_LABELS.spot);
check('une base inconnue ne fuite pas', spreadBasisLabel('market_value_of_the_moon'), null);
check('les huit bases sont libellées', Object.keys(SPREAD_BASIS_LABELS).length, 8);

// =============================================================================
// 6. LES REFUS — NOMMÉS, DISJOINTS, ET JAMAIS UN TIRET NU
// =============================================================================

console.log('\nLes refus : nommés, disjoints, et jamais un tiret nu');

const WACC_OUT = spread('wacc_unavailable');
const ROIC_OUT = spread('roic_unavailable');
const MISMATCH = spread('fiscal_year_mismatch');
const NA = spread('not_applicable');
const BOTH_OUT = spread('both_legs_missing');

check('la jambe WACC manquante est nommée', WACC_OUT.reasonCode, 'wacc_unavailable');
check('la jambe ROIC manquante aussi', ROIC_OUT.reasonCode, 'roic_unavailable');
check('la divergence d’exercice aussi', MISMATCH.reasonCode, 'fiscal_year_mismatch');
check('le bilan non classé aussi', NA.reasonCode, 'not_applicable_to_unclassified_balance_sheet');
check('les quatre raisons sont DISJOINTES', new Set([WACC_OUT.reasonCode, ROIC_OUT.reasonCode, MISMATCH.reasonCode, NA.reasonCode]).size, 4);

// CHACUN porte une phrase affichable. C'est ce qui remplace le tiret nu.
for (const [label, view] of [
  ['WACC absent', WACC_OUT],
  ['ROIC absent', ROIC_OUT],
  ['exercices divergents', MISMATCH],
  ['bilan non classé', NA],
  ['les deux jambes absentes', BOTH_OUT],
]) {
  check(`« ${label} » affiche une raison, pas un tiret`, typeof view.reason === 'string' && view.reason.length > 20, true);
  check(`« ${label} » n’affiche aucune valeur`, view.shown, false);
  check(`« ${label} » rend « — » et non « 0,00 »`, view.valueText, '—');
  check(`« ${label} » porte son statut traduit`, typeof view.statusText === 'string', true);
}

// Les statuts sont DISJOINTS et mènent à deux endroits différents.
check('une jambe absente est `missing_inputs`', WACC_OUT.status, 'missing_inputs');
check('une divergence d’exercice est `undefined`', MISMATCH.status, 'undefined');
check('un bilan non classé est `not_applicable`', NA.status, 'not_applicable');
check('les trois statuts diffèrent', new Set([WACC_OUT.status, MISMATCH.status, NA.status]).size, 3);

// LES DEUX JAMBES SONT NOMMÉES quand les deux manquent : `reason` n'en sert
// qu'une par précédence, et rien ne doit être perdu.
check('une seule jambe manquante est nommée seule', WACC_OUT.missingLegs, ['wacc']);
check('et l’autre aussi', ROIC_OUT.missingLegs, ['roic']);
check('les DEUX sont nommées quand les deux manquent', BOTH_OUT.missingLegs, ['roic', 'wacc']);
check('et la phrase les nomme toutes les deux', BOTH_OUT.missingLegsText, 'ROIC et coût moyen pondéré du capital');
check('une divergence d’exercice ne manque d’aucune jambe', MISMATCH.missingLegs, []);
check('un bilan non classé non plus — rien ne MANQUE, c’est hors sujet', NA.missingLegs, []);
check('une jambe inconnue ne fuite pas', spreadLegLabel('ebitda'), null);
check('les deux jambes sont libellées', Object.keys(SPREAD_LEG_LABELS).length, 2);

// LA PRÉCÉDENCE EST SERVIE, même au chemin heureux.
check('la précédence est servie au chemin heureux', C.reasonPrecedence, 'not_applicable_outranks_data_absence_outranks_fiscal_year_mismatch');
check('et sur les refus aussi', BOTH_OUT.reasonPrecedence, C.reasonPrecedence);
// Et l'absence de donnée PASSE DEVANT la divergence d'exercice.
check('l’absence de donnée gagne sur la divergence', BOTH_OUT.reasonCode !== 'fiscal_year_mismatch', true);

// La table des raisons de l'écart est SÉPARÉE, et elle retombe sur la générale.
check('les quatre raisons de l’écart sont libellées', Object.keys(SPREAD_REASONS).length, 4);
check('une raison inconnue ne fuite pas', spreadReasonLabel('spread_ate_my_homework'), null);
check('et une raison générale est reprise en repli', typeof spreadReasonLabel('debt_not_reported'), 'string');
check(
  'la table de l’écart PRIME sur la générale pour `wacc_unavailable`',
  spreadReasonLabel('wacc_unavailable'),
  SPREAD_REASONS.wacc_unavailable
);

// =============================================================================
// 7. LES DEUX EXERCICES — PARCE QUE LES DEUX CACHES SONT INDÉPENDANTS
// =============================================================================

console.log('\nLes deux exercices sont servis, et la divergence est CONSTATABLE');

check('les deux exercices coïncident au chemin heureux', C.fiscalYearsDiverge, false);
check('et ils sont tous les deux servis', [C.fiscalYear, C.roicFiscalYear], [2025, 2025]);
check('la divergence est DÉTECTÉE, jamais supposée fausse', MISMATCH.fiscalYearsDiverge, true);
check('et les deux exercices sont lisibles', [MISMATCH.fiscalYear, MISMATCH.roicFiscalYear], [2025, 2024]);
// `null` n'est pas une divergence : un exercice absent n'est pas un exercice
// différent.
check('un exercice absent n’est pas une divergence', NA.fiscalYearsDiverge, false);

// =============================================================================
// 8. AUCUN VERDICT — ET LE CONTRÔLE EST MÉCANIQUE
// =============================================================================

console.log('\nAucun verdict, ni dans la logique, ni dans les libellés, ni à l’écran');

// 23 mots : ceux que le back interdit dans son payload, plus ce que la version
// française d'un verdict donnerait à l'écran. Recherche par FRONTIÈRE DE MOT,
// comme `check:valuation` : la convention citée parle de « rendement », et une
// recherche de sous-chaîne obligerait à réécrire une phrase juste.
const FORBIDDEN = [
  'crée de la valeur', 'détruit', 'destruction', 'avantage durable',
  'rentable', 'rentabilité', 'surperform', 'sous-perform', 'attractif',
  'opportunité', 'verdict', 'severity', 'recommand', 'conseill',
  'acheter', 'vendre', 'excellent', 'sain', 'risqué', 'idéal',
  'devrait', 'favorable', 'défavorable',
];
check('vingt-trois mots sont interdits', FORBIDDEN.length, 23);

const JSX = code('components/valuation/IntrinsicValueBlocks.jsx');
const LOGIC = code('utils/valuation.js');
// `labels.js` PORTE la liste des mots interdits de `check:valuation`
// (`FORBIDDEN_VALUATION_WORDS`, ~ligne 303). La greper entière reviendrait à
// interdire au dépôt de NOMMER ce qu'il interdit — le contrôle échouerait sur
// sa propre raison d'être. On coupe donc avant cette liste, et un contrôle
// ci-dessous vérifie que la coupe a bien lieu quelque part.
const LABELS_FULL = code('components/valuation/labels.js');
const LABELS_CUT = LABELS_FULL.indexOf('export const FORBIDDEN_VALUATION_WORDS');
const LABELS = LABELS_CUT > 0 ? LABELS_FULL.slice(0, LABELS_CUT) : LABELS_FULL;
const SOURCES = [
  ['utils/valuation.js', LOGIC],
  ['components/valuation/labels.js', LABELS],
  ['components/valuation/IntrinsicValueBlocks.jsx', JSX],
];

check('la liste de mots de `check:valuation` est bien exclue du grep', LABELS_CUT > 0, true);
check('et les tables de l’écart sont AVANT la coupe', LABELS.includes('SPREAD_REASONS'), true);

for (const word of FORBIDDEN) {
  const pattern = new RegExp(`(^|[^\\p{L}])${word}`, 'iu');
  const hits = SOURCES.filter(([, body]) => pattern.test(body)).map(([n]) => n);
  check(`« ${word} » n’apparaît nulle part`, hits, []);
}
check(
  'le payload du back n’en porte pas non plus',
  FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(JSON.stringify(F))),
  []
);
check(
  'les libellés de l’écart n’en portent aucun',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      [
        ...Object.values(SPREAD_REASONS),
        ...Object.values(SPREAD_BASIS_LABELS),
        ...Object.values(SPREAD_LEG_LABELS),
        ...Object.values(SPREAD_POSITION_LABELS),
      ].join(' ')
    )
  ),
  []
);

// LA POSITION PORTE LE SIGNE, LE VOCABULAIRE NE PORTE RIEN.
check('la position est une coordonnée', C.position, 'above_zero');
check('et son libellé est positionnel', C.positionText, 'au-dessus de zéro');
check('les trois positions sont libellées', Object.keys(SPREAD_POSITION_LABELS).length, 3);
check('une position inconnue ne fuite pas', spreadPositionLabel('sideways'), null);
check('aucune position sur un refus', WACC_OUT.position, null);
check(
  'aucun libellé de position ne porte de jugement',
  Object.values(SPREAD_POSITION_LABELS).filter((l) => !/zéro/.test(l)),
  []
);
// Et la clé elle-même ne doit pas porter de direction de gestion.
check(
  'aucune clé de la vue ne porte un vocabulaire de jugement',
  Object.keys(C).filter((k) =>
    /verdict|severity|alert|threshold|seuil|rating|danger|warning|good|bad|quality/i.test(k)
  ),
  []
);

// AUCUNE TEINTE SÉMANTIQUE, AUCUNE FLÈCHE, AUCUN HEX — dans le bloc ajouté.
// BORNÉ À LA FONCTION : sans borne de fin, la tranche avalait tout le reste du
// fichier (DcfDirectBlock et la grille 3x3), et le contrôle « aucune teinte
// d'alerte » échouait sur du code qui n'est pas le nôtre.
const BLOCK_START = JSX.indexOf('export function ValueCreationSpreadBlock');
const BLOCK_END = JSX.indexOf('export function', BLOCK_START + 20);
const BLOCK = JSX.slice(BLOCK_START, BLOCK_END > 0 ? BLOCK_END : undefined);
check('la tranche du bloc est BORNÉE à sa fonction', BLOCK_END > BLOCK_START, true);
check('et elle n’avale pas le DCF direct', /DcfDirectBlock/.test(BLOCK), false);
check('aucune teinte positive sur l’écart', /semantic-positive/.test(BLOCK), false);
check('aucune teinte négative non plus', /semantic-negative/.test(BLOCK), false);
check('aucune teinte d’alerte', /semantic-warning|semantic-danger/.test(BLOCK), false);
check('aucun hex en dur', /#[0-9A-Fa-f]{3,8}\b/.test(BLOCK), false);
check('aucune flèche directionnelle', /ArrowUp|ArrowDown|TrendingUp|TrendingDown/.test(BLOCK), false);
check('aucun `TrendBadge`, qui colore par le signe', /TrendBadge/.test(BLOCK), false);
// La seule différence de teinte autorisée est celle qui distingue une valeur
// servie d'une valeur absente — pas le SIGNE de la valeur.
check('la teinte dépend de `shown`, pas du signe', /s\.shown \? 'text-text-primary'/.test(BLOCK), true);
check('et aucune teinte ne dépend du signe', /value\s*>\s*0\s*\?\s*'text-/.test(BLOCK), false);

// =============================================================================
// 9. LA PHRASE EN DUR DEVENUE FAUSSE A DISPARU
// =============================================================================

console.log('\nLa phrase en dur de QualityBlocks.jsx — supprimée, pas réécrite');

const QUALITY_RAW = SRC('components/quality/QualityBlocks.jsx');
const QUALITY = code('components/quality/QualityBlocks.jsx');

// Elle disait « Ni WACC ni écart ROIC − WACC : la prime de risque serait une
// hypothèse. » — faux depuis back #110. Le contrôle porte sur le code HORS
// COMMENTAIRES : l'en-tête du bloc NOMME ce qu'il a supprimé, et un grep sur
// la source brute verrait cette citation.
check('la phrase a disparu du code servi', /la prime de risque serait une hypothèse/.test(QUALITY), false);
check('et sa première moitié aussi', /Ni WACC ni écart/.test(QUALITY), false);
check('le pied du bloc ROIC ne parle plus que de la devise', /footer=\{<p>Montants en \{currency \?\? '—'\}\.<\/p>\}/.test(QUALITY), true);
// Et rien ne l'a remplacée par une AUTRE phrase en dur sur l'écart : le
// payload de `/quality` ne sert pas l'écart, donc le bloc ne peut rien en dire
// qui soit construit depuis la donnée.
check('aucune phrase en dur ne la remplace', /écart ROIC/.test(QUALITY), false);
// Le commentaire qui explique la suppression, lui, DOIT rester : c'est lui qui
// empêche quelqu'un de la réécrire dans six mois.
check('mais le commentaire qui dit pourquoi est resté', /faux depuis back #110/.test(QUALITY_RAW), true);
// Le commentaire passe à la ligne entre « front #64, front » et « #65 » : on
// cherche les deux numéros, pas la phrase recomposée.
check('et il nomme les deux précédents', /#64/.test(QUALITY_RAW) && /#65/.test(QUALITY_RAW), true);

// =============================================================================
// 10. LES RÈGLES DE FORME DU DÉPÔT
// =============================================================================

console.log('\nLes règles de forme du dépôt');

const SPREAD_LOGIC = LOGIC.slice(
  LOGIC.indexOf('function valueCreationSpreadView'),
  LOGIC.indexOf('function costOfCapitalView')
);
check('le lecteur de l’écart existe bien', SPREAD_LOGIC.length > 500, true);
check('aucun `toFixed` dans le lecteur', /toFixed/.test(SPREAD_LOGIC), false);
check('ni dans le bloc', /toFixed/.test(BLOCK), false);
check('aucun `?? 0` sur une valeur servie', /\?\?\s*0[^.\d]/.test(SPREAD_LOGIC), false);
check('aucun `|| 0`', /\|\|\s*0[^.\d]/.test(SPREAD_LOGIC + BLOCK), false);
// `||` sur une valeur servie confondrait un zéro mesuré avec une absence — et
// un écart de ZÉRO point est une mesure parfaitement valide.
check('le lecteur n’utilise que `??` sur les champs servis', /\w\s*\|\|\s*(spread|s)\./.test(SPREAD_LOGIC), false);
check('aucune donnée de repli inventée', /mock|fakeData|placeholderValue|DEFAULT_SPREAD/i.test(SPREAD_LOGIC + BLOCK), false);
check('aucun `catch` silencieux', /catch\s*\(\s*\)\s*\{\s*\}/.test(SPREAD_LOGIC + BLOCK), false);
// `shown` se lit AVANT `value`, et un zéro mesuré reste affiché.
check('un écart de zéro point serait AFFICHÉ, pas masqué', formatValuation(0, 'points'), '0,00 pt');
// Aucune arithmétique sur l'écart dans le front : il est SERVI.
check('le front ne recalcule pas l’écart', /roic\s*-\s*wacc|roic\.value\s*-/.test(SPREAD_LOGIC + BLOCK), false);
check('ni l’unité : elle est lue', /percentage_points/.test(SPREAD_LOGIC), false);
check('et le bloc lit l’unité servie pour son en-tête', /s\.unit === 'percentage_points'/.test(BLOCK), true);
// Les phrases du back sont rendues TELLES QUELLES.
check('la note du back est rendue telle quelle', /\{s\.note\}/.test(BLOCK), true);
check('la définition de l’unité aussi', /\{s\.unitBasis\}/.test(BLOCK), true);
check('et la note de sensibilité aussi', /\{sens\.note\}/.test(BLOCK), true);
check('le format est français via `format.js`', /from '\.\/format\.js'/.test(LOGIC), true);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
