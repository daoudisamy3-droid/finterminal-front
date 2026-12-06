/**
 * Vérification du chantier DÉCOUVERTE — la logique pure de
 * `src/utils/discovery.js` et `src/utils/marketDiscovery.js`.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les composants ne
 * sont qu'un rendu au-dessus de ces fonctions. Même découpage que
 * `check-valuation.mjs` et `check-macro-extended.mjs`.
 *
 * Entrées : payloads RÉELS relevés en production le 2026-09-18, en LECTURE
 * SEULE (GET), dans `scripts/fixtures/` :
 *
 *   screener_options_2026_09_18.json        entier — les 16 bornes de métrique,
 *                                           les 9 divisions SIC, les 6 dates
 *   screener_discovery_2026_09_18.json      la requête du propriétaire du produit
 *                                           (2-10 Md$, Piotroski ≥ 7, dette < 30 %) :
 *                                           `total` intact à 43, 6 items sur 10
 *   insider_cluster_2026_09_18.json         entier — 224 sociétés à ≥ 3 initiés,
 *                                           les 10 premières
 *   sectors_2026_09_18.json                 entier — 11 secteurs, weights_sum
 *   sector_technology_2026_09_18.json       entier — les TROIS poids homonymes
 *   industry_semiconductors_2026_09_18.json entier — les ratios de rendement
 *   valuation_history_trimmed_2026_09_18.json séries tronquées aux 48 points les
 *                                           plus récents ; `current`,
 *                                           `position_in_full_history`,
 *                                           `estimates_in_full_series` et
 *                                           `n_full_series` INTACTS — la
 *                                           distribution est calculée sur
 *                                           l'histoire complète et coupée à la
 *                                           sortie, et c'est justement ce qu'on
 *                                           vérifie
 *   search_aixtron_2026_09_18.json          le titre ABSENT de la table d'univers
 *   search_rio_tinto_2026_09_18.json        le biais ADR (`RIO` avant `RIO.L`)
 *   search_santander_2026_09_18.json        le contre-exemple du groupement
 *   sector_fundamentals_2026_09_18.json     entier — 3 indicateurs, 11 secteurs
 *
 * Ce qui n'existait PAS en production et qui est donc construit ici à la
 * main, en suivant `_unavailable()` du back (`app/routes/discovery.py`) : les
 * payloads `source: "none"`. Les six routes répondaient toutes le 2026-09-18,
 * et il n'y a aucun moyen de faire taire la source depuis un GET.
 *
 *     node scripts/check-discovery.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  DISCOVERY_METRICS,
  SCREEN_TO_PARAM,
  SNAPSHOT_STEPS,
  coverageHint,
  coverageReport,
  discoveryBoundsHint,
  formatDiscoveryValue,
  insiderClusterView,
  isCollectiveFiling,
  marketCapStatusLabel,
  piotroskiIsPartial,
  piotroskiLabel,
  snapshotSteps,
  snapshotSourceNote,
  SNAPSHOT_SOURCE_RUN_FAILURE,
  toParamValue,
  valuePerBuyer,
} from '../src/utils/discovery.js';
import {
  completenessLabel,
  envelope,
  formatRatioAsPercent,
  formatWeight,
  industryView,
  percentileLabel,
  searchView,
  sectorDetailView,
  sectorFundamentalsView,
  sectorsView,
  sourceKindLabel,
  unavailableLabel,
  universeLabel,
  valuationHistoryView,
  weightsSumCheck,
} from '../src/utils/marketDiscovery.js';
import {
  DISCOVERY_FILTER_GROUPS,
  DISCOVERY_FILTER_PARAMS,
  DISCOVERY_PARAM_TO_METRIC,
  FORBIDDEN_DISCOVERY_WORDS,
  SIC_DIVISIONS,
  SORTABLE_KEYS,
  sicDivisionLabel,
} from '../src/components/screener/discoveryLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(HERE, 'fixtures', name), 'utf-8'));
const read = (...parts) => readFileSync(join(HERE, '..', ...parts), 'utf-8');

const OPTIONS = load('screener_options_2026_09_18.json');
const SCREENER = load('screener_discovery_2026_09_18.json');
const INSIDER = load('insider_cluster_2026_09_18.json');
const SECTORS = load('sectors_2026_09_18.json');
const SECTOR_TECH = load('sector_technology_2026_09_18.json');
const INDUSTRY = load('industry_semiconductors_2026_09_18.json');
const VALUATION = load('valuation_history_trimmed_2026_09_18.json');
const SEARCH_AIXTRON = load('search_aixtron_2026_09_18.json');
const SEARCH_RIO = load('search_rio_tinto_2026_09_18.json');
const SEARCH_SANTANDER = load('search_santander_2026_09_18.json');
const SECTOR_FUNDAMENTALS = load('sector_fundamentals_2026_09_18.json');

let failures = 0;
let checks = 0;

/**
 * Normalise les espaces INSÉCABLES avant comparaison.
 *
 * `Intl.NumberFormat('fr-FR')` sépare les milliers par U+202F (espace fine
 * insécable) sur les ICU récentes et par U+00A0 sur les plus anciennes. Un
 * attendu épinglé à l'octet près casserait à la montée de version de Node
 * sans qu'aucun chiffre n'ait bougé — ce n'est pas ce que ce contrôle mesure.
 */
function normalise(value) {
  return typeof value === 'string' ? value.replace(/[  ]/g, ' ') : value;
}

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(normalise(actual)) === JSON.stringify(normalise(expected));
  if (!ok) {
    failures += 1;
    console.log(`  ECHEC  ${label}`);
    console.log(`         attendu : ${JSON.stringify(expected)}`);
    console.log(`         obtenu  : ${JSON.stringify(actual)}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

/** Frontière de MOT, pas sous-chaîne — « rachats » contient « achat ». */
function containsWord(haystack, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}_-])${escaped}([^\\p{L}\\p{N}_-]|$)`, 'iu').test(haystack);
}

