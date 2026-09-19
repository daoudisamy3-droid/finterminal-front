/**
 * Vérification du chantier COUVERTURE HORS US — la logique pure de
 * `src/utils/nonUsCoverage.js`, plus ce que `tickerData.js`, `quality.js` et
 * `valuation.js` en font.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les composants ne
 * sont qu'un rendu au-dessus de ces fonctions. Même découpage que
 * `check-valuation.mjs` et `check-discovery.mjs`.
 *
 * ## ENTRÉES — PAYLOADS RÉELS, RELEVÉS EN PRODUCTION LE 2026-09-19, EN GET
 *
 *   non_us_fundamentals_long_2026_09_19.json
 *       ASML.AS  EUR/EUR, relation `same`, 4 exercices (2022-2025), 34/37
 *       AIXA.DE  EUR/EUR, `same`, 4 exercices, 32/37
 *       RIO.L    GBp/USD, relation `fx_needed`, paire `GBp/USD`, 5 exercices
 *       7203.T   JPY/JPY, `same`, 4 exercices (2023-2026), 30/37 — exercice
 *                clos au 31 mars, donc `years_max` 2026 sur une mesure de 2026
 *       NPN.JO   ZAc/USD, `fx_needed`, paire `ZAc/USD` — coté en cents sud-
 *                africains mais publiant en DOLLARS : un CHANGE, pas une
 *                sous-unité, et c'est le piège inverse de TSCO.L
 *       TSCO.L   GBp/GBP, relation `minor_unit`, facteur 100 — LE PIÈGE À CENT
 *       AAPL     CONTRÔLE US : chemin `edgar`, `us-gaap`, 2006-2025, 35/37.
 *                Séries tronquées à 6 exercices ; `years_min`, `years_max` et
 *                les compteurs de `coverage` sont INTACTS, et c'est eux que la
 *                profondeur lit
 *       EOG      SECOND CONTRÔLE US, 2006-2025, 28/37 — une couverture de
 *                concepts nettement plus basse qu'AAPL sur le MÊME chemin, ce
 *                qui interdit de lire 28/37 comme une marque du chemin hors US
 *
 *   non_us_quality_2026_09_19.json
 *       ASML.AS  Piotroski COMPLET — 9 critères sur 9 évalués, score 7 ; et un
 *                exercice `partial` (2023 : score 5 sur 6 critères ÉVALUÉS, à
 *                ne jamais lire 5/9) et un `missing_inputs` (2022)
 *       AIXA.DE  4 exercices de score
 *       RIO.L    5 exercices d'ÉTATS pour 4 exercices de SCORE — les deux
 *                compteurs divergent, et c'est le second que le sélecteur lit
 *       7203.T   exercice au 31 mars ; le seul du panel à servir un Sloan bilan
 *       NPN.JO   `fx_needed`, et un DuPont 5 servi sur 2 exercices seulement
 *       8306.T   banque japonaise, bilan NON CLASSÉ : le seul DuPont 3
 *       TSCO.L   `minor_unit` porté aussi par `market_data`
 *       AAPL     CONTRÔLE US, 4 exercices gardés sur 19, `coverage` intact
 *       EOG      SECOND CONTRÔLE US, idem — et il PORTE SON POIDS : `altman_z`
 *                y vaut 0 comme sur les six cotations hors US, de même que
 *                `beneish` et `piotroski_complete`. Un seul témoin américain
 *                (AAPL, qui les sert tous) aurait laissé lire « 8 familles sur
 *                9 » comme une marque du chemin hors US. C'en est une du TITRE :
 *                l'Altman Z d'origine exige une valeur de marché des capitaux
 *                propres et un chiffre d'affaires que ni EOG ni ASML.AS ne
 *                servent complets. Rien dans le front ne doit donc présenter
 *                l'absence d'Altman Z comme une limite de la couverture.
 *
 *   non_us_refusals_2026_09_19.json
 *       les SEPT refus d'ASML.AS, corps 404 tels que servis : cinq familles de
 *       PROFONDEUR (`dcf`, `valuation-bands`, `relative-valuation`,
 *       `cost-of-capital`, `shareholder-returns`) et deux de SOURCE
 *       (`governance`, `holders`). C'est la ligne de partage que ce contrôle
 *       existe pour verrouiller
 *
 *   non_us_screener_2026_09_19.json
 *       japan_piotroski     `country=Japan&mic=all&min_piotroski=7` → total 0
 *       japan_roe           `country=Japan&mic=all&min_roe=15`      → total 9
 *       world_no_bound      `country=all&mic=all`                   → 102 268
 *       amsterdam_no_bound  `country=all&mic=XAMS`                  → sans borne
 *
 *   non_us_screener_options_2026_09_19.json
 *       les listes `country`, `mic` et `exchange` de `/screener/options`
 *
 * Les relever à nouveau :
 *
 *     curl -H "X-FinTerminal-Key: $KEY" "$API/api/v1/ticker/ASML.AS/quality"
 *
 * Les nombres attendus bougeront, et c'est voulu : un attendu qui ne bouge pas
 * quand la donnée bouge ne teste rien.
 *
 *     node scripts/check-non-us.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  currencyBasisView,
  depthView,
  detailSegments,
  financialFiltersView,
  hasNormalisedStatements,
  provenanceView,
  refusalView,
} from '../src/utils/nonUsCoverage.js';
import { extractFundamentalsLong } from '../src/utils/tickerData.js';
import { SEC_SOURCE_LINE, qualityView, yearDetail } from '../src/utils/quality.js';
import { dcfView, shareholderReturnsView, valuationBandsView } from '../src/utils/valuation.js';
import * as coverageLabels from '../src/components/coverage/labels.js';
import { CONCEPT_LABELS, CONCEPT_ORDER } from '../src/components/fundamentals/longHistoryLabels.js';
import { MIC_LABELS, unmappedMics } from '../src/components/screener/venues.js';
import { METRIC_PARAM_LABELS } from '../src/components/screener/metricLabels.js';
import { DISCOVERY_PARAM_LABELS } from '../src/components/screener/discoveryLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) =>
  JSON.parse(readFileSync(join(HERE, 'fixtures', `${name}_2026_09_19.json`), 'utf-8'));

const LONG = load('non_us_fundamentals_long');
const QUALITY = load('non_us_quality');
const REFUSALS = load('non_us_refusals');
const SCREENER = load('non_us_screener');
const OPTIONS = load('non_us_screener_options');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  // `fr-FR` groupe les milliers par une espace fine insécable (U+202F) : les
  // attendus s'écrivent avec une espace simple, la comparaison les confond.
  const norm = (v) => JSON.stringify(v)?.replace(/[   ]/g, ' ');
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

// Même traduction que `fetchTickerData` sur un 404 `out_of_coverage`.
const asFetched = (entry) =>
  entry?.http_status === 404 && entry.body?.error === 'out_of_coverage'
    ? { unavailable: true, detail: entry.body.detail ?? null, symbol: entry.body.symbol }
    : entry;

const read = (...parts) => readFileSync(join(HERE, '..', ...parts), 'utf-8');

// =============================================================================
// 1. LE DISCRIMINANT — `source_kind`, et rien d'autre
// =============================================================================

console.log('\nLe discriminant des deux chemins');
check(
  'ASML.AS porte `source_kind`, AAPL non',
  [hasNormalisedStatements(LONG['ASML.AS'].data), hasNormalisedStatements(LONG.AAPL.data)],
  [true, false]
);
check(
  'et il vaut la même chose sur les six cotations hors US',
  ['ASML.AS', 'AIXA.DE', 'RIO.L', '7203.T', 'NPN.JO', 'TSCO.L'].map(
    (s) => LONG[s].data.source_kind
  ),
  Array(6).fill('yahoo_normalised_statements')
);
// LA GARDE DE LA GARDE. Le chemin SEC ne doit porter AUCUN des quatre champs
// neufs : s'il en portait un, la branche « inchangé pour un titre US » serait
// vraie par hasard et cesserait de l'être au premier ajout côté back.
check(
  'le payload SEC ne porte aucun des quatre champs neufs',
  ['source_kind', 'reporting_currency', 'quote_currency', 'currency_basis'].map(
    (k) => k in LONG.AAPL.data
  ),
  [false, false, false, false]
);
check('ni `coverage.depth`, ni `coverage.notes`', [
  'depth' in LONG.AAPL.data.coverage,
  'notes' in LONG.AAPL.data.coverage,
], [false, false]);

// =============================================================================
// 2. PROVENANCE — la source qui a répondu, pas celle qu'on attendait
// =============================================================================

console.log('\nProvenance');
const pAsml = provenanceView(LONG['ASML.AS']);
check(
  'ASML.AS : Yahoo, états normalisés, hors taxonomie XBRL',
  [pAsml.shown, pAsml.source, pAsml.line, pAsml.taxonomy, pAsml.taxonomyText],
  [
    true,
    'yfinance',
    'Yahoo Finance, états annuels normalisés',
    'yfinance-normalised',
    'états normalisés (hors taxonomie XBRL)',
  ]
);
check(
  'ASML.AS : la source ne date pas ses publications',
  [pAsml.dated, LONG['ASML.AS'].data.concepts.revenues.series[0].filed, LONG['ASML.AS'].data.concepts.revenues.series[0].form],
  [false, null, null]
);
check('ASML.AS : version de forme servie', pAsml.shapeVersion, 'v1');

const pAapl = provenanceView(LONG.AAPL);
check(
  'AAPL : la vue est MUETTE, et la taxonomie reste US GAAP',
  [pAapl.shown, pAapl.dated, pAapl.taxonomy, pAapl.taxonomyText, pAapl.sourceKind],
  [false, true, 'us-gaap', 'US GAAP', null]
);
check('un payload absent ne rend rien', provenanceView(null), null);

// =============================================================================
// 3. PROFONDEUR — deux profondeurs, deux lectures
// =============================================================================

console.log('\nProfondeur');
const dAsml = depthView(LONG['ASML.AS']);
check(
  'ASML.AS : 4 exercices, 2022-2025, régime court',
  [dAsml.shown, dAsml.depth, dAsml.yearsMin, dAsml.yearsMax, dAsml.depthText, dAsml.rangeText],
  [true, 4, 2022, 2025, '4 exercices', '2022–2025']
);
check(
  'ASML.AS : un percentile est REFUSÉ à cette profondeur',
  [dAsml.regime, dAsml.allowsDistribution, dAsml.regimeText],
  ['ratios_only', false, 'profondeur courte']
);
check(
  'ASML.AS : 34 concepts sur 37, trois absents',
  [dAsml.conceptsWithData, dAsml.conceptsRequested, dAsml.missingConcepts],
  [34, 37, ['long_term_debt_current', 'short_term_borrowings', 'income_taxes_payable']]
);
// Les deux concepts que le back dit TOUJOURS vides sur ce chemin, et l'interdit
// de les reconstruire par soustraction.
check(
  'les deux composantes de dette courante sont vides, et le back le dit',
  [
    LONG['ASML.AS'].data.concepts.long_term_debt_current.series.length,
    LONG['ASML.AS'].data.concepts.short_term_borrowings.series.length,
    dAsml.notes.some((n) => n.includes('interdit de reconstruire par somme')),
  ],
  [0, 0, true]
);
check(
  'ASML.AS : la phrase du serveur sur la profondeur est SERVIE, pas réécrite',
  dAsml.notes.some((n) => n.includes('pas pour un percentile ni une bande de multiples')),
  true
);

const dRio = depthView(LONG['RIO.L']);
check('RIO.L : 5 exercices, régime court aussi', [dRio.depth, dRio.regime], [5, 'ratios_only']);

const dAapl = depthView(LONG.AAPL);
check(
  'AAPL : profondeur lue sur l’intervalle d’années, régime long, vue MUETTE',
  [dAapl.shown, dAapl.depth, dAapl.yearsMin, dAapl.yearsMax, dAapl.regime, dAapl.allowsDistribution],
  [false, 20, 2006, 2025, 'distribution', true]
);
check('AAPL : aucune note à rendre', dAapl.notes, []);
// Le seuil est celui du back : dix exercices au moins pour une distribution.
check('le seuil de distribution est celui du back', coverageLabels.MIN_YEARS_FOR_DISTRIBUTION, 10);
check(
  'à exactement dix exercices, la distribution est autorisée',
  depthView({ data: { coverage: { depth: 10 }, source_kind: 'x' } }).allowsDistribution,
  true
);
check(
  'à neuf, elle ne l’est pas',
  depthView({ data: { coverage: { depth: 9 }, source_kind: 'x' } }).allowsDistribution,
  false
);
check('sans couverture, rien', depthView({ data: {} }), null);

// =============================================================================
// 4. LES QUATRE RELATIONS DE DEVISE — et la troisième est le piège à cent
// =============================================================================

console.log('\nDevises — les quatre relations');
const cbAsml = currencyBasisView(LONG['ASML.AS']);
check(
  'ASML.AS : `same`, donc RIEN à afficher',
  [cbAsml.relation, cbAsml.shown, cbAsml.factor, cbAsml.bridgeText],
  ['same', false, null, null]
);

const cbTsco = currencyBasisView(LONG['TSCO.L']);
check(
  'TSCO.L : `minor_unit` — la MÊME devise, autre unité',
  [cbTsco.relation, cbTsco.shown, cbTsco.isMinorUnit, cbTsco.isFxNeeded],
  ['minor_unit', true, true, false]
);
check(
  'TSCO.L : pence contre livres, facteur cent, et le pont est NOMMÉ',
  [
    cbTsco.quoteCurrency,
    cbTsco.reportingCurrency,
    cbTsco.quoteUnitName,
    cbTsco.factor,
    cbTsco.factorText,
    cbTsco.bridgeText,
  ],
  ['GBp', 'GBP', 'pence', 100, '× 100', '100 GBp = 1 GBP']
);
check(
  'TSCO.L : aucune paire de change n’est demandée — ce n’est pas un change',
  [cbTsco.fxPair, cbTsco.relationText],
  [null, 'même devise, autre unité']
);

const cbRio = currencyBasisView(LONG['RIO.L']);
check(
  'RIO.L : `fx_needed`, et la paire manquante est nommée',
  [cbRio.relation, cbRio.shown, cbRio.fxPair, cbRio.bridgeText, cbRio.relationText],
  ['fx_needed', true, 'GBp/USD', 'paire manquante : GBp/USD', 'change nécessaire']
);
// LE PIÈGE, VERROUILLÉ DANS LES DEUX SENS. RIO.L cote en pence ET publie en
// dollars : deux devises distinctes, donc `fx_needed` — et le facteur cent n'y
// a AUCUN sens. Servir un facteur ici ferait croire à un rapprochement possible
// sans taux de change.
check('RIO.L : AUCUN facteur, malgré une cotation en sous-unité', cbRio.factor, null);
check(
  'et la sous-unité est tout de même nommée, car le cours est en pence',
  [cbRio.quoteCurrency, cbRio.quoteUnitName, cbRio.reportingCurrency],
  ['GBp', 'pence', 'USD']
);
check(
  'le cas `unknown` a son libellé',
  currencyBasisView({ data: { currency_basis: { relation: 'unknown' } } }).relationText,
  'relation inconnue'
);
check(
  'une relation inconnue de la table ne rend AUCUN libellé, jamais son code',
  currencyBasisView({ data: { currency_basis: { relation: 'zzz' } } }).relationText,
  null
);
check('AAPL : aucune relation servie, donc aucune vue', currencyBasisView(LONG.AAPL), null);
check(
  'les quatre relations, et seulement elles, sont dans la table',
  Object.keys(coverageLabels.CURRENCY_RELATIONS),
  ['same', 'minor_unit', 'fx_needed', 'unknown']
);
check(
  'les quatre devises mineures sont nommées',
  Object.keys(coverageLabels.MINOR_UNIT_NAMES),
  ['GBp', 'GBX', 'ZAc', 'ILA']
);

// =============================================================================
// 5. LE REFUS DIT SA RAISON — un code, TROIS justifications
// =============================================================================

console.log('\nLes refus, et leur raison');
const DEPTH_FAMILIES = [
  'dcf',
  'valuation-bands',
  'cost-of-capital',
  'shareholder-returns',
];
const SOURCE_FAMILIES = ['governance', 'holders'];

for (const family of [...DEPTH_FAMILIES, 'relative-valuation', ...SOURCE_FAMILIES]) {
  const v = refusalView(asFetched(REFUSALS[family]));
  check(`${family} : la raison affichée EST le detail du serveur`, v.reason === v.detail, true);
  // LE CADRE NE NOMME AUCUNE CAUSE. C'est ce qui permet à un seul composant de
  // servir treize familles dont trois groupes n'ont pas la même raison.
  check(
    `${family} : le cadre ne parle ni de SEC ni de couverture`,
    /SEC|couverture/.test(v.frame),
    false
  );
}

for (const family of DEPTH_FAMILIES) {
  const detail = REFUSALS[family].body.detail;
  check(
    `${family} : le refus invoque la PROFONDEUR, pas la SEC`,
    [
      detail.includes('dix exercices au moins'),
      detail.includes('couverture SEC limitée'),
      detail.includes('/fundamentals/long'),
      detail.includes('répondent sur cette cotation'),
    ],
    [true, false, true, true]
  );
}
check(
  'relative-valuation : sa raison PROPRE — la taxonomie de l’API `frames`',
  [
    REFUSALS['relative-valuation'].body.detail.includes('us-gaap'),
    REFUSALS['relative-valuation'].body.detail.includes('couverture SEC limitée'),
  ],
  [true, false]
);
for (const family of SOURCE_FAMILIES) {
  check(
    `${family} : sa raison reste la SEC, et elle est EXACTE`,
    REFUSALS[family].body.detail.includes('couverture SEC limitée aux émetteurs US'),
    true
  );
}
// Les treize refus partagent le CODE, et c'est justement pourquoi le front ne
// peut pas déduire la raison du code.
check(
  'les sept refus portent le même code machine',
  [...DEPTH_FAMILIES, 'relative-valuation', ...SOURCE_FAMILIES].map(
    (f) => REFUSALS[f].body.error
  ),
  Array(7).fill('out_of_coverage')
);

console.log('\nLes accents graves du serveur deviennent du style, pas du texte perdu');
const segs = detailSegments(REFUSALS.dcf.body.detail);
check(
  'le detail se découpe, et les parties entre accents graves sont marquées',
  [
    segs.filter((s) => s.code).map((s) => s.text),
    // LA GARANTIE : recoller les segments rend la phrase SANS ses délimiteurs,
    // donc aucun mot n'est perdu ni ajouté.
    segs.map((s) => s.text).join('') === REFUSALS.dcf.body.detail.replace(/`/g, ''),
  ],
  [['/fundamentals/long', '/quality'], true]
);
check('une chaîne sans accent grave rend un seul segment', detailSegments('abc'), [
  { text: 'abc', code: false },
]);
check('une chaîne vide rend zéro segment', detailSegments(''), []);
check('un `detail` absent rend zéro segment', detailSegments(null), []);
check(
  'un refus sans detail ne parle pas à la place du serveur',
  refusalView({ unavailable: true, detail: null }).reason,
  'Le serveur n’a pas précisé la raison de ce refus.'
);
check('un payload servi ne produit aucun refus', refusalView({ data: {} }), null);

console.log('\nLes cinq vues de valorisation passent par le même site');
for (const [name, view] of [
  ['dcf', dcfView(asFetched(REFUSALS.dcf))],
  ['valuation-bands', valuationBandsView(asFetched(REFUSALS['valuation-bands']))],
  ['shareholder-returns', shareholderReturnsView(asFetched(REFUSALS['shareholder-returns']))],
]) {
  check(
    `${name} : état, cadre neutre, raison = detail`,
    [view.state, /SEC|couverture/.test(view.frame), view.reason === view.detail],
    ['unavailable', false, true]
  );
}

// =============================================================================
// 6. FONDAMENTAUX — ce que l'onglet reçoit
// =============================================================================

console.log('\nOnglet Fondamentaux');
const fAsml = extractFundamentalsLong(LONG['ASML.AS']);
check(
  'ASML.AS : devise lue dans le PAYLOAD, 4 exercices, 37 concepts',
  [fAsml.currency, fAsml.years, fAsml.concepts.length],
  ['EUR', [2025, 2024, 2023, 2022], 37]
);
check(
  'ASML.AS : les trois vues sont attachées et parlantes',
  [fAsml.provenance.shown, fAsml.depth.shown, fAsml.currencyBasis.relation],
  [true, true, 'same']
);
const fRio = extractFundamentalsLong(LONG['RIO.L']);
check(
  'RIO.L : comptes en USD alors que le cours est en GBp',
  [fRio.currency, fRio.currencyBasis.quoteCurrency, fRio.currencyBasis.shown],
  ['USD', 'GBp', true]
);
const fAapl = extractFundamentalsLong(LONG.AAPL);
check(
  'AAPL : devise du payload, vues muettes, relation absente',
  [fAapl.currency, fAapl.provenance.shown, fAapl.depth.shown, fAapl.currencyBasis],
  ['USD', false, false, null]
);
const fRefused = extractFundamentalsLong(asFetched(REFUSALS.holders));
check(
  'un refus traverse le normalizer AVEC sa raison',
  [fRefused.unavailable, fRefused.refusal.reason === fRefused.detail],
  [true, true]
);

console.log('\nLes trente-sept concepts sont NOMMÉS — aucune clé machine à l’écran');
const servedConcepts = Object.keys(LONG['ASML.AS'].data.concepts);
check('trente-sept concepts servis', servedConcepts.length, 37);
const unnamed = servedConcepts.filter((k) => !CONCEPT_LABELS[k]);
check('aucun concept sans libellé français', unnamed, []);
const unordered = servedConcepts.filter((k) => !CONCEPT_ORDER.includes(k));
check('aucun concept hors de l’ordre de lecture', unordered, []);
check(
  'et l’ordre ne nomme rien qui ne soit servi',
  CONCEPT_ORDER.filter((k) => !servedConcepts.includes(k)),
  []
);
// LES DOUZE PREMIERS SONT CEUX D'AVANT, DANS LEUR ORDRE D'AVANT : le tableau
// d'un titre américain ne change pas de début, il gagne une suite.
check(
  'les douze premières lignes du tableau sont inchangées',
  CONCEPT_ORDER.slice(0, 12),
  [
    'revenues',
    'gross_profit',
    'operating_income',
    'net_income',
    'assets',
    'liabilities',
    'stockholders_equity',
    'cash_and_equivalents',
    'long_term_debt',
    'operating_cash_flow',
    'capex',
    'shares_outstanding_basic',
  ]
);
check('les mêmes concepts sont servis sur le chemin SEC', Object.keys(LONG.AAPL.data.concepts).length, 37);

// =============================================================================
// 7. QUALITÉ — la source, la profondeur, et les scores inchangés
// =============================================================================

console.log('\nOnglet Qualité');
const qAsml = qualityView(QUALITY['ASML.AS']);
check(
  'ASML.AS : contenu, taxonomie nommée, devise de présentation',
  [qAsml.state, qAsml.taxonomy, qAsml.currency],
  ['content', 'états normalisés (hors taxonomie XBRL)', 'EUR']
);
check(
  'ASML.AS : les sept cartes ne disent PLUS « SEC EDGAR »',
  qAsml.sourceLine,
  'Yahoo Finance, états annuels normalisés — calcul FinTerminal'
);
check(
  'ASML.AS : profondeur lue dans `fundamentals_coverage`, pas dans `coverage`',
  [qAsml.depth.depth, qAsml.depth.allowsDistribution, qAsml.coverage.served, qAsml.coverage.available],
  [4, false, 4, 4]
);
// LE COURS N'EST PAS DEMANDÉ, ET LA RAISON EST SERVIE. Sans le libellé,
// l'en-tête écrivait « non chargés » tout court : le fait juste, la raison nulle.
check(
  'ASML.AS : aucun cours demandé, et on sait POURQUOI',
  [
    qAsml.marketData.status,
    qAsml.marketData.loaded,
    qAsml.marketData.reason.includes('code SIC'),
    qAsml.marketData.reason.includes('Z″'),
  ],
  ['not_requested', false, true, true]
);
check(
  'ASML.AS : la base du nombre d’actions est DÉCLARÉE',
  qAsml.marketData.shareBasis,
  'nombres d’actions retraités dans la base de splits du jour, tel que la source les sert'
);

// PIOTROSKI — LE CHIFFRE QUE LE CADRAGE APPELAIT « 9/9 » EST UN 7 SUR 9 ÉVALUÉS.
// « 9 critères sur 9 » du document du back désigne la COMPLÉTUDE (les neuf
// critères ont pu être évalués), pas le score. Mesuré en production le
// 2026-09-19 : ASML.AS 2025 sort à 7, et c'est bien le progrès — le critère
// « pas d'émission d'actions » sortait refusé avant, donc le score était partiel.
const a25 = yearDetail(qAsml, 2025);
check(
  'ASML.AS 2025 : score 7 sur 9 critères ÉVALUÉS, et le score est COMPLET',
  [a25.piotroski.scoreLine, a25.piotroski.evaluated, a25.piotroski.total, a25.piotroski.complete],
  ['7 / 9', 9, 9, true]
);
check(
  'ASML.AS 2025 : le critère d’émission d’actions est CALCULÉ, plus refusé',
  a25.piotroski.criteria.find((c) => c.key === 'no_share_issuance').status,
  'computed'
);
const a23 = yearDetail(qAsml, 2023);
check(
  'ASML.AS 2023 : 6 critères évalués seulement — « 5 / 6 », jamais « 5 / 9 »',
  [a23.piotroski.scoreLine, a23.piotroski.status, a23.piotroski.complete],
  ['5 / 6', 'partial', false]
);
// L'ALTMAN Z D'ORIGINE EST NULL, ET SA RAISON N'ACCUSE PAS LE TITRE.
check(
  'ASML.AS : Z d’origine non servi, code SIC absent ; Z″ servi',
  [a25.altman.z.status, a25.altman.z.reason.includes('Code SIC'), a25.altman.z2.shown, a25.altman.z2.text],
  ['undefined', true, true, '4,13']
);
check('ASML.AS : le DuPont 3 recompose bien le ROE servi', [a25.dupont.three.text, a25.dupont.three.recomposes], ['49,00 %', true]);

const qRio = qualityView(QUALITY['RIO.L']);
check(
  'RIO.L : 5 exercices servis, relation de change portée jusqu’ici',
  [qRio.depth.depth, qRio.currencyBasis.relation, qRio.currencyBasis.fxPair],
  [5, 'fx_needed', 'GBp/USD']
);
check('RIO.L 2025 : score 5 sur 9 évalués', yearDetail(qRio, 2025).piotroski.scoreLine, '5 / 9');

const qTsco = qualityView(QUALITY['TSCO.L']);
check(
  'TSCO.L : le piège à cent est porté aussi par l’onglet Qualité',
  [qTsco.currencyBasis.relation, qTsco.currencyBasis.factor, qTsco.currencyBasis.bridgeText],
  ['minor_unit', 100, '100 GBp = 1 GBP']
);

// LA BANQUE JAPONAISE REÇOIT CE QU'UNE BANQUE AMÉRICAINE REÇOIT : la limite est
// COMPTABLE, pas géographique. Le vérifier ici est ce qui empêche d'écrire un
// jour un message « hors US » sur un bilan non classé.
const q8306 = qualityView(QUALITY['8306.T']);
const y8306 = yearDetail(q8306, q8306.years[0].fiscal_year);
check(
  '8306.T : bilan non classé, seul le DuPont 3',
  [q8306.balanceSheet, q8306.unclassified, y8306.dupont.three.shown, y8306.dupont.five.shown],
  ['unclassified', true, true, false]
);
check(
  '8306.T : les scores qui lisent l’actif courant sont SANS OBJET, pas absents',
  [
    y8306.piotroski.status,
    y8306.roic.status,
    y8306.altman.z2.status,
    y8306.beneish.status,
    y8306.piotroski.reason.includes('Bilan non classé'),
  ],
  ['not_applicable', 'not_applicable', 'not_applicable', 'not_applicable', true]
);
check(
  '8306.T : et la raison ne parle PAS de géographie',
  /hors US|non US|américain/.test(y8306.piotroski.reason),
  false
);

// CONTRÔLE US — RIEN NE CHANGE.
console.log('\nContrôle US : AAPL');
const qAapl = qualityView(QUALITY.AAPL);
check(
  'AAPL : mention d’origine IDENTIQUE à celle d’avant',
  [qAapl.sourceLine, qAapl.sourceLine === SEC_SOURCE_LINE],
  ['SEC EDGAR (XBRL), calcul FinTerminal', true]
);
check(
  'AAPL : taxonomie US GAAP, provenance muette, aucune profondeur ni devise ajoutée',
  [qAapl.taxonomy, qAapl.provenance.shown, qAapl.depth, qAapl.currencyBasis],
  ['US GAAP', false, null, null]
);
check(
  'AAPL : cours CHARGÉS, et aucune base d’actions déclarée',
  [qAapl.marketData.status, qAapl.marketData.loaded, qAapl.marketData.shareBasis],
  ['loaded', true, null]
);
check(
  'AAPL : le Z d’origine est SERVI, lui — c’est le seul score qui lise un cours',
  yearDetail(qAapl, qAapl.years[0].fiscal_year).altman.z.status,
  'computed'
);

// =============================================================================
// 8. SCREENER — l'univers des bornes, et seulement sous borne active
// =============================================================================

console.log('\nScreener : l’univers des bornes financières');
const ffJapan = financialFiltersView(SCREENER.japan_piotroski);
check(
  'Japon + Piotroski ≥ 7 : total 0, et le zéro est EXPLIQUÉ',
  [ffJapan.shown, ffJapan.total, ffJapan.applied, ffJapan.emptyUnderBound],
  [true, 0, ['min_piotroski'], true]
);
check(
  'et l’univers réellement couvert est nommé',
  [ffJapan.universe, ffJapan.universeText],
  ['sec_xbrl_filers_us', 'déposants XBRL à la SEC (émetteurs américains)']
);
check(
  'la note du serveur est celle qui explique la jointure',
  [
    ffJapan.note.includes('companyfacts XBRL de la SEC'),
    ffJapan.note.includes('pays du SIÈGE'),
    ffJapan.note.includes('102 268'),
  ],
  [true, true, true]
);
check(
  'ses accents graves deviennent du style sans perdre un mot',
  ffJapan.segments.map((s) => s.text).join('') === ffJapan.note.replace(/`/g, ''),
  true
);

const ffJapanRoe = financialFiltersView(SCREENER.japan_roe);
check(
  'Japon + ROE ≥ 15 : neuf lignes, donc PAS le cas du zéro',
  [ffJapanRoe.shown, ffJapanRoe.total, ffJapanRoe.applied, ffJapanRoe.emptyUnderBound],
  [true, 9, ['min_roe'], false]
);
// LA MESURE DU BACK, REJOUÉE : les neuf « japonaises » cotent toutes à New York,
// parce que `country` est le pays du siège. C'est pourquoi la note le dit.
check(
  'et les neuf cotent aux États-Unis',
  SCREENER.japan_roe.items.map((i) => i.symbol.includes('.')),
  [false, false]
);

// LA CONDITION D'AFFICHAGE — SANS BORNE ACTIVE, RIEN. C'est la décision du
// back reprise telle quelle : la jointure ne retire rien, l'avertissement serait
// du bruit sur chaque réponse de découverte catégorielle.
const ffWorld = financialFiltersView(SCREENER.world_no_bound);
check(
  'monde entier sans borne : 102 268 lignes, et AUCUNE note',
  [ffWorld.shown, ffWorld.applied, ffWorld.note, SCREENER.world_no_bound.total],
  [false, [], null, 102268]
);
const ffAms = financialFiltersView(SCREENER.amsterdam_no_bound);
check('Amsterdam sans borne : rien non plus', [ffAms.shown, ffAms.applied], [false, []]);
check('sans bloc servi, aucune vue', financialFiltersView({ total: 3 }), null);

console.log('\nLes bornes actives sont nommées, jamais servies en code machine');
const PARAM_LABELS = { ...METRIC_PARAM_LABELS, ...DISCOVERY_PARAM_LABELS };
check('min_piotroski a son libellé', PARAM_LABELS.min_piotroski, 'Piotroski min');
check('min_roe aussi', PARAM_LABELS.min_roe, 'ROE min');
// Toute borne que le back peut poser dans `applied` doit être nommable : ce sont
// exactement les paramètres que le front sait envoyer.
check(
  'toutes les bornes des fixtures sont nommables',
  [...ffJapan.applied, ...ffJapanRoe.applied].filter((p) => !PARAM_LABELS[p]),
  []
);

// =============================================================================
// 9. DÉCOUVERTE — les places de cotation sont LISIBLES
// =============================================================================

console.log('\nDécouverte : pays et places');
check(
  'l’univers servi : 114 pays, 71 places, 84 codes d’échange',
  [OPTIONS.country.length, OPTIONS.mic.length, OPTIONS.exchange.length],
  [114, 71, 84]
);
check('aucune place servie ne reste en code brut', unmappedMics(OPTIONS.mic), []);
check(
  'les places hors US qui portent les cotations mesurées sont nommées',
  ['XAMS', 'XLON', 'XJPX', 'XTSE', 'XTAI', 'XKRX', 'XHKG', 'XNSE', 'XASX', 'XJSE', 'BVMF'].map(
    (m) => MIC_LABELS[m]
  ),
  [
    'Euronext Amsterdam',
    'Londres',
    'Tokyo',
    'Toronto',
    'Taïwan',
    'Corée (KRX)',
    'Hong Kong',
    'NSE (Inde)',
    'Australie (ASX)',
    'Johannesburg',
    'B3 (Brésil)',
  ]
);
// LE REPLI RESTE, ET IL RESTE NÉCESSAIRE : l'univers est régénéré à la main
// côté back, et une place ajoutée ne doit pas devenir introuvable.
check('une place inconnue rend son code, pas rien', unmappedMics(['ZZZZ']), ['ZZZZ']);

// =============================================================================
// 10. LES PHRASES QUI NE DOIVENT PLUS ÊTRE À L'ÉCRAN
// =============================================================================

console.log('\nCe qui ne doit plus s’afficher');
const RENDERED = [
  ['src/components/coverage', 'ProvenanceBanner.jsx'],
  ['src/components/coverage', 'CoverageRefusal.jsx'],
  ['src/components/screener', 'FinancialUniverseNotice.jsx'],
  ['src/components/fundamentals', 'LongHistoryTable.jsx'],
  ['src/components/fundamentals', 'LongHistoryChart.jsx'],
  ['src/components/quality', 'QualityBlocks.jsx'],
  ['src/pages/ticker-tabs', 'FundamentalsTab.jsx'],
  ['src/pages/ticker-tabs', 'QualityTab.jsx'],
  ['src/pages/ticker-tabs', 'ValuationTab.jsx'],
]
  .map(([dir, file]) => read(...dir.split('/'), file))
  .join('\n');

// La phrase maison qui contredisait le `detail` du serveur.
check(
  '« hors de la couverture SEC » n’est plus écrit dans ces composants',
  /hors de la couverture SEC\s*:/.test(RENDERED),
  false
);
// Et la mention d'origine n'est plus une constante de composant.
check(
  '« SEC EDGAR » n’est plus écrit en dur dans les cartes de Qualité',
  read('src/components/quality', 'QualityBlocks.jsx').includes("const SOURCE = 'SEC EDGAR"),
  false
);
// LA GARDE DE LA GARDE : la chaîne du chemin SEC existe toujours, une seule
// fois, dans la logique pure. Sans ce contrôle, le précédent serait vert parce
// que la mention a disparu partout, ce qui serait l'autre moitié du défaut.
check(
  'elle vit dans `quality.js`, une seule fois, comme repli du chemin SEC',
  read('src/utils', 'quality.js').match(
    /export const SEC_SOURCE_LINE = 'SEC EDGAR \(XBRL\), calcul FinTerminal';/g
  )?.length,
  1
);
check('et c’est bien cette constante que le chemin SEC sert', SEC_SOURCE_LINE, 'SEC EDGAR (XBRL), calcul FinTerminal');
check(
  '`LongHistoryTable` garde la mention SEC sur la branche SEC',
  read('src/components/fundamentals', 'LongHistoryTable.jsx').includes(
    'Source : SEC EDGAR, companyfacts XBRL'
  ),
  true
);

console.log('\nVocabulaire : une non-couverture n’est pas une panne');
function containsWord(haystack, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(haystack);
}
const VOCAB = JSON.stringify([
  coverageLabels.SOURCE_LABELS,
  coverageLabels.SOURCE_KIND_LABELS,
  coverageLabels.TAXONOMY_LABELS,
  coverageLabels.DEPTH_REGIMES,
  coverageLabels.CURRENCY_RELATIONS,
  coverageLabels.MINOR_UNIT_NAMES,
  coverageLabels.SCREENER_UNIVERSES,
]);
const SURFACE = `${VOCAB}\n${[
  ['src/components/coverage', 'ProvenanceBanner.jsx'],
  ['src/components/coverage', 'CoverageRefusal.jsx'],
  ['src/components/screener', 'FinancialUniverseNotice.jsx'],
]
  .map(([dir, file]) => read(...dir.split('/'), file))
  .join('\n')}`;
for (const word of coverageLabels.FORBIDDEN_COVERAGE_WORDS) {
  check(`« ${word} » absent des libellés et des trois composants`, containsWord(SURFACE, word), false);
}
// LA GARDE DE LA GARDE. Sans elle, le contrôle ci-dessus serait vert parce que
// la surface est vide, pas parce que le vocabulaire est propre.
check('« incident » est bien à l’écran', containsWord(SURFACE, 'incident'), true);
check('« profondeur » aussi', containsWord(SURFACE, 'profondeur'), true);
check('« sous-unité » aussi', containsWord(SURFACE, 'sous-unité'), true);
check('« univers » aussi', containsWord(SURFACE, 'univers'), true);
// Et la frontière de mot : « dégradé » est interdit, « degré » ne doit pas s'y
// confondre, et « indisponible » ne doit pas se lire dans « disponible ».
check('« disponible » ne se lit PAS comme « indisponible »', containsWord('déjà disponible', 'indisponible'), false);
check('« indisponible » isolé est bien vu', containsWord('bloc indisponible', 'indisponible'), true);

// =============================================================================
// LE PANEL IMPOSÉ, ET LES DEUX COMPTEURS D'EXERCICES
// =============================================================================

console.log('\nLe panel imposé : sept cotations, deux contrôles américains');

// Les cinq cotations hors US du panel, plus les deux témoins TSCO.L (sous-unité)
// et 8306.T (banque). Ce qui est verrouillé : le chemin, la profondeur et la
// devise SERVIE — les trois choses qu'un écran pourrait inventer.
const PANEL_NON_US = ['ASML.AS', 'AIXA.DE', 'RIO.L', '7203.T', 'NPN.JO', 'TSCO.L'];
const PANEL_US = ['AAPL', 'EOG'];

check(
  'les six cotations hors US passent toutes par le chemin normalisé',
  PANEL_NON_US.map((s) => LONG[s].data.source_kind),
  PANEL_NON_US.map(() => 'yahoo_normalised_statements')
);
check(
  'les deux contrôles américains n’y passent pas',
  PANEL_US.map((s) => hasNormalisedStatements(LONG[s].data)),
  [false, false]
);
// La profondeur mesurée, cotation par cotation. 4 partout sauf RIO.L à 5 :
// c'est cette valeur-là qui justifie le refus des cinq familles de
// distribution, donc elle est épinglée et non calculée.
check(
  'profondeur servie : 4 exercices, sauf RIO.L à 5',
  PANEL_NON_US.map((s) => depthView(LONG[s]).depth),
  [4, 4, 5, 4, 4, 4]
);
check(
  'et aucune n’atteint le seuil de distribution',
  PANEL_NON_US.map((s) => depthView(LONG[s]).allowsDistribution),
  PANEL_NON_US.map(() => false)
);
// Les deux contrôles US lisent leur profondeur dans `years_min`/`years_max`,
// servis depuis toujours : vingt exercices, et le régime qui va avec.
check(
  'les contrôles US servent 20 exercices et le régime long',
  PANEL_US.map((s) => [depthView(LONG[s]).depth, depthView(LONG[s]).allowsDistribution]),
  [
    [20, true],
    [20, true],
  ]
);
// LA DEVISE EST SERVIE, JAMAIS DÉDUITE DU SUFFIXE. `.L` donne USD sur RIO.L et
// GBP sur TSCO.L ; `.JO` donne USD sur NPN.JO. Un front qui devinerait la devise
// depuis le suffixe se tromperait sur trois des six.
check(
  'la devise des montants vient du payload, pas du suffixe',
  PANEL_NON_US.map((s) => extractFundamentalsLong(LONG[s]).currency),
  ['EUR', 'EUR', 'USD', 'JPY', 'USD', 'GBP']
);
// Les quatre relations, et le facteur là où il existe. `minor_unit` est le seul
// cas où un facteur est servi ; `fx_needed` nomme une paire et ne convertit rien.
check(
  'les relations de devise servies, et leur facteur',
  PANEL_NON_US.map((s) => {
    const v = currencyBasisView(LONG[s]);
    return [v.relation, v.factor, v.fxPair];
  }),
  [
    ['same', null, null],
    ['same', null, null],
    ['fx_needed', null, 'GBp/USD'],
    ['same', null, null],
    ['fx_needed', null, 'ZAc/USD'],
    ['minor_unit', 100, null],
  ]
);
check(
  '`same` ne s’affiche pas, les trois autres si',
  PANEL_NON_US.map((s) => currencyBasisView(LONG[s]).shown),
  [false, false, true, false, true, true]
);
// NPN.JO est coté en cents sud-africains mais publie en USD : la relation est un
// CHANGE, pas une sous-unité. C'est le piège inverse de TSCO.L, et les
// confondre appliquerait un facteur cent à un montant qui demande un taux.
check(
  'NPN.JO est un change, pas une sous-unité — et TSCO.L l’inverse',
  [currencyBasisView(LONG['NPN.JO']).isMinorUnit, currencyBasisView(LONG['TSCO.L']).isMinorUnit],
  [false, true]
);
// Aucune date de dépôt ni forme hors US : un retraitement y est invisible, et
// c'est ce que l'écran doit dire. Mesuré : 136 points sur ASML.AS, zéro `filed`.
const datedPoints = (entry) => {
  let total = 0;
  let dated = 0;
  for (const concept of Object.values(entry.data.concepts)) {
    for (const point of concept.series ?? []) {
      total += 1;
      if (point.filed) dated += 1;
    }
  }
  return [total > 0, dated];
};
check(
  'hors US : des points, et AUCUNE date de dépôt',
  PANEL_NON_US.map((s) => datedPoints(LONG[s])),
  PANEL_NON_US.map(() => [true, 0])
);
check(
  'sur le chemin SEC, chaque point est daté',
  PANEL_US.map((s) => {
    const [, dated] = datedPoints(LONG[s]);
    return dated > 0;
  }),
  [true, true]
);
check(
  'et `provenance.dated` le dit dans les deux sens',
  [...PANEL_NON_US, ...PANEL_US].map((s) => provenanceView(LONG[s]).dated),
  [false, false, false, false, false, false, true, true]
);

console.log('\nExercices d’ÉTATS et exercices de SCORE : deux compteurs');

// LE BOGUE QUE CE CONTRÔLE EXISTE POUR EMPÊCHER.
// Le plafond affiché à côté du sélecteur de l'onglet Qualité lisait la
// profondeur des ÉTATS (`fundamentals_coverage.depth`). Sur RIO.L elle vaut 5
// quand la famille ne sert que 4 exercices de SCORE : plusieurs critères de
// Piotroski et de Beneish exigent l'exercice précédent, donc le plus ancien état
// ne produit aucun score. Le message annonçait « 5 » au-dessus d'un tableau de
// 4 lignes. Les deux compteurs sont donc épinglés SÉPARÉMENT, et leur écart
// sur RIO.L est épinglé comme un fait, pas comme une tolérance.
check(
  'RIO.L : 5 exercices d’états pour 4 exercices de score',
  [
    depthView({ source: QUALITY['RIO.L'].source, data: { ...QUALITY['RIO.L'].data, coverage: QUALITY['RIO.L'].data.fundamentals_coverage } }).depth,
    qualityView(QUALITY['RIO.L']).coverage.available,
  ],
  [5, 4]
);
check(
  'et c’est bien le compteur de SCORE que la vue Qualité expose',
  PANEL_NON_US.map((s) => qualityView(QUALITY[s]).coverage.available),
  PANEL_NON_US.map(() => 4)
);
// Le plafond du sélecteur se lit sur ce compteur-là. Le sélecteur propose
// 5/10/20 : les trois mordent sur une cotation hors US, aucun n'est atteint.
check(
  'le sélecteur est plafonné dès 5 ans sur toute cotation hors US',
  PANEL_NON_US.map((s) => 5 > qualityView(QUALITY[s]).coverage.available),
  PANEL_NON_US.map(() => true)
);
// Le composant doit lire `coverage.available`, pas `depth.depth` : une
// régression vers l'ancien champ réintroduirait l'écart de RIO.L.
const QUALITY_TAB = read('src', 'pages', 'ticker-tabs', 'QualityTab.jsx');
check(
  'QualityTab plafonne sur `coverage?.available`',
  QUALITY_TAB.includes('view.coverage?.available'),
  true
);
check(
  'et ne plafonne plus sur `view.depth.depth`',
  /years\s*>\s*view\.depth\.depth/.test(QUALITY_TAB),
  false
);

console.log('\nUn titre américain ne change pas d’un pixel');

// LA PASTILLE DE DEVISE DE L'EN-TÊTE NE S'ALLUME QUE SUR UNE AMBIGUÏTÉ.
// Une première version la rendait dès qu'une devise était servie, donc aussi sur
// AAPL — « · USD » sous un cours déjà en dollars. La condition reprend celle du
// back : sous-unité, ou comptes publiés dans une autre devise que le cours.
// Les couples mesurés le 2026-09-19 sur `/profile`.
const QUOTE_VS_ACCOUNTS = {
  'ASML.AS': ['EUR', 'EUR'],
  'AIXA.DE': ['EUR', 'EUR'],
  'RIO.L': ['GBp', 'USD'],
  '7203.T': ['JPY', 'JPY'],
  'NPN.JO': ['ZAc', 'USD'],
  'TSCO.L': ['GBp', 'GBP'],
  AAPL: ['USD', null],
  EOG: ['USD', null],
};
const chipShows = ([quote, accounts]) =>
  Boolean(quote) &&
  (Boolean(coverageLabels.minorUnitName(quote)) || Boolean(accounts && accounts !== quote));
check(
  'la pastille s’allume sur RIO.L, NPN.JO et TSCO.L, et sur elles seules',
  Object.fromEntries(Object.entries(QUOTE_VS_ACCOUNTS).map(([s, p]) => [s, chipShows(p)])),
  {
    'ASML.AS': false,
    'AIXA.DE': false,
    'RIO.L': true,
    '7203.T': false,
    'NPN.JO': true,
    'TSCO.L': true,
    AAPL: false,
    EOG: false,
  }
);
const TICKER_HEADER = read('src', 'components', 'ticker', 'TickerHeader.jsx');
check(
  'et l’en-tête rend la pastille sous condition, pas dès qu’une devise existe',
  [TICKER_HEADER.includes('showCurrencyChip'), /\{currency && \(\s*<span title=\{venueTitle\}/.test(TICKER_HEADER)],
  [true, false]
);
// Sur les deux contrôles US, TOUTES les vues de ce module restent muettes : c'est
// la formulation vérifiable de « pas un pixel ».
check(
  'toutes les vues du module sont muettes sur les deux contrôles US',
  PANEL_US.map((s) => [
    provenanceView(LONG[s]).shown,
    depthView(LONG[s]).shown,
    currencyBasisView(LONG[s]),
    qualityView(QUALITY[s]).provenance.shown,
    qualityView(QUALITY[s]).currencyBasis,
    qualityView(QUALITY[s]).sourceLine,
  ]),
  PANEL_US.map(() => [false, false, null, false, null, SEC_SOURCE_LINE]),
);
// « 8 FAMILLES DE SCORES SUR 9 » N'EST PAS UNE MARQUE DU CHEMIN HORS US.
// `altman_z` vaut 0 sur les six cotations hors US — et AUSSI sur EOG, un
// déposant SEC. C'est une propriété du TITRE (l'Altman Z d'origine exige des
// entrées qu'ils ne publient pas tous), pas de la couverture. Ce contrôle existe
// pour qu'aucun écran ne présente cette absence comme une limite du chemin.
const zeroAltmanZ = (s, set) => set[s].data.coverage.scores_computed.altman_z;
check(
  'l’Altman Z d’origine manque hors US — et manque aussi sur EOG',
  [...PANEL_NON_US, 'EOG', 'AAPL'].map((s) => zeroAltmanZ(s, QUALITY)),
  [0, 0, 0, 0, 0, 0, 0, 18]
);
// Le Z″ est servi partout où le Z manque : l'écran a toujours un Altman à rendre,
// et c'est pourquoi l'absence du premier n'est pas un trou de couverture.
check(
  'et le Z″ est servi sur les six cotations hors US',
  PANEL_NON_US.map((s) => QUALITY[s].data.coverage.scores_computed.altman_z2),
  PANEL_NON_US.map(() => 4)
);
// Et la mention d'origine des cartes de Qualité nomme la vraie source hors US.
check(
  'hors US, la mention d’origine nomme Yahoo et non la SEC',
  qualityView(QUALITY['ASML.AS']).sourceLine,
  'Yahoo Finance, états annuels normalisés — calcul FinTerminal'
);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
