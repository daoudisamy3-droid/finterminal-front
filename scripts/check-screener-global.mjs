/**
 * Vérification de « Screener › Présélection mondiale » (`/screener/global`).
 *
 * Le dépôt n'a pas de lanceur de tests et aucune dépendance de rendu React
 * n'est installée : la logique vit donc dans `src/utils/globalScreener.js`, en
 * fonctions PURES, comme `benchmarkComposition.js`, `nonUsCoverage.js` et
 * `discovery.js`. Les composants ne sont qu'un rendu au-dessus, et ce contrôle
 * les grep.
 *
 * ## D'OÙ VIENNENT LES FIXTURES, ET POURQUOI AUCUNE N'EST IMAGINÉE
 *
 *   scripts/fixtures/screener_global_2026_10_04.json
 *
 * Dix-neuf entrées, chacune étant le CORPS HTTP d'un appel réel à la route
 * `/api/v1/screener/global` de la branche back `feat/global-screener` (PR #149),
 * exécutée en vrai au-dessus d'un posteur qui rejoue les seize réponses RÉELLES
 * de la source figées dans `tests/fixtures/global_screener/` de cette branche
 * (`python scripts/measure_global_screener.py fixtures`). La forme servie est
 * donc celle du back au caractère près, statut HTTP compris — et ce sont les
 * MÊMES octets que le front recevra quand la PR sera en production.
 *
 * Trois provenances à connaître avant de s'étonner d'un nombre :
 *
 * 1. `full_par_leverage`, `jpx_leverage_coverage`, `zero_bornes_trop_etroites`
 *    et `zero_page_au_dela_du_total` sont servies par une égalité EXACTE entre
 *    la requête bâtie par la route et celle enregistrée avec la réponse. Rien
 *    n'est approché : une requête qu'aucune fixture ne couvre fait échouer la
 *    capture.
 * 2. `lse_minor_unit`, `jnb_minor_unit` et `jpx_unfiltered_banks` rejouent une
 *    réponse enregistrée avec une clause sonde toujours vraie
 *    (`intradaymarketcap > -1e15`, qui sélectionne les lignes PORTANT une
 *    capitalisation). Les lignes et leurs unités sont donc réelles ; le
 *    `scope_total` de ces trois entrées est le total de cette requête-là
 *    (3 100, 415, 3 786) et non celui du périmètre nu — d'où 3 786 et non
 *    3 834 sur JPX. Aucune assertion de ce fichier ne leur fait dire autre
 *    chose.
 * 3. `zero_aucune_ligne_ne_porte_le_critere` est la SEULE combinaison
 *    construite, et c'est une mesure contraire au cahier des charges : AUCUNE
 *    capture réseau de la branche back ne produit ce `zero_reason`. Ses trois
 *    nombres viennent chacun d'une réponse réelle — 885 du périmètre `PAR`, 0
 *    de la page, 0 du comptage de critère — et la source rend bien `total: 0`
 *    en statut 200 sur un comptage sans ligne. La combinaison est assemblée,
 *    aucune valeur ne l'est.
 *
 * ## LES MESURES QUI CONTREDISENT LE CAHIER DES CHARGES, ÉPINGLÉES ICI
 *
 * 1. **27 bornes, pas 23.** Le document de décision du back intitule sa section
 *    « Les 23 bornes » — c'est le nombre de LIGNES de son tableau, pas celui
 *    des paramètres : six critères y partagent une ligne en `min`/`max`.
 *    `/options` en sert 27, et c'est 27 qu'il faut dessiner.
 * 2. **Une ligne porte `market`, pas `region`.** Le §2.3 du même document
 *    liste `region` dans les clés d'une ligne ; le modèle servi porte `market`
 *    (`fr_market`, `jp_market`), et le code de région demandé est servi
 *    ailleurs, dans `scope`.
 * 3. **TROIS des sept `zero_reason` sont inatteignables par HTTP.** La route
 *    refuse en 422 une région, une place ou une industrie déclarée-mais-muette
 *    AVANT d'appeler la source, donc `region_sans_ligne_chez_yahoo`,
 *    `place_sans_ligne_chez_yahoo` et `industrie_sans_ligne_chez_yahoo`
 *    arrivent au front comme DÉTAIL DE REFUS et jamais comme `zero_reason`.
 *    Les sept sont libellés quand même, et ce fichier épingle les deux faits.
 * 4. **`detail` d'un 422 a DEUX formes.** Une chaîne quand la route refuse, une
 *    LISTE d'erreurs pydantic quand c'est la validation de FastAPI
 *    (`limit=251`). Ne lire que la première laisse l'écran muet sur la seconde.
 * 5. **`market_cap_unit_rule` vaut `devise_de_cotation` sur la MAJORITÉ des
 *    lignes**, pas sur un cas limite : toute cotation qui n'est pas en
 *    sous-unité est dans ce cas, EUR et JPY compris. « L'unité majeure n'a pas
 *    été mesurée » est donc l'état NORMAL, et l'écran doit le dire sans le
 *    dramatiser.
 *
 *     node scripts/check-screener-global.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  SCOPE_FIELDS,
  SCOPE_FIELD_LABELS,
  contractView,
  coverageLine,
  coverageView,
  criteriaIndex,
  deadValuesLine,
  filterDisplay,
  filtersAppliedView,
  itemsView,
  perShareUnit,
  optionsView,
  paginationView,
  reasonFor,
  refusalView,
  refusedGroups,
  scopeView,
  unavailableView,
  zeroView,
} from '../src/utils/globalScreener.js';
import {
  BANK_COVERAGE_MEASURE,
  CAP_UNIT_RULE_LABELS,
  COLUMN_LABELS,
  CRITERION_UNIT_LABELS,
  FIELD_UNAVAILABLE_LABELS,
  REFUSAL_REASON_LABELS,
  ROUTE_UNAVAILABLE_LABELS,
  SORT_LABELS,
  YAHOO_SECTOR_LABELS,
  ZERO_REASON_LABELS,
  ZERO_REASON_LEVERS,
  capUnitRuleLabel,
  fieldUnavailableLabel,
  refusalReasonLabel,
  regionLabel,
  routeUnavailableLabel,
  sortLabel,
  yahooSectorLabel,
  zeroReasonLabel,
} from '../src/components/screener/globalScreenerLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'screener_global_2026_10_04.json'), 'utf-8')
);

const body = (name) => F[name].body;
const status = (name) => F[name].http_status;

const SRC = (name) => readFileSync(join(HERE, '..', 'src', name), 'utf-8');

/**
 * LE CODE, SANS SES COMMENTAIRES — c'est lui qu'on grep pour le vocabulaire.
 *
 * Les en-têtes de ce chantier NOMMENT ce qu'ils interdisent (« aucune colonne
 * de dette nette / EBITDA », « pas de score »). Greper la source brute
 * épinglerait donc la documentation de la règle au lieu de sa violation, et la
 * seule issue serait d'écrire une doc qui ne dit pas de quoi elle parle. Les
 * littéraux, eux, sont conservés : ce sont eux qui atteignent l'écran.
 */
function code(name) {
  return SRC(name)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, '$1');
}

/**
 * LE SEPARATEUR DE MILLIERS FRANCAIS EST UNE ESPACE FINE INSECABLE (U+202F).
 *
 * Mesure : `Intl.NumberFormat('fr-FR')` rend 3 596,50 avec un U+202F entre le
 * 3 et le 5, pas une espace ordinaire. Une assertion qui epingle une chaine
 * tapee au clavier echoue donc sur un affichage JUSTE — et le message
 * d'echec montre deux chaines identiques a l'oeil, ce qui est exactement le
 * genre de faux rouge qui fait desactiver un controle. Les assertions de
 * CHAINE normalisent donc les espaces insecables ; celles de VALEUR restent au
 * bit pres.
 */
