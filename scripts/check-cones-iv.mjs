/**
 * Vérification des deux cases de l'onglet « Fiche › Risque » ouvertes par
 * front #72 :
 *
 *   /ticker/{s}/implied-volatility  → src/utils/impliedVolatility.js
 *   /ticker/{s}/volatility-cones    → src/utils/volatilityCones.js
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) et aucune dépendance
 * de rendu React n'est installée : la logique vit en fonctions PURES et les
 * composants ne sont qu'un rendu au-dessus. Même découpage que
 * `check-benchmark.mjs`, `check-ttm.mjs` et `check-risk-quality.mjs`, dont ce
 * fichier reprend la forme (`check`, `code()`, le grep par frontière de mot, la
 * sortie par CODE DE RETOUR).
 *
 *     node scripts/check-cones-iv.mjs
 *
 * ## D'OÙ VIENNENT LES DEUX FIXTURES, ET POURQUOI AUCUNE N'EST IMAGINÉE
 *
 * ### `scripts/fixtures/implied_volatility_2026_10_10.json` — PRODUCTION
 *
 * Sept entrées, toutes relevées par `GET` sur
 * `finterminal-back-production.up.railway.app` le 2026-10-10, **verbatim,
 * enveloppe `{source, data, symbol, family}` comprise**. Rien n'a été écrit à
 * la main, pas un flottant :
 *
 *   iv_served_aapl                 200 · 21 échéances, 65 points de skew
 *   iv_served_sap                  200 · 15 échéances — la cotation de NY
 *   iv_served_ttan                 200 ·  6 échéances, jambe GARCH VIDE
 *   iv_no_listed_options_rio_l      200 · 0 échéance, jambe GARCH servie
 *   iv_no_listed_options_sap_de     200 · 0 échéance — la MÊME entreprise
 *   iv_no_listed_options_aixa_de    200 · 0 échéance, jambe GARCH servie
 *   iv_symbol_unknown_404_body      404 NU, corps plat
 *
 * ### `scripts/fixtures/volatility_cones_2026_10_10.json` — LE SERVICE DU BACK
 *
 * La route n'est PAS en production (mesuré le 2026-10-10 : `404 Not Found`, la
 * PR back #157 étant encore ouverte). Les quatre payloads ont donc été produits
 * en appelant `app.services.volatility_cones.volatility_cones_payload` du
 * worktree back sur ses propres fixtures de clôtures
 * (`tests/fixtures/cones/closes_*.json`, historiques COMPLETS extraits de la
 * source), avec `computed_at` injecté. La forme est celle du back au caractère
 * près, sommes flottantes comprises.
 *
 *   cones_all_windows_served_aapl   11 549 séances, 8 fenêtres sur 8
 *   cones_partial_refusal_ttan         457 séances, 5 servies, 3 REFUSÉES
 *   cones_minor_unit_rio_l           9 814 séances, devise `GBp`
 *   cones_eur_aixa_de                7 401 séances, devise `EUR`
 *   cones_out_of_coverage_404_body   corps du 404, detail recopié de la route
 *   cones_not_found_404_body         corps du 404 NU réellement servi
 *
 * Le corps `out_of_coverage` est le SEUL élément assemblé : il a été obtenu en
 * passant les 40 premières séances de TTAN au service (`every_window_refused`
 * vérifié `True`), puis en formatant le `detail` avec le f-string exact de
 * `app/routes/ticker.py`. Ses trois nombres sortent tous du payload réel.
 *
 * ## LES MESURES QUI ONT CONTREDIT LE BRIEF, ÉPINGLÉES ICI
 *
 * 1. **Le back ne sert PAS tout en pourcentage.** Il convertit uniquement dans
 *    `comparison` ; chaque point de la structure par terme et du skew arrive en
 *    FRACTION brute. Le même contrat (`AAPL261012C00337500`) vaut
 *    `15,406119384765626` dans `comparison.implied.value` et
 *    `0,15406119384765626` dans `term_structure.points[0].call_at_the_money
 *    .implied_volatility`. Les deux chemins de rendu du front sont donc
 *    DIFFÉRENTS, et §2 les épingle l'un contre l'autre.
 *
 * 2. **La valeur d'absence de la source n'atteint AUCUN point de l'écran.** Le
 *    back écarte ces lignes de la recherche (`at_the_money_point`, `skew_block`)
 *    au lieu de les servir vides. Mesuré : 0 vide sur 201 points, 0 sur 84
 *    jambes à la monnaie, alors que les compteurs de chaîne en comptent 94 sur
 *    2 573 lignes pour AAPL. Le refus est un COMPTE, pas une cellule.
 *
 * 3. **Le refus d'une moitié va dans LES DEUX SENS.** Le brief ne nommait que
 *    RIO.L et AIXA.DE (jambe implicite vide, GARCH servi). TTAN est le miroir
 *    exact : 6 échéances servies, 58,59 % d'implicite, et une jambe GARCH
 *    entièrement vide sur `insufficient_history_for_garch`.
 *
 * 4. **`points_all_fresh` ne vaut JAMAIS `true`** sur les trois cotations qui
 *    servent une chaîne (AAPL, SAP et TTAN : `false` partout). La branche
 *    `true` est donc exercée sur une variante DÉRIVÉE, patchée champ par champ
 *    et annoncée comme telle (§6).
 *
 * 5. **Le payload du back CITE un mot de jugement.** `refused.put_call_ratio`
 *    contient « verdict », dans sa propre négation, sur les 6 payloads. Le
 *    corollaire du dépôt (« un module ne peut pas citer les mots qu'il
 *    interdit ») est donc tenu par le front et pas par le back : §10 épingle
 *    l'exception avec son emplacement au lieu de retirer le mot de la liste.
 *
 * 6. **La frontière de mot « à gauche seulement » du dépôt NE RÉSOUT PAS le
 *    problème qu'elle annonce.** `check-news.mjs` (l. 509) affirme que la
 *    forme `(^|[^\p{L}])mot` évite que « cher » matche « affi-cher-ait ».
 *    Mesuré : elle le matche (comme « cherche » et « rechercher »). Cette
 *    affirmation n'a jamais nui parce que « cher » a finalement été retiré de
 *    la liste de ce fichier. §10 utilise donc DEUX frontières pour les mots
 *    qui sont le préfixe d'un mot français innocent, et §10.1 épingle la
 *    mesure.
 *
 * 7. **Tous les percentiles du brief sont justes au centième**, y compris TTAN
 *    90 → 95,91 % sur cinq fenêtres disjointes. Vérifié en §7.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  CLASS_NO_LISTED,
  CLASS_SERVED,
  ageText,
  comparisonRows,
  differenceText,
  halvesView,
  impliedVolatilityView,
  ivRefusedLabel,
  legValueText,
  mismatchView,
  pointIvText,
  sentinelText,
  staleThresholdText,
  termFreshness,
  unavailableReasonLabel,
} from '../src/utils/impliedVolatility.js';
import {
  CONE_STATUS_COMPUTED,
  PERCENTILE_CEILING,
  PERCENTILE_FLOOR,
  coneReasonLabel,
  conePctText,
  coverageLine,
  currencyNotice,
  forecastNotice,
  independentWindowsText,
  methodLine,
  percentileDefinitionLine,
  percentileView,
  volatilityConesView,
} from '../src/utils/volatilityCones.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const IV = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'implied_volatility_2026_10_10.json'), 'utf-8')
);
const CONES = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'volatility_cones_2026_10_10.json'), 'utf-8')
);

const SRC = (name) => readFileSync(join(HERE, '..', 'src', name), 'utf-8');

/**
 * LE CODE, SANS SES COMMENTAIRES — c'est lui qu'on grep pour le vocabulaire.
 *
 * Même fonction, même limite assumée et même contrôle de contrôle que
 * `check-benchmark.mjs` : le découpage est naïf, et un littéral contenant `//`
 * le ferait cesser de couvrir la fin de sa ligne. §10 échoue là d'abord.
 *
 * Les en-têtes de ce chantier décrivent ce qu'ils refusent sans employer les
 * mots refusés — c'est la règle du dépôt, et elle est elle-même vérifiée : §10
 * grep la source BRUTE pour une petite liste de mots dont la seule présence,
 * même en commentaire, serait une citation.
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

/** Un quantile ne tombe jamais sur une valeur ronde au bit près. */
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