// ===========================================================================
section('1. Les clés de tri — une clé inconnue rend 422, donc elles se VÉRIFIENT');
// ===========================================================================
//
// `/options` construit son bloc `metrics` depuis les DEUX dictionnaires de
// tri du back (`SORTABLE_METRICS` et `DISCOVERY_SORTABLE`), et `ALL_SORTABLE`
// est leur union. Le payload réel est donc la source de vérité de ce que
// `sort=` accepte : on compare la liste du front à ses clés, plutôt que de
// recopier une liste qui vieillirait en silence.
//
// C'est le contrôle qui attrape le cas le plus invisible : une clé ajoutée au
// back sans son entrée ici serait un tri servi que l'écran ne propose pas, et
// une clé retirée du back serait un bouton qui rend 422.
{
  const served = Object.keys(OPTIONS.metrics).sort();
  check('les clés triables du front == celles servies par /options', [...SORTABLE_KEYS].sort(), served);
  check('16 clés de tri', SORTABLE_KEYS.length, 16);
  check(
    'aucune métrique de découverte hors de la liste triable',
    Object.keys(DISCOVERY_METRICS).filter((key) => !SORTABLE_KEYS.includes(key)),
    []
  );
  // `market_cap` (la catégorie textuelle) et `symbol` NE SONT PAS des clés de
  // tri : les proposer rendrait 422. Le front envoie `sort` absent pour
  // revenir au tri naturel.
  check('« market_cap » n’est pas une clé de tri', SORTABLE_KEYS.includes('market_cap'), false);
  check('« symbol » n’est pas une clé de tri', SORTABLE_KEYS.includes('symbol'), false);
  check('« market_cap_usd » l’est', SORTABLE_KEYS.includes('market_cap_usd'), true);
}

// ===========================================================================
section('2. Les échelles de saisie — 30 % s’envoie 0,3, pas 30');
// ===========================================================================
//
// C'est le piège le plus coûteux du chantier, parce qu'il échoue en SILENCE :
// `max_debt_to_market_cap=30` est une requête valide qui ne filtre rien du
// tout (aucune société n'a 3 000 % de dette), et l'appelant lirait le total
// non filtré comme un résultat.
{
  check('dette/capi : 30 % → 0,3', toParamValue('max_debt_to_market_cap', '30'), 0.3);
  check('capitalisation : 2 Md$ → 2e9', toParamValue('min_market_cap', '2'), 2e9);
  check('capitalisation : 10 Md$ → 1e10', toParamValue('max_market_cap', '10'), 1e10);
  check('montant initiés : 1 M$ → 1e6', toParamValue('min_insider_buy_value', '1'), 1e6);
  // Pas de facteur : le seuil est déjà dans l'unité du paramètre.
  check('Piotroski : 7 → 7', toParamValue('min_piotroski', '7'), 7);
  check('rendement : 3 % → 3', toParamValue('min_dividend_yield', '3'), 3);
  check('ROIC : 10 % → 10', toParamValue('min_roic', '10'), 10);
  // UNE CHAÎNE VIDE N'EST PAS UN SEUIL DE ZÉRO. `min_market_cap=0` est un
  // filtre ACTIF qui écarterait les 3 081 émetteurs sans capitalisation
  // calculable — le contraire de ce que veut un champ laissé vide.
  check('champ vide → aucun paramètre', toParamValue('min_market_cap', ''), null);
  check('null → aucun paramètre', toParamValue('min_market_cap', null), null);
  check('saisie illisible → aucun paramètre', toParamValue('min_market_cap', 'abc'), null);
  // Zéro SAISI est un vrai zéro, lui.
  check('0 saisi → 0 envoyé', toParamValue('min_piotroski', '0'), 0);
  check(
    'les quatre facteurs, et pas un de plus',
    Object.keys(SCREEN_TO_PARAM).sort(),
    ['max_debt_to_market_cap', 'max_market_cap', 'min_insider_buy_value', 'min_market_cap']
  );
  // Onze paramètres NUMÉRIQUES. `sic` et `sic_division` sont catégoriels : ils
  // vivent dans le même état d'écran mais ne portent ni borne ni échelle, donc
  // ils ne passent pas par `toParamValue` et ne comptent pas ici.
  check('11 paramètres numériques de découverte', DISCOVERY_FILTER_PARAMS.length, 11);
  check('« sic » n’est pas un paramètre numérique', DISCOVERY_FILTER_PARAMS.includes('sic'), false);
  check('« sic_division » non plus', DISCOVERY_FILTER_PARAMS.includes('sic_division'), false);
}

// ===========================================================================
section('3. La requête du propriétaire du produit — 2-10 Md$, Piotroski ≥ 7, dette < 30 %');
// ===========================================================================
{
  check('43 résultats en production', SCREENER.total, 43);
  const first = SCREENER.items[0];
  check('premier résultat', first.symbol, 'MSGS');
  // Les trois critères tiennent sur la ligne servie, ce qui prouve que les
  // échelles envoyées étaient les bonnes.
  check('capitalisation dans la bande', first.market_cap_usd > 2e9 && first.market_cap_usd < 1e10, true);
  check('Piotroski ≥ 7', first.piotroski >= 7, true);
  check('dette/capi < 0,3', first.debt_to_market_cap < 0.3, true);
  check('capitalisation rendue', formatDiscoveryValue('market_cap_usd', first.market_cap_usd), '9,82 Md $');
  check('dette/capi rendue en pourcent', formatDiscoveryValue('debt_to_market_cap', first.debt_to_market_cap), '2,6 %');
  check('Piotroski rendu sur ses critères évalués', piotroskiLabel(first.piotroski, first.piotroski_criteria_evaluated), '7 / 7');
  // 6 SUR 7 N'EST PAS 6 SUR 9. MSGS a sept critères évalués, donc son 7 est un
  // sans-faute sur ce qui était calculable — pas un 7/9. Compter les deux
  // critères manquants comme des échecs transformerait un trou de données en
  // jugement défavorable.
  check('score partiel signalé', piotroskiIsPartial(first.piotroski, first.piotroski_criteria_evaluated), true);
  check('score complet non signalé', piotroskiIsPartial(8, 9), false);
  check('score absent : ni partiel ni complet', piotroskiIsPartial(null, 9), false);
  check('score absent rendu « — »', piotroskiLabel(null, 9), '—');

  // `null` n'est jamais `0` : MSGS ne distribue pas, son rendement est absent.
  check('rendement absent rendu « — »', formatDiscoveryValue('dividend_yield', first.dividend_yield), '—');
  check('ROIC absent rendu « — »', formatDiscoveryValue('roic', first.roic), '—');
  // Et un zéro RÉEL reste un zéro.
  check('rendement de 0 rendu « 0,00 % »', formatDiscoveryValue('dividend_yield', 0), '0,00 %');
  check('dette/capi de 0 rendue « 0,0 % »', formatDiscoveryValue('debt_to_market_cap', 0), '0,0 %');
  check('Piotroski de 0 rendu « 0 / 9 »', piotroskiLabel(0, 9), '0 / 9');
}

