/**
 * Vérification du chantier TTM — l'agrégat glissant et LA PREUVE DE SA FENÊTRE.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les composants ne
 * sont qu'un rendu au-dessus de `src/utils/tickerTtm.js`. Même découpage que
 * `check-non-us.mjs` et `check-benchmark.mjs`.
 *
 * ## POURQUOI CE CONTRÔLE EXISTE
 *
 * `/fundamentals/ttm` sert, à côté de chaque chiffre, le STATUT DE LA FENÊTRE
 * de douze mois sur laquelle ce chiffre porte. Mesuré par le back le
 * 2026-10-04 (`docs/phase0/ttm-non-us.md`, 43 cotations x 4 postes) : la
 * fenêtre n'est démontrable que sur **103 cellules sur 172**. `RIO.L` — la
 * cotation qui justifiait le chantier — sert 13 concepts avec une valeur et
 * **zéro** fenêtre démontrée sur 19, quand `AAPL` en sert 17 avec **16**
 * démontrées.
 *
 * Un écran qui afficherait « CA (TTM) : 61 793 M USD » pour RIO.L sans montrer
 * que cette fenêtre est invérifiable servirait un chiffre sans sa mesure. Ce
 * contrôle verrouille qu'il ne le fait pas.
 *
 * ## ENTRÉES — PAYLOADS CONSTRUITS PAR LA BRANCHE BACK, VERBATIM
 *
 *   ttm_2026_10_04.json — neuf cotations, chacune sous la forme que la route
 *   rend réellement. Les sept premières sont l'enveloppe `{source, data,
 *   symbol, family}` servie en 200 ; les deux dernières sont le 404 nu que
 *   `app/main.py` rend quand aucune valeur n'est servie.
 *
 *   Elles ne sont PAS écrites à la main : `app.services.yf_ttm.build_ttm` a été
 *   exécuté sur les neuf fixtures RÉELLES que `scripts/extract_ttm_fixtures.py`
 *   a figées dans la branche back `feat/ttm-non-us` (PR #152), et sa sortie
 *   recopiée telle quelle, flottants compris.
 *
 *     AAPL      LE TÉMOIN FORT — 17 concepts avec valeur, 16 fenêtres
 *               DÉMONTRÉES. C'est l'écran contre lequel RIO.L se lit.
 *     RIO.L     LE CAS QUI JUSTIFIAIT LA CASE, ET LE PLUS FAIBLE DU PANEL —
 *               émetteur semestriel, Yahoo ne sert aucun cadre trimestriel :
 *               13 valeurs, **0 fenêtre démontrée sur 19**. Publie en USD,
 *               cote en GBp, relation `fx_needed`, paire `GBp/USD`.
 *     TSCO.L    LE PIÈGE À CENT — publie en GBP, cote en GBp, relation
 *               `minor_unit`, facteur 100. Un facteur de SOUS-UNITÉ n'est pas
 *               un taux de change, et 16 de ses 17 valeurs sont en plus
 *               `equals_last_annual` (exercice clos au 2026-02-28 = arrêté TTM).
 *     ASML.AS   LE SEUL QUI ACCUSE LA SOURCE — `interim_aggregate_diverges_
 *               from_ttm`, et la seule cotation du panel à porter
 *               `concept_absent_from_interim_statement`. Six statuts chez un
 *               même émetteur sur un même arrêté : la preuve qu'un statut
 *               global aurait menti dans les deux sens.
 *     AIXA.DE   LE TROU DANS LA GRILLE — `interim_period_missing_from_window`
 *               sur 15 concepts, et le SEUL `interim_cadence_unreadable` du
 *               panel.
 *     EOG       LES INTÉRIMS EN RETARD — `interims_older_than_ttm_cutoff` sur
 *               14 concepts : la colonne TTM est plus fraîche que les états qui
 *               permettraient de la recomposer.
 *     IBE.MC    LE REFUS PARTIEL — le compte de résultat répond, le cadre de
 *               flux est VIDE : 9 concepts à `null` sous la raison
 *               `ttm_cashflow_frame_empty`, jamais un `0.0` qui aurait été
 *               parfaitement plausible pour Iberdrola.
 *     SPY       UN ETF — les deux cadres TTM sont vides, aucune valeur servie,
 *               donc 404 nu. Mesuré : un ETF et un symbole inexistant sont
 *               INDISCERNABLES sur ces attributs.
 *     VOXR.DE   UNE LIGNE DU PORTEFEUILLE que la source ne connaît plus : 404
 *               nu lui aussi, et `.info` ne porte aucune devise.
 *
 * Les neuf cotations exercent **les NEUF statuts de fenêtre**, ce qui est ce
 * qui permet d'éprouver la table de libellés en entier et pas seulement sur le
 * chemin heureux.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  WINDOW_VERIFIED,
  conceptRows,
  coverageView,
  currencyView,
  extractTtm,
  isProvenWindow,
  periodEndLine,
  reasonView,
  windowView,
} from '../src/utils/tickerTtm.js';
import {
  AGGREGATION_LABELS,
  CURRENCY_RELATION_LABELS,
  UNAVAILABLE_REASON_LABELS,
  WINDOW_STATUS_LABELS,
} from '../src/components/fundamentals/ttmLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (...parts) => readFileSync(join(HERE, '..', ...parts), 'utf-8');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  // `fr-FR` groupe les milliers par une espace fine insécable (U+202F) : les
  // attendus s'écrivent avec une espace simple, la comparaison les confond.
  const norm = (v) => JSON.stringify(v)?.replace(/[  ]/g, ' ');
  const ok = norm(actual) === norm(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok
        ? ''
        : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const FIX = JSON.parse(read('scripts', 'fixtures', 'ttm_2026_10_04.json'));

// Les trois fichiers du chantier, lus SANS leurs commentaires. Les en-têtes
// doivent pouvoir NOMMER ce qu'ils interdisent pendant que les chaînes
// littérales — ce qui atteint réellement l'écran — restent couvertes par les
// greps. Même grammaire que `check-benchmark.mjs`.
const FILES = [
  'src/utils/tickerTtm.js',
  'src/components/fundamentals/ttmLabels.js',
  'src/components/fundamentals/TtmSection.jsx',
];
const stripComments = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');
const CODE = Object.fromEntries(FILES.map((f) => [f, stripComments(read(f))]));
const CODE_TTM = CODE['src/utils/tickerTtm.js'];

// Même traduction que `fetchTickerFundamentalsTtm` sur un 404 nu : une cotation
// dont la source ne sert AUCUNE valeur n'est pas un incident à peindre en
// rouge, et il n'y a rien à retenter.
const asFetched = (entry) =>
  entry.http_status === 404
    ? { absent: true, detail: entry.body.detail ?? null }
    : entry.body;

const T = {};
for (const [symbol, entry] of Object.entries(FIX)) {
  T[symbol] = extractTtm(asFetched(entry));
}

const SERVED = ['AAPL', 'RIO.L', 'TSCO.L', 'ASML.AS', 'AIXA.DE', 'EOG', 'IBE.MC'];
const REFUSED = ['SPY', 'VOXR.DE'];

// ---------------------------------------------------------------------------
// 0. LE PAYLOAD EST ENVELOPPÉ, ET ON LIT `data`
//
// Un lecteur qui regardait le niveau de tête a déjà rendu `shape_version: null`
// sur un payload valide. Le normalizer descend dans `data`, et ce contrôle le
// prouve sur un champ qui n'existe QUE là.

check(
  'le normalizer lit `data` et non le niveau de tête (shape_version servi)',
  SERVED.map((s) => T[s].shapeVersion),
  SERVED.map(() => 'v1')
);
check(
  'et il relaie la source qui a répondu, qui vit sur l’ENVELOPPE',
  SERVED.map((s) => T[s].source),
  SERVED.map(() => 'yfinance')
);
check(
  'les deux cotations sans aucune valeur sont ABSENTES, pas en erreur',
  REFUSED.map((s) => [T[s].absent === true, T[s].detail]),
  [
    [true, 'Ticker SPY introuvable'],
    [true, 'Ticker VOXR.DE introuvable'],
  ]
);

// ---------------------------------------------------------------------------
// 1. NEUF STATUTS, NEUF LIBELLÉS DISTINCTS — ET UN INCONNU NE TOMBE PAS DANS
//    LE LIBELLÉ DU CHEMIN HEUREUX
//
// C'est la règle qui justifie la case. Le défaut exact de front #65 était de
// tester `!== <chemin heureux>` : une valeur plus FINE que celle attendue
// sortait alors sous le libellé du succès (ou l'inverse). Ici on teste la
// VALEUR, par table.

const NINE_STATUSES = [
  'verified_against_interim_periods',
  'interim_aggregate_diverges_from_ttm',
  'no_interim_statement_available',
  'concept_absent_from_interim_statement',
  'interims_older_than_ttm_cutoff',
  'interim_period_missing_from_window',
  'interim_cadence_unreadable',
  'concept_not_verifiable_by_period_aggregation',
  'no_ttm_value_served',
];

check(
  'la table de libellés couvre EXACTEMENT les neuf statuts du back',
  Object.keys(WINDOW_STATUS_LABELS).sort(),
  [...NINE_STATUSES].sort()
);
// Les neuf sont réellement atteints par les fixtures : la table est éprouvée en
// entier, pas seulement sur le chemin heureux.
const statusesSeen = new Set();
for (const s of SERVED) {
  for (const row of conceptRows(T[s])) statusesSeen.add(row.window.status);
}
check(
  'les neuf statuts sont tous ATTEINTS par les fixtures réelles',
  [...statusesSeen].sort(),
  [...NINE_STATUSES].sort()
);
// Aucun libellé partagé : deux statuts qui se liraient pareil seraient deux
// mesures différentes rendues identiques.
const fullLabels = NINE_STATUSES.map((s) => WINDOW_STATUS_LABELS[s].label);
const chipLabels = NINE_STATUSES.map((s) => WINDOW_STATUS_LABELS[s].chip);
check('les neuf libellés longs sont DISTINCTS', new Set(fullLabels).size, 9);
check('les neuf libellés courts sont DISTINCTS', new Set(chipLabels).size, 9);
check(
  'et aucun libellé long ne vaut un libellé court d’un autre statut',
  new Set([...fullLabels, ...chipLabels]).size,
  18
);
// UN SEUL des neuf statuts est « démontrée ». La table le porte comme une
// DONNÉE (`proven: true`), elle ne le déduit pas d'une inégalité.
check(
  'un seul statut sur neuf porte `proven: true`',
  NINE_STATUSES.filter((s) => WINDOW_STATUS_LABELS[s].proven === true),
  [WINDOW_VERIFIED]
);
check(
  'et `isProvenWindow` teste la VALEUR : un statut inconnu n’est pas démontré',
  [
    isProvenWindow(WINDOW_VERIFIED),
    isProvenWindow('interim_aggregate_diverges_from_ttm'),
    isProvenWindow('un_dixieme_statut_que_le_back_ajouterait'),
    isProvenWindow(null),
    isProvenWindow(undefined),
  ],
  [true, false, false, false, false]
);
// Un statut inconnu de la table ne rend AUCUN libellé — il n'emprunte pas celui
// du chemin heureux, et il n'affiche pas la clé machine.
const unknown = windowView({
  status: 'un_dixieme_statut_que_le_back_ajouterait',
  aggregation: 'sum',
  months_covered: null,
  periods_used: [],
  periods_missing: [],
  cadence_months: null,
  periods_expected: null,
  interim_aggregate: null,
  relative_gap: null,
  latest_interim_end: null,
});
check(
  'un statut INCONNU ne rend ni libellé, ni clé machine, ni « démontrée »',
  [unknown.statusLabel, unknown.statusChip, unknown.proven, unknown.durationLine],
  [null, null, false, 'Durée de la fenêtre non démontrée']
);

// ---------------------------------------------------------------------------
// 2. RIO.L CONTRE AAPL — LE TEST DE L'ÉCRAN
//
// Deux écrans qui se ressembleraient seraient un mensonge. Les compteurs sont
// SERVIS par le back, jamais recomptés ici.

const covAapl = coverageView(T['AAPL']);
const covRio = coverageView(T['RIO.L']);

check(
  'AAPL — 19 demandés, 17 avec valeur, 16 fenêtres démontrées, 1 invérifiable',
  [covAapl.requested, covAapl.withValue, covAapl.verified, covAapl.unverifiable],
  [19, 17, 16, 1]
);
check(
  'RIO.L — 19 demandés, 13 avec valeur, ZÉRO démontrée, 13 invérifiables',
  [covRio.requested, covRio.withValue, covRio.verified, covRio.unverifiable],
  [19, 13, 0, 13]
);
// Le troisième segment : les concepts que la source ne sert pas du tout. Il se
// DÉDUIT des deux compteurs servis, et il complète la barre à 19.
check(
  'le troisième segment (aucune valeur) complète la barre à 19',
  [covAapl.noValue, covRio.noValue],
  [2, 6]
);
check(
  'les trois segments somment aux 19 concepts demandés, sur les sept cotations',
  SERVED.map((s) => {
    const c = coverageView(T[s]);
    return c.verified + c.unverifiable + c.noValue === c.requested;
  }),
  SERVED.map(() => true)
);
// LA BARRE. Celle de RIO.L n'a AUCUN pixel plein : c'est la forme vérifiable de
// « un lecteur voit la différence sans effort ».
check(
  'la part DÉMONTRÉE de la barre : 84,2 % sur AAPL, 0 % sur RIO.L',
  [covAapl.verifiedShare, covRio.verifiedShare],
  [16 / 19, 0]
);
check(
  'et la part HACHURÉE (valeur servie, fenêtre non démontrée) s’inverse',
  [covAapl.unverifiableShare, covRio.unverifiableShare],
  [1 / 19, 13 / 19]
);
check(
  'RIO.L n’a AUCUN segment démontré — la barre est entièrement hachurée ou vide',
  covRio.verifiedShare === 0 && covRio.unverifiableShare > 0,
  true
);
// La phrase de tête est CONSTRUITE depuis les compteurs servis : elle ne peut
// pas se contredire toute seule, et elle ne porte aucun nombre en dur.
check(
  'la phrase de tête d’AAPL nomme 16 sur 19',
  covAapl.headline,
  'Fenêtre de douze mois démontrée sur 16 des 19 concepts demandés'
);
check(
  'celle de RIO.L nomme 0 sur 19, et ne ressemble pas à la précédente',
  covRio.headline,
  'Fenêtre de douze mois démontrée sur 0 des 19 concepts demandés'
);
check(
  'la seconde ligne distingue les trois états, sur les deux cotations',
  [covAapl.detailLine, covRio.detailLine],
  [
    '17 concepts portent une valeur, dont 1 sans fenêtre démontrée. 2 ne sont pas servis.',
    '13 concepts portent une valeur, dont 13 sans fenêtre démontrée. 6 ne sont pas servis.',
  ]
);
// La note du back porte une apostrophe ASCII et non typographique : elle est
// comparée par une constante plutôt que recopiée, pour que la différence de
// caractère ne passe pas pour une différence de sens.
const NO_WINDOW_NOTE = "Aucune fenêtre n'est vérifiable sur cette cotation";
// La note du back qui dit que RIO.L n'a AUCUNE fenêtre vérifiable est servie :
// elle est rendue VERBATIM, pas réécrite. Deux descriptions d'un même fait
// finiraient par diverger.
check(
  'la note du back sur l’absence totale de fenêtre est servie sur RIO.L',
  covRio.notes.some((n) => n.startsWith(NO_WINDOW_NOTE)),
  true
);
check(
  'et elle est ABSENTE sur AAPL, qui en a seize',
  covAapl.notes.some((n) => n.startsWith(NO_WINDOW_NOTE)),
  false
);

// ---------------------------------------------------------------------------
// 3. `months_covered: null` ⇒ ON N'ÉCRIT PAS « 12 MOIS »
//
// Mesuré par le back : 69 cellules sur 172 ne démontrent aucune durée. Écrire
// « 12 mois » là serait inventer la mesure.

const allRows = SERVED.flatMap((s) => conceptRows(T[s]).map((r) => ({ s, ...r })));
check(
  'sur les 111 cellules servies, 91 n’ont AUCUNE durée démontrée',
  [
    allRows.filter((r) => r.value !== null).length,
    allRows.filter((r) => r.value !== null && r.window.monthsCovered === null).length,
  ],
  [111, 91]
);
check(
  'aucune ligne sans `months_covered` n’écrit « 12 mois »',
  allRows
    .filter((r) => r.window.monthsCovered === null)
    .filter((r) => /12\s*mois/.test(r.window.durationLine)).length,
  0
);
check(
  'et la ligne rendue dans ce cas dit que la durée n’est pas démontrée',
  [...new Set(
    allRows
      .filter((r) => r.window.monthsCovered === null)
      .map((r) => r.window.durationLine)
  )],
  ['Durée de la fenêtre non démontrée']
);
check(
  'là où elle EST démontrée, la durée vient du champ servi, jamais d’une constante',
  [...new Set(
    allRows
      .filter((r) => r.window.monthsCovered !== null)
      .map((r) => `${r.window.monthsCovered}|${r.window.durationLine}`)
  )],
  ['12|Douze mois démontrés par les périodes publiées']
);
check(
  'RIO.L — ses quatre postes phares n’annoncent aucune durée',
  ['revenues', 'net_income', 'operating_cash_flow', 'capex'].map(
    (n) => conceptRows(T['RIO.L']).find((r) => r.key === n).window.monthsCovered
  ),
  [null, null, null, null]
);

// ---------------------------------------------------------------------------
// 4. LE CHIFFRE QUI JUSTIFIAIT LA CASE, ET CE QUE L'ÉCRAN EN DIT
//
// `RIO.L` sert 61 793 000 000 USD de chiffre d'affaires sous
// `no_interim_statement_available`. Le montant est servi ; la fenêtre est
// NOMMÉE invérifiable, à côté du chiffre et pas en note de bas de page.

const rioRevenue = conceptRows(T['RIO.L']).find((r) => r.key === 'revenues');
check(
  'RIO.L / chiffre d’affaires — la valeur servie, telle quelle',
  [rioRevenue.value, rioRevenue.unit, rioRevenue.valueDisplay],
  [61793000000, 'USD', '61,79 Md USD']
);
check(
  'et son statut de fenêtre est NOMMÉ, pas tu',
  [rioRevenue.window.status, rioRevenue.window.statusChip, rioRevenue.window.proven],
  [
    'no_interim_statement_available',
    'aucune période publiée',
    false,
  ]
);
check(
  'le libellé long dit POURQUOI la fenêtre est invérifiable',
  rioRevenue.window.statusLabel,
  'Aucune période intermédiaire publiée : la fenêtre de douze mois est invérifiable'
);
// Le même poste sur AAPL, pour que l'écart soit lisible dans le contrôle comme
// il l'est à l'écran.
const aaplRevenue = conceptRows(T['AAPL']).find((r) => r.key === 'revenues');
check(
  'AAPL / chiffre d’affaires — même poste, fenêtre DÉMONTRÉE',
  [
    aaplRevenue.window.status,
    aaplRevenue.window.statusChip,
    aaplRevenue.window.proven,
    aaplRevenue.window.durationLine,
  ],
  [
    'verified_against_interim_periods',
    'démontrée',
    true,
    'Douze mois démontrés par les périodes publiées',
  ]
);
check(
  'et il nomme les quatre arrêtés réellement sommés',
  aaplRevenue.window.periodsLine,
  '4 périodes sur 4 attendues, au rythme de 3 mois : 2026-06-30, 2026-03-31, 2025-12-31, 2025-09-30'
);
check(
  'là où la fenêtre n’a aucune période, aucune liste de périodes n’est fabriquée',
  rioRevenue.window.periodsLine,
  null
);

// ---------------------------------------------------------------------------
// 5. LES TROIS OPÉRATIONS D'AGRÉGATION SONT VISIBLES, ET UN `not_additive` NE
//    PEUT PAS SE LIRE COMME UN `sum`
//
// C'est là qu'un chiffre faux est né dans la branche back : sommer les quatre
// trimestres d'un nombre d'actions rendait 59 114 514 000 actions diluées au
// lieu de 14 778 629 000 sur AAPL — 75,00 % d'écart, servi sous le statut
// « l'agrégat diverge », donc en accusant la source d'une erreur qui était la
// sienne. L'écran ne doit jamais laisser croire qu'un `mean` ou un
// `not_additive` a été démontré comme un `sum`.

check(
  'la table d’agrégation couvre les TROIS opérations, et rien d’autre',
  Object.keys(AGGREGATION_LABELS).sort(),
  ['mean', 'not_additive', 'sum']
);
check(
  'les trois libellés sont DISTINCTS',
  new Set(Object.values(AGGREGATION_LABELS).map((a) => a.label)).size,
  3
);
check(
  'les trois opérations sont réellement servies : 90 sommes, 14 moyennes, 7 non agrégeables',
  ['sum', 'mean', 'not_additive'].map(
    (op) => allRows.filter((r) => r.value !== null && r.window.aggregation === op).length
  ),
  [90, 14, 7]
);
// CHAQUE ligne porte son opération : un consommateur n'a pas à deviner s'il lit
// une somme ou une moyenne.
check(
  'chaque ligne servie porte un libellé d’opération',
  allRows.filter((r) => r.value !== null && !r.window.aggregationLabel).length,
  0
);
const aaplShares = conceptRows(T['AAPL']).find((r) => r.key === 'shares_outstanding_diluted');
check(
  'AAPL / actions diluées — la valeur est celle de la source, pas une somme',
  aaplShares.value,
  14778629000
);
check(
  'et l’opération affichée est une MOYENNE, nommée comme telle',
  [aaplShares.window.aggregation, aaplShares.window.aggregationLabel],
  ['mean', 'moyenne des périodes']
);
check(
  'le libellé de la moyenne dit pourquoi ce n’est pas une somme',
  AGGREGATION_LABELS.mean.note,
  'Un nombre d’actions servi par la source est déjà une moyenne de période : le sommer sur quatre trimestres en rendrait quatre fois le montant.'
);
// LE BPA. Ni somme ni moyenne, donc fenêtre NON vérifiée — sur les sept
// cotations servies, sans exception.
check(
  'le BPA n’est jamais « démontré », sur aucune des sept cotations',
  SERVED.map((s) => {
    const row = conceptRows(T[s]).find((r) => r.key === 'eps_diluted');
    return [row.window.aggregation, row.window.status, row.window.proven];
  }),
  SERVED.map(() => [
    'not_additive',
    'concept_not_verifiable_by_period_aggregation',
    false,
  ])
);
check(
  'et son libellé d’opération ne vaut pas celui d’une somme',
  AGGREGATION_LABELS.not_additive.label !== AGGREGATION_LABELS.sum.label,
  true
);
check(
  'il dit explicitement qu’aucune agrégation ne le démontre',
  AGGREGATION_LABELS.not_additive.label,
  'ni somme ni moyenne'
);
// AUCUNE ligne `mean` ou `not_additive` ne doit porter le libellé d'une somme :
// la propriété se vérifie sur toutes les cellules, pas sur un échantillon.
check(
  'aucune ligne non sommée ne porte le libellé de la somme',
  allRows
    .filter((r) => r.value !== null && r.window.aggregation !== 'sum')
    .filter((r) => r.window.aggregationLabel === AGGREGATION_LABELS.sum.label).length,
  0
);
// Et la réciproque : un `not_additive` ne peut pas sortir avec une durée.
check(
  'aucune ligne `not_additive` ne porte de durée démontrée',
  allRows
    .filter((r) => r.window.aggregation === 'not_additive')
    .filter((r) => r.window.monthsCovered !== null).length,
  0
);

// ---------------------------------------------------------------------------
// 6. LE SEUL STATUT QUI ACCUSE LA SOURCE, ET IL EST RARE
//
// `ASML.AS` / résultat net : fenêtre complète, somme des quatre trimestres à
// 7,75 % du TTM servi. C'est le seul cas du panel où le dépôt contredit la
// source — et c'est un statut PAR CONCEPT, pas par payload.

const asmlRows = conceptRows(T['ASML.AS']);
const asmlNet = asmlRows.find((r) => r.key === 'net_income');
check(
  'ASML.AS / résultat net — fenêtre complète ET agrégat divergent',
  [asmlNet.window.status, asmlNet.window.proven, asmlNet.window.monthsCovered],
  ['interim_aggregate_diverges_from_ttm', false, null]
);
check(
  'l’écart est AFFICHÉ, et il est celui du champ servi',
  [
    Math.round(asmlNet.window.relativeGap * 10000) / 10000,
    asmlNet.window.divergenceLine,
  ],
  [0.0775, 'Somme des périodes : 10,64 Md EUR, soit 7,75 % d’écart avec ce chiffre']
);
check(
  'le même émetteur porte SIX statuts différents sur un même arrêté',
  new Set(asmlRows.map((r) => r.window.status)).size,
  6
);
check(
  'dont son chiffre d’affaires, lui, DÉMONTRÉ',
  asmlRows.find((r) => r.key === 'revenues').window.proven,
  true
);
// La divergence ne se peint pas en rouge : ce n'est pas un verdict, c'est une
// coordonnée. Elle n'est pas non plus tue.
check(
  'une fenêtre divergente n’est pas comptée comme démontrée dans la couverture',
  coverageView(T['ASML.AS']).verified,
  2
);

// ---------------------------------------------------------------------------
// 7. `equals_last_annual: true` ⇒ L'ÉCRAN DIT QUE L'ANNUEL SERT LE MÊME CHIFFRE
//
// Sinon le lecteur croit tenir une donnée plus fraîche que celle qu'il a déjà
// sous les yeux dans le même onglet. Mesuré par le back : 27 cellules sur 172,
// 9 cotations sur 43.

check(
  'sur les neuf fixtures, 23 cellules servies égalent le dernier exercice',
  allRows.filter((r) => r.equalsLastAnnual === true).length,
  23
);
check(
  'TSCO.L — exercice clos au 2026-02-28, arrêté TTM identique : 17 cellules',
  conceptRows(T['TSCO.L']).filter((r) => r.equalsLastAnnual === true).length,
  17
);
check(
  'et chacune porte la phrase qui le dit',
  [...new Set(
    conceptRows(T['TSCO.L'])
      .filter((r) => r.equalsLastAnnual === true)
      .map((r) => r.annualLine)
  )],
  // F171-5 (Z2-7) : la date s'écrit en français, plus en ISO brut.
  ['Identique au dernier exercice clos (28 février 2026) : le TTM n’apporte rien de plus']
);
check(
  'une cellule qui DIFFÈRE de l’annuel le dit autrement, avec l’arrêté annuel',
  conceptRows(T['AAPL']).find((r) => r.key === 'revenues').annualLine,
  'Dernier exercice clos : 30 septembre 2025'
);
check(
  '`equals_last_annual: null` ne rend aucune phrase — rien n’est supposé',
  [...new Set(
    allRows.filter((r) => r.equalsLastAnnual === null).map((r) => r.annualLine)
  )],
  [null]
);
// Le tri-état est lu avec `??`, jamais avec `Boolean(...)` : `null` veut dire
// que le back n'a pas pu comparer, ce qui n'est pas « différent ».
check(
  'le tri-état est préservé : true, false et null coexistent dans les fixtures',
  [
    allRows.some((r) => r.equalsLastAnnual === true),
    allRows.some((r) => r.equalsLastAnnual === false),
    allRows.some((r) => r.equalsLastAnnual === null),
  ],
  [true, true, true]
);

// ---------------------------------------------------------------------------
// 8. AUCUNE CONVERSION DE DEVISE, ET LES DEUX DEVISES SONT LÀ OÙ ELLES SONT
//
// `minor_unit` signifie un facteur 100, et un facteur de SOUS-UNITÉ N'EST PAS
// UN TAUX DE CHANGE — la faute mesurée à +50,8 % de rendement total au lieu de
// +112,2 % sur RIO.L. `fx_needed` veut dire qu'il MANQUE un taux.

check(
  'la table des relations couvre les QUATRE valeurs du back',
  Object.keys(CURRENCY_RELATION_LABELS).sort(),
  ['fx_needed', 'minor_unit', 'same', 'unknown']
);
const curRio = currencyView(T['RIO.L']);
check(
  'RIO.L — publie en USD, cote en GBp, et les deux sont affichées séparément',
  [curRio.reportingCurrency, curRio.quoteCurrency, curRio.relation],
  ['USD', 'GBp', 'fx_needed']
);
check(
  'et la relation dit qu’il MANQUE un taux, en le nommant, sans l’appliquer',
  curRio.relationLine,
  'Il manque le taux GBp/USD pour rapprocher les deux : aucune conversion n’est faite ici.'
);
check(
  '`fx_needed` ne porte AUCUN facteur — il n’y a rien à multiplier',
  [curRio.factor, curRio.factorLine],
  [null, null]
);
const curTsco = currencyView(T['TSCO.L']);
check(
  'TSCO.L — publie en GBP, cote en GBp : une SOUS-UNITÉ, pas un change',
  [curTsco.reportingCurrency, curTsco.quoteCurrency, curTsco.relation, curTsco.factor],
  ['GBP', 'GBp', 'minor_unit', 100]
);
check(
  'et le facteur 100 est nommé comme une unité, jamais comme un taux',
  curTsco.relationLine,
  'Même devise, autre unité : la cotation est en sous-unité, facteur 100. Ce n’est pas un taux de change, et rien n’est converti.'
);
check(
  'la relation `same` n’affiche rien : une identité n’enseigne rien',
  [currencyView(T['AAPL']).relationLine, currencyView(T['AIXA.DE']).relationLine],
  [null, null]
);
check(
  'mais la devise de PUBLICATION reste affichée, puisque c’est l’unité des montants',
  [currencyView(T['AAPL']).reportingCurrency, currencyView(T['AIXA.DE']).reportingCurrency],
  ['USD', 'EUR']
);
// VOXR.DE ne porte aucune devise : `unknown`, et rien n'est inventé.
check(
  'une cotation sans devise servie ne reçoit pas un dollar par défaut',
  [
    FIX['VOXR.DE'].built.reporting_currency,
    FIX['VOXR.DE'].built.currency_basis.relation,
  ],
  [null, 'unknown']
);
// L'UNITÉ D'UN MONTANT EST CELLE QUE LE BACK SERT, PAR CONCEPT. Trois unités
// cohabitent dans un même payload, et la troisième est un quotient.
check(
  'trois unités dans un même payload, chacune relayée telle quelle',
  ['revenues', 'shares_outstanding_diluted', 'eps_diluted'].map(
    (n) => conceptRows(T['TSCO.L']).find((r) => r.key === n).unit
  ),
  ['GBP', 'shares', 'GBP/shares']
);
check(
  'un nombre d’actions ne porte aucune devise, et n’est pas abrégé en devise',
  conceptRows(T['TSCO.L']).find((r) => r.key === 'shares_outstanding_diluted')
    .valueDisplay,
  '6,61 Md'
);
check(
  'un BPA garde ses décimales et son unité par action',
  conceptRows(T['TSCO.L']).find((r) => r.key === 'eps_diluted').valueDisplay,
  '0,2710 GBP/shares'
);

// ---------------------------------------------------------------------------
// 9. JAMAIS `0` POUR UN `null`, JAMAIS DE TIRET NU
//
// Le défaut qui est juste à côté : trois lignes de `ValuationTab.jsx` affichent
// un tiret nu sans aucune raison, parce que `MetricRow` ne porte pas de prop
// `reason`. Ce contrôle verrouille qu'on ne le refait pas ici.

check(
  'les trois raisons d’indisponibilité du back sont toutes nommées',
  Object.keys(UNAVAILABLE_REASON_LABELS).sort(),
  ['concept_absent_from_ttm_frame', 'ttm_cashflow_frame_empty', 'ttm_income_frame_empty']
);
check(
  'les trois libellés sont DISTINCTS',
  new Set(Object.values(UNAVAILABLE_REASON_LABELS)).size,
  3
);
check(
  'TOUTE cellule sans valeur porte une raison traduite — aucun tiret nu',
  allRows.filter((r) => r.value === null && !r.reasonLabel).length,
  0
);
check(
  'et aucune cellule sans valeur n’affiche un zéro',
  [...new Set(allRows.filter((r) => r.value === null).map((r) => r.valueDisplay))],
  [null]
);
// IBE.MC : le refus PARTIEL. Le compte de résultat répond, le cadre de flux est
// vide — et `0.0` aurait été parfaitement plausible pour Iberdrola.
const ibeRows = conceptRows(T['IBE.MC']);
check(
  'IBE.MC — 7 concepts refusés sous `ttm_cashflow_frame_empty`',
  ibeRows.filter((r) => r.reason === 'ttm_cashflow_frame_empty').length,
  7
);
// LES DEUX RAISONS COEXISTENT SUR LA MÊME COTATION, et c'est pour ça qu'elles
// ne doivent pas se confondre : 7 concepts tombent parce que le CADRE de flux
// est vide, 2 autres parce que le POSTE manque d'un cadre par ailleurs plein.
check(
  'et 2 autres sous `concept_absent_from_ttm_frame` — deux refus, deux causes',
  ibeRows.filter((r) => r.reason === 'concept_absent_from_ttm_frame').length,
  2
);
check(
  'dont le flux d’exploitation : `null` et sa raison, jamais 0',
  [
    ibeRows.find((r) => r.key === 'operating_cash_flow').value,
    ibeRows.find((r) => r.key === 'operating_cash_flow').valueDisplay,
    ibeRows.find((r) => r.key === 'operating_cash_flow').reasonLabel,
  ],
  [
    null,
    null,
    'Le cadre de flux de trésorerie de la source est entièrement vide, alors que son compte de résultat répond',
  ]
);
check(
  'et son compte de résultat répond quand même : le refus est PARTIEL',
  ibeRows.find((r) => r.key === 'revenues').value,
  44444600000
);
check(
  'les deux raisons de cadre vide ne se confondent pas avec le poste absent',
  [
    reasonView('ttm_cashflow_frame_empty') !== reasonView('concept_absent_from_ttm_frame'),
    reasonView('un_quatrieme_motif_inconnu'),
  ],
  [true, null]
);
// `0` SERVI SERAIT UNE VALEUR, et il devrait s'afficher : la règle du null va
// dans les deux sens, et cacher un zéro mesuré derrière un tiret serait l'image
// inverse du mensonge qu'elle interdit.
//
// MESURE CONTRAIRE À L'ATTENTE, ET ELLE CHANGE CE CONTRÔLE : les neuf fixtures
// ne servent AUCUN zéro — 0 cellule sur 111. On ne peut donc pas affirmer que
// le zéro s'affiche en l'observant, et un contrôle qui prétendrait couvrir ce
// cas serait pire que son absence (c'est la règle du tooltip sur un trou, dans
// `CLAUDE.md`). Deux choses sont pinées à la place : le FAIT qu'aucun zéro n'est
// servi dans ce panel — pour que le jour où il y en aura un, ce contrôle le
// dise — et la PROPRIÉTÉ structurelle du lecteur, qui distingue `null` de `0`
// par `??` et jamais par une vérité booléenne.
check(
  'AUCUN zéro n’est servi dans les neuf fixtures : 0 cellule sur 111',
  [allRows.filter((r) => r.value === 0).length, allRows.length],
  [0, 133]
);
check(
  'le lecteur distingue `null` de `0` par comparaison stricte, jamais par vérité',
  [
    /value\s*===\s*null|value\s*!==\s*null|\?\?/.test(CODE_TTM),
    /\|\|\s*0|\?\?\s*0/.test(CODE_TTM),
    /if\s*\(\s*!\s*(row\.)?value\s*\)|value\s*\?(?!\?)/.test(CODE_TTM),
  ],
  [true, false, false]
);

// ---------------------------------------------------------------------------
// 10. L'ARRÊTÉ, ET AUCUNE PROFONDEUR
//
// Mesuré : 0 cotation sur 43 ne rend plus d'une colonne. Il n'y a rien à
// comparer dans le temps depuis ce payload, et l'écran ne doit pas le suggérer.

check(
  'un seul arrêté par cotation, et il est servi',
  SERVED.map((s) => T[s].periodEnd),
  [
    '2026-06-30',
    '2026-06-30',
    '2026-02-28',
    '2026-06-30',
    '2026-06-30',
    '2026-06-30',
    '2026-06-30',
  ]
);
check(
  'l’arrêté est écrit en français, et le TTM est nommé comme une FENÊTRE',
  [periodEndLine(T['AAPL']), periodEndLine(T['TSCO.L'])],
  [
    'Douze mois glissants arrêtés au 30 juin 2026',
    'Douze mois glissants arrêtés au 28 février 2026',
  ]
);
check(
  'aucune ligne ne porte plus d’un arrêté',
  SERVED.map((s) => new Set(conceptRows(T[s]).map((r) => r.end).filter(Boolean)).size),
  SERVED.map(() => 1)
);

// ---------------------------------------------------------------------------
// 11. DIX-NEUF CONCEPTS, TOUS NOMMÉS EN FRANÇAIS
//
// Une clé backend n'atteint jamais l'écran. La table des libellés est celle de
// `/fundamentals/long` — réutilisée, pas recopiée : deux tables divergeraient
// au premier changement de vocabulaire.

check(
  'les 19 concepts de FLUX sont servis, et aucun concept de bilan',
  SERVED.map((s) => conceptRows(T[s]).length),
  SERVED.map(() => 19)
);
check(
  'les 19 portent tous un libellé français, sur les sept cotations',
  SERVED.flatMap((s) => conceptRows(T[s]).filter((r) => !r.label).map((r) => r.key)),
  []
);
check(
  'aucune clé machine n’atteint l’écran comme libellé',
  allRows.filter((r) => r.label === r.key).length,
  0
);
check(
  'et l’ordre de lecture est stable d’une cotation à l’autre',
  new Set(SERVED.map((s) => conceptRows(T[s]).map((r) => r.key).join(','))).size,
  1
);
// Aucun concept de BILAN ne peut apparaître : il n'existe aucun bilan glissant.
const INSTANT_CONCEPTS = ['assets', 'liabilities', 'stockholders_equity', 'goodwill'];
check(
  'aucun concept d’INSTANT n’est servi — il n’existe pas de bilan glissant',
  SERVED.flatMap((s) =>
    conceptRows(T[s]).filter((r) => INSTANT_CONCEPTS.includes(r.key))
  ),
  []
);

// ---------------------------------------------------------------------------
// 12. ZÉRO VERDICT — AUCUN MOT DE JUGEMENT, AUCUNE COULEUR SÉMANTIQUE
//
// Même grammaire que `check-benchmark.mjs`. `FILES` et `CODE` sont définis en
// tête de ce fichier, commentaires retirés.

const FORBIDDEN_WORDS = [
  'solide',
  'fragile',
  'sain',
  'bon',
  'mauvais',
  'excellent',
  'faible',
  'fort',
  'robuste',
  'risqué',
  'attractif',
  'surévalué',
  'sousévalué',
  'croissance',
  'amélioration',
  'dégradation',
  'opportunité',
  'recommandation',
  'acheter',
  'vendre',
  'prudence',
];
// LE PIÈGE MESURÉ, ET IL EST VICIEUX : sous Git Bash comme sous Node, une
// classe de caractères `[eé]` sur du texte multioctet ne matche pas ce qu'on
// croit. On ne construit donc AUCUNE classe à accents — on cherche le mot
// entier, et on VÉRIFIE que le grep trouve bien quelque chose sur un témoin
// avant de croire son zéro.
const wordHits = (src, word) => {
  const re = new RegExp(`(^|[^\\p{L}])${word}(s|es)?([^\\p{L}]|$)`, 'giu');
  return (src.match(re) ?? []).length;
};
check(
  'LE GREP DE MOTS TROUVE BIEN UN TÉMOIN ACCENTUÉ — son zéro est donc lisible',
  [
    wordHits('ce titre est risqué aujourd’hui', 'risqué'),
    wordHits('une croissance nette', 'croissance'),
    wordHits('la fenêtre est démontrée', 'risqué'),
  ],
  [1, 1, 0]
);
for (const word of FORBIDDEN_WORDS) {
  check(
    `aucun verdict « ${word} » dans les trois fichiers`,
    FILES.flatMap((f) => (wordHits(CODE[f], word) > 0 ? [f] : [])),
    []
  );
}
// Aucune couleur sémantique, aucune flèche de tendance, aucun hex dans le JSX.
for (const f of FILES) {
  check(
    `aucune couleur sémantique ni flèche de tendance dans ${f}`,
    [
      /semantic-positive|semantic-negative/.test(CODE[f]),
      /TrendingUp|TrendingDown|TrendBadge|▲|▼|↑|↓/.test(CODE[f]),
      /#[0-9a-fA-F]{3,8}\b/.test(CODE[f]),
    ],
    [false, false, false]
  );
}

// ---------------------------------------------------------------------------
// 13. LA PREUVE QU'AUCUNE CONVERSION N'A LIEU DANS LE FRONT
//
// `currency_basis.factor` vaut 100 sur TSCO.L. Le front le LIT et l'AFFICHE ;
// il ne s'en sert jamais comme d'un multiplicateur. La propriété se vérifie en
// grep : le facteur ne doit apparaître dans aucune expression arithmétique.

for (const f of FILES) {
  check(
    `aucune arithmétique sur le facteur de devise dans ${f}`,
    [
      /factor\s*[*/]/.test(CODE[f]),
      /[*/]\s*factor/.test(CODE[f]),
      /\*\s*100\b|\/\s*100\b/.test(CODE[f]),
      /value\s*[*/]/.test(CODE[f]),
    ],
    [false, false, false, false]
  );
}
check(
  'aucun taux de change n’est lu, ni aucune paire appliquée',
  FILES.flatMap((f) =>
    /fxRate|exchangeRate|convertTo|toUsd|toEur/.test(CODE[f]) ? [f] : []
  ),
  []
);
// Et la vérification de fond : le montant AFFICHÉ est le montant SERVI, poste
// par poste. La comparaison se fait PAR CLÉ et non par rang — `conceptRows`
// réordonne pour la lecture (ordre des états), et comparer deux listes à plat
// aurait fait échouer ce contrôle sur un simple écart d'ordre, c'est-à-dire
// pour une raison qui n'a rien à voir avec une conversion.
// Les clés sont triées des deux côtés : `JSON.stringify` respecte l'ordre
// d'insertion, donc sans ce tri le contrôle comparerait l'ORDRE DE LECTURE à
// l'ordre du payload et échouerait pour une raison étrangère à son sujet.
const byKey = (pairs) =>
  Object.fromEntries([...pairs].sort(([a], [b]) => (a < b ? -1 : 1)));