const AAPL = impliedVolatilityView(IV.iv_served_aapl);
const SAP = impliedVolatilityView(IV.iv_served_sap);
const TTAN = impliedVolatilityView(IV.iv_served_ttan);
const RIOL = impliedVolatilityView(IV.iv_no_listed_options_rio_l);
const SAPDE = impliedVolatilityView(IV.iv_no_listed_options_sap_de);
const AIXA = impliedVolatilityView(IV.iv_no_listed_options_aixa_de);

const ALL_IV = [
  ['AAPL', AAPL],
  ['SAP', SAP],
  ['TTAN', TTAN],
  ['RIO.L', RIOL],
  ['SAP.DE', SAPDE],
  ['AIXA.DE', AIXA],
];

// =============================================================================
// 1. L'ENVELOPPE, ET LES TROIS SORTIES DE LA ROUTE
// =============================================================================

console.log('\n1. L’enveloppe du ticker, et les trois sorties de la route');

// Le payload est ENVELOPPÉ. Lire au niveau de tête conclurait à un
// `shape_version` absent sur un payload parfaitement valide.
check(
  'l’enveloppe porte les quatre clés du contrat ticker',
  Object.keys(IV.iv_served_aapl).sort(),
  ['data', 'family', 'source', 'symbol']
);
check('et la famille est nommée', IV.iv_served_aapl.family, 'implied_volatility');
check(
  'la version de forme se lit DANS `data`, pas au niveau de tête',
  [IV.iv_served_aapl.shape_version ?? null, AAPL.shapeVersion],
  [null, 'v1']
);

check('trois cotations servent une chaîne', [AAPL.classification, SAP.classification, TTAN.classification], [
  CLASS_SERVED,
  CLASS_SERVED,
  CLASS_SERVED,
]);
check(
  'trois cotations connues ne listent aucune option',
  [RIOL.classification, SAPDE.classification, AIXA.classification],
  [CLASS_NO_LISTED, CLASS_NO_LISTED, CLASS_NO_LISTED]
);
check(
  'et leur raison est nommée, identique sur les trois',
  [...new Set([RIOL, SAPDE, AIXA].map((v) => v.unavailableReason))],
  ['no_listed_options_on_this_quotation']
);

// Le 404 NU n'est PAS un payload : il arrive par `fetchTickerImpliedVolatility`
// avec son propre marqueur, et la vue le rend sans toucher à `data`.
const unknown = impliedVolatilityView({
  symbolUnknown: true,
  detail: IV.iv_symbol_unknown_404_body.detail,
});
check('le 404 nu rend son propre état', unknown.state, 'symbol_unknown');
check(
  'et relaie le detail du back',
  unknown.detail,
  'Ticker ZZZZNOPE introuvable'
);
check(
  'le corps du 404 ne porte AUCUN marqueur `out_of_coverage`',
  IV.iv_symbol_unknown_404_body.error ?? null,
  null
);
check(
  'ce qui est la raison d’un lecteur dédié : `fetchTickerData` le laisserait lever',
  /error === 'out_of_coverage'/.test(readFileSync(join(HERE, '..', 'src', 'lib', 'api.js'), 'utf-8')),
  true
);

// =============================================================================
// 2. LES DEUX UNITÉS DU MÊME PAYLOAD — LE CONTRÔLE LE PLUS IMPORTANT DU LOT
// =============================================================================

console.log('\n2. Deux unités dans un seul payload, et deux chemins de rendu');

const impl = IV.iv_served_aapl.data.comparison.implied;
const atmCall = IV.iv_served_aapl.data.term_structure.points[0].call_at_the_money;

check(
  'la jambe de comparaison et la jambe ATM de l’échéance la plus proche sont LE MÊME contrat',
  atmCall.contract,
  'AAPL261012C00337500'
);
checkClose(
  'le rapport pourcentage / fraction vaut exactement cent',
  impl.value / impl.value_source_fraction,
  100,
  1e-12
);
check(
  'et la fraction de la jambe est, au bit près, l’IV du point',
  atmCall.implied_volatility === impl.value_source_fraction,
  true
);

// LE CONTRÔLE QUI ATTRAPE UN FACTEUR 100 SUR L'UN DES DEUX CHEMINS.
check(
  'les deux chemins de rendu donnent la MÊME chaîne sur ce contrat commun',
  pointIvText(AAPL.termStructure.points[0].call),
  legValueText(impl.value)
);
check('et cette chaîne est celle attendue', pointIvText(AAPL.termStructure.points[0].call), '15,41 %');
check(
  'un point lu comme un pourcentage déjà converti serait faux d’un facteur cent',
  legValueText(atmCall.implied_volatility),
  '0,15 %'
);
check(
  'et une jambe lue comme une fraction le serait dans l’autre sens',
  pointIvText({ impliedVolatility: impl.value }),
  '1 540,61 %'
);

// Le facteur vit dans `format.js` et NULLE PART ailleurs dans ce lot.
const LOGIC = `${code('utils/impliedVolatility.js')}\n${code('utils/volatilityCones.js')}`;
const JSX = `${code('components/risk/ImpliedVolatilityCard.jsx')}\n${code(
  'components/risk/VolatilityConesCard.jsx'
)}`;
check(
  'aucune multiplication ni division par cent dans ce lot',
  /[*/]\s*100\b|\b100\s*[*/]/.test(LOGIC + JSX),
  false
);
check(
  'le format est français via `format.js`',
  /from '\.\/format\.js'/.test(code('utils/impliedVolatility.js')) &&
    /from '\.\/format\.js'/.test(code('utils/volatilityCones.js')),
  true
);

// L'UNITÉ DU CÔNE, ELLE, EST DÉJÀ UN POURCENTAGE — et le confondre avec
// l'autre serait le même défaut en sens inverse.
const aapl = volatilityConesView(CONES.cones_all_windows_served_aapl);
const w252 = aapl.rows.find((r) => r.window === 252);
check('le cône est servi en POURCENTAGE, jamais reconverti', conePctText(w252.current.pct), '24,69 %');
checkClose('et la valeur servie est celle de la mesure', w252.current.pct, 24.69012627393335, 1e-12);

// =============================================================================
// 3. UNE FRACTION D'IV N'EST PAS BORNÉE PAR 1, UNE VOLATILITÉ NON PLUS
// =============================================================================

console.log('\n3. Ce qui n’est pas borné, et le plafonnement qu’on refuse d’écrire');

const ivPoints = [];
let atmLegs = 0;
let atmNullLegs = 0;
let nullIvPoints = 0;
for (const [, view] of ALL_IV) {
  for (const p of view.termStructure.points) {
    for (const leg of [p.call, p.put]) {
      atmLegs += 1;
      if (leg === null) atmNullLegs += 1;
      else {
        if (leg.impliedVolatility === null) nullIvPoints += 1;
        else ivPoints.push(leg.impliedVolatility);
      }
    }
  }
  for (const p of view.skew?.points ?? []) {
    if (p.impliedVolatility === null) nullIvPoints += 1;
    else ivPoints.push(p.impliedVolatility);
  }
}

check('84 jambes à la monnaie sur les six cotations', atmLegs, 84);
check('201 points portent une IV', ivPoints.length, 201);
check(
  'et la plus haute vaut 1,4589870800781248 — donc PLUS DE 1',
  ivPoints.reduce((a, b) => (b > a ? b : a), 0),
  1.4589870800781248
);
check('soit 145,90 % une fois rendue', pointIvText({ impliedVolatility: Math.max(...ivPoints) }), '145,90 %');

const coneMax = Math.max(
  ...Object.values(CONES)
    .filter((b) => b.data)
    .flatMap((b) => b.data.cones.map((r) => r.distribution.max_pct ?? 0))
);
checkClose('et une volatilité annualisée monte à 1 114,08 % sur ce jeu', coneMax, 1114.0834517135702, 1e-9);
check('rendue telle quelle, sans plafond', conePctText(coneMax), '1 114,08 %');

