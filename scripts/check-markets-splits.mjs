/**
 * Splits et regroupements à venir (R57-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/splits_calendar_2026_11_17.json`, produite par la vraie
 * route `GET /api/v1/markets/splits-calendar` du back et son vrai
 * `YahooSplitsClient`, réseau réel, le 2026-11-17
 * (`gen_splits_calendar_2026_11_17.py`). Rien n'est écrit à la main. Les mêmes
 * comptes que le gel de R57-0 : 266 lignes, 81 divisions, 174 regroupements,
 * 11 rapports nuls, 37 places. Pas de recoupement avec la production : l'outil
 * MCP `markets_splits_calendar` n'était pas encore exposé au client ce soir-là.
 *
 *     node scripts/check-markets-splits.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  countsLine,
  directionLabel,
  exchangeText,
  incompleteLine,
  ratioReasonLabel,
  readLine,
  SPLIT_WINDOWS,
  splitsReasonLabel,
  splitsView,
} from '../src/utils/marketsSplits.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'splits_calendar_2026_11_17.json'), 'utf-8'));
const FILES = [
  'src/utils/marketsSplits.js',
  'src/components/markets/ipo/SplitsCalendarBlock.jsx',
  'src/hooks/useMarketsSplits.js',
];
const SRC = FILES.map((p) => readFileSync(join(HERE, '..', p), 'utf-8'));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const ok = { isLoading: false, isError: false };
const view = (k) => splitsView(FX[k], ok);
const mois = view('MOIS');

console.log('Le mois lu en réel');
check('prêt, 266 lignes', [mois.state, mois.rows.length], ['ready', 266]);
check('ordre servi, jamais retrié', mois.rows.map((r) => r.symbol), FX.MOIS.data.splits.map((s) => s.symbol));
check('dates servies croissantes (ordre de Yahoo)',
  mois.rows.every((r, i) => i === 0 || r.payableOn >= mois.rows[i - 1].payableOn), true);
check('fenêtre du 17/11 au 17/12, 31 jours', [mois.fromText, mois.toText, mois.days], ['17/11/2026', '17/12/2026', 31]);
check('heure de lecture tranchée dans l’ISO, en UTC', mois.readAtText, '17/11/2026 22:49 UTC');
check('lecture complète : 266 sur 266', [mois.rowsRead, mois.rowsDeclared, mois.complete], [266, 266, true]);
check('phrase de lecture', readLine(mois), '266 lignes lues sur 266 déclarées par Yahoo');
check('lecture complète : aucune phrase d’incomplétude', incompleteLine(mois), null);
check('mêmes comptes que le gel de R57-0',
  mois.counts, { splits: 81, reverseSplits: 174, ratioUnavailable: 11, places: 37 });
check('décompte en phrase', countsLine(mois.counts), '81 divisions · 174 regroupements · 11 sans rapport lisible · 37 places');
check('les sens servis somment aux lignes à rapport',
  mois.rows.filter((r) => r.direction === 'split').length + mois.rows.filter((r) => r.direction === 'reverse_split').length,
  266 - 11);

console.log('\nSource non officielle et réserve : servies, rendues telles quelles');
check('statut de source servi', mois.sourceStatus, 'unofficial');
check('note de source = phrase servie', mois.sourceNote, FX.MOIS.data.source_note);
check('réserve du témoin = phrase servie', mois.witnessCaveat, FX.MOIS.data.witness_caveat);
check('sens de la date = phrase servie (Payable On, pas l’annonce)', mois.dateMeaning, FX.MOIS.data.date_meaning);
check('l’écran affiche la source avant le tableau',
  SRC[1].indexOf('<SourceBox') < SRC[1].indexOf('<SplitsTable'), true);

console.log('\nLe sens est servi, pas déduit');
check('libellés des deux sens', [directionLabel('split'), directionLabel('reverse_split')], ['Division', 'Regroupement']);
check('sens inconnu : code gardé', directionLabel('spin_off'), 'spin_off');
check('sens null : rien', directionLabel(null), null);
const rev = mois.rows.find((r) => r.direction === 'reverse_split');
check('regroupement : 20 → 1 servi tel quel (6SJA.F)',
  [rev.symbol, rev.exchange, rev.ratio, rev.directionLabel], ['6SJA.F', '20 → 1', 0.05, 'Regroupement']);
const div = mois.rows.find((r) => r.direction === 'split');
check('division : 100 → 101 servi tel quel (4758.KL)',
  [div.symbol, div.exchange, div.ratio, div.directionLabel], ['4758.KL', '100 → 101', 1.01, 'Division']);
check('quantité décimale : deux décimales, jamais arrondie à l’entier', exchangeText(1, 1.4), '1 → 1,40');
check('quantité absente : « — », jamais 0', exchangeText(null, 4), '— → 4');

console.log('\nUn rapport nul porte sa raison, jamais un zéro ni 1 pour 1');
const nul = mois.rows.filter((r) => r.ratio === null);
check('11 rapports nuls', nul.length, 11);
check('chacun porte une raison servie', nul.every((r) => typeof r.ratioReasonCode === 'string'), true);
check('raisons servies', [...new Set(nul.map((r) => r.ratioReasonCode))].sort(), ['one_for_one', 'zero_value']);
const zero = nul.find((r) => r.ratioReasonCode === 'zero_value');
check('« une quantité à 0 » : pas de sens, pas de rapport',
  [zero.symbol, zero.direction, zero.ratio, zero.ratioReason],
  ['3008.SR', null, null, 'une des deux quantités servies vaut 0 : pas un vrai rapport']);
check('1 pour 1 : phrase dédiée', ratioReasonLabel('one_for_one'), 'rapport servi 1 pour 1 : ce n’est pas un fractionnement');
check('raison inconnue : code gardé', ratioReasonLabel('autre_chose'), 'autre_chose');
check('un rapport lisible ne porte pas de raison', mois.rows.filter((r) => r.ratio !== null).every((r) => r.ratioReason === null), true);

console.log('\nLe rapport s’écrit au format français (F41)');
// Gel du 28/11 : les très petits rapports que D74 ne sert plus à zéro.
const FX41 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'splits_calendar_2026_11_28.json'), 'utf-8'));
const recent = splitsView(FX41.MOIS, ok);
const ligne = (s) => recent.rows.find((r) => r.symbol === s);
check('1 pour 2 975 211 : sept chiffres significatifs, ni « 0 » ni notation scientifique (3676.T)',
  [ligne('3676.T').ratio, ligne('3676.T').ratioText], [3.361106e-7, '0,0000003361106']);
check('1 pour 10 000 000 (4722.T)', ligne('4722.T').ratioText, '0,0000001');
check('virgule décimale (6SJA.F, gel du 17/11)', [rev.ratio, rev.ratioText], [0.05, '0,05']);
check('aucun zéro de remplissage (4758.KL)', div.ratioText, '1,01');
check('aucun rapport écrit « 0 », avec un point ou en notation scientifique',
  // Le gel du 17/11 est écarté : le back d'alors servait 0 pour ces rapports (D74).
  recent.rows.filter((r) => r.ratio !== null)
    .filter((r) => r.ratioText === '0' || /[.eE]/.test(r.ratioText)).map((r) => r.symbol), []);
check('rapport absent : aucun texte', nul.every((r) => r.ratioText === null), true);
check('la quantité « avant → après » n’est pas touchée (3676.T)',
  ligne('3676.T').exchange.replace(/\s/g, ' '), '2 975 211 → 1');
check('l’écran écrit le texte formaté, jamais le nombre brut',
  [/\{r\.ratioText\}/.test(SRC[1]), /\{r\.ratio\}/.test(SRC[1])], [true, false]);

console.log('\nUne place est un suffixe servi');
check('places servies : « US » sans suffixe, suffixe sinon',
  [mois.rows.some((r) => r.place === 'US'), mois.rows.find((r) => r.symbol === '4758.KL').place], [true, 'KL']);
check('37 places distinctes', new Set(mois.rows.map((r) => r.place)).size, 37);

console.log('\nLa semaine, et la lecture incomplète');
const sem = view('SEMAINE');
check('semaine : 114 lignes sur 7 jours', [sem.rows.length, sem.days, sem.complete], [114, 7, true]);
const inc = view('INCOMPLET');
check('incomplet : 196 lues sur 201 déclarées', [inc.rowsRead, inc.rowsDeclared, inc.complete], [196, 201, false]);
check('incomplet : la phrase le dit', typeof incompleteLine(inc) === 'string' && /incomplète/.test(incompleteLine(inc)), true);
check('incomplet : la phrase de lecture garde les deux nombres', readLine(inc), '196 lignes lues sur 201 déclarées par Yahoo');
check('fenêtres proposées : 31 et 7 jours', SPLIT_WINDOWS.map((w) => w.days), [31, 7]);

console.log('\nYahoo muet, forme changée, service absent, requête');
const m = view('YAHOO_MUET');
check('Yahoo muet : none, raison traduite', [m.state, m.reason], ['none', 'Yahoo n’a pas répondu']);
const f = view('FORME_CHANGEE');
check('forme changée : none, code gardé et phrase', [f.state, f.reasonCode], ['none', 'yahoo_shape_changed']);
check('forme changée : phrase qui ne parle pas d’absence de splits', /plus lisible/.test(f.reason), true);
const n = view('SANS_SERVICE');
check('service absent : none', [n.state, n.reasonCode], ['none', 'client_missing']);
check('raison inconnue : code gardé', splitsReasonLabel('quota_epuise'), 'quota_epuise');
check('réponse vide de Yahoo : jamais « aucun split »',
  /n’est pas une absence/.test(splitsReasonLabel('yahoo_empty_response')), true);
check('422 (days hors bornes) : servi par la vraie route', FX.JOURS_HORS_BORNES._http_status, 422);
check('chargement → pending', splitsView(undefined, { isLoading: true }).state, 'pending');
check('requête en erreur → failed', splitsView(undefined, { isError: true }).state, 'failed');
check('corps sans liste → failed', splitsView({ source: 'x', data: {} }, ok).state, 'failed');
check('liste vide dans un 200 → failed, jamais « aucun split »',
  splitsView({ source: 'yahoo_visualization', data: { ...FX.MOIS.data, splits: [] } }, ok).state, 'failed');

console.log('\nZéro est une mesure, null une absence');
const derived = splitsView(
  { ...FX.MOIS, data: { ...FX.MOIS.data, rows_declared: null, complete: null, duplicates_dropped: 0, counts: { ...FX.MOIS.data.counts, reverse_splits: 0, places: null } } },
  ok
);
check('déclaration absente : dite non servie, jamais 0',
  readLine(derived), '266 lignes lues · nombre de lignes déclaré par Yahoo non servi');
check('`complete` absent : ni complet ni incomplet', [derived.complete, incompleteLine(derived)], [null, null]);
check('0 doublon écarté reste 0', derived.duplicatesDropped, 0);
check('0 regroupement reste « 0 regroupement », place absente tue',
  countsLine(derived.counts), '81 divisions · 0 regroupement · 11 sans rapport lisible');

console.log('\nAucun verdict, aucun tri, aucune couleur de gain ou de perte');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripComments).join('\n');
const JUDGMENT = ['signal', 'opportunité', 'haussier', 'baissier', 'bullish', 'bearish', 'alerte', 'danger',
  'acheter', 'vendre', 'achat', 'vente', 'recommande', 'gagnant', 'perdant', 'palmarès', 'bonne affaire',
  'catalyseur', 'surperformance'];
const hits = JUDGMENT.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').test(code));
check('aucun mot de jugement dans ce qui atteint l’écran', hits, []);
check('témoin : la recherche voit un mot accentué', /(?<![\p{L}])opportunité(?![\p{L}])/iu.test('une opportunité'), true);
check('aucune couleur sémantique positive/négative, aucun badge de tendance',
  /semantic-(positive|negative)|TrendBadge|TrendingUp|TrendingDown/.test(code), false);
check('aucun tri du calendrier servi', /\.sort\(/.test(code), false);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);
check('le mot « officiel » n’est écrit qu’avec « non »',
  (code.match(/officiel/g) ?? []).length === (code.match(/non officiel/g) ?? []).length, true);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