// ===========================================================================
section('4. Le statut de capitalisation — une absence NOMMÉE');
// ===========================================================================
//
// Quatre familles de calculs ont été refusées par le back parce qu'elles
// produisaient un chiffre faux ET PLAUSIBLE : VIK à 37 561 Md$ ne ressemblait
// pas à une panne, il ressemblait à une grosse société, et il arrivait en tête
// de chaque tri par capitalisation.
{
  check('« computed » n’a rien à dire', marketCapStatusLabel('computed'), null);
  check('statut absent n’a rien à dire', marketCapStatusLabel(null), null);
  check(
    'seconde cotation du même émetteur',
    marketCapStatusLabel('secondary_ticker_of_the_same_cik')?.includes('cite en premier'),
    true
  );
  // D108 : la ligne principale est celle que la SEC cite en premier. Aucun
  // symbole figé dans le libellé : la production sert encore l'ancien choix
  // (GOOGL « secondaire », relu au MCP le 2026-12-06) jusqu'au prochain
  // passage `market`, et un exemple nommé serait faux d'un côté ou de l'autre.
  check(
    'aucun exemple de symbole figé',
    /GOOG/.test(marketCapStatusLabel('secondary_ticker_of_the_same_cik')),
    false
  );
  check(
    'ligne principale non déterminée',
    marketCapStatusLabel('primary_ticker_undetermined')?.includes('SEC'),
    true
  );
  check(
    'ligne principale non déterminée : aucune capitalisation devinée',
    marketCapStatusLabel('primary_ticker_undetermined')?.includes('aucune ligne'),
    true
  );
  // D110 : deux raisons neuves, dites avec leur seuil (7 jours, 200 jours).
  check('cours périmé', marketCapStatusLabel('price_stale')?.includes('7 jours'), true);
  check('nombre d’actions périmé', marketCapStatusLabel('share_count_stale')?.includes('200 jours'), true);
  check(
    'ADR de déposant étranger',
    marketCapStatusLabel('foreign_private_issuer_adr_ratio_unknown')?.includes('ADR'),
    true
  );
  // Un statut inconnu rend `null` plutôt que sa clé machine : une clé du back
  // ne doit jamais atteindre l'écran.
  check('statut inconnu → null', marketCapStatusLabel('quelque_chose_de_neuf'), null);
  check('les six statuts non triviaux sont traduits', SCREENER.items.every((item) => item.market_cap_status === null || item.market_cap_status === 'computed' || marketCapStatusLabel(item.market_cap_status) !== null), true);
}

// ===========================================================================
section('5. LA DOUBLE RESTRICTION — le point que l’écran doit dire');
// ===========================================================================
//
// Un filtre actif restreint deux fois : par son critère, et par sa
// COUVERTURE. Les couvertures mesurées sur `/options` le 2026-09-18 :
// capitalisation 3 904, Piotroski 4 898, dette/capi 2 184, ROIC 890.
{
  const bounds = OPTIONS.metrics;
  check('capitalisation : 3 904 émetteurs', bounds.market_cap_usd.count, 3904);
  check('Piotroski : 4 898', bounds.piotroski.count, 4898);
  check('SIC — 6 353 émetteurs classés', OPTIONS.sic_divisions.reduce((sum, d) => sum + d.count, 0), 6353);
  check('ROIC : 890 — la moins couverte de toutes', bounds.roic.count, 890);
  check('initiés : 929 émetteurs', bounds.insider_buyers.count, 929);

  const report = coverageReport(
    ['min_market_cap', 'max_market_cap', 'min_piotroski', 'max_debt_to_market_cap'],
    bounds,
    DISCOVERY_PARAM_TO_METRIC
  );
  // Trois lignes et non quatre : `min_market_cap` et `max_market_cap` visent
  // la MÊME métrique, et la compter deux fois laisserait croire à deux
  // restrictions distinctes.
  check('quatre paramètres, trois métriques', report.rows.length, 3);
  check('triées de la moins couverte à la plus couverte', report.rows.map((r) => r.count), [2184, 3904, 4898]);
  check('le maillon faible est la dette/capitalisation', report.weakest.metric, 'debt_to_market_cap');
  check('libellé du maillon faible', report.weakest.label, 'Dette / capi.');

  const withRoic = coverageReport(['min_roic', 'min_market_cap'], bounds, DISCOVERY_PARAM_TO_METRIC);
  check('le ROIC devient le maillon faible dès qu’il est actif', withRoic.weakest.metric, 'roic');
  check('aucun filtre actif → aucun rapport', coverageReport([], bounds, DISCOVERY_PARAM_TO_METRIC).rows, []);
  check('bornes absentes → aucun rapport', coverageReport(['min_roic'], null, DISCOVERY_PARAM_TO_METRIC).rows, []);
  check('couverture en texte', coverageHint('roic', bounds), 'renseigné sur 890 émetteurs');
  check('couverture d’une métrique absente → null', coverageHint('inconnue', bounds), null);

  // LES BORNES VIENNENT DE `/options`, PAS D'UNE INVENTION. Un curseur
  // calibré sur des bornes théoriques proposerait des seuils que rien ne peut
  // satisfaire.
  check(
    'bornes de capitalisation, abrégées en dollars',
    discoveryBoundsHint('market_cap_usd', bounds.market_cap_usd),
    'observé : 16,20 $ à 5,33 Bn $'
  );
  // La borne haute de la dette/capitalisation est un quotient de 104 197 526,
   // soit dix milliards de pourcents. C'est RÉEL — une micro-capitalisation
  // dont la capitalisation est de quelques dollars face à une dette
  // ordinaire — et rien n'est écrêté ici : `max_debt_to_market_cap` est le
  // levier offert à l'appelant, pas un plafond imposé. Même arbitrage que le
  // ROE de 649 % de HALO.
  check(
    'bornes de dette/capi, en pourcent',
    discoveryBoundsHint('debt_to_market_cap', bounds.debt_to_market_cap),
    'observé : 0,0 % à 10 419 752 595,7 %'
  );
  check('bornes de Piotroski', discoveryBoundsHint('piotroski', bounds.piotroski), 'observé : 0,00 à 8,00');
  // La borne haute du Piotroski est 8 et non 9 : AUCUN émetteur de l'univers
  // n'a le score plein. Un placeholder à 9 proposerait un seuil vide.
  check('le Piotroski plafonne à 8 dans les faits', bounds.piotroski.max, 8);
  check('colonne vide → aucune indication', discoveryBoundsHint('roic', { min: 0, max: 1, count: 0 }), null);
}