check(
  'aucun plafonnement n’est écrit dans les lecteurs ni dans les écrans',
  /Math\.min|Math\.max|clamp\(/.test(LOGIC + JSX),
  false
);
check(
  'aucune largeur proportionnelle à une volatilité dans le JSX',
  /width:\s*`\$\{[^}]*(?:Pct|pct|annualized)/.test(JSX),
  false
);

// =============================================================================
// 4. L'ÂGE EST LE DÉFAUT DE CETTE SOURCE, ET IL EST DANS LA TABLE
// =============================================================================

console.log('\n4. L’âge du dernier échange, servi avec le chiffre');

check('aucune jambe à la monnaie n’est vide sur les six cotations', atmNullLegs, 0);
check('et aucun point ne porte une IV vide', nullIvPoints, 0);

check('AAPL : 21 échéances servies, 2 hors fenêtre d’âge', [
  AAPL.termStructure.pointsServed,
  AAPL.termStructure.pointsStale,
], [21, 2]);
check('SAP : 15 servies, 10 hors fenêtre — les deux tiers', [
  SAP.termStructure.pointsServed,
  SAP.termStructure.pointsStale,
], [15, 10]);
checkClose('et son taux de chaîne atteint 67,78 %', SAP.coverage.staleRate, 0.6778115501519757, 1e-12);
checkClose('AAPL : 29,46 % de la chaîne hors fenêtre', AAPL.coverage.staleRate, 0.29459774582199766, 1e-12);
checkClose(
  'et un dernier échange vieux de 645,08 jours au plus loin',
  AAPL.coverage.ageDaysMax,
  645.0757344927315,
  1e-9
);
check('rendu « 645,1 j », avec son unité', ageText(AAPL.coverage.ageDaysMax), '645,1 j');

// AUCUN ÂGE N'EST NULLÉ — un échange qui a eu lieu est un fait.
const agedPoints = ALL_IV.flatMap(([, v]) => [
  ...v.termStructure.points.flatMap((p) => [p.call, p.put]),
  ...(v.skew?.points ?? []),
]).filter(Boolean);
check(
  'aucun point servi ne porte un âge vide',
  agedPoints.filter((p) => p.ageDays === null).length,
  0
);
check(
  'ni une date de dernier échange vide',
  agedPoints.filter((p) => p.asOf === null).length,
  0
);

// LE SEUIL VIENT DU PAYLOAD, PAS DU FRONT.
check('le seuil d’âge est lu dans le payload', AAPL.params.staleAfterDays, 7);
check(
  'et la phrase le relaie sans le recopier',
  staleThresholdText(AAPL.params.staleAfterDays),
  'au-delà de 7 j sans échange, le point est marqué'
);
check(
  'un seuil absent ne produit aucune phrase plutôt qu’un nombre inventé',
  staleThresholdText(null),
  null
);
check(
  'et le seuil n’est écrit nulle part dans le lot',
  /stale_after_days['"]?\s*[:=]\s*\d|staleAfterDays\s*[:=]\s*\d/.test(LOGIC + JSX),
  false
);

// =============================================================================
// 5. LA VALEUR D'ABSENCE DE LA SOURCE EST UN COMPTE, PAS UNE CELLULE
// =============================================================================

console.log('\n5. Le refus de la source, là où il existe vraiment');

check(
  'AAPL : 94 lignes refusées sur 2 573',
  [AAPL.coverage.sentinel, AAPL.coverage.contracts],
  [94, 2573]
);
checkClose('soit 3,65 %, servi par le back', AAPL.coverage.sentinelRate, 0.03653322969296541, 1e-12);
check('SAP : 47 sur 658', [SAP.coverage.sentinel, SAP.coverage.contracts], [47, 658]);
check('TTAN : 6 sur 210', [TTAN.coverage.sentinel, TTAN.coverage.contracts], [6, 210]);

// Le taux est SERVI, jamais recalculé : un taux recalculé sur un dénominateur
// mal choisi est la façon la plus discrète de servir deux chiffres pour une
// seule mesure.
check(
  'le taux affiché est le taux servi, pas un quotient du front',
  /sentinel\s*\/\s*|sentinel[^\n]*\/\s*contracts/.test(code('utils/impliedVolatility.js')),
  false
);

const sentence = sentinelText(AAPL.coverage);
check(
  'la phrase nomme le refus, ses deux comptes et son taux',
  sentence.startsWith('94 des 2 573 lignes de la chaîne (3,65 %)'),
  true
);
check(
  'et dit que ces lignes sont ÉCARTÉES des points affichés, pas servies à vide',
  /écartées des points\s+affichés ci-dessus, pas servies à vide/.test(sentence.replace(/\s+/g, ' ')),
  true
);
check(
  'et elle dit en clair que ce refus n’est pas un zéro',
  /sort en vide, pas en zéro/.test(sentence),
  true
);
check(
  'et une chaîne vide ne produit aucune phrase plutôt qu’un « 0 sur 0 »',
  [sentinelText(RIOL.coverage), sentinelText(SAPDE.coverage), sentinelText(AIXA.coverage)],
  [null, null, null]
);

// La doctrine « vide n'est jamais zéro » est tenue par le rendu, pas par
// l'absence du cas : le chemin existe et il est exercé ici à la main, puisque
// le back ne le produit pas (§2 des contradictions).
check(
  'un point dont l’IV serait refusée rend un tiret, jamais un zéro',
  pointIvText({
    impliedVolatility: null,
    impliedVolatilityRefusedReason: 'source_sentinel_not_a_volatility',
  }),
  '—'
);
check(
  'et sa raison est traduite',
  ivRefusedLabel('source_sentinel_not_a_volatility'),
  'la source a servi sa valeur d’absence à cet endroit, pas une volatilité'
);
check(
  'une raison inconnue est relayée telle quelle, jamais remplacée par un succès',
  ivRefusedLabel('une_raison_que_le_front_ne_connait_pas'),
  'une_raison_que_le_front_ne_connait_pas'
);
check('et aucune raison ne produit aucun libellé', ivRefusedLabel(null), null);

// La valeur BRUTE reste lisible, c'est ce qui rend le refus auditable.
check(
  'le lecteur conserve la valeur brute de la source',
  AAPL.termStructure.points[0].call.impliedVolatilitySource,
  0.15406119384765626
);
check('le plafond de la valeur d’absence est servi', AAPL.params.sentinelCeiling, 0.0001);
check('et la valeur mesurée aussi', AAPL.params.sentinelMeasured, 1.0000000000000003e-5);

// =============================================================================
// 6. `points_all_fresh` A TROIS ÉTATS, ET `null` N'EST PAS `false`
// =============================================================================

console.log('\n6. Trois états de fraîcheur, et le troisième n’est pas le deuxième');

check(
  'les trois cotations à chaîne sont toutes « pas toutes fraîches »',
  [AAPL.termStructure.pointsAllFresh, SAP.termStructure.pointsAllFresh, TTAN.termStructure.pointsAllFresh],
  [false, false, false]
);
check(
  'les trois sans options servent `null`, PAS `false`',
  [RIOL.termStructure.pointsAllFresh, SAPDE.termStructure.pointsAllFresh, AIXA.termStructure.pointsAllFresh],
  [null, null, null]
);
check('et la vue les sépare', [termFreshness(AAPL.termStructure).state, termFreshness(RIOL.termStructure).state], [
  'some_stale',
  'unknown',
]);
check(
  'l’état « rien à dater » le dit, et ne compte rien',
  termFreshness(RIOL.termStructure).text,
  'Aucun point de structure par terme : il n’y a rien à dater.'
);
check(
  'l’état « pas toutes fraîches » porte les DEUX comptes',
  termFreshness(AAPL.termStructure).text.startsWith('2 des 21 échéances servies'),
  true
);
check(
  'et il dit ce que cela implique de la courbe',
  /n’est pas datée d’un seul et même marché/.test(termFreshness(AAPL.termStructure).text),
  true
);

// LA BRANCHE `true` N'EXISTE PAS DANS LA DONNÉE MESURÉE (§4 des
// contradictions). Elle est exercée sur une variante DÉRIVÉE du payload d'AAPL,
// patchée sur EXACTEMENT les champs que le back changerait : `points_all_fresh`,
// `points_stale`, et le `stale` de chaque point et de chaque jambe. Rien
// d'autre n'est touché — c'est la leçon de front #67, où un patch à l'aveugle
// aurait raté deux changements.
const freshBody = JSON.parse(JSON.stringify(IV.iv_served_aapl));
freshBody.data.term_structure.points_all_fresh = true;
freshBody.data.term_structure.points_stale = 0;
for (const p of freshBody.data.term_structure.points) {
  p.stale = false;
  for (const key of ['call_at_the_money', 'put_at_the_money']) {
    if (p[key]) p[key].stale = false;
  }
}
const FRESH = impliedVolatilityView(freshBody);
check('la variante dérivée exerce la troisième branche', termFreshness(FRESH.termStructure).state, 'all_fresh');
check(
  'et sa phrase ne compte aucune échéance hors fenêtre',
  termFreshness(FRESH.termStructure).text,
  'Les 21 échéances servies ont toutes traité dans la fenêtre d’âge du back.'
);
check(
  'la variante n’a touché que les champs de fraîcheur',
  JSON.stringify(freshBody.data.skew) === JSON.stringify(IV.iv_served_aapl.data.skew),
  true
);
// Un quatrième état que le back pourrait servir ne doit PAS tomber dans la
// branche du succès : on ne teste jamais « différent du chemin heureux ».
check(
  'un bloc absent ne rend ni « frais » ni « pas frais »',
  termFreshness(null).state,
  'unknown'
);

// =============================================================================
// 7. LES CÔNES — HUIT FENÊTRES, ET LE REFUS PARTIEL
// =============================================================================

console.log('\n7. Les cônes : huit fenêtres, cinq servies sur TTAN, trois nommées');

const ttan = volatilityConesView(CONES.cones_partial_refusal_ttan);
const riol = volatilityConesView(CONES.cones_minor_unit_rio_l);
const aixa = volatilityConesView(CONES.cones_eur_aixa_de);

check('huit fenêtres sur AAPL, RIO.L et AIXA.DE', [
  aapl.rows.length,
  riol.rows.length,
  aixa.rows.length,
], [8, 8, 8]);
check(
  'et les huit longueurs sont celles du contrat',
  aapl.rows.map((r) => r.window),
  [10, 20, 30, 60, 90, 120, 180, 252]
);
check('toutes servies sur les trois', [
  aapl.coverage.windowsServed,
  riol.coverage.windowsServed,
  aixa.coverage.windowsServed,
], [8, 8, 8]);

check('TTAN : CINQ servies, TROIS refusées', [
  ttan.served.length,
  ttan.refusedRows.length,
], [5, 3]);
check(
  'et ce sont les trois plus longues',
  ttan.refusedRows.map((r) => r.window),
  [120, 180, 252]
);
check(
  'les cinq servies restent à l’écran, dans l’ordre du payload',
  ttan.rows.map((r) => r.refused),
  [false, false, false, false, false, true, true, true]
);

// LE DISPOSITIF DU SEUIL : LE COMPTEUR MONTRÉ À LA PLACE DU CHIFFRE.
const ttan252 = ttan.rows.find((r) => r.window === 252);
check('W=252 : les deux comptes d’observations', [ttan252.observations, ttan252.observationsRequired], [205, 1009]);
check('rendus par la fonction PARTAGÉE de `/portfolio/performance`', ttan252.observationsText, '205 / 1 009 observations');
check(
  'et le vrai seuil, en fenêtres disjointes, à côté',
  [ttan252.independentWindows, ttan252.independentWindowsRequired],
  [1, 5]
);
check('rendu dans son unité', ttan252.independentWindowsText, '1 / 5 fenêtres disjointes');
check('la raison est nommée, pas devinée', ttan252.reason, 'insufficient_history');
check(
  'et traduite sans emprunter le vocabulaire du modèle voisin',
  coneReasonLabel('insufficient_history'),
  'historique trop court pour cette fenêtre : le jeu de comparaison serait fait de fenêtres qui se recouvrent presque entièrement'
);
check(
  'une raison inconnue est relayée telle quelle',
  coneReasonLabel('une_raison_inconnue'),
  'une_raison_inconnue'
);

// UNE LIGNE REFUSÉE N'A NI CHIFFRE NI ZÉRO, et la forme reste COMPLÈTE.
check('une ligne refusée n’a aucune valeur courante', [ttan252.current.pct, ttan252.current.percentile.value], [null, null]);
check('ni aucun quantile', Object.values(ttan252.distribution), [null, null, null, null, null]);
check('et son rendu est un tiret, jamais un zéro', [
  conePctText(ttan252.current.pct),
  ttan252.current.percentile.text,
], ['—', '—']);
check(
  'la forme d’une ligne refusée est celle d’une ligne servie, clé pour clé',
  Object.keys(ttan252).sort(),
  Object.keys(ttan.rows[0]).sort()
);

// LES PERCENTILES DU BRIEF, AU CENTIÈME.
checkClose('AAPL W=20 → 5,79 %', aapl.rows.find((r) => r.window === 20).current.percentile.value, 5.7940844826090725, 1e-9);
checkClose('AAPL W=90 → 26,84 %', aapl.rows.find((r) => r.window === 90).current.percentile.value, 26.843529103761234, 1e-12);
checkClose('AAPL W=252 → 13,37 %', w252.current.percentile.value, 13.36638045498805, 1e-9);
checkClose('AAPL W=252 courante 24,69 %', w252.current.pct, 24.69012627393335, 1e-9);
checkClose('AAPL W=252 médiane 39,50 %', w252.distribution.medianPct, 39.50402675425361, 1e-9);
checkClose('AAPL W=252 maximum 87,75 %', w252.distribution.maxPct, 87.75190957959136, 1e-9);
checkClose('AIXA.DE W=252 → 75,76 %', aixa.rows.find((r) => r.window === 252).current.percentile.value, 75.75884739124353, 1e-12);
checkClose('RIO.L W=252 → 46,27 %', riol.rows.find((r) => r.window === 252).current.percentile.value, 46.266471449487554, 1e-12);
const ttan90 = ttan.rows.find((r) => r.window === 90);
checkClose('TTAN W=90 → 95,91 %', ttan90.current.percentile.value, 95.91280653950953, 1e-12);
check(
  'et sur exactement CINQ fenêtres disjointes — le seuil est un plancher, pas un confort',
  [ttan90.independentWindows, ttan90.independentWindowsRequired],
  [5, 5]
);
check(
  'le compte réel reste donc affiché à côté du chiffre',
  ttan90.independentWindowsText,
  '5 / 5 fenêtres disjointes'
);

// MIN ET MAX NE SONT PAS DES QUANTILES : DEUX SÉANCES RÉELLES, AVEC LEUR DATE.
check('le minimum porte sa séance', w252.minSession, '2017-08-01');
check('le maximum aussi', w252.maxSession, '2001-07-18');
check(
  'les trois quantiles de corps, eux, n’ont pas de date',
  Object.keys(w252.distribution).sort(),
  ['maxPct', 'medianPct', 'minPct', 'p25Pct', 'p75Pct']
);
check(
  'et la clé servie par le back ne porte pas de mot de superlatif',
  Object.keys(CONES.cones_all_windows_served_aapl.data.cones[0]).some((k) => /extrem|extrême/i.test(k)),
  false
);

// =============================================================================
// 8. UN PERCENTILE EST BORNÉ — ET ON LE VÉRIFIE DANS LE PAYLOAD
// =============================================================================

console.log('\n8. Le percentile est borné, vérifié plutôt que supposé');

const allPercentiles = [aapl, ttan, riol, aixa].flatMap((v) =>
  v.served.map((r) => r.current.percentile.value)
);
check('29 fenêtres servies au total', allPercentiles.length, 29);
check(
  'et les 29 percentiles sont dans l’intervalle SERVI, aucun en dehors',
  allPercentiles.filter((p) => p < PERCENTILE_FLOOR || p > PERCENTILE_CEILING),
  []
);
checkClose('le plus bas vaut 5,79 %', Math.min(...allPercentiles), 5.7940844826090725, 1e-9);
checkClose('le plus haut 99,50 %', Math.max(...allPercentiles), 99.49622166246851, 1e-9);
check(
  'chaque ligne servie est marquée « dans les bornes » par VÉRIFICATION',
  [...new Set([aapl, ttan, riol, aixa].flatMap((v) => v.served.map((r) => r.current.percentile.inRange)))],
  [true]
);

// LA BORNE EST VÉRIFIÉE, PAS IMPOSÉE : hors bornes, le nombre sort sans repère
// plutôt que ramené dans la piste. C'est la différence avec un `clamp`.
check('un percentile au-dessus du plafond n’est pas ramené', percentileView(142.5).value, 142.5);
check('il perd seulement son repère de position', percentileView(142.5).inRange, false);
check('et il est tout de même rendu', percentileView(142.5).text, '142,50 %');
check('un percentile négatif suit la même règle', [percentileView(-3).value, percentileView(-3).inRange], [-3, false]);
check('un percentile absent ne vaut pas zéro', [percentileView(null).value, percentileView(null).text], [null, '—']);
check('les bornes exactes sont dans l’intervalle', [percentileView(0).inRange, percentileView(100).inRange], [true, true]);

// Le repère est une POSITION, pas une largeur.
check(
  'le JSX ne pose que la position du repère',
  /style=\{\{\s*left:\s*`\$\{r\.current\.percentile\.value\}%`\s*\}\}/.test(
    code('components/risk/VolatilityConesCard.jsx')
  ),
  true
);
check(
  'et il ne pose jamais sa largeur',
  /style=\{\{\s*width:/.test(code('components/risk/VolatilityConesCard.jsx')),
  false
);
check(
  'le repère ne s’affiche pas hors bornes',
  /percentile\.inRange\s*&&/.test(code('components/risk/VolatilityConesCard.jsx')),
  true
);

// =============================================================================
// 9. UN REFUS D'UNE MOITIÉ N'EFFACE JAMAIS L'AUTRE — DANS LES DEUX SENS
// =============================================================================

console.log('\n9. Deux bases étiquetées, et un refus qui va dans les deux sens');

check(
  'les deux jambes sortent toujours, avec leur base servie',
  comparisonRows(AAPL).map((r) => r.key),
  ['implied', 'realized_model']
);
check(
  'la base de la jambe implicite nomme une anticipation de prix',
  comparisonRows(AAPL)[0].basis,
  'anticipation de prix (volatilité implicite des options)'
);
check(
  'celle de la jambe modèle nomme un historique observé',
  comparisonRows(AAPL)[1].basis,
  'historique observé (GARCH(1,1) sur clôtures)'
);
check(
  'aucune des deux ne sort sans sa base',
  ALL_IV.flatMap(([, v]) => comparisonRows(v)).filter((r) => !r.basis).length,
  0
);
check(
  'ni sans son horizon',
  ALL_IV.flatMap(([, v]) => comparisonRows(v)).filter((r) => !r.horizon).length,
  0
);
check(
  'et les deux horizons ne sont pas le même',
  [comparisonRows(AAPL)[0].horizon, comparisonRows(AAPL)[1].horizon],
  // MESURÉ : le back sert ICI une apostrophe DROITE (U+0027), là où ses autres
  // phrases en servent une typographique. On épingle ce qui est servi.
  ["jusqu'à l'échéance", 'H+1']
);

// `comparable` EST TOUJOURS FAUX, sur le même décalage.
check(
  '`comparable` vaut faux sur les six cotations',
  [...new Set(ALL_IV.map(([, v]) => mismatchView(v).comparable))],
  [false]
);
check(
  'et l’unique décalage servi est l’horizon',
  [...new Set(ALL_IV.flatMap(([, v]) => mismatchView(v).mismatches))],
  ['horizon_mismatch']
);
check(
  'aucune lecture n’est servie avec l’écart',
  [...new Set(ALL_IV.map(([, v]) => v.comparison.interpretation))],
  [null]
);
check(
  'et le front n’en écrit pas une à la place',
  /interpretation\s*[:=]\s*['"`]/.test(LOGIC + JSX),
  false
);
check(
  'l’écart est rendu en POINTS, avec l’unité servie',
  [differenceText(AAPL), AAPL.comparison.differenceUnit],
  ['-6,76', 'points de volatilité annualisée']
);
check('un écart absent ne vaut pas zéro', differenceText(RIOL), null);
check(
  'et l’unité de l’écart est lue, jamais écrite',
  /points de volatilité annualisée/.test(LOGIC + JSX),
  false
);