const servedValues = (symbol) =>
  byKey(
    Object.entries(FIX[symbol].body.data.concepts).map(([k, c]) => [k, c.value])
  );
const displayedValues = (symbol) =>
  byKey(conceptRows(T[symbol]).map((r) => [r.key, r.value]));

check(
  'TSCO.L — les montants lus sont ceux du payload, poste par poste (facteur 100 jamais appliqué)',
  displayedValues('TSCO.L'),
  servedValues('TSCO.L')
);
check(
  'RIO.L — idem, cotation en GBp et comptes en USD, aucun taux appliqué',
  displayedValues('RIO.L'),
  servedValues('RIO.L')
);
check(
  'et la propriété tient sur les sept cotations servies',
  SERVED.map((s) => JSON.stringify(displayedValues(s)) === JSON.stringify(servedValues(s))),
  SERVED.map(() => true)
);

// ---------------------------------------------------------------------------
// 14. AUCUN NOMBRE EN DUR DANS LE FRONT
//
// Tout nombre affiché doit venir de la donnée servie. La règle du dépôt est
// qu'un chiffre écrit en dur se contredit tout seul le jour où la mesure bouge
// — le test du back qui garde cette règle a cassé six fois pendant son
// écriture, chaque fois sur un vrai chiffre.

check(
  'aucun compteur de couverture en dur (103, 172, 69, 27, 19 concepts…)',
  FILES.flatMap((f) => (/\b(103|172|69|61793|14778629000|75,00|7,75)\b/.test(CODE[f]) ? [f] : [])),
  []
);
// Le seul 12 admis est celui qui vient du champ `months_covered`, et il est lu.
check(
  'la durée affichée vient de `months_covered`, pas d’une constante 12',
  /months_covered|monthsCovered/.test(CODE['src/utils/tickerTtm.js']),
  true
);