// ===========================================================================
section('6. Les QUATRE dates de snapshot — jamais fondues en une');
// ===========================================================================
//
// Les fondre ferait passer un jeu d'initiés vieux d'un trimestre pour aussi
// frais que le cours du jour.
{
  check('quatre étapes déclarées', SNAPSHOT_STEPS.length, 4);
  const steps = snapshotSteps(SCREENER);
  check('les quatre sont servies', steps.length, 4);
  check('ordre des étapes', steps.map((s) => s.key), [
    'market_snapshot_date',
    'quality_snapshot_date',
    'classification_snapshot_date',
    'insider_snapshot_date',
  ]);
  check('toutes au 2026-09-18', [...new Set(steps.map((s) => s.date))], ['2026-09-18']);
  // Les deux dates ANTÉRIEURES au chantier restent distinctes, et elles sont
  // plus vieilles : 12 jours pour l'univers, 31 pour les ratios.
  check('univers arrêté au 2026-09-06', SCREENER.snapshot_date, '2026-09-06');
  check('ratios XBRL arrêtés au 2026-08-18', SCREENER.metrics_snapshot_date, '2026-08-18');
  check('six dates au total dans le payload', 2 + steps.length, 6);
  // Une étape jamais lancée est ABSENTE, pas « — » : une ligne qui promet une
  // étape sans date se lirait comme une panne d'ingestion.
  check('étape absente → ligne absente', snapshotSteps({ market_snapshot_date: '2026-09-18' }).length, 1);
  check('payload absent → aucune étape', snapshotSteps(null), []);
}

// ===========================================================================
section('6bis. snapshot_date_source — une seule valeur est une panne');
// ===========================================================================
//
// `SNAPSHOT_SOURCE_RUN_FAILURE` ('ingestion_run') est la SEULE valeur qui
// déclenche le message de panne. Le défaut corrigé testait l'INÉGALITÉ au
// chemin heureux ('github_commit') : toute valeur future — connue ou non —
// aurait alors été lue comme un échec de lecture, y compris une valeur qui
// raconte un fait de provenance plus fin, jamais une panne.
{
  check('la valeur d’échec est bien ingestion_run', SNAPSHOT_SOURCE_RUN_FAILURE, 'ingestion_run');
  check('chemin heureux → aucune mention', snapshotSourceNote('github_commit'), '');
  check(
    'échec réel → le message de panne, et lui seul',
    snapshotSourceNote('ingestion_run'),
    ' (date d’ingestion, la date du dataset amont n’a pas pu être lue)',
  );
  check(
    'amont jamais mis à jour → un fait, pas une panne',
    snapshotSourceNote('github_commit_never_updated'),
    ' (date du dernier commit amont — ce fichier n’a plus été mis à jour depuis sa création)',
  );
  check(
    'B3 (chantier en cours) → un fait, pas une panne',
    snapshotSourceNote('b3_get_detail_run'),
    ' (la source B3 ne date pas son annuaire par nature ; date d’ingestion)',
  );
  // LE CAS QUI PROUVE LE CORRECTIF : une valeur INCONNUE du back, jamais
  // cataloguée ici, ne doit JAMAIS retomber sur le message de panne. Avant le
  // correctif, `!== 'github_commit'` l'aurait fait.
  check('valeur totalement inconnue → aucun message de panne', snapshotSourceNote('une_valeur_future_jamais_vue'), '');
  check('valeur absente (null) → aucun message de panne', snapshotSourceNote(null), '');
  check('valeur absente (undefined) → aucun message de panne', snapshotSourceNote(undefined), '');
}

// ===========================================================================
section('7. Achats groupés d’initiés — la fenêtre AVANT tout');
// ===========================================================================
{
  const view = insiderClusterView(INSIDER);
  check('224 sociétés à au moins 3 initiés', view.total, 224);
  check('seuil appliqué', view.minBuyers, 3);
  check('jeu SEC nommé', view.window.dataset, '2026q1');
  // « RÉCEMMENT » VEUT DIRE JANVIER-MARS 2026, PAS CETTE SEMAINE. Cinq mois
  // d'écart avec la date du relevé — et c'est la seule vraie façon de mentir
  // ici que de ne pas le dire.
  check('fenêtre de dépôt — début', view.window.start, '2026-01-02');
  check('fenêtre de dépôt — fin', view.window.end, '2026-03-31');
  check('la fenêtre est complète', view.window.start !== null && view.window.end !== null, true);
  // La date d'ingestion N'EST PAS la fenêtre : un jeu lu aujourd'hui reste un
  // jeu du premier trimestre.
  check('ingéré chez nous le 2026-09-18', view.window.snapshotDate, '2026-09-18');
  check(
    'la fenêtre finit bien avant la date d’ingestion',
    new Date(view.window.end) < new Date(view.window.snapshotDate),
    true
  );
  check('source nommée', view.source, 'sec_insider_transactions_data_sets');
  // La phrase du back est rendue verbatim, et elle porte le démenti.
  check('la notice du back dit « pas une recommandation »', view.notice.includes('pas une recommandation'), true);

  // LE POINT À SIGNALER : plus d'initiés distincts que de transactions.
  // Contradiction VÉRIFIABLE ENTRE DEUX CHAMPS SERVIS — un initié qui achète
  // sur le marché produit au moins une transaction. 14 acheteurs pour 2
  // transactions ne sont pas quatorze achats individuels.
  check('9 des 10 premières lignes sont dans ce cas', view.collectiveCount, 9);
  const byName = Object.fromEntries(view.items.map((item) => [item.symbol, item]));
  check('LYEL : 14 initiés, 2 transactions', [byName.LYEL.insider_buyers, byName.LYEL.insider_buy_transactions], [14, 2]);
  check('LYEL est marqué', byName.LYEL.collectiveFiling, true);
  // LE CONTRE-EXEMPLE, et c'est lui qui prouve que le signalement discrimine :
  // SSP a 20 acheteurs pour 45 transactions, le profil d'achats individuels
  // répétés. Un signalement qui marquerait toutes les lignes ne mesurerait rien.
  check('SSP : 20 initiés, 45 transactions', [byName.SSP.insider_buyers, byName.SSP.insider_buy_transactions], [20, 45]);
  check('SSP n’est PAS marqué', byName.SSP.collectiveFiling, false);
  check('un champ absent ne marque rien', isCollectiveFiling({ insider_buyers: 5 }), false);
  check('égalité ne marque rien', isCollectiveFiling({ insider_buyers: 5, insider_buy_transactions: 5 }), false);

  // De l'arithmétique, rien de plus.
  check('montant par initié — NAVN', Math.round(valuePerBuyer(byName.NAVN)), 2355590);
  check('zéro initié → null, jamais une division par zéro', valuePerBuyer({ insider_buy_value: 10, insider_buyers: 0 }), null);

  // PIÈGE DU PAYLOAD, mesuré : `market_cap_status` est déclaré par le modèle
  // de la route mais n'est pas dans son `select`. Il vaut donc `null` sur
  // TOUTES les lignes, y compris celles dont la capitalisation est servie.
  // Le rendre ici afficherait « statut inconnu » sur une ligne parfaitement
  // calculée — il n'est pas rendu dans cette vue, et ce contrôle verrouille
  // la raison.
  check(
    'market_cap_status est null partout dans cette famille',
    [...new Set(view.items.map((item) => item.market_cap_status))],
    [null]
  );
  check(
    'alors que la capitalisation, elle, est servie sur 7 lignes sur 10',
    view.items.filter((item) => item.market_cap_usd !== null).length,
    7
  );

  check('liste vide → état « empty », pas une erreur', insiderClusterView({ items: [], total: 0 }).status, 'empty');
  check('payload absent → état « loading »', insiderClusterView(null).status, 'loading');
}