// LES DEUX SENS DU REFUS PARTIEL — et le second contredit le brief.
check(
  'RIO.L : jambe implicite vide, jambe modèle servie',
  [halvesView(RIOL).implied, halvesView(RIOL).realized],
  [false, true]
);
checkClose('et son GARCH vaut 23,14 %', RIOL.comparison.realizedModel.value, 23.143257478996393, 1e-9);
checkClose('AIXA.DE : 57,07 %', AIXA.comparison.realizedModel.value, 57.07273477697115, 1e-9);
check(
  'TTAN est le MIROIR : jambe implicite servie, jambe modèle vide',
  [halvesView(TTAN).implied, halvesView(TTAN).realized],
  [true, false]
);
checkClose('son implicite vaut 58,59 %', TTAN.comparison.implied.value, 58.5941640625, 1e-9);
check(
  'et sa jambe modèle porte SA raison, propre au modèle',
  TTAN.comparison.realizedModel.refusedReason,
  'insufficient_history_for_garch'
);
check(
  'aucune des six cotations ne perd ses deux moitiés à la fois',
  ALL_IV.filter(([, v]) => halvesView(v).none).length,
  0
);
check('AAPL et SAP servent les deux', [halvesView(AAPL).both, halvesView(SAP).both], [true, true]);