function plain(text) {
  return typeof text === 'string' ? text.replace(/[\u00a0\u202f\u2009]/g, ' ') : text;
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

const FILES = [
  'utils/globalScreener.js',
  'components/screener/globalScreenerLabels.js',
  'components/screener/GlobalScreenerPanel.jsx',
  'components/screener/GlobalScreenerTable.jsx',
  'hooks/useGlobalScreener.js',
];
const SOURCES = FILES.map((name) => [name, code(name)]);
const LOGIC = code('utils/globalScreener.js');
const LABELS = code('components/screener/globalScreenerLabels.js');
const PANEL = code('components/screener/GlobalScreenerPanel.jsx');
const TABLE = code('components/screener/GlobalScreenerTable.jsx');

// =============================================================================
// 0. CONTRÔLE DU CONTRÔLE — un grep accentué qui rend 0 en silence
// =============================================================================
//
// MESURÉ LE 2026-10-04 PAR UN AUTRE CHANTIER FRONT : sous Git Bash, un `é`
// dans une classe de caractères ne matche rien, et TROIS scripts `check:*` du
// dépôt comptaient silencieusement zéro. Ce contrôle-ci tourne sous Node, où
// une chaîne est en UTF-16 — mais la règle vaut quand même : un grep qui peut
// rendre 0 parce qu'il ne sait pas lire doit être prouvé AVANT d'être cru.
//
// Les quatre assertions ci-dessous échouent si la lecture des accents casse.

console.log('\nLe contrôle sait lire les accents — sinon ses zéros ne valent rien');

check('un `é` est bien lu dans la logique', /périmètre/.test(LOGIC), true);
check('et dans les libellés', /[é]/.test(LABELS), true);
check('et dans le JSX du panneau', /[è]/u.test(PANEL), true);
check(
  'une classe de caractères accentuée matche réellement',
  /[eé]troites/.test('bornes_trop_etroites') && /[eé]troites/.test('étroites'),
  true
);

// =============================================================================
// 1. LA FORME SERVIE — un objet NU, et ses champs de contrat
// =============================================================================

console.log('\nLa forme servie — pas d’enveloppe `{source, data}`');

const FULL = body('full_par_leverage');

check('le statut du chemin heureux', status('full_par_leverage'), 200);
check('aucune enveloppe `data`', 'data' in FULL, false);
check(
  'les blocs sont à la RACINE',
  ['items', 'total', 'scope', 'scope_total', 'filters_applied', 'criteria_coverage'].every(
    (key) => Object.hasOwn(FULL, key)
  ),
  true
);

const contract = contractView(FULL);
check('`source` est servi', contract.source, 'yahoo_screener');
check(
  '`source_kind` dit que c’est une API interne',
  contract.sourceKind,
  'unofficial_yahoo_internal_api'
);
check('et il a son libellé', typeof contract.sourceKindLabel, 'string');
check('`referential` est servi', contract.referential, 'yahoo_listing_level');
check(
  'et son libellé dit que les deux totaux ne s’additionnent pas',
  /ne s’additionne pas/.test(contract.referentialLabel),
  true
);
check('la note du back est servie', typeof contract.note, 'string');
check(
  'et elle cite le document de mesure — un chiffre servi sans mesure est interdit',
  contract.note.includes('docs/phase0/global-screener.md'),
  true
);

// =============================================================================
// 2. AUCUNE COLONNE DE CRITÈRE — LA RÈGLE N°1, VÉRIFIÉE PAR LA DONNÉE
// =============================================================================
//
// `criterion_values_served` vaut `false` sur CHAQUE réponse, et le vaudra
// toujours : la clé `fields` du corps POST est ignorée par la source. Une
// colonne « dette nette / EBITDA » serait donc vide ou à zéro — un faux.
//
// Le contrôle ne lit pas une liste de noms écrite ici : il prend les 27
// critères et les 14 champs amont que `/options` SERT, et exige qu'aucun
// n'apparaisse ni comme colonne, ni comme clé de ligne, ni comme accès `row.`
// dans le JSX du tableau. Un critère ajouté en amont est donc couvert sans
// qu'on touche à ce fichier.

console.log('\nAucune colonne de critère — ni en libellé, ni en clé, ni en accès');

const OPTIONS = body('options');
const OPT = optionsView(OPTIONS);

check('`criterion_values_served` est `false`', FULL.criterion_values_served, false);
check(
  'et il l’est sur TOUTES les réponses 200 servies',
  Object.entries(F)
    .filter(([, entry]) => entry.http_status === 200 && 'criterion_values_served' in entry.body)
    .every(([, entry]) => entry.body.criterion_values_served === false),
  true
);
check(
  'la raison est servie',
  FULL.criterion_values_reason,
  'valeur_de_critere_non_rendue_par_yahoo'
);
check(
  'et l’écran la construit depuis le champ, jamais en dur',
  contract.criterionValuesLabel,
  FIELD_UNAVAILABLE_LABELS.valeur_de_critere_non_rendue_par_yahoo
);
check(
  'le JSX lit `criterionValuesServed === false` — la VALEUR d’échec, pas une inégalité',
  /criterionValuesServed === false/.test(PANEL),
  true
);

const CRITERION_NAMES = OPT.criteria.map((c) => c.criterion);
const YAHOO_FIELDS = [...new Set(OPT.criteria.map((c) => c.yahooField))];

check('27 bornes servies — et non 23', CRITERION_NAMES.length, 27);
// MESURE CONTRAIRE A MON ATTENTE, et c'est le code qui a raison : 22 champs
// amont pour 27 bornes, parce que CINQ champs portent une paire min/max
// (dette nette/EBITDA, rentabilite des capitaux propres, liquidite generale,
// cours/benefice, rendement du dividende). Le back ne compte donc QU'UNE fois
// chacun dans `criteria_coverage` : poser deux fois la meme question couterait
// un aller-retour pour rien.
check('pour 22 champs amont distincts \u2014 cinq champs portent une paire min/max', YAHOO_FIELDS.length, 22);
check('et 27 \u2212 22 = 5 paires', CRITERION_NAMES.length - YAHOO_FIELDS.length, 5);
check(
  'aucun nom de critère n’est une colonne du tableau',
  CRITERION_NAMES.filter((name) => Object.hasOwn(COLUMN_LABELS, name)),
  []
);
check(
  'aucun champ amont non plus',
  YAHOO_FIELDS.filter((field) => Object.hasOwn(COLUMN_LABELS, field)),
  []
);

const ROW_KEYS = Object.keys(itemsView(FULL).rows[0]);
check(
  'aucune clé de ligne ne porte un nom de critère',
  CRITERION_NAMES.filter((name) => ROW_KEYS.includes(name)),
  []
);
// Et la version camelCase, qui est celle qu'on écrirait d'instinct dans le JSX.
const camel = (snake) => snake.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
check(
  'ni leur forme camelCase',
  CRITERION_NAMES.map(camel).filter((name) => ROW_KEYS.includes(name)),
  []
);
check(
  'aucun accès `row.<critère>` dans le JSX du tableau',
  [...CRITERION_NAMES, ...CRITERION_NAMES.map(camel)].filter((name) =>
    new RegExp(`row\\.${name}\\b`).test(TABLE)
  ),
  []
);
check(
  'et aucun champ amont écrit dans le JSX',
  YAHOO_FIELDS.filter((field) => TABLE.includes(field)),
  []
);
// LE COMPTE BRUT, celui du rapport. Les six noms de critère les plus
// « évidents » à mettre en colonne, comptés sur le CODE du tableau.
const OBVIOUS_COLUMNS = [
  'net_debt_to_ebitda',
  'netDebtToEbitda',
  'roe',
  'roic',
  'gross_margin',
  'grossMargin',
  'ebitda_margin',
  'interest_coverage',
  'interestCoverage',
  'quick_ratio',
  'current_ratio',
];
check(
  'les onze écritures évidentes d’une colonne de critère : zéro occurrence',
  OBVIOUS_COLUMNS.map((name) => (TABLE.match(new RegExp(name, 'g')) || []).length),
  OBVIOUS_COLUMNS.map(() => 0)
);
check(
  'les seize colonnes dessinées sont TOUTES de la cotation',
  Object.keys(COLUMN_LABELS).length,
  16
);
check(
  'et chacune existe dans la ligne servie ou dans sa vue',
  Object.keys(COLUMN_LABELS).filter(
    (key) => !Object.hasOwn(FULL.items[0], key) && !ROW_KEYS.includes(camel(key))
  ),
  []
);

// `filters_applied` est ce qui s'affiche EN RETOUR : « voilà ce que j'ai
// demandé », jamais « voilà ce que ça vaut ».
console.log('\nCe qui revient à l’écran est `filters_applied`, pas une valeur');

const applied = filtersAppliedView(FULL, OPT.criteria);
check('deux bornes demandées', applied.count, 2);
check(
  'la première est un PLAFOND de rapport',
  [applied.rows[0].criterion, applied.rows[0].operatorLabel, applied.rows[0].unit],
  ['net_debt_to_ebitda_max', 'plafond', 'rapport']
);
check('affichée « plafond 3,00 »', applied.rows[0].display, 'plafond 3,00');
check(
  'la seconde est un PLANCHER de pourcentage',
  [applied.rows[1].criterion, applied.rows[1].operatorLabel, applied.rows[1].unit],
  ['roe_min', 'plancher', 'pourcentage']
);
check('affichée « plancher 10,00 % »', applied.rows[1].display, 'plancher 10,00 %');
check(
  'le libellé vient de `/options`, pas d’une table recopiée',
  applied.rows[0].label,
  criteriaIndex(OPT.criteria).net_debt_to_ebitda_max.label
);
check(
  'sans `/options`, aucun libellé n’est inventé',
  filtersAppliedView(FULL, null).rows[0].label,
  null
);
check('le champ amont reste disponible pour l’infobulle', applied.rows[0].yahooField, 'netdebtebitda.lasttwelvemonths');
check('une réponse sans borne n’affiche rien', filtersAppliedView(body('lse_minor_unit'), OPT.criteria).any, false);
check(
  'et l’unité d’un pourcentage est dans la phrase, pas supposée',
  filterDisplay({ operator: 'gt', value: 50, unit: 'pourcentage' }),
  'plancher 50,00 %'
);
check(
  'un rapport ne porte PAS de « % » — le piège des deux unités',
  filterDisplay({ operator: 'lt', value: 0.5, unit: 'rapport' }),
  'plafond 0,50'
);

// =============================================================================
// 3. DEUX UNITÉS, JAMAIS UNE — ET UNE TROISIÈME DEVISE QUI N'EN EST PAS UNE
// =============================================================================

console.log('\nDeux unités par ligne, et `reporting_currency` n’est l’unité de rien');

const LSE = itemsView(body('lse_minor_unit'));
const shel = LSE.rows.find((row) => row.symbol === 'SHEL.L');

check('dix lignes servies sur LSE', LSE.count, 10);
check('SHEL.L cote en sous-unité', shel.priceUnit, 'GBp');
check('affiché « 3 596,50 GBp » — le code servi, après le montant', plain(shel.priceDisplay), '3 596,50 GBp');
check('et PAS « £ 3 596,50 », qui serait faux d’un facteur cent', shel.priceDisplay.includes('£'), false);
check('sa capitalisation porte l’unité MAJEURE', shel.marketCapUnit, 'GBP');
check('affichée « 204,92 Md GBP »', plain(shel.marketCapDisplay), '204,92 Md GBP');
check(
  'la règle d’unité est MESURÉE sur cette ligne',
  shel.capUnitRule,
  'unite_majeure_mesuree'
);
check('donc le drapeau le dit', shel.capUnitMeasured, true);
check('et la capitalisation N’EST PAS sans unité, contrairement au reste du dépôt', shel.marketCapDisplay.endsWith('GBP'), true);
check('la devise de PUBLICATION est un troisième code', shel.reportingCurrency, 'USD');
check('elle diffère de celle de la capitalisation, et c’est signalé', shel.reportingDiffers, true);
check(
  'les trois codes de la ligne sont bien trois',
  new Set([shel.priceUnit, shel.marketCapUnit, shel.reportingCurrency]).size,
  3
);

const JNB = itemsView(body('jnb_minor_unit'));
check('JNB cote en ZAc', JNB.rows[0].priceUnit, 'ZAc');
check('et capitalise en ZAR', JNB.rows[0].marketCapUnit, 'ZAR');
check('règle mesurée là aussi', JNB.rows[0].capUnitRule, 'unite_majeure_mesuree');
check(
  'les cinq lignes de JNB sont en sous-unité',
  JNB.subUnitQuotes,
  5
);
check(
  'et aucune n’a d’unité de capitalisation non mesurée',
  JNB.unmeasuredCapUnits,
  0
);

// F164-2 — BPA ET ACTIF NET PAR ACTION : l'unité MAJEURE, jamais la sous-unité.
console.log('\nBPA et actif net par action d’une cotation en sous-unité (F164-2)');

// La mesure, rejouée sur la fixture de la vraie route : cours/100 ÷ BPA = P/E
// servi, cours/100 ÷ actif net = P/B servi, donc ces deux montants sont en
// unité majeure. Quatorze lignes à sous-unité, aucune ne fait exception.
const subUnitRaw = [...body('lse_minor_unit').items, ...body('jnb_minor_unit').items].filter(
  (i) => ['GBp', 'ZAc'].includes(i.price_unit)
);
const near = (a, b) => Math.abs(a - b) <= 1e-4 * Math.abs(b);
check(
  'cours/100 ÷ BPA = P/E servi, sur chaque ligne à sous-unité qui porte les deux',
  subUnitRaw
    .filter((i) => i.eps_trailing_12m > 0 && i.pe_trailing)
    .every((i) => near(i.price / 100 / i.eps_trailing_12m, i.pe_trailing)),
  true
);
check(
  'cours/100 ÷ actif net = P/B servi, idem',
  subUnitRaw
    .filter((i) => i.book_value_per_share > 0 && i.price_to_book)
    .every((i) => near(i.price / 100 / i.book_value_per_share, i.price_to_book)),
  true
);
check('plus de dix lignes à sous-unité rejouées', subUnitRaw.length >= 10, true);

check('SHEL.L : le cours reste en GBp', plain(shel.priceDisplay).endsWith('GBp'), true);
check('SHEL.L : le BPA est écrit en livres (£)', plain(shel.epsTrailing12m.display).startsWith('£'), true);
check('SHEL.L : le BPA n’est PAS écrit en GBp', plain(shel.epsTrailing12m.display).includes('GBp'), false);
check(
  'SHEL.L : l’actif net par action est écrit en livres (£)',
  plain(shel.bookValuePerShare.display).startsWith('£'),
  true
);
check('BHG.JO : le BPA est écrit en ZAR, pas en ZAc', plain(JNB.rows[0].epsTrailing12m.display).endsWith('ZAR'), true);
check('BHG.JO : l’actif net est écrit en ZAR', plain(JNB.rows[0].bookValuePerShare.display).endsWith('ZAR'), true);
check(
  'la fourchette sur 52 semaines garde l’unité du cours',
  plain(shel.fiftyTwoWeekHigh.display).endsWith('GBp'),
  true
);
check('une cotation hors sous-unité garde sa devise (TYT.L, yen)', plain(tytEps(LSE)).includes('¥'), true);
check('règle « mesurée » mais capitalisation sans unité : montant nu, jamais la sous-unité', perShareUnit('ZAc', null, 'unite_majeure_mesuree'), null);
check('unité majeure mesurée : reprise telle quelle', perShareUnit('ILA', 'ILS', 'unite_majeure_mesuree'), 'ILS');
check('cotation ordinaire : son code', perShareUnit('EUR', 'EUR', 'devise_de_cotation'), 'EUR');
check('cotation sans code : montant nu', perShareUnit(null, null, null), null);
function tytEps(view) {
  return view.rows.find((row) => row.symbol === 'TYT.L').epsTrailing12m.display;
}

// LA LIGNE QUI N'A PAS D'UNITÉ MESURÉE — et c'est le cas NORMAL, pas un
// cas limite : toute cotation hors sous-unité est dans ce cas.
console.log('\nUne capitalisation dont l’unité majeure n’est PAS mesurée — le cas normal');

const tyt = LSE.rows.find((row) => row.symbol === 'TYT.L');
check('TYT.L est une ligne japonaise sur LSE', [tyt.priceUnit, tyt.market], ['JPY', 'gb_market']);
check('sa capitalisation porte la devise de COTATION', tyt.marketCapUnit, 'JPY');
check('et la règle dit que l’unité majeure n’est pas mesurée', tyt.capUnitRule, 'devise_de_cotation');
check('le drapeau est donc faux', tyt.capUnitMeasured, false);
check('la mention est affichée, pas tue', /unité non mesurée/.test(TABLE), true);
check(
  'le libellé de la règle dit pourquoi',
  capUnitRuleLabel('devise_de_cotation'),
  CAP_UNIT_RULE_LABELS.devise_de_cotation
);
check(
  'les deux règles ont deux libellés DISTINCTS',
  new Set(Object.values(CAP_UNIT_RULE_LABELS)).size,
  2
);
check(
  'et le compte des lignes concernées est servi par la vue',
  LSE.unmeasuredCapUnits,
  1
);
const PAR = itemsView(FULL);
check(
  'sur PAR, les cinq lignes sont dans ce cas — ce n’est pas une exception',
  [PAR.unmeasuredCapUnits, PAR.subUnitQuotes],
  [5, 0]
);
check('leur unité est l’euro, reprise de la cotation', PAR.rows[0].marketCapUnit, 'EUR');
check('affichée « 198,45 Md EUR »', plain(PAR.rows[0].marketCapDisplay), '198,45 Md EUR');
check(
  'et la devise de publication identique n’est PAS signalée — l’identité n’enseigne rien',
  PAR.rows[0].reportingDiffers,
  false
);
check(
  'TTE.PA, lui, publie en dollars et c’est signalé',
  PAR.rows.find((row) => row.symbol === 'TTE.PA').reportingDiffers,
  true
);
check(
  '`aggregateSymbol` n’est JAMAIS utilisé ici : cette route SERT l’unité',
  /aggregateSymbol/.test(LOGIC + TABLE + PANEL),
  false
);
check(
  'et aucune table de sous-unités n’est recopiée dans ce chantier',
  /MINOR_UNIT_CURRENCIES|GBp'|'ZAc'|'KWF'/.test(LOGIC + LABELS),
  false
);

// =============================================================================
// 4. JAMAIS `0` POUR UN `null` — ET JAMAIS UN TIRET NU
// =============================================================================

console.log('\nUn `null` sort en « — » AVEC sa raison servie — jamais un tiret nu');

const jpx = itemsView(body('jpx_leverage_coverage'));
const nouveau = jpx.rows.find((row) => row.symbol === '285A.T');

check(
  'le back nomme l’absence champ par champ',
  body('jpx_leverage_coverage').items[0].unavailable_reasons,
  {
    forward_pe: 'champ_absent_de_la_cotation_yahoo',
    dividend_yield_pct: 'champ_absent_de_la_cotation_yahoo',
  }
);
check('la valeur reste `null`, jamais 0', nouveau.forwardPe.value, null);
check('elle s’affiche « — »', nouveau.forwardPe.display, '—');
check('et surtout pas « 0,00 »', nouveau.forwardPe.display === '0,00', false);
check('la raison est portée par la cellule', nouveau.forwardPe.reason.code, 'champ_absent_de_la_cotation_yahoo');
check('avec son libellé français', nouveau.forwardPe.reason.label, FIELD_UNAVAILABLE_LABELS.champ_absent_de_la_cotation_yahoo);
check('donc le tiret n’est PAS nu', nouveau.forwardPe.dashWithoutReason, false);
check(
  'le rendement absent est au même régime',
  [nouveau.dividendYieldPct.value, nouveau.dividendYieldPct.display, nouveau.dividendYieldPct.dashWithoutReason],
  [null, '—', false]
);
check(
  'une valeur servie, elle, s’affiche',
  [nouveau.peTrailing.display, nouveau.peTrailing.dashWithoutReason],
  ['19,12', false]
);
check(
  'et le drapeau du tiret nu existe pour le jour où le back cesserait de nommer',
  reasonFor({ unavailable_reasons: {} }, 'forward_pe'),
  null
);
// LE DÉFAUT D'À CÔTÉ, NOMMÉ ET NON REPRODUIT : `ValuationTab.jsx` affiche trois
// tirets nus parce que `MetricRow` ne porte pas de prop `reason`. Ce chantier
// n'utilise pas `MetricRow`, et ses cellules portent toutes la leur.
check('aucun `MetricRow` dans ce chantier', /MetricRow/.test(PANEL + TABLE), false);
check(
  'et chaque cellule du tableau passe par un composant qui porte la raison',
  /title=\{[\s\S]*?reason/.test(TABLE),
  true
);
check(
  'une capitalisation absente porte sa raison aussi',
  LSE.rows.find((row) => row.symbol === 'BP-A.L').marketCapReason.code,
  'champ_absent_de_la_cotation_yahoo'
);
check(
  'et son affichage est « — », pas « 0 »',
  LSE.rows.find((row) => row.symbol === 'BP-A.L').marketCapDisplay,
  '—'
);
check(
  'alors que son unité, elle, reste SERVIE : l’unité décrit le CHAMP',
  LSE.rows.find((row) => row.symbol === 'BP-A.L').marketCapUnit,
  'GBP'
);
check('aucun `?? 0` sur une valeur servie dans la logique', /\?\?\s*0[^.\d]/.test(LOGIC), false);
check('aucun `|| 0` non plus', /\|\|\s*0[^.\d]/.test(LOGIC + PANEL + TABLE), false);
check('aucun test de vérité sur une valeur numérique servie', /!row\.(price|marketCap|value)\b/.test(LOGIC + TABLE), false);
check('aucun `toFixed`', /toFixed/.test(LOGIC + PANEL + TABLE), false);

// =============================================================================
// 5. UNE LISTE VIDE N'EST PAS UN VERDICT — LES SEPT RAISONS
// =============================================================================

console.log('\nLes sept `zero_reason` — sept libellés, et aucun partagé');

const SEVEN = [
  'region_sans_ligne_chez_yahoo',
  'place_sans_ligne_chez_yahoo',
  'industrie_sans_ligne_chez_yahoo',
  'perimetre_sans_ligne_chez_yahoo',
  'aucune_ligne_du_perimetre_ne_porte_le_critere',
  'bornes_trop_etroites',
  'page_au_dela_du_total',
];

check('sept raisons libellées', Object.keys(ZERO_REASON_LABELS).length, 7);
check('et ce sont les sept du modèle servi', Object.keys(ZERO_REASON_LABELS).sort(), [...SEVEN].sort());
// LE CONTRÔLE EXIGÉ : aucun libellé n'est partagé. Deux raisons qui diraient la
// même phrase rendraient la distinction invisible à l'écran, ce qui est
// exactement ce que back #132 a payé.
check(
  'les sept libellés sont DISTINCTS deux à deux',
  new Set(Object.values(ZERO_REASON_LABELS)).size,
  7
);
check(
  'les sept leviers aussi',
  new Set(Object.values(ZERO_REASON_LEVERS)).size,
  7
);
check(
  'et chacun a bien un levier',
  SEVEN.filter((reason) => !ZERO_REASON_LEVERS[reason]),
  []
);
check(
  'aucune raison inconnue ne reçoit de libellé par défaut',
  zeroReasonLabel('une_septieme_raison_future'),
  null
);
check('ni d’absence', zeroReasonLabel(null), null);
check(
  'la phrase du cas « la question n’a pas pu être posée » le DIT',
  /la question n’a pas pu être posée/.test(
    ZERO_REASON_LABELS.aucune_ligne_du_perimetre_ne_porte_le_critere
  ),
  true
);
check(
  'et elle dit aussi ce qu’elle n’est PAS',
  /Ce n’est pas « rien ne correspond »/.test(
    ZERO_REASON_LABELS.aucune_ligne_du_perimetre_ne_porte_le_critere
  ),
  true
);
check(
  'là où « bornes trop étroites » dit l’inverse : les lignes portent le critère',
  /elles portent bien le critère/.test(ZERO_REASON_LABELS.bornes_trop_etroites),
  true
);

console.log('\nLes QUATRE raisons réellement atteignables par HTTP — et les trois autres');

const bornes = zeroView(body('zero_bornes_trop_etroites'));
check('bornes trop étroites : la liste est vide', bornes.isEmpty, true);
check('la raison est servie', bornes.reason, 'bornes_trop_etroites');
check('le libellé est là', typeof bornes.label, 'string');
check('ce n’est PAS « la question n’a pas pu être posée »', bornes.questionCouldNotBeAsked, false);
check('et le vide est expliqué', bornes.unexplained, false);
// Le périmètre a 885 lignes, 542 portent le critère : la borne est le levier.
check('le périmètre, lui, a des lignes', scopeView(body('zero_bornes_trop_etroites')).scopeTotal, 885);
check(
  'et la couverture dit que 542 d’entre elles portent le critère',
  coverageView(body('zero_bornes_trop_etroites'), OPT.criteria).rows[0].withCount,
  542
);

const pasPosable = zeroView(body('zero_aucune_ligne_ne_porte_le_critere'));
check(
  'aucune ligne ne porte le critère : la raison est servie',
  pasPosable.reason,
  'aucune_ligne_du_perimetre_ne_porte_le_critere'
);
check('et le drapeau dit que la question n’a pas pu être posée', pasPosable.questionCouldNotBeAsked, true);
const pasPosableCoverage = coverageView(body('zero_aucune_ligne_ne_porte_le_critere'), OPT.criteria);
check('la couverture sert ZÉRO ligne portante', pasPosableCoverage.rows[0].withCount, 0);
check('sur 885 lignes de périmètre', pasPosableCoverage.rows[0].withoutCount, 885);
check('et la vue le marque', pasPosableCoverage.rows[0].noRowCarriesIt, true);
check(
  'un zéro de COUVERTURE n’est pas un zéro de valeur : la part portante vaut 0 %',
  pasPosableCoverage.rows[0].shareDisplay,
  '0,00 %'
);

const audela = zeroView(body('zero_page_au_dela_du_total'));
check('page au-delà du total : la raison est servie', audela.reason, 'page_au_dela_du_total');
check('et le total, lui, n’est pas nul', body('zero_page_au_dela_du_total').total, 55);
check(
  'le levier proposé est de revenir à la première page',
  ZERO_REASON_LEVERS.page_au_dela_du_total,
  'Revenir à la première page.'
);

// LES TROIS RAISONS INATTEIGNABLES, ET CE QUI ARRIVE À LEUR PLACE : UN 422.
check('une place déclarée-mais-muette fait 422', status('refused_dead_exchange'), 422);
check('et PAS un 200 avec `zero_reason`', 'zero_reason' in body('refused_dead_exchange'), false);
check('une industrie sans ponctuation aussi', status('refused_dead_industry'), 422);
check('et une région inconnue', status('refused_unknown_region'), 422);
check(
  'donc aucune des trois raisons de périmètre mort n’apparaît dans une réponse servie',
  Object.values(F)
    .filter((entry) => entry.http_status === 200)
    .map((entry) => entry.body.zero_reason)
    .filter((reason) => SEVEN.slice(0, 3).includes(reason)),
  []
);
check(
  'elles restent libellées quand même — un code servi sans libellé laisserait un identifiant à l’écran',
  SEVEN.slice(0, 3).filter((reason) => !ZERO_REASON_LABELS[reason]),
  []
);

console.log('\nUne liste vide SANS raison n’est présentée ni comme un verdict ni comme une panne');

const muet = zeroView({ items: [], zero_reason: null });
check('elle est vide', muet.isEmpty, true);
check('sans raison', muet.reason, null);
check('sans libellé inventé', muet.label, null);
check('et le drapeau le dit', muet.unexplained, true);
check(
  'le JSX a bien une branche pour ce cas',
  /Aucune raison n’est servie pour cette page vide/.test(PANEL),
  true
);

// =============================================================================
// 6. UNE PANNE DE SOURCE N'EST PAS UN ZÉRO DE PRÉSÉLECTION
// =============================================================================

console.log('\nUne panne de source est servie en 200, et ce n’est pas un zéro');

const KO = body('unavailable');
check('le statut reste 200 — jamais de 500', status('unavailable'), 200);
check('`unavailable_reason` est servie', KO.unavailable_reason, 'unavailable');
check('et `zero_reason` est `null` — les deux ne cohabitent JAMAIS', KO.zero_reason, null);
check('le total est `null`, pas 0', KO.total, null);
check('le périmètre aussi', KO.scope_total, null);
check('la vue est indisponible', unavailableView(KO).available, false);
check('et c’est la SEULE valeur qui propose un réessai', unavailableView(KO).retryable, true);
check(
  'un refus de la bibliothèque, lui, ne se retente pas',
  unavailableView({ unavailable_reason: 'rejected_by_library' }).retryable,
  false
);
check(
  'et il a son libellé',
  routeUnavailableLabel('rejected_by_library'),
  ROUTE_UNAVAILABLE_LABELS.rejected_by_library
);
// LE DÉFAUT DE FRONT #65, REJOUÉ À L'ENVERS : on teste la VALEUR d'échec, pas
// l'inégalité au chemin heureux. Une troisième valeur inconnue est
// indisponible, sans libellé et SANS réessai.
const futur = unavailableView({ unavailable_reason: 'une_panne_future' });
check('une raison inconnue est bien indisponible', futur.available, false);
check('mais PAS réessayable', futur.retryable, false);
check('et aucun libellé n’est inventé', futur.label, null);
check('l’identifiant reste disponible pour le diagnostic', futur.reason, 'une_panne_future');
check('`null` veut dire disponible', unavailableView({ unavailable_reason: null }).available, true);
check('et `undefined` aussi — un champ absent n’est pas une panne', unavailableView({}).available, true);
check(
  'le nombre de raisons réessayables ne dépend pas du nombre de raisons connues',
  ['rejected_by_library', 'zzz', 'autre'].map((r) => unavailableView({ unavailable_reason: r }).retryable),
  [false, false, false]
);
check(
  'l’erreur de TRANSPORT est lue avant l’indisponibilité servie',
  PANEL.indexOf('isError') < PANEL.indexOf('!unavailable.available'),
  true
);

// =============================================================================
// 7. `criteria_coverage` S'AFFICHE TOUJOURS — 401 LIGNES SUR 3 834
// =============================================================================

console.log('\nLa couverture s’affiche même quand la page est PLEINE');

const JPXC = coverageView(body('jpx_leverage_coverage'), OPT.criteria);
const jpxScope = scopeView(body('jpx_leverage_coverage'));

check('la page porte des lignes', itemsView(body('jpx_leverage_coverage')).count, 5);
check('et la couverture est quand même affichée', JPXC.shown, true);
// Les trois nombres MESURÉS, servis par le back et jamais écrits dans le front.
check('3 433 lignes portent la dette nette / EBITDA', JPXC.rows[0].withCount, 3433);
check('sur un périmètre de 3 834', jpxScope.scopeTotal, 3834);
check('donc 401 n’en portent PAS', JPXC.rows[0].withoutCount, 401);
check('et 401 = 3 834 − 3 433', jpxScope.scopeTotal - JPXC.rows[0].withCount, 401);
check(
  'la phrase le dit, et elle est construite depuis les comptes servis',
  plain(JPXC.rows[0].line),
  '3 433 des 3 834 lignes du périmètre portent ce critère. 401 n’en portent pas et sortent de la liste sans qu’aucune de leurs valeurs ne soit fausse.'
);
check(
  'elle ne porte AUCUN mot de jugement sur ces 401 lignes',
  /insuffisant|mauvais|risque|attention|incomplet/i.test(JPXC.rows[0].line),
  false
);
check('la part portante est servie en pourcentage', JPXC.rows[0].shareDisplay, '89,54 %');
check('la barre porte cette part', JPXC.rows[0].barPct, 3433 / 3834);
check('et elle reste dans [0, 1]', JPXC.rows[0].barPct >= 0 && JPXC.rows[0].barPct <= 1, true);
check('la part manquante est HACHURÉE, pas coloriée', /repeating-linear-gradient\([^)]*currentColor/.test(PANEL), true);
check('des lignes sortent bien sans valeur fausse', JPXC.anyExcluded, true);
check(
  'et le total filtré est inférieur au périmètre : 2 790 contre 3 834',
  [body('jpx_leverage_coverage').total, jpxScope.scopeTotal],
  [2790, 3834]
);

// LA PREUVE QUE LES BANQUES EN FONT PARTIE, ET ELLE EST MÉCANIQUE.
// 8306.T (Mitsubishi UFJ) est la PREMIÈRE ligne du même périmètre JPX sans
// aucune borne — la plus grosse capitalisation de la place — et elle est ABSENTE
// de la page filtrée par le levier. Aucune de ses valeurs n'est fausse pour
// autant : la source ne porte simplement pas le critère pour elle.
console.log('\nLes banques en font partie — démontré, pas affirmé');

const sansBorne = itemsView(body('jpx_unfiltered_banks'));
const avecBorne = itemsView(body('jpx_leverage_coverage'));

check('sans borne, 8306.T est la première ligne de JPX', sansBorne.rows[0].symbol, '8306.T');
check('et elle porte bien un prix et une capitalisation', [sansBorne.rows[0].price, sansBorne.rows[0].marketCap !== null], [3544, true]);
check('aucune de ses valeurs servies n’est absente', Object.keys(body('jpx_unfiltered_banks').items[0].unavailable_reasons), []);
check(
  'avec la borne de levier, elle a DISPARU de la liste',
  avecBorne.rows.some((row) => row.symbol === '8306.T'),
  false
);
check(
  'alors que les quatre autres lignes de tête, elles, sont restées pour trois d’entre elles',
  sansBorne.rows
    .slice(1)
    .filter((row) => avecBorne.rows.some((kept) => kept.symbol === row.symbol))
    .map((row) => row.symbol),
  ['285A.T', '6857.T']
);
check(
  'l’écran porte la mesure qui nomme le cas',
  PANEL.includes('BANK_COVERAGE_MEASURE'),
  true
);
// LA SEULE PHRASE DU CHANTIER QUI PORTE DES NOMBRES ÉCRITS À LA MAIN. Chacun
// est LITTÉRALEMENT dans `docs/phase0/global-screener.md` §5.4 de la branche
// back : « Place JPX, émetteur isolé 8306.T (Mitsubishi UFJ). Sur les 21
// critères du tableau, 13 rendent None ». Le reste de l'écran est construit
// depuis la donnée servie.
// Chacun de ces sept nombres est LITTERALEMENT dans
// `docs/phase0/global-screener.md` 5.4 de la branche back : la date de la
// mesure (2026-10-04), l'emetteur (8306.T), les 21 criteres sondes, les 13 qui
// rendent une valeur absente, et les 4 de levier parmi eux.
check(
  'et ses nombres sont ceux de la mesure, au chiffre près',
  (BANK_COVERAGE_MEASURE.match(/\d+/g) || []).sort(),
  ['2026', '10', '04', '8306', '13', '21', '4'].sort()
);
check(
  'et il n’y en a pas d’autre : sept nombres, aucun de plus',
  (BANK_COVERAGE_MEASURE.match(/\d+/g) || []).length,
  7
);
check(
  'elle nomme l’émetteur mesuré',
  BANK_COVERAGE_MEASURE.includes('8306.T'),
  true
);
check(
  'elle dit que la valeur n’est pas fausse — c’est tout le propos',
  /ne soit fausse/.test(BANK_COVERAGE_MEASURE),
  true
);
check(
  'et elle ne porte aucun mot de jugement sur les financières',
  /mauvais|risqué|fragile|dangereux/i.test(BANK_COVERAGE_MEASURE),
  false
);
check(
  'le levier offert est de voir le même périmètre SANS borne',
  /sans aucune\s+borne/.test(PANEL),
  true
);

console.log('\nLe maillon faible, et un compte non servi');

const deux = coverageView(FULL, OPT.criteria);
check('deux critères, deux comptes PROPRES', deux.rows.map((row) => row.withCount), [507, 542]);
check('le maillon faible est le moins porté', deux.weakest.criterion, 'net_debt_to_ebitda_max');
check('et ses comptes sont les siens', [deux.weakest.withCount, deux.weakest.withoutCount], [507, 378]);
check(
  'un compte NON servi ne devient pas zéro',
  coverageLine({ criterion: 'roe_min', rows_with_criterion: null, rows_without_criterion: null }, 885),
  'Le compte des lignes qui portent ce critère n’est pas servi pour ce périmètre.'
);
check(
  'et une couverture totale le dit sans drame',
  plain(coverageLine({ rows_with_criterion: 885, rows_without_criterion: 0 }, 885)),
  '885 des 885 lignes du périmètre portent ce critère. Aucune ligne n’en est dépourvue : la borne ne retire personne pour absence de donnée.'
);
check(
  'sans dénominateur servi, la phrase ne l’invente pas',
  coverageLine({ rows_with_criterion: 507, rows_without_criterion: null }, null),
  '507 lignes du périmètre portent ce critère.'
);
check('aucune couverture servie : rien n’est dessiné', coverageView(body('lse_minor_unit'), OPT.criteria).shown, false);
check('et la vue ne lance pas', coverageView(undefined, undefined).rows, []);

// =============================================================================
// 8. LE VOCABULAIRE VIENT DE `/options`, ET LES LISTES MORTES SONT MONTRÉES
// =============================================================================

console.log('\nLes déroulants viennent de `/options` — et les valeurs mortes sont montrées comme mortes');

check('cinquante régions vivantes', OPTIONS.regions.length, 50);
check('et neuf déclarées-mais-muettes', OPTIONS.regions_declared_but_empty.length, 9);
check('soixante-quatorze places vivantes', OPTIONS.exchanges.length, 74);
check('et huit muettes', OPTIONS.exchanges_declared_but_empty.length, 8);
check('onze secteurs, tous vivants', OPTIONS.sectors.length, 11);
check('quatre-vingt-neuf industries vivantes', OPTIONS.industries.length, 89);
check('et cinquante-six libellés muets', OPTIONS.industries_declared_but_empty.length, 56);
check('le plafond de page est SERVI', OPT.pageSizeMax, 250);
check(
  'et il n’est écrit nulle part dans le front',
  /\b250\b/.test(LOGIC + PANEL + TABLE + LABELS),
  false
);

check('les 59 régions sont proposées, vivantes et mortes', OPT.regions.length, 59);
check('neuf d’entre elles sont marquées mortes', OPT.regions.filter((r) => r.dead).length, 9);
check('les 82 places aussi', OPT.exchanges.length, 82);
check('dont huit mortes', OPT.exchanges.filter((e) => e.dead).length, 8);
check('les 145 industries aussi', OPT.industries.length, 145);
check('dont 56 mortes', OPT.industries.filter((i) => i.dead).length, 56);
check('aucun secteur n’est mort', OPT.sectors.filter((s) => s.dead).length, 0);
check(
  'aucune valeur morte ne traîne dans la liste vivante',
  OPT.regions.filter((r) => !r.dead).some((r) => OPTIONS.regions_declared_but_empty.includes(r.value)),
  false
);
check(
  'le JSX les rend DÉSACTIVÉES, dans leur propre groupe',
  /optgroup[\s\S]*?disabled/.test(PANEL),
  true
);
check(
  'et la phrase dit la différence entre muet et inexistant',
  /une valeur muette n’est pas une valeur qui n’existe pas/.test(deadValuesLine(OPT)),
  true
);
check(
  'elle porte les trois comptes servis',
  plain(deadValuesLine(OPT)),
  '9 régions, 8 places, 56 libellés d’industrie sont DÉCLARÉS par la bibliothèque amont et rendent zéro ligne en silence chez la source. Ils sont affichés, désactivés : une valeur muette n’est pas une valeur qui n’existe pas.'
);
check('sans options servies, aucune phrase', deadValuesLine(optionsView(null)), null);

console.log('\nLes libellés — aucune table de cinquante entrées recopiée dans le front');

check('une région est nommée par la plateforme', regionLabel('fr'), 'France');
check('et le code en minuscules est accepté', regionLabel('jp'), 'Japon');
// MESURE SURPRENANTE, et elle vaut d'etre epinglee : `ZZ` N'EST PAS un code
// inconnu pour la plateforme — CLDR le reserve et le traduit. Un controle
// qui testerait le repli avec `zz` validerait donc le contraire de ce qu'il
// croit. Le repli se teste sur un code reellement non assigne.
check('un code réellement inconnu sort TEL QUEL, jamais un nom inventé', regionLabel('qq'), 'QQ');
check('`ZZ`, lui, est traduit par la plateforme', regionLabel('zz'), 'région inconnue');
check('et une absence ne rend rien', regionLabel(null), null);
check(
  'les 50 codes vivants ont tous un affichage non vide',
  OPTIONS.regions.filter((value) => !regionLabel(value)).length,
  0
);
// Et les 50 sont tous de vrais codes ISO — mesure. Une seule des 9 regions
// MORTES ne l'est pas : `sw`, que la bibliotheque amont declare et que la
// plateforme ne connait pas. Elle s'affiche SW, ce qui est tout ce qu'on sait
// d'elle, et c'est une valeur morte de plus plutot qu'un defaut d'affichage.
check(
  'les 50 vivants sont tous des codes ISO nommés',
  OPTIONS.regions.filter((value) => regionLabel(value) === value.toUpperCase()).length,
  0
);
check(
  'une seule des 9 mortes n’est même pas un code ISO',
  OPTIONS.regions_declared_but_empty.filter(
    (value) => regionLabel(value) === value.toUpperCase()
  ),
  ['sw']
);
check(
  'aucune liste de régions n’est écrite dans le front',
  /'ar'|"ar"|'cz'|'kw'/.test(LOGIC + LABELS),
  false
);
check('les onze secteurs sont traduits', Object.keys(YAHOO_SECTOR_LABELS).length, 11);
check(
  'et ce sont exactement les onze servis',
  Object.keys(YAHOO_SECTOR_LABELS).sort(),
  [...OPTIONS.sectors].sort()
);
check('un secteur inconnu sort tel quel', yahooSectorLabel('Crypto'), 'Crypto');
check(
  'et ces onze libellés ne sont PAS ceux du GICS — deux référentiels',
  yahooSectorLabel('Technology'),
  'Technologie'
);
check(
  'les 89 industries ne sont PAS traduites : aucune traduction n’est mesurée',
  OPT.industries.filter((i) => !i.dead)[0].label,
  OPTIONS.industries[0]
);
check('les 27 critères portent leur unité', OPT.criteria.filter((c) => !c.unit).length, 0);
check('et leur opérateur', OPT.criteria.filter((c) => !c.operatorLabel).length, 0);
check(
  'les deux seules unités servies sont sans dimension',
  [...new Set(OPT.criteria.map((c) => c.unit))].sort(),
  ['pourcentage', 'rapport']
);
check('et aucune n’est une devise', Object.values(CRITERION_UNIT_LABELS).filter((u) => /EUR|USD|\$|€/.test(u)), []);
check(
  'le piège de l’échelle est dit dans l’indice de saisie',
  OPT.criteria.find((c) => c.criterion === 'total_debt_to_equity_max').unitHint,
  'en pourcentage — 50 s’écrit 50, jamais 0,5'
);
check(
  'là où un rapport dit qu’il est sans dimension',
  OPT.criteria.find((c) => c.criterion === 'net_debt_to_ebitda_max').unitHint,
  'un rapport, sans dimension'
);

console.log('\nLes dix-neuf bornes REFUSÉES, groupées par leurs six raisons');

check('dix-neuf refus servis', OPT.refused.length, 19);
check('six raisons distinctes', refusedGroups(OPT).length, 6);
check('chacune a son libellé', refusedGroups(OPT).filter((g) => !g.label), []);
check(
  'celle qui coûte le plus est nommée : il n’y a pas de plancher de capitalisation',
  refusalReasonLabel('borne_monetaire_non_comparable_entre_places'),
  REFUSAL_REASON_LABELS.borne_monetaire_non_comparable_entre_places
);
check(
  'et elle dit POURQUOI — la devise de l’émetteur',
  /devise de l’émetteur/.test(REFUSAL_REASON_LABELS.borne_monetaire_non_comparable_entre_places),
  true
);
check(
  'le refus des scores tiers cite la doctrine, pas une préférence',
  /mesure et ne classe pas/.test(REFUSAL_REASON_LABELS.score_de_jugement_tiers),
  true
);
check('une raison inconnue ne reçoit rien', refusalReasonLabel('une_autre_raison'), null);
check(
  'les six raisons servies sont toutes libellées',
  [...new Set(OPTIONS.criteria_refused.map((r) => r.unavailable_reason))].filter(
    (reason) => !REFUSAL_REASON_LABELS[reason]
  ),
  []
);
check(
  'et la table n’en porte pas plus',
  Object.keys(REFUSAL_REASON_LABELS).length,
  6
);
check(
  'aucune borne refusée ne figure dans le formulaire',
  OPT.refused.filter((r) => OPT.criteria.some((c) => c.criterion === r.criterion)),
  []
);

// =============================================================================
// 9. UN REFUS EN 422 EST UNE VALEUR — ET IL A DEUX FORMES
// =============================================================================

console.log('\nUn 422 est une valeur, pas une panne — et `detail` a DEUX formes');

check('un périmètre absent fait 422', status('refused_no_scope'), 422);
check('une borne monétaire aussi', status('refused_monetary_bound'), 422);
check('un score tiers aussi', status('refused_esg_bound'), 422);
check('un paramètre inconnu aussi', status('refused_unknown_param'), 422);
check('un tri inconnu aussi', status('refused_sort'), 422);
check('et une taille de page au-delà du plafond aussi', status('refused_limit_too_large'), 422);

const refusRoute = refusalView({ refusedDetail: body('refused_monetary_bound').detail });
check('la forme CHAÎNE est lue', refusRoute.refused, true);
check('et classée comme un refus de route', refusRoute.kind, 'route');
check('un seul message', refusRoute.messages.length, 1);
check(
  'il nomme la borne refusée ET sa raison machine',
  refusRoute.messages[0].includes('market_cap_min') &&
    refusRoute.messages[0].includes('borne_monetaire_non_comparable_entre_places'),
  true
);
check(
  'il dit aussi que le refus n’est pas un silence — c’est le défaut que la route combat',
  /n'est pas ignorée en silence/.test(refusRoute.messages[0]),
  true
);

// LA SECONDE FORME, MESURÉE : `limit=251` ne passe pas par la route mais par la
// validation de FastAPI, qui rend une LISTE d'erreurs pydantic. Ne lire que la
// chaîne laisserait l'écran muet sur le refus qu'un utilisateur déclenche en
// tapant un nombre.
const refusValidation = refusalView({ refusedDetail: body('refused_limit_too_large').detail });
check('la forme LISTE est servie par FastAPI', Array.isArray(body('refused_limit_too_large').detail), true);
check('elle est lue aussi', refusValidation.refused, true);
check('et classée comme une validation', refusValidation.kind, 'validation');
check('le champ et le message sont rendus', refusValidation.messages, [
  'limit : Input should be less than or equal to 250',
]);
check('les deux formes ne sont PAS confondues', refusRoute.kind === refusValidation.kind, false);
check('une réponse sans refus n’en déclare aucun', refusalView(body('full_par_leverage')).refused, false);
check('et `undefined` non plus', refusalView(undefined).refused, false);
check(
  'le refus est rendu AVANT le chargement et l’erreur de transport',
  PANEL.indexOf('refusal.refused') < PANEL.indexOf('isLoading ?'),
  true
);
check(
  'et il n’est pas présenté comme un incident',
  /Cette requête est refusée par la route/.test(PANEL),
  true
);
check(
  'une place morte est refusée avec son nom, pas avec un zéro muet',
  body('refused_dead_exchange').detail.includes('exchange=BER'),
  true
);
check(
  'et le message dit qu’elle rend zéro EN SILENCE chez la source',
  /sans un mot/.test(body('refused_dead_exchange').detail),
  true
);
// LE BACK ECRIT SES APOSTROPHES EN ASCII, le front en typographiques. Un
// controle qui grep une phrase du back avec l'apostrophe courbe rend 0 en
// silence — meme famille que l'accent dans une classe de caracteres.
check(
  'les détails du back portent des apostrophes ASCII',
  /'/.test(body('refused_monetary_bound').detail),
  true
);
check(
  'et aucune apostrophe typographique',
  /’/.test(body('refused_monetary_bound').detail),
  false
);

// =============================================================================
// 10. LE PÉRIMÈTRE, LA PAGINATION, ET LE TRI SANS COLONNE
// =============================================================================

console.log('\nLe périmètre est relayé par le back, jamais supposé par le front');

const sc = scopeView(FULL);
check('un seul champ de périmètre demandé', sc.count, 1);
check('et c’est la place', [sc.entries[0].field, sc.entries[0].value], ['exchange', 'PAR']);
check('le libellé du champ est français', sc.entries[0].fieldLabel, SCOPE_FIELD_LABELS.exchange);
check('les quatre champs de périmètre sont connus', SCOPE_FIELDS, ['region', 'exchange', 'sector', 'industry']);
check('le total filtré est servi', sc.totalDisplay, '140');
check('le périmètre entier aussi', sc.scopeTotalDisplay, '885');
check('et les deux ne sont PAS égaux ici', sc.totalEqualsScope, false);
check(
  'sans borne, ils le sont — et c’est un constat servi, pas un invariant',
  scopeView(body('jnb_minor_unit')).totalEqualsScope,
  true
);
check('un périmètre non servi sort en « — », pas en 0', scopeView(body('unavailable')).scopeTotalDisplay, '—');
check('et le total aussi', scopeView(body('unavailable')).totalDisplay, '—');
check('une région est affichée en français dans le rappel', scopeView({ scope: { region: 'br' } }).entries[0].display, 'Brésil');
check('et un secteur aussi', scopeView({ scope: { sector: 'Healthcare' } }).entries[0].display, 'Santé');

console.log('\nLa pagination est bornée par le plafond SERVI');

const page = paginationView(FULL);
check('cinq lignes servies', page.served, 5);
check('page 1 à 5 sur 140', plain(page.line), 'Lignes 1 à 5 sur 140');
check('pas de page précédente', page.hasPrevious, false);
check('mais une suivante', page.hasNext, true);
check('le plafond vient du payload', page.pageSizeMax, 250);
const audelaPage = paginationView(body('zero_page_au_dela_du_total'));
check('une page vide n’a pas de borne de lignes', [audelaPage.from, audelaPage.to], [null, null]);
check('ni de phrase', audelaPage.line, null);
check('mais elle a bien une page précédente', audelaPage.hasPrevious, true);
check('et pas de suivante', audelaPage.hasNext, false);
check('une réponse en panne ne pagine rien', paginationView(body('unavailable')).line, null);

console.log('\nDeux champs de tri n’ont PAS de colonne — et l’écran le dit');

check('huit champs de tri libellés', Object.keys(SORT_LABELS).length, 8);
check('aucun n’est un score composite', Object.keys(SORT_LABELS).filter((f) => /score|quality|qualite|rank/i.test(f)), []);
check('ni aucun libellé', Object.values(SORT_LABELS).filter((l) => /score|qualité|note|classement/i.test(l)), []);
check('un champ inconnu n’est pas libellé', sortLabel('qualite'), null);
check(
  'la dette nette / EBITDA est triable mais sans colonne',
  [Object.hasOwn(SORT_LABELS, 'net_debt_to_ebitda'), Object.hasOwn(COLUMN_LABELS, 'net_debt_to_ebitda')],
  [true, false]
);
check(
  'le ROE aussi',
  [Object.hasOwn(SORT_LABELS, 'roe'), Object.hasOwn(COLUMN_LABELS, 'roe')],
  [true, false]
);
check(
  'et le JSX dit que l’ordre vient de la source, pas la valeur',
  /l’ordre vient d’elle, et il n’y a pas\s+de colonne/.test(PANEL),
  true
);
check(
  'les six autres champs de tri ont bien une colonne',
  ['symbol', 'market_cap', 'price', 'volume', 'pe', 'dividend_yield'].filter(
    (field) =>
      !Object.hasOwn(COLUMN_LABELS, field) &&
      !Object.hasOwn(COLUMN_LABELS, `${field}_trailing`) &&
      !Object.hasOwn(COLUMN_LABELS, `${field}_pct`)
  ),
  []
);

// =============================================================================
// 11. ZÉRO VERDICT — ET LE CONTRÔLE EST MÉCANIQUE
// =============================================================================

console.log('\nAucun verdict, ni dans la logique, ni dans les libellés, ni à l’écran');

// Les 21 mots de `check:benchmark`, repris tels quels : un screener
// présélectionne, il ne recommande pas. Recherche par FRONTIÈRE DE MOT, comme
// `check:valuation` — la note du back écrit « rachats », et une recherche de
// sous-chaîne y verrait « achat ».
const FORBIDDEN = [
  'bon marché', 'sous-évalué', 'surévalué', 'solide', 'attractif', 'opportunité',
  'à acheter', 'à vendre', 'acheter', 'vendre', 'recommand', 'conseill',
  'verdict', 'severity', 'surpondéré', 'sous-pondéré', 'overweight',
  'underweight', 'dangereux', 'idéal', 'devrait',
];

check(
  'aucun littéral de ces cinq fichiers ne contient de séquence de commentaire',
  FILES.filter((name) => /(['"`])[^'"`\n]*\/\/[^'"`\n]*\1/.test(SRC(name))),
  []
);

for (const word of FORBIDDEN) {
  const pattern = new RegExp(`(^|[^\\p{L}])${word}`, 'iu');
  const hits = SOURCES.filter(([, body2]) => pattern.test(body2)).map(([n]) => n);
  check(`« ${word} » n’apparaît nulle part`, hits, []);
}

// MESURE CONTRAIRE A L'ATTENTE : la note du back porte bien le mot
// recommande — dans la phrase Cette route ne classe rien et ne recommande
// rien, c'est-a-dire dans sa NEGATION. Interdire le mot dans le payload
// empecherait donc le back de dire qu'il ne recommande pas, et cette note est
// rendue VERBATIM a l'ecran. La seule forme admise est la negation, et le
// controle l'exige explicitement plutot que de retirer le mot de la liste.
const PAYLOADS = JSON.stringify(F);
check(
  'les payloads du back ne portent aucun de ces mots, sauf un',
  FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(PAYLOADS)),
  ['recommand']
);
check(
  'et c’est la NÉGATION, dans la note servie',
  (PAYLOADS.match(/recommand\w*/gi) || []).length,
  (PAYLOADS.match(/ne recommande rien/gi) || []).length
);
check(
  'la note est rendue verbatim par l’écran, donc ce mot y arrive tel quel',
  /contract\.note/.test(PANEL),
  true
);
check(
  'ni aucune des six tables de libellés',
  FORBIDDEN.filter((w) =>
    new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(
      [
        ...Object.values(ZERO_REASON_LABELS),
        ...Object.values(ZERO_REASON_LEVERS),
        ...Object.values(FIELD_UNAVAILABLE_LABELS),
        ...Object.values(CAP_UNIT_RULE_LABELS),
        ...Object.values(REFUSAL_REASON_LABELS),
        ...Object.values(ROUTE_UNAVAILABLE_LABELS),
        ...Object.values(COLUMN_LABELS),
        ...Object.values(SORT_LABELS),
      ].join(' ')
    )
  ),
  []
);
check(
  'aucune clé de vue ne porte un vocabulaire de jugement',
  [...ROW_KEYS, ...Object.keys(deux), ...Object.keys(contract)].filter((k) =>
    /verdict|severity|alert|threshold|seuil|rating|danger|warning|score/i.test(k)
  ),
  []
);
check(
  'et le back n’en sert aucune',
  Object.keys(FULL)
    .concat(Object.keys(FULL.items[0]))
    .filter((k) => /verdict|severity|alert|rating|score/i.test(k)),
  []
);

console.log('\nAucune couleur sémantique, aucune flèche, aucun hex');

check('aucun hex en dur dans le panneau', /#[0-9A-Fa-f]{3,8}\b/.test(PANEL), false);
check('ni dans le tableau', /#[0-9A-Fa-f]{3,8}\b/.test(TABLE), false);
check('ni dans la logique', /#[0-9A-Fa-f]{3,8}\b/.test(LOGIC), false);
check(
  'ni rgb/rgba/hsl, ni aucun nom de couleur CSS',
  /\brgba?\(|\bhsla?\(|:\s*['"](?:red|green|blue|orange|grey|gray|white|black)['"]/i.test(
    PANEL + TABLE
  ),
  false
);
check('aucune teinte POSITIVE', /semantic-positive/.test(PANEL + TABLE), false);
check('aucune teinte NÉGATIVE', /semantic-negative/.test(PANEL + TABLE), false);
check(
  'la seule teinte de la barre vient d’un token, et la hachure de `currentColor`',
  /bg-semantic-premium/.test(PANEL) && /currentColor/.test(PANEL),
  true
);
check('aucune flèche directionnelle', /ArrowUp|ArrowDown|TrendingUp|TrendingDown/.test(PANEL + TABLE), false);
check('aucun `TrendBadge`, qui colore par le signe', /TrendBadge/.test(PANEL + TABLE), false);
check(
  'les seules icônes sont neutres',
  [...new Set((SRC('components/screener/GlobalScreenerPanel.jsx').match(/from 'lucide-react'/g) || []))].length,
  1
);

console.log('\nLes règles de forme du dépôt');

check('le format est français via `format.js`', /from '\.\/format\.js'/.test(LOGIC), true);
check('et aucun `Intl.NumberFormat` local', /Intl\.NumberFormat/.test(LOGIC + PANEL + TABLE), false);
check(
  'les milliers sont séparés et la décimale est une virgule',
  [plain(sc.scopeTotalDisplay), plain(JPXC.rows[0].shareDisplay)],
  ['885', '89,54 %']
);
check(
  'un grand nombre porte son séparateur de milliers',
  plain(paginationView({ items: [1], total: 12345, limit: 50, offset: 0 }).line),
  'Lignes 1 à 1 sur 12 345'
);
check(
  'et ce séparateur est l’espace fine insécable, pas une espace ordinaire',
  /\u202f/.test(paginationView({ items: [1], total: 12345, limit: 50, offset: 0 }).line),
  true
);
check('aucune donnée de repli inventée', /mock|fakeData|placeholderValue|DEFAULT_/i.test(LOGIC), false);
check('aucun `catch` silencieux dans la logique métier', /catch\s*\(\s*\)\s*\{\s*\}/.test(LOGIC), false);
check(
  'la grille du formulaire n’utilise PAS `grid-cols-12 gap-6` — 69 px de débordement déjà payés',
  /grid-cols-12[^"]*gap-6/.test(PANEL + TABLE),
  false
);
check(
  'elle empile en une colonne sous `sm`',
  /grid-cols-1 sm:grid-cols-2 lg:grid-cols-4/.test(PANEL),
  true
);
check(
  'et le tableau à seize colonnes est dans son propre conteneur de défilement',
  /overflow-x-auto/.test(TABLE),
  true
);
check(
  'le hook ne part pas sans périmètre — le back refuserait en 422',
  /params\.region \|\| params\.exchange/.test(code('hooks/useGlobalScreener.js')),
  true
);
check(
  'et son `staleTime` est celui du TTL amont, pas une valeur au hasard',
  /60 \* 60 \* 1000/.test(code('hooks/useGlobalScreener.js')),
  true
);

console.log('\nAucune vue ne lance, jamais');

check('`contractView` sur rien', contractView(undefined).served, false);
check('et il ne conclut pas que les valeurs sont servies', contractView(undefined).criterionValuesServed, null);
check('`scopeView` sur rien', scopeView(undefined).entries, []);
check('`filtersAppliedView` sur rien', filtersAppliedView(undefined, undefined).rows, []);
check('`coverageView` sur rien', coverageView(null, null).shown, false);
check('`itemsView` sur rien', itemsView(undefined).rows, []);
check('`zeroView` sur rien', zeroView(undefined).isEmpty, true);
check('mais il n’invente aucune raison', zeroView(undefined).reason, null);
check('`paginationView` sur rien', paginationView(undefined).line, null);
check('`optionsView` sur rien', optionsView(undefined).served, false);
check('`refusalView` sur rien', refusalView(null).messages, []);
check('`unavailableView` sur rien', unavailableView(undefined).available, true);
check('`refusedGroups` sur rien', refusedGroups(undefined), []);
check('`reasonFor` sur rien', reasonFor(undefined, 'price'), null);
check('`fieldUnavailableLabel` sur rien', fieldUnavailableLabel(undefined), null);
check('`coverageLine` sur rien', coverageLine(undefined, null), null);
check('`filterDisplay` sur rien', filterDisplay(null), null);

// =============================================================================

console.log(
  `\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`
);
process.exit(failures === 0 ? 0 : 1);