// ===========================================================================
section('8. Secteurs — l’univers est US, et weights_sum est le contrôle');
// ===========================================================================
{
  const view = sectorsView(SECTORS);
  check('11 secteurs', view.n, 11);
  check('premier secteur par poids', view.sectors[0].key, 'technology');
  // 32,45 % DU MARCHÉ ACTIONS AMÉRICAIN, PAS DU MONDE.
  check('poids de la technologie', formatWeight(view.sectors[0].weight), '32,45 %');
  check('univers servi', view.universe, 'us_listings');
  check('et traduit sans ambiguïté', view.universeLabel.includes('pas du monde'), true);
  check('source non officielle nommée', view.sourceKindLabel.includes('non officielle'), true);
  check('dénominateur des poids nommé', view.weightBasis, 'part du marché actions US couvert');

  // LE CONTRÔLE D'INTÉGRITÉ. La somme vaut 0,999999986 : complète.
  check('somme des poids', view.weights.sum, 0.999999986);
  check('verdict : complète', view.weights.kind, 'complete');
  check('aucun secteur manquant', view.missingSectors, []);
  // Et le contrôle DÉTECTE : une somme à 0,90 dit qu'un secteur manque.
  check('une somme à 0,90 est incomplète', weightsSumCheck(0.9).kind, 'incomplete');
  check('une somme absente ne se prononce pas', weightsSumCheck(null).kind, 'unknown');
  check('une somme absente ne vaut pas zéro', weightsSumCheck(null).sum, null);
}

// ===========================================================================
section('9. Les TROIS poids homonymes — dénominateurs différents');
// ===========================================================================
//
// La source appelle « market weight » trois grandeurs différentes. Les
// confondre revient à multiplier deux pourcentages qui ne se multiplient pas.
{
  const view = sectorDetailView(SECTOR_TECH);
  check('secteur', view.name, 'Technology');

  // 1. Le poids du SECTEUR dans le MARCHÉ.
  check('poids du secteur dans le marché', formatWeight(view.overview.market_weight), '32,50 %');

  // 2. Les industries, en part DU SECTEUR — somme ≈ 1.
  check('12 industries', view.industries.n, 12);
  check('somme des poids d’industrie', view.industries.weights.kind, 'complete');
  check('dénominateur des industries', view.industries.basis, 'part de la capitalisation du secteur');
  check('première industrie', view.industries.rows[0].key, 'semiconductors');
  check('son poids DANS LE SECTEUR', formatWeight(view.industries.rows[0].weight_in_sector), '37,41 %');

  // 3. Les sociétés, en part DU SECTEUR — et la somme NE VAUT PAS 1, parce que
  // ce sont les cinquante premières d'un secteur qui en compte 861. Lire cette
  // liste comme le secteur entier surestimerait sa concentration de 10 points.
  check('50 sociétés phares', view.companies.n, 50);
  check('sur 861 dans le secteur', view.overview.companies_count, 861);
  check('verdict : partielle PAR CONSTRUCTION', view.companies.weights.kind, 'partial_by_design');
  check('elles pèsent 89,95 % du secteur', formatWeight(view.companies.weights.sum), '89,95 %');
  check('les 10,05 % restants sont nommés', formatWeight(view.companies.weights.missingShare), '10,05 %');

  // Le quatrième poids est CALCULÉ, et nommé comme tel.
  check('base du poids de marché', view.companies.marketBasis.includes('calcule'), true);
  const nvda = view.companies.rows[0];
  check('NVDA — poids dans le secteur', formatWeight(nvda.weight_in_sector), '17,69 %');
  check('NVDA — poids dans le marché', formatWeight(nvda.weight_in_market), '5,75 %');
  // L'identité qui prouve que les deux dénominateurs sont bien différents :
  // le poids de marché EST le produit des deux autres.
  check(
    'poids marché = poids secteur × poids du secteur',
    Math.abs(nvda.weight_in_sector * view.overview.market_weight - nvda.weight_in_market) < 1e-9,
    true
  );

  check('10 ETF représentatifs', view.etfs.length, 10);
  check('10 fonds représentatifs', view.funds.length, 10);
  check('premier ETF', view.etfs[0].symbol, 'QQQ');
}