// LE VIDE SANS OPTIONS N'EST PAS « CE TITRE N'A PAS DE VOLATILITÉ IMPLICITE ».
check(
  'SAP sert 15 échéances là où SAP.DE n’en sert aucune — la même entreprise',
  [SAP.expirations.availableCount, SAPDE.expirations.availableCount],
  [15, 0]
);
const noListedLabel = unavailableReasonLabel('no_listed_options_on_this_quotation');
check(
  'le libellé parle de la COTATION, pas du titre',
  /Cette cotation ne liste aucune option/.test(noListedLabel),
  true
);
check(
  'et il dit explicitement qu’une autre place peut en lister',
  /une autre place du même émetteur peut en lister/.test(noListedLabel),
  true
);
check(
  'il ne dit jamais que le titre n’a pas de volatilité implicite',
  /n’a (?:pas|aucune) de? ?volatilité implicite/.test(noListedLabel),
  false
);
check(
  'le back ajoute une QUATRIÈME note sur ces payloads, et seulement sur eux',
  [AAPL.notes.length, SAP.notes.length, TTAN.notes.length, RIOL.notes.length, SAPDE.notes.length, AIXA.notes.length],
  [3, 3, 3, 4, 4, 4]
);
check(
  'et sa quatrième note est celle de la cotation muette',
  RIOL.notes.map((n) => n.key),
  ['implied_volatility_is_a_price', 'age', 'sentinel', 'no_listed_options']
);
check('le skew est `null` quand aucune option n’est listée', [RIOL.skew, SAPDE.skew, AIXA.skew], [null, null, null]);
check(
  'mais le bloc de cotation reste servi, devise comprise',
  [RIOL.underlying.price, RIOL.underlying.currency],
  [7126.0, 'GBp']
);

// LES CINQ CHAMPS REFUSÉS, et chacun dit pourquoi.
check(
  'cinq champs refusés, nommés',
  AAPL.refused.map((r) => r.key),
  ['greeks', 'implied_volatility_rank', 'skew_measure', 'constant_maturity_implied_volatility', 'put_call_ratio']
);
check(
  'et les six payloads en portent les mêmes cinq',
  [...new Set(ALL_IV.map(([, v]) => v.refused.length))],
  [5]
);
check(
  'chaque refus porte une phrase non vide, rendue verbatim',
  AAPL.refused.filter((r) => !r.text || r.text.length < 40).length,
  0
);
check(
  'le refus du scalaire de skew est répété à côté de la courbe',
  [AAPL.skew.measure, Boolean(AAPL.skew.measureRefusedReason)],
  [null, true]
);

// =============================================================================
// 10. AUCUN AVIS — ET LE CONTRÔLE EST MÉCANIQUE
// =============================================================================

console.log('\n10. Aucun avis, ni dans la logique, ni dans les libellés, ni à l’écran');

const FILES = [
  'utils/impliedVolatility.js',
  'utils/volatilityCones.js',
  'components/risk/ImpliedVolatilityCard.jsx',
  'components/risk/VolatilityConesCard.jsx',
  'hooks/useTickerImpliedVolatility.js',
  'hooks/useTickerVolatilityCones.js',
];
const SOURCES = FILES.map((name) => [name, code(name)]);

