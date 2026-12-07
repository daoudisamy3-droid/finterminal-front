/**
 * Vérification de la SÉLECTION DES PAIRS — la logique pure de
 * `src/utils/peersSelection.js`, `extractPeers` et le bloc `peers` de
 * `relativeValuationView`.
 *
 * Le dépôt n'a pas de lanceur de tests (cf. `CLAUDE.md`) : les composants ne
 * sont qu'un rendu au-dessus de ces fonctions. Même découpage que
 * `check-valuation.mjs`.
 *
 * Entrées : payloads RÉELS relevés en production le 2026-09-19, en LECTURE
 * SEULE (GET), après la PR back #123 —
 * `scripts/fixtures/peers_selection_2026_09_19.json`, qui porte les deux routes
 * pour six émetteurs. Aucun cas n'est construit à la main : les six produisaient
 * déjà en production les quatre régimes que ce chantier doit rendre lisibles.
 *
 *   AAPL     BANDE VIDE — 0 pair servi, 0 dans la bande sur 109 candidats
 *            examinés, 40 écartés faute de capitalisation connue, le plus proche
 *            (SNDK) à 5,3 % de sa capitalisation. Les quatre primes sont `null`.
 *   KO       BANDE ÉTROITE — 3 pairs servis sur 3 dans la bande. La liste n'est
 *            PAS tronquée, et c'est ce que `complete` verrouille.
 *   EOG      BANDE PLEINE — 10 servis sur 28 : celle-là est bien plafonnée.
 *            53 candidats écartés faute de capitalisation connue.
 *   RIO      REPLI NOMMÉ — capitalisation du sujet inconnue, critère
 *            `alphabetical_subject_market_cap_unknown`, et surtout
 *            `candidates_within_band: null` — le cas qui interdit de confondre
 *            `null` et `0`.
 *   AIXA.DE  hors US, même repli, `market_cap_status` absent par ligne ;
 *   TSCO.L   `/relative-valuation` répond 404 hors couverture sur les deux.
 *
 *     node scripts/check-peers-selection.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractPeers } from '../src/utils/tickerData.js';
import { relativeValuationView } from '../src/utils/valuation.js';
import { formatCapRatio, formatCount, peersSelectionView } from '../src/utils/peersSelection.js';
import * as peerLabels from '../src/components/peers/labels.js';
import { FORBIDDEN_VALUATION_WORDS } from '../src/components/valuation/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'peers_selection_2026_09_19.json'), 'utf-8')
);
const PEERS = FIXTURE.peers;
const RELATIVE = FIXTURE.relative_valuation;

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  // `fr-FR` groupe les milliers par une espace fine insécable (U+202F) : les
  // attendus s'écrivent avec une espace simple, la comparaison les confond.
  const norm = (v) => JSON.stringify(v)?.replace(/[\u202f\u00a0]/g, ' ');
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

function containsWord(haystack, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(haystack);
}

// Même traduction que `fetchTickerData` sur un 404 `out_of_coverage`.
const asFetched = (entry) =>
  entry?.http_status === 404 && entry.body?.error === 'out_of_coverage'
    ? { unavailable: true, detail: entry.body.detail ?? null, symbol: entry.body.symbol }
    : entry;

const peersOf = (symbol) => extractPeers(PEERS[symbol]);
const selOf = (symbol) => peersOf(symbol).selection;

const REASON_EMPTY_BAND = peerLabels.SELECTION_REASONS.no_candidate_within_market_cap_band;
const REASON_SUBJECT_UNKNOWN = peerLabels.SELECTION_REASONS.subject_market_cap_unknown;

// =============================================================================
// 0. `data` reste une LISTE, et `selection` vit dans l'ENVELOPPE
// =============================================================================

console.log('\nForme servie — mesurée, pas supposée');
check(
  'data est une LISTE sur les six émetteurs',
  Object.keys(PEERS).map((s) => Array.isArray(PEERS[s].data)),
  [true, true, true, true, true, true]
);
check(
  'selection est au niveau de l’ENVELOPPE, pas dans data',
  Object.keys(PEERS).map((s) => 'selection' in PEERS[s]),
  [true, true, true, true, true, true]
);
check(
  'les clés de l’enveloppe AAPL, telles que servies',
  Object.keys(PEERS.AAPL).sort(),
  [
    'data',
    'family',
    'reason',
    'selection',
    'snapshot_date',
    'snapshot_date_source',
    'source',
    'symbol',
  ]
);
// `reason` d'enveloppe reste NULL partout ici : il couvre le cas « aucun
// candidat examiné », qui n'est aucun des quatre régimes.
check(
  'le reason d’enveloppe est null sur les six — il ne couvre pas ces cas',
  Object.keys(PEERS).map((s) => PEERS[s].reason),
  [null, null, null, null, null, null]
);
check('aucun bloc servi → shown false, pas un bloc de tirets', peersSelectionView(null).shown, false);
check('aucun bloc servi → aucune phrase', peersSelectionView(null).lines, []);

// =============================================================================
// 1. AAPL — BANDE VIDE. La prime est null, et l'écran dit pourquoi, chiffré.
// =============================================================================

console.log('\n/peers — AAPL (bande vide : un fait de marché, pas une donnée manquante)');
const aapl = peersOf('AAPL');
const aaplSel = aapl.selection;
check('aucun pair servi', aapl.peers.length, 0);
check('ce n’est PAS un symbole hors univers', aapl.unavailable, false);
check('régime : bande vide', aaplSel.regime, 'empty_band');
check('critère : proximité de capitalisation bornée', aaplSel.criterion, 'market_cap_proximity_within_band');
check('le classement par taille a bien eu lieu', aaplSel.rankedBySize, true);
check('raison servie par le back', aaplSel.reasonCode, 'no_candidate_within_market_cap_band');
check('la raison est traduite, pas relayée en code machine', aaplSel.reason, REASON_EMPTY_BAND);
check('effectifs : 109 examinés, 69 avec montant, 40 sans', [
  aaplSel.candidates,
  aaplSel.withMarketCap,
  aaplSel.withoutMarketCap,
], [109, 69, 40]);
// Un VRAI zéro : la bande a été calculée et elle est vide.
check('candidates_within_band vaut un VRAI 0, et s’écrit « 0 »', [aaplSel.withinBand, aaplSel.withinBandText], [0, '0']);
check('0 servi sur 0 dans la bande : complet, non plafonné', [aaplSel.complete, aaplSel.capped], [true, false]);
check('le plus proche candidat est nommé', aaplSel.nearestSymbol, 'SNDK');
check('son rapport est servi en FRACTION', aaplSel.nearestRatio, 0.05348165350320239);
check('et affiché en % de la capitalisation de l’émetteur', aaplSel.nearestRatioText, '5,3 %');
check('capitalisation de l’émetteur, en dollars par le NOM du champ', aaplSel.subjectMarketCapText, '4,91 Bn $');
check('son statut : calculée', [aaplSel.subjectStatus, aaplSel.subjectStatusText], [
  'computed',
  'calculée depuis un nombre d’actions daté',
]);
check('titre du bloc', aaplSel.headline, 'Aucun pair servi : aucun comparable à un ordre de grandeur');
// TROIS phrases, pas quatre : la raison du back porte déjà « entre un dixième et
// dix fois », et une phrase maison qui le répéterait ferait deux descriptions
// d'un seul fait. Ce qui reste est ce que la raison ne dit PAS — la distance
// chiffrée du plus proche, et la capitalisation à laquelle elle se rapporte.
check('trois phrases, et le chiffre du plus proche y est', aaplSel.lines, [
  'Le candidat le plus proche, SNDK, pèse 5,3 % de la capitalisation de l’émetteur (4,91 Bn $).',
  '109 candidat(s) de même industrie et même pays examiné(s), 69 avec une capitalisation connue en montant, 40 écarté(s) faute de capitalisation connue.',
  REASON_EMPTY_BAND,
]);
check('aucune phrase ne répète la borne que la raison énonce déjà', aaplSel.lines.filter((l) => l.includes('un dixième')).length, 1);
// Le point de la mission : aucune phrase ne peut être un tiret nu.
check('aucune phrase du bloc n’est un tiret', aaplSel.lines.some((l) => l.trim() === '—'), false);
check('la notice du back est portée VERBATIM', aaplSel.notice, PEERS.AAPL.selection.notice);

// =============================================================================
// 2. KO — BANDE ÉTROITE. Trois pairs, et ce sont TOUS ceux de la bande.
// =============================================================================

console.log('\n/peers — KO (bande étroite : courte n’est pas tronquée)');
const ko = peersOf('KO');
const koSel = ko.selection;
check('trois pairs, dans l’ordre servi', ko.peers.map((p) => p.symbol), ['PEP', 'MNST', 'KDP']);
check('régime : bande entièrement servie', koSel.regime, 'band_exhausted');
check('3 servis sur 3 dans la bande', [koSel.served, koSel.withinBand], [3, 3]);
// LA vérification de ce cas : complet, donc pas tronqué.
check('complet, et surtout PAS plafonné', [koSel.complete, koSel.capped], [true, false]);
check('aucune raison : la liste est servie, simplement courte', [koSel.reasonCode, koSel.reason], [null, null]);
check('effectifs : 23 examinés, 14 avec montant, 9 sans', [
  koSel.candidates,
  koSel.withMarketCap,
  koSel.withoutMarketCap,
], [23, 14, 9]);
check('titre du bloc : la bande entière, pas une troncature', koSel.headline, '3 pair(s) servi(s) — toute la bande, pas une liste tronquée');
check('la phrase dit POURQUOI la liste est courte', koSel.lines[0], '3 candidat(s) seulement pèse(nt) entre un dixième et 10 fois la capitalisation de l’émetteur (379,70 Md $) : la liste est courte parce que la bande est étroite, et tous les candidats de la bande sont servis.');
check('trois phrases seulement, faute de raison à ajouter', koSel.lines.length, 3);
check('les rapports par ligne, en % de l’émetteur', ko.peers.map((p) => p.marketCapRatioText), ['46,6 %', '23,1 %', '11,1 %']);
check('les montants par ligne', ko.peers.map((p) => p.marketCapUsdText), ['177,09 Md $', '87,59 Md $', '42,13 Md $']);
// La catégorie et le montant ne classent pas pareil : PEP est « Mega Cap » là
// où KDP, plus petit, est « Large Cap ». C'est précisément pourquoi la catégorie
// ne tranche plus l'ordre depuis la PR #123, et pourquoi elle reste servie.
check('la catégorie TEXTUELLE reste servie à côté du montant', ko.peers.map((p) => p.marketCap), ['Mega Cap', 'Large Cap', 'Large Cap']);
check('statut de capitalisation par ligne', ko.peers.map((p) => p.marketCapStatus), ['computed', 'computed', 'computed']);

// =============================================================================
// 3. EOG — BANDE PLEINE. Là, et là seulement, la liste est plafonnée.
// =============================================================================

console.log('\n/peers — EOG (bande pleine : celle-là est bien plafonnée)');
const eog = peersOf('EOG');
const eogSel = eog.selection;
check('dix pairs', eog.peers.length, 10);
check('régime : plafonné', eogSel.regime, 'capped');
check('10 servis sur 28 dans la bande', [eogSel.served, eogSel.withinBand], [10, 28]);
check('plafonné, donc PAS complet', [eogSel.complete, eogSel.capped], [false, true]);
check('53 candidats écartés faute de capitalisation connue', eogSel.withoutMarketCap, 53);
check('titre du bloc', eogSel.headline, '10 pair(s) servi(s) sur 28 dans la bande — liste plafonnée');
check('le plus proche : KMI à 93,7 %', [eogSel.nearestSymbol, eogSel.nearestRatioText], ['KMI', '93,7 %']);
// Un rapport AU-DESSUS de 1 se lit sans ambiguïté en pourcentage.
check('PSX pèse plus que l’émetteur, et ça se lit', eog.peers.find((p) => p.symbol === 'PSX').marketCapRatioText, '144,1 %');
check('les dix rapports sont tous servis', eog.peers.every((p) => p.marketCapRatio !== null), true);
check('capitalisation de l’émetteur', eogSel.subjectMarketCapText, '75,65 Md $');

// =============================================================================
// 4. RIO — REPLI NOMMÉ. `null` n'est pas `0`, et c'est ici que ça se voit.
// =============================================================================

console.log('\n/peers — RIO (repli nommé : le classement par taille n’a PAS eu lieu)');
const rio = peersOf('RIO');
const rioSel = rio.selection;
check('cinq pairs servis', rio.peers.map((p) => p.symbol), ['BGL', 'BGLWW', 'GMTL', 'GSM', 'LZM']);
check('régime : ordre historique', rioSel.regime, 'historical_order');
check('critère nommé par le back', rioSel.criterion, 'alphabetical_subject_market_cap_unknown');
check('le classement par taille n’a PAS eu lieu', rioSel.rankedBySize, false);
check('le critère est traduit', rioSel.criterionText, 'ordre historique — catégorie de capitalisation, puis symbole');
// LE point du cas RIO.
check('candidates_within_band est NULL, jamais 0', rioSel.withinBand, null);
check('et s’affiche en tiret, jamais « 0 »', rioSel.withinBandText, '—');
check('on ne conclut pas sur une bande qui n’existe pas', [rioSel.complete, rioSel.capped], [null, null]);
check('aucun plus proche candidat, donc aucune distance', [rioSel.nearestSymbol, rioSel.nearestRatio, rioSel.nearestRatioText], [null, null, '—']);
check('la capitalisation de l’émetteur est absente, et son statut la nomme', [
  rioSel.subjectMarketCap,
  rioSel.subjectMarketCapText,
  rioSel.subjectStatus,
], [null, '—', 'share_basis_unverified']);
check('statut traduit', rioSel.subjectStatusText, 'base d’actions non vérifiée — ADR ou déposant privé étranger, le rapport entre actions déposées et titre coté n’est publié nulle part');
check('titre du bloc : la règle appliquée, en clair', rioSel.headline, '5 pair(s) servi(s), dans l’ordre historique — PAS par taille');
check('deux phrases : le vivier, puis la raison', rioSel.lines, [
  '5 candidat(s) de même industrie et même pays examiné(s), 0 avec une capitalisation connue en montant, 5 écarté(s) faute de capitalisation connue.',
  REASON_SUBJECT_UNKNOWN,
]);
// Un 0 MESURÉ se sert : aucun des cinq candidats n'a de montant.
check('« 0 avec une capitalisation connue » est un zéro MESURÉ', rioSel.withMarketCap, 0);
check('aucune phrase ne parle de bande, puisqu’il n’y en a pas', rioSel.lines.some((l) => l.includes('bande')), false);
check('trois statuts de ligne distincts, tous traduits', rio.peers.map((p) => p.marketCapStatus), [
  'share_count_unavailable',
  'secondary_ticker_of_the_same_cik',
  'share_basis_unverified',
  'share_basis_unverified',
  'share_basis_unverified',
]);
check('aucun montant par ligne, et aucun rapport', [
  rio.peers.every((p) => p.marketCapUsd === null),
  rio.peers.every((p) => p.marketCapRatio === null),
], [true, true]);
check('le statut de ligne est traduit, jamais rendu en code', rio.peers[1].marketCapStatusText, 'ligne secondaire du même émetteur — la capitalisation appartient à la ligne principale');

// =============================================================================
// 5. Hors US — même repli, et rien n'est renseigné par ligne
// =============================================================================

console.log('\n/peers — AIXA.DE et TSCO.L (hors US : même repli, statuts absents)');
const aixa = peersOf('AIXA.DE');
const tsco = peersOf('TSCO.L');
check('AIXA.DE : repli, 5 servis sur 5 examinés', [aixa.selection.regime, aixa.selection.served, aixa.selection.candidates], ['historical_order', 5, 5]);
check('TSCO.L : repli, 10 servis sur 11 examinés', [tsco.selection.regime, tsco.selection.served, tsco.selection.candidates], ['historical_order', 10, 11]);
check('hors US, la bande est null des deux côtés', [aixa.selection.withinBand, tsco.selection.withinBand], [null, null]);
// Le back ne renseigne PAS `market_cap_status` hors US : c'est le critère de
// repli qui porte l'explication, au niveau du bloc et non de la ligne.
check('aucun statut par ligne hors US', [
  aixa.peers.every((p) => p.marketCapStatus === null),
  tsco.peers.every((p) => p.marketCapStatus === null),
], [true, true]);
check('donc aucun libellé de statut par ligne, et surtout pas un code', aixa.peers.every((p) => p.marketCapStatusText === null), true);
check('le statut de l’émetteur est absent lui aussi', [aixa.selection.subjectStatus, aixa.selection.subjectStatusText], [null, null]);
check('mais la raison du bloc, elle, est servie', tsco.selection.reason, REASON_SUBJECT_UNKNOWN);
check('TSCO.L : 11 candidats écartés faute de capitalisation connue', tsco.selection.withoutMarketCap, 11);

// =============================================================================
// 6. /relative-valuation — LE MÊME bloc, recopié par le back, lu une seule fois
// =============================================================================

console.log('\n/relative-valuation — le bloc recopié, et les primes qu’il explique');
for (const symbol of ['AAPL', 'KO', 'EOG', 'RIO']) {
  const fromValuation = relativeValuationView(RELATIVE[symbol]).peers.selection;
  check(
    `${symbol} : la sélection lue sur /relative-valuation est IDENTIQUE à celle de /peers`,
    fromValuation,
    selOf(symbol)
  );
}

const aaplRel = relativeValuationView(RELATIVE.AAPL);
check('AAPL : statut des pairs', aaplRel.peers.statusText, 'poste manquant');
check('AAPL : aucun pair interrogé, aucun comparable', [aaplRel.peers.requested, aaplRel.peers.comparable], [[], []]);
check('AAPL : les quatre primes sont null', aaplRel.peers.multiples.map((m) => m.premiumPct), [null, null, null, null]);
check('AAPL : aucune n’est affichée', aaplRel.peers.multiples.map((m) => m.shown), [false, false, false, false]);
// Le `null` n'est plus muet : la raison du multiple dit « moins de trois pairs »,
// et le bloc de sélection dit POURQUOI il n'y en a aucun.
check('AAPL : la raison par multiple reste celle du back', aaplRel.peers.multiples[2].reasonCode, 'fewer_than_three_comparable_peers');
check('AAPL : et le bloc de sélection porte la cause, chiffrée', [
  aaplRel.peers.selection.regime,
  aaplRel.peers.selection.nearestRatioText,
  aaplRel.peers.selection.withoutMarketCap,
], ['empty_band', '5,3 %', 40]);
// Le multiple de l'émetteur, lui, est toujours servi : c'est la MÉDIANE qui
// manque, pas le numérateur.
check('AAPL : le P/B de l’émetteur est servi, seule la médiane manque', [
  aaplRel.peers.multiples[2].targetText,
  aaplRel.peers.multiples[2].peerMedianText,
], ['67,35×', '—']);

const koRel = relativeValuationView(RELATIVE.KO);
check('KO : trois pairs comparables', koRel.peers.comparable, ['KDP', 'MNST', 'PEP']);
check('KO : P/B à +35,50 % sur les trois pairs de la bande', [
  koRel.peers.multiples[2].premiumText,
  koRel.peers.multiples[2].peersUsed,
], ['+35,50 %', ['KDP', 'MNST', 'PEP']]);
check('KO : EV/EBITDA non servi, un seul pair calculable', [
  koRel.peers.multiples[3].shown,
  koRel.peers.multiples[3].peersUsedCount,
], [false, 1]);
check('KO : la sélection dit que la liste n’est pas tronquée', koRel.peers.selection.complete, true);

const eogRel = relativeValuationView(RELATIVE.EOG);
check('EOG : statut calculé, neuf comparables', [eogRel.peers.statusText, eogRel.peers.comparable.length], ['calculé', 9]);
check('EOG : P/E à -32,40 % — le multiple porte des midstream, et le back le dit', eogRel.peers.multiples[0].premiumText, '-32,40 %');
check('EOG : la sélection est plafonnée', [eogRel.peers.selection.capped, eogRel.peers.selection.withinBand], [true, 28]);

const rioRel = relativeValuationView(RELATIVE.RIO);
check('RIO : cinq pairs interrogés, aucun comparable', [rioRel.peers.requested.length, rioRel.peers.comparable.length], [5, 0]);
check('RIO : aucun écart affiché', rioRel.peers.anyShown, false);
check('RIO : et la sélection nomme le repli plutôt qu’un classement inventé', [
  rioRel.peers.selection.criterion,
  rioRel.peers.selection.rankedBySize,
], ['alphabetical_subject_market_cap_unknown', false]);

for (const symbol of ['AIXA.DE', 'TSCO.L']) {
  const view = relativeValuationView(asFetched(RELATIVE[symbol]));
  check(`${symbol} : /relative-valuation reste hors couverture`, view.state, 'unavailable');
}
check(
  'et le refus garde le detail du serveur, sans phrase maison nommant une cause',
  RELATIVE['TSCO.L'].body.detail.startsWith('Comparaison aux pairs et au secteur'),
  true
);

// =============================================================================
// 7. L'unité des rapports — le piège du facteur 100
// =============================================================================

console.log('\nUnités : un rapport servi en fraction n’est pas un pourcentage');
check('0,0535 se lit 5,3 %, pas 0,1 % ni 5,3', formatCapRatio(0.05348165350320239), '5,3 %');
check('1,4406 se lit 144,1 %', formatCapRatio(1.440588133420748), '144,1 %');
check('un rapport nul serait un 0 mesuré, pas une absence', formatCapRatio(0), '0,0 %');
check('un rapport absent est un tiret', formatCapRatio(null), '—');
check('non signé : un rapport de tailles n’a pas de sens directionnel', formatCapRatio(0.9371938725787831).includes('+'), false);
check('un effectif nul s’écrit « 0 »', formatCount(0), '0');
check('un effectif absent s’écrit « — »', formatCount(null), '—');

// =============================================================================
// 8. Surface d'écran — les états, les colonnes, le vocabulaire
// =============================================================================

console.log('\nSurface d’écran');
const CARD = readFileSync(join(HERE, '..', 'src', 'components', 'overview', 'PeersCard.jsx'), 'utf-8');
const BLOCKS = readFileSync(
  join(HERE, '..', 'src', 'components', 'valuation', 'RelativeValuationBlocks.jsx'),
  'utf-8'
);
const VIEW_SOURCE = readFileSync(join(HERE, '..', 'src', 'utils', 'peersSelection.js'), 'utf-8');
const LABEL_SOURCE = readFileSync(join(HERE, '..', 'src', 'components', 'peers', 'labels.js'), 'utf-8');

check('la carte Pairs a un état dédié à la bande vide', CARD.includes("sel?.regime === 'empty_band'"), true);
check('la colonne de taille relative n’existe que si le classement a eu lieu', CARD.includes('sel?.rankedBySize === true'), true);
check('la carte rend la notice du back, pas sa propre phrase', CARD.includes('sel?.notice'), true);
check('l’ancienne phrase maison sur l’industrie a disparu de la carte', CARD.includes('Classification\n        sectorielle approximative'), false);
check('le bloc Valorisation rend la sélection avant le tableau', BLOCKS.indexOf('p.selection.headline') < BLOCKS.indexOf('pair(s) interrogé(s)'), true);
check('et il n’affirme plus que la liste ignore la taille', BLOCKS.includes('ne tient AUCUN'), false);
// Aucun repli par véracité sur un compteur : `|| 0` transformerait un `null` en
// zéro, exactement la faute que le cas RIO rend visible.
check('aucun « || 0 » dans le lecteur de sélection', VIEW_SOURCE.includes('|| 0'), false);
check('aucun « || [] » non plus', VIEW_SOURCE.includes('|| []'), false);
check('aucune couleur directionnelle dans la sélection rendue', /semantic-(positive|negative)/.test(BLOCKS.slice(BLOCKS.indexOf('p.selection.shown'), BLOCKS.indexOf('pair(s) interrogé(s)'))), false);

// Les quatre régimes sont tous étiquetés : un régime sans libellé afficherait
// un identifiant machine.
check('les quatre régimes ont un libellé', Object.keys(peerLabels.SELECTION_REGIMES).sort(), [
  'band_exhausted',
  'capped',
  'empty_band',
  'historical_order',
]);
check('les deux critères du back, et rien de plus', Object.keys(peerLabels.SELECTION_CRITERIA).sort(), [
  'alphabetical_subject_market_cap_unknown',
  'market_cap_proximity_within_band',
]);
check('les deux raisons du back, et rien de plus', Object.keys(peerLabels.SELECTION_REASONS).sort(), [
  'no_candidate_within_market_cap_band',
  'subject_market_cap_unknown',
]);
check('une clé inconnue rend null, jamais le code machine', [
  peerLabels.selectionCriterionLabel('inventé'),
  peerLabels.selectionReasonLabel('inventé'),
  peerLabels.marketCapStatusLabel('inventé'),
  peerLabels.selectionRegimeLabel('inventé'),
], [null, null, null, null]);
check('les sept statuts servis sont couverts', Object.keys(peerLabels.MARKET_CAP_STATUS).sort(), [
  'computed',
  'price_stale',
  'primary_ticker_undetermined',
  'secondary_ticker_of_the_same_cik',
  'share_basis_unverified',
  'share_count_stale',
  'share_count_unavailable',
]);

// --- Aucun mot de verdict --------------------------------------------------
//
// Même liste que l'onglet Valorisation, et par FRONTIÈRE DE MOT : une recherche
// par sous-chaîne verrait « achat » dans « rachats ».
const SURFACE = `${LABEL_SOURCE}\n${VIEW_SOURCE}\n${CARD}\n${BLOCKS}`;
for (const word of FORBIDDEN_VALUATION_WORDS) {
  check(`« ${word} » absent de la sélection des pairs`, containsWord(SURFACE, word), false);
}
// La garde de la garde : un mot qui DOIT être là, sinon le test ci-dessus
// passerait pour une raison sans rapport.
check('« capitalisation » est bien à l’écran', containsWord(SURFACE, 'capitalisation'), true);
check('« recherche » ne déclenche pas « cher »', containsWord('intervalle de recherche', 'cher'), false);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