// ===========================================================================
section('10. Industries — les rendements sont des RATIOS, pas des pourcents');
// ===========================================================================
{
  const view = industryView(INDUSTRY);
  check('industrie', view.name, 'Semiconductors');
  check('secteur parent', view.sectorName, 'Technology');
  check('5 sociétés les plus performantes', view.topPerforming.length, 5);
  check('5 sociétés à plus forte croissance attendue', view.topGrowth.length, 5);

  // LE PIÈGE D'UNITÉ. Micron sort à 5,846 : c'est +584,6 %, pas +5,85 %.
  const mu = view.topGrowth.find((row) => row.symbol === 'MU');
  check('Micron — ratio servi', Math.round(mu.growth_estimate_ratio * 1000) / 1000, 5.846);
  check('Micron — croissance attendue rendue', formatRatioAsPercent(mu.growth_estimate_ratio), '+584,6 %');
  const mxl = view.topPerforming[0];
  check('MaxLinear — ratio servi', mxl.ytd_return_ratio, 3.6455);
  check('MaxLinear — rendement rendu', formatRatioAsPercent(mxl.ytd_return_ratio), '+364,6 %');
  // Un ratio négatif garde son signe, et un ratio absent rend « — ».
  check('ratio négatif', formatRatioAsPercent(-0.253), '-25,3 %');
  check('ratio absent', formatRatioAsPercent(null), '—');
  check('ratio nul', formatRatioAsPercent(0), '0,0 %');

  // L'objectif d'analyste est RELAYÉ, jamais transformé en écart : ce serait
  // un verdict fabriqué ici à partir d'un chiffre de tiers.
  check('objectif publié servi', mxl.analyst_target_price, 94.5454);
  check('dernier cours servi à côté', mxl.last_price, 80.9706);

  // Les deux champs de VERDICT de la source sont absents du payload, et ils
  // doivent le rester : `rating` (« Strong Buy ») et `research_reports`.
  check('aucun « rating » dans le payload', JSON.stringify(INDUSTRY).includes('"rating"'), false);
  check('aucun « research_reports »', JSON.stringify(INDUSTRY).includes('research_reports'), false);
  check('aucun « rating » côté secteur non plus', JSON.stringify(SECTOR_TECH).includes('"rating"'), false);
}

// ===========================================================================
section('11. Valorisation du marché — les estimations DISTINGUÉES');
// ===========================================================================
{
  const view = valuationHistoryView(VALUATION);
  check('quatre séries', view.keys, ['SHILLER_CAPE', 'SP500_PE', 'SP500_DIVIDEND_YIELD', 'SP500_EARNINGS_YIELD']);
  check('source scrapée nommée', view.sourceKindLabel.includes('page HTML lue au vol'), true);

  const cape = view.series.SHILLER_CAPE;
  check('CAPE — point courant', cape.current.value, 40.99);
  check('CAPE — le point courant n’est PAS une estimation', cape.currentIsEstimate, false);
  check('CAPE — aucune estimation dans l’histoire complète', cape.estimatesInFullSeries, 0);
  // UN PERCENTILE EST UNE COORDONNÉE, et il porte sur l'histoire COMPLÈTE.
  check('CAPE — percentile', percentileLabel(cape.position), '98,98ᵉ percentile de son histoire');
  check('CAPE — 1 868 points dans l’histoire complète', cape.nFullSeries, 1868);
  check('CAPE — 48 points servis après troncature', cape.nServed, 48);
  // LES DEUX COMPTES NE SE CONFONDENT PAS : le percentile ne se recalcule pas
  // sur la fenêtre affichée, donc réduire la fenêtre ne le déplace pas.
  check('le percentile porte sur 1 868 points, pas sur 48', cape.position.n, 1868);
  check('histoire complète depuis 1871', cape.position.first_date, '1871-02-01');

  // LE SENS DU TEMPS. Le back sert du plus récent au plus ancien ; un
  // graphique se lit de gauche à droite.
  check('série réordonnée du plus ancien au plus récent', [cape.servedFirstMonth, cape.servedLastMonth], ['2022-10', '2026-09']);
  check('premier point antérieur au dernier', cape.series[0].month < cape.series[cape.series.length - 1].month, true);

  const pe = view.series.SP500_PE;
  check('P/E — point courant', pe.current.value, 26.1);
  // LE POINT COURANT EST PROVISOIRE, et il le dit.
  check('P/E — le point courant EST une estimation', pe.currentIsEstimate, true);
  check('P/E — 3 estimations dans l’histoire complète', pe.estimatesInFullSeries, 3);
  check('P/E — les 3 mois estimés sont nommés', pe.estimateMonths, ['2026-07', '2026-08', '2026-09']);
  // Deux séries pour recharts, et c'est la seule façon de les distinguer à
  // l'œil : un point estimé sort de `value` et entre dans `estimate`.
  const estimated = pe.series.filter((row) => row.isEstimate);
  check('les points estimés n’ont pas de `value`', estimated.map((row) => row.value), [null, null, null]);
  check('ils portent leur valeur sous `estimate`', estimated.map((row) => row.estimate), [25.33, 26.11, 26.04]);
  const definitive = pe.series.filter((row) => !row.isEstimate);
  check('les points définitifs n’ont pas d’`estimate`', definitive.every((row) => row.estimate === null), true);
  check('et portent leur valeur sous `value`', definitive.every((row) => typeof row.value === 'number'), true);

  // Le dénominateur de ces ratios vit ailleurs, et le renvoi est servi.
  check('renvoi vers les profits du BEA', view.corporateProfits.where, '/api/v1/macro/us/extended?groups=profits');
  check('percentile absent → aucune phrase', percentileLabel(null), null);
}