// Le découpage des commentaires est naïf, et ce contrôle le dit.
check(
  'aucun littéral de ces six fichiers ne contient de séquence de commentaire',
  FILES.filter((name) => /(['"`])[^'"`\n]*\/\/[^'"`\n]*\1/.test(SRC(name))),
  []
);

/**
 * DEUX LISTES, ET C'EST UNE MESURE QUI LES SÉPARE.
 *
 * `STEMS` se cherche par frontière de mot À GAUCHE seulement, parce qu'on veut
 * attraper les flexions (« -é », « -ée », « -ait »).
 *
 * `WORDS` se cherche par frontière DES DEUX CÔTÉS, parce que chacun de ces mots
 * est le préfixe d'un mot français parfaitement innocent. §10.1 le mesure.
 *
 * La liste vit ICI et nulle part ailleurs : un texte servi qui énumère ses
 * propres interdits est exactement le faux positif qui fait désactiver un
 * garde-fou.
 */
const STEMS = [
  'acheter', 'vendre', 'stratégi', 'opportunité', 'attrayant', 'attractif',
  'recommand', 'conseill', 'surpondér', 'sous-pondér', 'surévalu', 'sous-évalu',
  'haussier', 'baissier', 'prometteur', 'dangereux', 'excessi', 'anormal',
  'verdict', 'severity', 'alerte', 'idéal', 'devrait', 'surchauffe',
];
const WORDS = [
  'achat', 'vente', 'cher', 'chère', 'chères', 'prime', 'élevé', 'élevée',
  'faible', 'calme', 'tendu', 'tendue', 'stress', 'régime', 'signal',
  'classement', 'couverture', 'meilleur', 'pire',
];

const stemPattern = (w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu');
const wordPattern = (w) => new RegExp(`(^|[^\\p{L}-])${w}($|[^\\p{L}-])`, 'iu');

for (const word of STEMS) {
  const hits = SOURCES.filter(([, body]) => stemPattern(word).test(body)).map(([n]) => n);
  check(`« ${word} » n’apparaît nulle part`, hits, []);
}
for (const word of WORDS) {
  const hits = SOURCES.filter(([, body]) => wordPattern(word).test(body)).map(([n]) => n);
  check(`« ${word} » n’apparaît nulle part`, hits, []);
}

// Et les mêmes mots sont interdits dans les CHAÎNES, que `code()` conserve :
// ce sont elles qui atteignent l'écran.
const SHOWN = [
  noListedLabel,
  coneReasonLabel('insufficient_history'),
  ivRefusedLabel('source_sentinel_not_a_volatility'),
  sentinelText(AAPL.coverage),
  staleThresholdText(AAPL.params.staleAfterDays),
  termFreshness(AAPL.termStructure).text,
  termFreshness(RIOL.termStructure).text,
  termFreshness(FRESH.termStructure).text,
  currencyNotice(aapl),
  forecastNotice(aapl),
  percentileDefinitionLine(aapl),
  coverageLine(aapl),
  methodLine(aapl),
  independentWindowsText(1, 5),
]
  .filter(Boolean)
  .join(' ');
check(
  'aucun des libellés RÉELLEMENT servis n’en porte un',
  [
    ...STEMS.filter((w) => stemPattern(w).test(SHOWN)),
    ...WORDS.filter((w) => wordPattern(w).test(SHOWN)),
  ],
  []
);
check('et il y a bien quelque chose à grep', SHOWN.length > 2000, true);

// --- 10.1 CONTRÔLE DU CONTRÔLE : LA FRONTIÈRE À GAUCHE NE SUFFIT PAS --------
//
// CETTE SECTION A ÉTÉ RÉÉCRITE PARCE QU'ELLE SE TROMPAIT DE CONTRE-EXEMPLE, ET
// C'EST LA PARTIE RÉUTILISABLE. Elle affirmait, « contre `check-news.mjs`
// l. 509 », que la forme à frontière gauche matche « afficherait ». Mesuré
// ici : elle ne le matche PAS, et `check-news.mjs` ne dit pas cela — il dit que
// la forme en SOUS-CHAÎNE, sans aucune frontière, matche « affi-cher-ait ».
// Trois formes, pas deux, et confondre les deux dernières fait écrire une
// attente fausse sur une conclusion juste.
//
// La conclusion, elle, TIENT : la frontière gauche est insuffisante. Mais son
// contre-exemple est un mot qui COMMENCE par l'interdit, pas un mot qui le
// contient au milieu — « cherche », « chercher », « achats ». La frontière
// gauche voit le début de chaîne et laisse passer ; seule la frontière DROITE
// les rattrape.
const subPattern = (w) => new RegExp(w, 'iu');

check(
  'la SOUS-CHAÎNE matche « afficherait » — ce que `check-news.mjs` l. 509 dit vraiment',
  [
    subPattern('cher').test('afficherait'),
    subPattern('achat').test('rachats'),
  ],
  [true, true]
);
check(
  'la frontière GAUCHE, elle, ne matche NI « afficherait » NI « rechercher »',
  [
    stemPattern('cher').test('afficherait'),
    stemPattern('cher').test('rechercher'),
    stemPattern('achat').test('rachats'),
  ],
  [false, false, false]
);
check(
  'elle est pourtant insuffisante : un mot qui COMMENCE par l’interdit passe',
  [
    stemPattern('cher').test('cherche'),
    stemPattern('cher').test('chercher'),
    stemPattern('achat').test('achats'),
  ],
  [true, true, true]
);
check(
  'la forme à DEUX frontières ne matche aucun des cinq',
  [
    wordPattern('cher').test('afficherait'),
    wordPattern('cher').test('cherche'),
    wordPattern('cher').test('chercher'),
    wordPattern('cher').test('rechercher'),
    wordPattern('achat').test('achats'),
  ],
  [false, false, false, false, false]
);
check('mais elle matche bien le mot seul', wordPattern('cher').test('un contrat cher'), true);
check('et le mot en fin de phrase', wordPattern('cher').test('c’est cher'), true);
// Le tiret est exclu des deux côtés : « bon marché » s'écrirait aussi
// « bon-marché », et « sous-évalué » ne doit pas échapper à `sous-évalu`.
check('un mot composé n’échappe pas à la frontière', wordPattern('élevé').test('très-élevé'), false);
check('et le stem le rattrape', stemPattern('élevé').test('très-élevée'), true);

// --- 10.2 CONTRÔLE DU CONTRÔLE : LES ACCENTS SE LISENT VRAIMENT -------------
//
// Trois scripts du dépôt ont compté 0 en silence parce qu'un `é` dans une
// classe de caractères ne matche rien sous Git Bash (multioctet). Ce contrôle
// vit en Node, donc en UTF-8 — mais un zéro silencieux reste un zéro
// silencieux : chaque assertion négative est doublée d'un TÉMOIN POSITIF.
check(
  'un stem accentué trouve bien un témoin positif',
  stemPattern('idéal').test('cette valeur est idéale'),
  true
);
check(
  'un mot accenté aussi',
  wordPattern('élevée').test('une volatilité élevée aujourd’hui'),
  true
);
// LE TÉMOIN EST UNE LISTE, PAS UN COMPTE SUR LE TOTAL — ET C'EST LA LEÇON.
//
// Ces deux assertions attendaient `6`, c'est-à-dire LES SIX fichiers du lot, et
// elles rendaient `3`. Le défaut n'était pas la lecture des accents : c'était
// un compteur GLOBAL là où la grandeur est PAR FICHIER. « Tous les fichiers
// portent un accent » n'est pas une propriété du lot — les deux hooks ne
// contiennent aucun `é` hors commentaire, et `code()` dépouille justement les
// commentaires, donc l'attente mesurait du vide. Même classe que le compteur
// d'outils MCP du back, qui a rougi sur le travail d'un autre chantier.
//
// La forme juste énumère les fichiers où le témoin EXISTE. Elle garde la
// propriété qu'on veut vraiment : si un `é` cessait de se lire, la liste
// tomberait à vide et l'assertion échouerait — alors qu'un `grep -c … || echo
// 0` aurait rendu zéro en silence.
const WITH_ACCENT = SOURCES.filter(([, body]) => /volatilité/.test(body)).map(([n]) => n);
const WITH_APOSTROPHE = SOURCES.filter(([, body]) => /’/.test(body)).map(([n]) => n);

check('les accents de NOS fichiers se lisent — témoin positif, nommé', WITH_ACCENT, [
  'utils/impliedVolatility.js',
  'utils/volatilityCones.js',
  'components/risk/VolatilityConesCard.jsx',
]);
check('et l’apostrophe TYPOGRAPHIQUE s’y lit aussi', WITH_APOSTROPHE, [
  'utils/impliedVolatility.js',
  'components/risk/ImpliedVolatilityCard.jsx',
  'components/risk/VolatilityConesCard.jsx',
]);
// Et le zéro est explicitement refusé : une liste vide passerait l'égalité
// ci-dessus le jour où on la régénérerait sans réfléchir.
check(
  'et aucune des deux listes n’est vide — un témoin absent n’est pas un témoin',
  [WITH_ACCENT.length > 0, WITH_APOSTROPHE.length > 0],
  [true, true]
);
// Les deux fichiers SANS témoin sont nommés, pour que leur absence soit un
// fait mesuré et pas un oubli : deux hooks de huit lignes utiles, dont tout le
// français vit dans un bloc de commentaire que `code()` retire.
check(
  'les deux hooks n’en portent aucun, et c’est mesuré',
  SOURCES.filter(([, body]) => !/volatilité/.test(body) && !/’/.test(body)).map(([n]) => n),
  ['hooks/useTickerImpliedVolatility.js', 'hooks/useTickerVolatilityCones.js']
);
check(
  'les libellés servis utilisent l’apostrophe typographique, pas la droite',
  [/’/.test(noListedLabel), /'/.test(noListedLabel)],
  [true, false]
);

// --- 10.3 LE BACK, LUI, CITE UN MOT — ET L'EXCEPTION EST ÉPINGLÉE ----------
//
// `refused.put_call_ratio` contient « verdict », dans sa propre négation, sur
// les six payloads. On épingle l'emplacement et le compte plutôt que de retirer
// le mot de la liste : affaiblir la liste pour une exception la rendrait muette
// sur la suivante.
const PAYLOAD_BLOB = JSON.stringify(IV);
const payloadHits = [
  ...STEMS.filter((w) => stemPattern(w).test(PAYLOAD_BLOB)),
  ...WORDS.filter((w) => wordPattern(w).test(PAYLOAD_BLOB)),
];
check('le payload de la chaîne d’options porte UN mot de la liste, et un seul', payloadHits, ['verdict']);
check(
  'et il est dans `refused.put_call_ratio`, dans sa propre négation',
  ALL_IV.filter(([, v]) =>
    stemPattern('verdict').test(v.refused.find((r) => r.key === 'put_call_ratio').text)
  ).length,
  6
);
check(
  'aucun autre champ refusé ne le porte',
  ALL_IV.flatMap(([, v]) => v.refused.filter((r) => r.key !== 'put_call_ratio'))
    .filter((r) => stemPattern('verdict').test(r.text)).length,
  0
);
check(
  'le payload des cônes, lui, n’en porte AUCUN',
  [
    ...STEMS.filter((w) => stemPattern(w).test(JSON.stringify(CONES))),
    ...WORDS.filter((w) => wordPattern(w).test(JSON.stringify(CONES))),
  ],
  []
);

// --- 10.4 NI TEINTE, NI FLÈCHE, NI COULEUR LITTÉRALE -----------------------

check('aucune teinte positive dans les deux écrans', /semantic-positive/.test(JSX), false);
check('aucune teinte négative non plus', /semantic-negative/.test(JSX), false);
check('ni la teinte d’avertissement', /semantic-warning/.test(JSX), false);
check('aucun hex en dur', /#[0-9A-Fa-f]{3,8}\b/.test(JSX), false);
check(
  'ni rgb/rgba/hsl, ni aucun nom de couleur CSS',
  /\brgba?\(|\bhsla?\(|:\s*['"](?:red|green|blue|orange|grey|gray|white|black)['"]/i.test(JSX),
  false
);
check(
  'aucune flèche de tendance, ni en icône ni en caractère',
  /TrendBadge|TrendingUp|TrendingDown|ArrowUp|ArrowDown|▲|▼|↑|↓/.test(JSX),
  false
);
check(
  'et aucun tri ni classement du contenu',
  /\.sort\(/.test(LOGIC + JSX),
  false
);
check(
  'aucune clé de vue ne porte un vocabulaire de jugement',
  [
    ...Object.keys(aapl.rows[0]),
    ...Object.keys(aapl.rows[0].current),
    ...Object.keys(AAPL),
    ...Object.keys(AAPL.termStructure),
  ].filter((k) => /verdict|severity|alert|rating|danger|warning|score|rank/i.test(k)),
  []
);
check(
  'et le back n’en sert aucune',
  [
    ...Object.keys(CONES.cones_all_windows_served_aapl.data),
    ...Object.keys(CONES.cones_all_windows_served_aapl.data.cones[0]),
    ...Object.keys(IV.iv_served_aapl.data),
  ].filter((k) => /verdict|severity|alert|rating|danger|warning/i.test(k)),
  []
);

// =============================================================================
// 11. AUCUN CHIFFRE EN DUR, ET AUCUN REPLI INVENTÉ
// =============================================================================

console.log('\n11. Tout vient du payload à l’exécution');

check('aucun `catch` silencieux', /catch\s*\(\s*\)\s*\{\s*\}/.test(LOGIC + JSX), false);
check(
  'aucune donnée de repli inventée',
  /mock|fakeData|placeholder|DEFAULT_VOL|DEFAULT_IV/i.test(LOGIC + JSX),
  false
);
check('aucun `|| 0` ni `?? 0` sur une valeur servie', /\|\|\s*0\b|\?\?\s*0\b/.test(LOGIC + JSX), false);
check('et aucun `||` pour un défaut de valeur', /\?\?\s*(?:null|\[\]|''|0)/.test(LOGIC) && !/\|\|\s*(?:null|\[\])/.test(LOGIC), true);
check('aucun `toFixed`', /toFixed\(/.test(LOGIC + JSX), false);
check(
  'les huit longueurs de fenêtre ne sont écrites nulle part dans le front',
  /\b(?:10,\s*20,\s*30|252\b)/.test(LOGIC + JSX.replace(/min-w-\[\d+px\]/g, '')),
  false
);
check(
  'elles sont lues dans le payload',
  aapl.params.windows,
  [10, 20, 30, 60, 90, 120, 180, 252]
);
check(
  'le seuil de fenêtres disjointes est lu, pas écrit',
  [aapl.params.minIndependentWindows, /minIndependentWindows\s*[:=]\s*\d/.test(LOGIC)],
  [5, false]
);
check(
  'la bande de moneyness est lue, pas écrite',
  [AAPL.params.moneynessBand, /0\.8|1\.2/.test(LOGIC + JSX)],
  [[0.8, 1.2], false]
);
check(
  'le facteur d’annualisation est lu, pas écrit',
  [aapl.params.annualizationFactor, /\b252\s*[);,]/.test(LOGIC)],
  [252, false]
);

// Les seules constantes numériques du lot sont les DEUX BORNES du percentile,
// et elles ne décrivent pas une donnée : elles servent à la VÉRIFIER.
check('les deux bornes du percentile sont exportées, donc lisibles', [PERCENTILE_FLOOR, PERCENTILE_CEILING], [0, 100]);
check(
  'et elles sont utilisées pour vérifier, jamais pour contraindre',
  /percentile\s*>=\s*PERCENTILE_FLOOR\s*&&\s*percentile\s*<=\s*PERCENTILE_CEILING/.test(
    code('utils/volatilityCones.js')
  ),
  true
);

// =============================================================================
// 12. LA DEVISE, LA NON-COMPARABILITÉ, ET CE QUE LE CÔNE N'EST PAS
// =============================================================================

console.log('\n12. La devise de cotation, et les deux chiffres qu’on ne rapproche pas');

check('aucune conversion de change sur les quatre séries', [
  aapl.params.fxConverted,
  ttan.params.fxConverted,
  riol.params.fxConverted,
  aixa.params.fxConverted,
], [false, false, false, false]);
check(
  'et la devise est celle de COTATION, servie telle quelle',
  [aapl.currency, riol.currency, aixa.currency, aapl.params.measuredIn],
  ['USD', 'GBp', 'EUR', 'quotation_currency']
);
const notice = currencyNotice(riol);
check('la phrase nomme la devise servie', /\(GBp\)/.test(notice), true);
check(
  'et dit que ce chiffre ne se rapproche pas de la volatilité en euros du portefeuille',
  /ne se rapproche donc pas de la volatilité en euros du portefeuille/.test(notice.replace(/\s+/g, ' ')),
  true
);
check('un payload qui convertirait ne produirait pas cette phrase', currencyNotice({ state: 'served', params: { fxConverted: true } }), null);

check('`is_forecast` vaut faux sur les quatre', [
  aapl.params.isForecast,
  ttan.params.isForecast,
  riol.params.isForecast,
  aixa.params.isForecast,
], [false, false, false, false]);
const forecast = forecastNotice(aapl);
check(
  'et la phrase dit que rien n’est projeté',
  /Aucune projection/.test(forecast),
  true
);
check(
  'elle dit aussi que la carte voisine, elle, porte sur la séance suivante',
  /porte sur la séance suivante/.test(forecast),
  true
);
check(
  'et qu’elles ne se remplacent pas',
  /ne se remplacent pas/.test(forecast),
  true
);

// La définition du percentile est SERVIE, et le seuil est annoncé comme un
// plancher avec son compte réel à côté.
check(
  'la définition du percentile vient du payload',
  aapl.params.percentileDefinition.startsWith('part des fenêtres glissantes de l’historique'.replace(/’/g, '’')) ||
    aapl.params.percentileDefinition.startsWith("part des fenêtres glissantes de l'historique"),
  true
);
check(
  'et elle dit que la fenêtre courante est INCLUSE',
  /courante INCLUSE/.test(aapl.params.percentileDefinition),
  true
);
check(
  'la ligne affichée reprend la définition servie et nomme le plancher',
  percentileDefinitionLine(aapl).includes(aapl.params.percentileDefinition) &&
    /5 fenêtres disjointes au minimum/.test(percentileDefinitionLine(aapl)),
  true
);
check('une définition absente ne produit aucune ligne', percentileDefinitionLine({ params: {} }), null);

// L'estimateur et l'intervalle sont NOMMÉS, parce qu'il en existe d'autres.
check(
  'la ligne de méthode nomme l’estimateur, l’intervalle et l’historique',
  methodLine(aapl),
  'estimateur close_to_close · rendements simple · intervalle 1d · annualisation sur 252 séances · quantiles par linear_interpolation · historique max'
);
check(
  'et la mesure qui justifie le quotidien seul est servie dans le payload',
  /61 seaux hebdomadaires sur 1 998/.test(aapl.params.intervalReason),
  true
);
check(
  'elle n’est pas recopiée dans le front',
  /61 seaux|1 998/.test(LOGIC + JSX),
  false
);

// Ce que l'historique contient.
check(
  'la ligne de couverture porte les séances, les deux dates et les deux comptes de fenêtres',
  coverageLine(aapl),
  '11 549 séances du 1980-12-12 au 2026-10-09, 11 548 rendements exploités · 8 des 8 fenêtres atteignent leur seuil'
);
check(
  'et sur TTAN elle annonce cinq sur huit',
  /5 des 8 fenêtres atteignent leur seuil/.test(coverageLine(ttan)),
  true
);
check('une couverture absente ne produit aucune ligne', coverageLine({ coverage: {} }), null);

// =============================================================================
// 13. LES TROIS SORTIES DES CÔNES, ET LE 404 QU'ON NE TRANCHE PAS
// =============================================================================

console.log('\n13. Les deux 404 des cônes, et celui qu’on refuse de trancher');

const outOfCoverage = volatilityConesView({
  unavailable: true,
  detail: CONES.cones_out_of_coverage_404_body.detail,
});
check('le 404 `out_of_coverage` rend son état', outOfCoverage.state, 'unavailable');
check(
  'et le detail du back porte les DEUX comptes de la fenêtre la plus courte',
  /la plus courte en exige 41 observations glissantes et n’en a que 30/.test(
    outOfCoverage.detail.replace(/'/g, '’')
  ),
  true
);
check('le corps porte bien le marqueur', CONES.cones_out_of_coverage_404_body.error, 'out_of_coverage');

const notFound = volatilityConesView({
  notFound: true,
  detail: CONES.cones_not_found_404_body.detail,
});
check('le 404 NU rend un état DIFFÉRENT', notFound.state, 'not_found');
check('et il ne porte aucune raison nommée', CONES.cones_not_found_404_body.error ?? null, null);
// LE CORPS RÉELLEMENT SERVI, RE-MESURÉ APRÈS LA FUSION DE LA PR BACK #157.
//
// La fixture figeait `{"detail":"Not Found"}` — le 404 du ROUTEUR FastAPI sur
// un chemin pas encore déployé, capturé le 2026-10-10 avant la fusion. Ce
// n'était pas le contrat de la route : c'était son absence. Re-mesuré le même
// jour sur `main` back = `841d641`, la route sert et son unique 404 nu est
// `TickerNotFoundError` → le MÊME corps plat que `/implied-volatility`.
// Les deux fixtures portent donc désormais le même corps, et c'est le fait.
check('le detail réellement servi nomme le symbole', notFound.detail, 'Ticker ZZZZNOPE introuvable');
check(
  'et c’est le MÊME corps que le 404 de la chaîne d’options',
  CONES.cones_not_found_404_body.detail,
  IV.iv_symbol_unknown_404_body.detail
);
// L'ÉCRAN NE DÉCRIT PLUS L'ÉTAT D'UN DÉPLOIEMENT. Il disait « soit le symbole
// lui est inconnu, soit la version déployée ne sert pas encore cette route » :
// la seconde moitié est morte avec la fusion, et une phrase en dur qui vieillit
// est le défaut que ce dépôt a déjà payé trois fois (front #64, #65, la phrase
// ROIC − WACC de `/quality`). Ce contrôle interdit son retour et exige la forme
// mesurable : le marqueur absent, et le `detail` servi rendu tel quel.
check(
  'aucune affirmation sur l’état du déploiement ne subsiste à l’écran',
  /ne sert pas encore cette route|pas encore déployée|version déployée/.test(
    code('components/risk/VolatilityConesCard.jsx')
  ),
  false
);
check(
  'l’écran dit ce qu’il MESURE : le marqueur d’historique insuffisant est absent',
  /ne porte pas le marqueur/.test(code('components/risk/VolatilityConesCard.jsx')),
  true
);
check(
  'et le `detail` servi est ce qui est rendu, jamais une cause reformulée',
  volatilityConesView({ notFound: true, detail: 'Ticker ZZZZNOPE introuvable' }).detail,
  'Ticker ZZZZNOPE introuvable'
);
check('un payload vide ne rend rien plutôt qu’un état inventé', [volatilityConesView(null), volatilityConesView({})], [null, null]);
check('et la vue de la chaîne non plus', [impliedVolatilityView(null), impliedVolatilityView({})], [null, null]);

// =============================================================================
// 14. LE CÂBLAGE : DEUX FAMILLES, DEUX HOOKS, DEUX CADENCES
// =============================================================================

console.log('\n14. Le câblage, et les deux cadences');

const API = readFileSync(join(HERE, '..', 'src', 'lib', 'api.js'), 'utf-8');
check("la famille de la chaîne d'options est déclarée", /IMPLIED_VOLATILITY: 'implied-volatility'/.test(API), true);
check('celle des cônes aussi', /VOLATILITY_CONES: 'volatility-cones'/.test(API), true);
check('et chacune a son lecteur dédié', [
  /export async function fetchTickerImpliedVolatility/.test(API),
  /export async function fetchTickerVolatilityCones/.test(API),
], [true, true]);
check(
  'le lecteur des cônes distingue les deux 404',
  /body\?\.error === 'out_of_coverage'/.test(API) && /notFound: true/.test(API),
  true
);
check(
  'celui de la chaîne ne connaît qu’un 404, et il le nomme `symbolUnknown`',
  /symbolUnknown: true/.test(API),
  true
);
check(
  'aucun des deux ne rattrape un 503 — une panne se retente',
  (API.match(/status === 503/g) ?? []).length,
  (readFileSync(join(HERE, '..', 'src', 'lib', 'api.js'), 'utf-8').match(/status === 503/g) ?? []).length
);

const HOOK_IV = readFileSync(join(HERE, '..', 'src', 'hooks', 'useTickerImpliedVolatility.js'), 'utf-8');
const HOOK_CONES = readFileSync(join(HERE, '..', 'src', 'hooks', 'useTickerVolatilityCones.js'), 'utf-8');
check('la chaîne d’options est rafraîchie plus vite que les cônes', [
  /staleTime: 5 \* 60 \* 1000/.test(HOOK_IV),
  /staleTime: 60 \* 60 \* 1000/.test(HOOK_CONES),
], [true, true]);
check('les deux clés de requête sont distinctes', [
  /'implied-volatility'\]/.test(HOOK_IV),
  /'volatility-cones'\]/.test(HOOK_CONES),
], [true, true]);
check('et les deux sont désactivés sans symbole', [
  /enabled: !!symbol/.test(HOOK_IV),
  /enabled: !!symbol/.test(HOOK_CONES),
], [true, true]);

const TAB = readFileSync(join(HERE, '..', 'src', 'pages', 'ticker-tabs', 'RiskTab.jsx'), 'utf-8');
check('les deux cartes sont montées sur l’onglet Risque', [
  /<VolatilityConesCard symbol=\{upperSymbol\} \/>/.test(TAB),
  /<ImpliedVolatilityCard symbol=\{upperSymbol\} \/>/.test(TAB),
], [true, true]);
check(
  'le cône est AVANT la chaîne d’options : deux mesures du passé, puis un prix',
  TAB.indexOf('<VolatilityConesCard') < TAB.indexOf('<ImpliedVolatilityCard'),
  true
);
check(
  'et les deux sont hors de la branche « contenu », donc servies dans les quatre états',
  TAB.indexOf('<VolatilityConesCard') > TAB.indexOf('{!content &&'),
  true
);
check('la carte GARCH est toujours là, avec son propre hook', /<VolatilityCard symbol=\{upperSymbol\} \/>/.test(TAB), true);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