// ---------------------------------------------------------------------------
// 15. LES TROIS COMPTEURS DE PROFONDEUR NE SE FUSIONNENT JAMAIS
//
// `ttm_coverage` compte des CONCEPTS. `fundamentals_coverage.depth` compte des
// ÉTATS annuels, `coverage.years_available` des exercices de SCORE. Le back
// s'interdit d'emprunter leurs clés ; le front s'interdit de les lire ici.

check(
  'le payload TTM n’emprunte aucune clé des deux autres compteurs',
  SERVED.flatMap((s) =>
    ['depth', 'years_available', 'years_min', 'years_max'].filter(
      (k) => k in FIX[s].body.data.ttm_coverage
    )
  ),
  []
);
check(
  'et le lecteur de couverture ne lit aucune de ces clés',
  FILES.flatMap((f) =>
    /years_available|yearsAvailable|\bdepth\b/.test(CODE[f]) ? [f] : []
  ),
  []
);

// ---------------------------------------------------------------------------
// 16. RESPONSIVE À 400 px — VÉRIFIÉ STRUCTURELLEMENT, ET C'EST DIT
//
// Le dépôt a déjà payé un débordement de 69 px, puis de 81 px sur `TickerHeader`
// : `grid-cols-12 gap-6` réserve 330 px de gouttières fixes pour 255 px
// disponibles, et `minmax(0, 1fr)` ne compresse pas une gouttière. La règle qui
// en est sortie — « remesurer `scrollWidth <= innerWidth` » — porte sur CETTE
// grille, que ce chantier ne touche pas.
//
// Ce qui est vérifiable ici sans navigateur, et qui l'est : ce bloc n'introduit
// aucune grille à gouttière fixe, et son seul élément plus large qu'un
// téléphone — le tableau — vit dans son propre conteneur à défilement, donc il
// ne pousse pas la page. La route n'étant pas en production, l'état PEUPLÉ ne
// peut pas être rendu dans un navigateur aujourd'hui : ce contrôle est
// structurel, et ne prétend pas être une mesure de rendu.
const SECTION = CODE['src/components/fundamentals/TtmSection.jsx'];
check(
  'aucune grille à gouttière fixe dans le bloc — le défaut de 81 px n’est pas rejoué',
  [/grid-cols-12/.test(SECTION), /grid-cols-\d+[^"']*gap-[6-9]/.test(SECTION)],
  [false, false]
);
check(
  'le seul élément large est le tableau, et il est dans un conteneur à défilement',
  [
    (SECTION.match(/min-w-\[/g) ?? []).length,
    (SECTION.match(/overflow-x-auto/g) ?? []).length,
  ],
  [1, 1]
);
check(
  'les rangées de devises et de légende se replient plutôt que de pousser la page',
  (SECTION.match(/flex-wrap/g) ?? []).length,
  2
);
check(
  'aucune largeur en pixels ni en viewport n’est posée en dur',
  [/w-\[\d+px\]/.test(SECTION), /\bw-screen\b|\d+vw/.test(SECTION)],
  [false, false]
);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