// ===========================================================================
section('12. Recherche par nom — le biais ADR est MONTRÉ');
// ===========================================================================
{
  // LE TITRE QUE L'ANCIENNE BARRE NE TROUVAIT PAS. `AIXA` est absent de la
  // table d'univers, donc `/screener?q=AIXA` rendait zéro sur un titre réel.
  const aixtron = searchView(SEARCH_AIXTRON);
  check('AIXTRON — une seule société', aixtron.nMatches, 1);
  check('AIXTRON — 7 places de cotation', aixtron.nListings, 7);
  check('AIXTRON — la cotation d’origine arrive en premier', aixtron.groups[0].listings[0].symbol, 'AIXA.DE');
  check('AIXTRON — et elle n’est pas américaine', aixtron.groups[0].listings[0].is_us_listing, false);
  check('AIXTRON — 2 cotations américaines sur 7', aixtron.groups[0].usCount, 2);
  check('AIXTRON — aucun biais ADR sur cette requête', aixtron.adrBiasDetected, false);

  // LE BIAIS MESURÉ : `RIO` (New York) avant `RIO.L` (Londres).
  const rio = searchView(SEARCH_RIO);
  check('Rio Tinto — une seule société', rio.nMatches, 1);
  check('Rio Tinto — 5 places', rio.nListings, 5);
  check('Rio Tinto — la première ligne est l’ADR américain', rio.groups[0].listings[0].symbol, 'RIO');
  check('Rio Tinto — et elle EST américaine', rio.groups[0].listings[0].is_us_listing, true);
  check('Rio Tinto — la cotation de Londres arrive après', rio.groups[0].listings[1].symbol, 'RIO.L');
  check('Rio Tinto — le biais est DÉTECTÉ et sera dit à l’écran', rio.adrBiasDetected, true);

  // LE CONTRE-EXEMPLE DU GROUPEMENT, et c'est lui qui le rend crédible :
  // trois entités du même secteur portent trois noms différents et RESTENT
  // séparées. Un groupement qui les fusionnerait mélangerait Santander
  // Espagne, Brésil et Chili.
  const santander = searchView(SEARCH_SANTANDER);
  check('Santander — trois sociétés distinctes', santander.nMatches, 3);
  check('Santander — les trois noms', santander.groups.map((g) => g.name), [
    'Banco Santander, S.A.',
    'Banco Santander (Brasil) S.A.',
    'Banco Santander-Chile',
  ]);
  check('Santander — même secteur pour les trois', [...new Set(santander.groups.map((g) => g.sector))], ['Financial Services']);
  // LA COLLISION À CONNAÎTRE : `SAN` à New York est Santander. `SAN.PA`, qui
  // n'est PAS dans cette réponse, est Sanofi à Paris.
  check('Santander — SAN est la ligne de New York', santander.groups[0].listings[0].symbol, 'SAN');
  check('Santander — SAN est une cotation américaine', santander.groups[0].listings[0].is_us_listing, true);
  check('Santander — SAN.MC est Madrid, et arrive après', santander.groups[0].listings[1].symbol, 'SAN.MC');
  check('Santander — biais ADR détecté ici aussi', santander.adrBiasDetected, true);
  check('Santander — SAN.PA (Sanofi) n’est PAS dans cette réponse', JSON.stringify(SEARCH_SANTANDER).includes('SAN.PA'), false);
  check('le groupement est nommé comme heuristique', santander.grouping, 'name_sector_industry_heuristic');

  // AUCUN ISIN, ET C'EST DÉLIBÉRÉ. L'absence est nommée par ligne.
  const listings = aixtron.groups.flatMap((g) => g.listings);
  check('aucun ISIN servi', [...new Set(listings.map((row) => row.isin))], [null]);
  check(
    'et l’absence est nommée sur chaque ligne',
    [...new Set(listings.map((row) => row.isin_unavailable_reason))],
    ['yfinance_isin_is_unreliable']
  );
  check('la politique ISIN est servie dans l’enveloppe', aixtron.isinPolicy.includes('businessinsider.com'), true);

  // `by_symbol` est une recherche par PRÉFIXE DE SYMBOLE, jamais fusionnée
  // avec la recherche par pertinence : un tri commun devrait inventer un rang
  // entre deux scores incomparables. La preuve sur cette réponse-ci : la voie
  // par symbole rend `0ZR8.Z`, un INDICE sur Rio Tinto — ni une action, ni une
  // place de cotation de la société. Le groupement par société ne saurait pas
  // où le mettre.
  check('Rio Tinto — la voie par symbole est servie à part', rio.bySymbol.length, 10);
  check(
    'et elle rend un type qui n’est pas une action',
    [...new Set(rio.bySymbol.map((row) => row.quote_type))].sort(),
    ['equity', 'index']
  );
  check(
    'l’indice en question',
    rio.bySymbol.find((row) => row.quote_type === 'index').symbol,
    '0ZR8.Z'
  );
  // Et la voie par NOM, elle, ne retient que les cotations de la société : 5
  // places contre 10 lignes par préfixe. Les deux comptes diffèrent, donc les
  // deux voies mesurent bien deux choses.
  check('la voie par nom ne retient que les cotations', rio.nListings, 5);
}

// ===========================================================================
section('13. Distributions sectorielles — la route la plus chère');
// ===========================================================================
{
  const view = sectorFundamentalsView(SECTOR_FUNDAMENTALS);
  check('exercice par défaut : l’année précédente', view.year, 2025);
  check('trois indicateurs', view.keys, ['payout_ratio', 'fcf_dividend_coverage', 'shares_change_pct']);
  check('premier indicateur sélectionné par défaut', view.selected, 'payout_ratio');
  check('11 secteurs', view.nSectors, 11);
  check('les 11 ont une médiane', view.nSectorsWithMedian, 11);
  // JUSQU'À DOUZE CADRES SEC : c'est ce chiffre qui impose le chargement au
  // défilement et une requête à la fois.
  check('13 cadres SEC demandés pour cet indicateur', view.framesRequested, 13);
  check('taxonomie', view.taxonomy, 'us-gaap');
  check('us-gaap seulement, et la limite est servie', view.limitations.taxonomy.includes('ifrs-full'), true);
  check('aucun cours, donc aucun multiple', view.limitations.prices.includes('aucune metrique de valorisation'), true);

  // UN EXERCICE EN COURS N'EST PAS COMPARABLE À UN EXERCICE CLOS, et les
  // manquants sont ceux qui déposent TARD.
  check('effectif du cadre', view.completeness.issuers_in_frames, 6564);
  check('rattachés à un secteur', view.completeness.issuers_with_sector, 4083);
  check('complétude vs exercice précédent', completenessLabel(view.completeness), '95,4 % de l’effectif de l’exercice précédent');
  check('complétude absente → aucune phrase', completenessLabel(null), null);

  // Tri par médiane décroissante, les secteurs sans médiane EN DERNIER : une
  // médiane absente n'est ni la plus grande ni la plus petite.
  check('secteur au plus haut taux de distribution', view.sectors[0].sector, 'Real Estate');
  check('sa médiane', Math.round(view.sectors[0].median * 1000) / 1000, 1.219);
  const medians = view.sectors.map((row) => row.median);
  check('tri décroissant', medians.every((value, index) => index === 0 || medians[index - 1] >= value), true);
  check('aucun secteur sans quartiles sur cet exercice', view.withoutQuartiles.length, 0);

  // Le sélecteur change d'indicateur SANS rappeler la route : les trois sont
  // dans le même payload.
  const shares = sectorFundamentalsView(SECTOR_FUNDAMENTALS, 'shares_change_pct');
  check('changer d’indicateur ne demande rien de plus', shares.selected, 'shares_change_pct');
  check('et l’unité change avec lui', shares.definition.includes('en %'), true);
  // Un indicateur inconnu retombe sur le premier plutôt que de vider l'écran.
  check('indicateur inconnu → le premier', sectorFundamentalsView(SECTOR_FUNDAMENTALS, 'inconnu').selected, 'payout_ratio');
}

// ===========================================================================
section('14. L’enveloppe — `status` AVANT `value`, et une source muette n’est pas une panne');
// ===========================================================================
//
// Ces payloads n'existaient PAS en production : les six routes répondaient
// toutes le 2026-09-18, et aucun GET ne peut faire taire la source. Ils sont
// donc construits ici en suivant `_unavailable()` du back.
{
  const muet = { source: 'none', data: null, unavailable_reason: 'yahoo_sectors_unreachable' };
  check('source muette → état « unavailable »', envelope(muet).status, 'unavailable');
  check('la raison est traduite', envelope(muet).reasonLabel, 'la source sectorielle n’a pas répondu');
  check('et `data` reste null, jamais un objet vide', envelope(muet).data, null);
  check('sectorsView sur une source muette', sectorsView(muet).status, 'unavailable');
  check('sectorDetailView sur une source muette', sectorDetailView(muet).status, 'unavailable');
  check('industryView sur une source muette', industryView(muet).status, 'unavailable');
  check('valuationHistoryView sur une source muette', valuationHistoryView(muet).status, 'unavailable');
  check('searchView sur une source muette', searchView(muet).status, 'unavailable');
  check(
    'sectorFundamentalsView sur une source muette',
    sectorFundamentalsView({ source: 'none', data: null, unavailable_reason: 'sec_frames_unreachable' }).reasonLabel,
    'les cadres SEC n’ont pas répondu'
  );
  // Une raison INCONNUE rend `null` plutôt que sa clé machine : un identifiant
  // du back ne doit jamais atteindre l'écran.
  check('raison inconnue → null', unavailableLabel('quelque_chose_de_neuf'), null);
  check('raison absente → null', unavailableLabel(null), null);
  check('univers inconnu → null', universeLabel('emerging_markets'), null);
  check('type de source inconnu → null', sourceKindLabel('official_api'), null);
  // Les payloads RÉELS passent, eux : le contrôle ci-dessus ne serait vert
  // pour aucune bonne raison si l'enveloppe refusait tout.
  check('le payload réel des secteurs passe', envelope(SECTORS).status, 'ok');
  check('celui d’un secteur aussi', envelope(SECTOR_TECH).status, 'ok');
  check('celui de la recherche aussi', envelope(SEARCH_RIO).status, 'ok');
  check('payload absent → « unavailable »', envelope(null).status, 'unavailable');
}

// ===========================================================================
section('15. Divisions SIC — pourquoi le libellé vient du FRONT');
// ===========================================================================
//
// `/screener/options` sert bien un libellé par division, mais il arrive
// DOUBLEMENT ENCODÉ en production. Le rendre tel quel afficherait du charabia
// dans un menu ; le réparer côté front reviendrait à deviner comment la chaîne
// a été abîmée. On lit du back ce qui est sûr — la lettre et l'effectif — et
// le libellé vient d'une table locale.
{
  const served = OPTIONS.sic_divisions;
  check('9 divisions présentes en base', served.length, 9);
  check('les lettres servies', served.map((d) => d.letter), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
  // La division J (administration publique) n'a AUCUN émetteur : l'énumérer
  // dans un menu proposerait un filtre que rien ne peut satisfaire.
  check('la division J est absente de la base', served.some((d) => d.letter === 'J'), false);
  check('mais son libellé existe, pour le jour où elle arrivera', sicDivisionLabel('J'), 'Administration publique');
  check('l’industrie manufacturière est la plus peuplée', served.find((d) => d.letter === 'D').count, 2173);

  // LE DÉFAUT MESURÉ, verrouillé pour qu'on ne « simplifie » pas la table.
  const agriculture = served.find((d) => d.letter === 'A');
  check('le libellé du back est doublement encodé', agriculture.label, 'Agriculture, sylviculture et pÃªche');
  check('celui du front est lisible', sicDivisionLabel('A'), 'Agriculture, sylviculture et pêche');
  check('les deux diffèrent, donc la table locale sert à quelque chose', agriculture.label !== sicDivisionLabel('A'), true);
  check('les 9 lettres servies ont toutes un libellé local', served.every((d) => sicDivisionLabel(d.letter) !== null), true);
  check('une lettre inconnue rend null, pas sa clé', sicDivisionLabel('Z'), null);
  check('dix divisions déclarées', Object.keys(SIC_DIVISIONS).length, 10);
}

// ===========================================================================
section('16. Aucun verdict — le vocabulaire est la garantie');
// ===========================================================================
//
// Trois familles de ce chantier servent des COORDONNÉES : un compte d'initiés,
// un poids sectoriel, un percentile de CAPE. Aucune n'en tire de conclusion,
// et la frontière se vérifie par mot plutôt que par sous-chaîne — « rachats »
// contient « achat ».
{
  const VOCAB = JSON.stringify([
    DISCOVERY_METRICS,
    SIC_DIVISIONS,
    DISCOVERY_FILTER_GROUPS,
    SNAPSHOT_STEPS,
  ]);
  const RENDERED = [
    ['src/components/screener', 'ScreenerDiscoveryFilters.jsx'],
    ['src/components/screener', 'InsiderClusterView.jsx'],
    ['src/components/screener', 'ScreenerFooter.jsx'],
    ['src/components/discovery', 'SectorsPane.jsx'],
    ['src/components/discovery', 'CompanyRows.jsx'],
    ['src/components/discovery', 'MarketValuationPane.jsx'],
    ['src/components/discovery', 'SectorFundamentalsPane.jsx'],
    ['src/components/discovery', 'SourceBanner.jsx'],
    ['src/components/discovery', 'WeightsSumControl.jsx'],
    // F1-d : la recherche par nom est passée de la barre du haut à la ligne de commande.
    ['src/components/shell', 'CommandLine.jsx'],
  ]
    .map(([dir, file]) => read(...dir.split('/'), file))
    .join('\n');

  const SURFACE = `${VOCAB}\n${RENDERED}`;
  for (const word of FORBIDDEN_DISCOVERY_WORDS) {
    check(`« ${word} » absent des libellés et des composants`, containsWord(SURFACE, word), false);
  }
  // LA GARDE DE LA GARDE. Sans elle, le contrôle ci-dessus serait vert parce
  // que le fichier est vide, pas parce que le vocabulaire est propre.
  check('« achat » est bien à l’écran, et passe la frontière de mot', containsWord(SURFACE, 'achat'), true);
  check('« initiés » aussi', containsWord(SURFACE, 'initiés'), true);
  check('« percentile » aussi', containsWord(SURFACE, 'percentile'), true);
  check('« mesure » aussi', containsWord(SURFACE, 'mesure'), true);
  // Et la frontière de mot elle-même : « rachat » contient « achat », donc une
  // recherche par sous-chaîne rendrait ce contrôle faussement rouge.
  check('« rachat » ne se lit PAS comme « achat »', containsWord('les rachats d’actions', 'achat'), false);
}

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
