/**
 * Vérification de la section « Courbe des taux zone euro » de la page Macro
 * (`/macro/eu/curve`, back `#174`).
 *
 * Entrée : `scripts/fixtures/macro_eu_curve_2026_11_16.json`, sorti de la
 * VRAIE route du back avec les VRAIS clients BCE et Bundesbank (réseau réel le
 * 2026-11-16), produit par `gen_macro_eu_curve_2026_11_16.py`. Le corps
 * `latest` est identique, valeur pour valeur, à celui de production lu au MCP
 * le même jour (10 ans AAA 3,4115908883, Bund 3,43, séance du 13/11).
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue,
 * unité inconnue, variante inconnue, forme illisible) sont DÉRIVÉS d'un corps
 * réel par une seule modification nommée.
 *
 *     node scripts/check-macro-eu-curve.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { euCurveView, formatRate, tenorLabel } from '../src/utils/macroEuCurve.js';
import {
  BUND_UNAVAILABLE,
  EU_CURVE_NO_SESSION,
  EU_CURVE_UNAVAILABLE,
  FORBIDDEN_EU_CURVE_WORDS,
} from '../src/components/macro/euCurveLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_eu_curve_2026_11_16.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);

// =============================================================================
section('La fixture est celle qu’on croit');

const L = FX.latest;
check('corps de la vraie route : source BCE', L.source, 'ecb');
check('séance du 13/11/2026, comme la production lue au MCP', L.data.as_of, '2026-11-13');
check('10 ans AAA = production, au bit près', L.data.variants.aaa.curves.as_of.points[7].value, 3.4115908883);
check('10 ans toutes notations = production', L.data.variants.all_ratings.curves.as_of.points[7].value, 4.0035602465);
check('Bund = production', [L.data.bund_10y.value, L.data.bund_10y.date], [3.43, '2026-11-13']);
check('modèle non coté déclaré', L.data.method.quoted_points, false);
check('date avant la première séance : 422 de la route', FX.refused_before_first_session.status_code, 422);

// =============================================================================
section('Dernière séance — les deux variantes, aucune par défaut');

const v = euCurveView(L);
check('ready', v.state, 'ready');
check('deux variantes, dans l’ordre servi', v.variants.map((x) => x.key), ['aaa', 'all_ratings']);
check('chacune porte son libellé SERVI', v.variants.map((x) => x.label), [
  L.data.variants.aaa.label,
  L.data.variants.all_ratings.label,
]);
check('et son code d’instrument', v.variants.map((x) => x.instrument), ['G_N_A', 'G_N_C']);
check('aucune variante inconnue', v.unknownVariants, []);
check('10 ans de chaque variante, deux décimales', v.variants.map((x) => x.tenYearText), ['3,41 %', '4,00 %']);
check('séance et maturité de référence dites', [v.asOfText, v.referenceTenorText], ['13/11/2026', '10 ans']);
check('unité % par an reconnue', v.unitIsPercent, true);
check('écarts SERVIS par variante, jamais recalculés', v.variants[0].spreads.map((s) => s.value), [
  L.data.variants.aaa.spreads['10Y_2Y'],
  L.data.variants.aaa.spreads['10Y_3M'],
]);
check('écarts en points signés', v.variants[0].spreads.map((s) => s.text), ['+0,34 pt', '+0,77 pt']);
check('toutes notations : ses propres écarts', v.variants[1].spreads.map((s) => s.text), ['+0,76 pt', '+1,26 pt']);

const aaa = v.variants[0];
check('axe = la liste `tenors` servie, dans son ordre', aaa.rows.map((r) => r.tenor), L.data.tenors.map((t) => t.tenor));
check('aucune maturité sous 3 mois', aaa.rows[0].tenor, '3M');
check('chaque ligne joint ses trois séances par NOM de maturité', aaa.rows[7], {
  tenor: '10Y',
  years: 10,
  asOf: 3.4115908883,
  m1: 3.491778165,
  y1: 2.7505385733,
});
check('trois séances tracées', aaa.sessions.map((s) => s.field), ['asOf', 'm1', 'y1']);
check('dates des trois séances', aaa.sessions.map((s) => s.dateText), ['13/11/2026', '13/10/2026', '13/11/2025']);
check('aucune note quand rien ne manque', v.variants.map((x) => x.notes), [[], []]);

check('modèle nommé, verbatim', v.method.model, L.data.method.model);
check('phrase « courbe ajustée » écrite parce que le payload le dit', v.method.fitted && typeof v.method.sentence === 'string', true);
check('mise en garde servie rendue telle quelle', v.method.notComparableTo, L.data.method.not_directly_comparable_to);
const quoted = clone(L);
quoted.data.method.quoted_points = true;
check('un payload « coté » ne reçoit pas la phrase du modèle', euCurveView(quoted).method.sentence, null);
check('variante exclue nommée', v.excludedVariant, 'G_N_W');

// =============================================================================
section('Bund 10 ans — un émetteur, à la date de la courbe');

check('valeur à ses deux décimales servies', v.bund.valueText, '3,43 %');
check('lu à la date de la courbe', v.bund.dateText, '13/11/2026');
check(
  'la Bundesbank a une séance d’avance : dit, jamais reporté',
  v.bund.fresherText,
  'La Bundesbank publie déjà le 16/11/2026 ; le Bund est lu ici à la date de la courbe.'
);
const bm = euCurveView(FX.bund_missing);
check('sans Bundesbank : la courbe reste servie', bm.state, 'ready');
check('… Bund null avec sa phrase, jamais 0', [bm.bund.value, bm.bund.valueText, bm.bund.unavailableLabel], [null, '—', BUND_UNAVAILABLE.series_unavailable]);
const bundOff = clone(L);
bundOff.data.bund_10y.value = null;
bundOff.data.bund_10y.date = null;
bundOff.data.bund_10y.unavailable_reason = 'no_observation_at_as_of';
check('aucune valeur ce jour-là : phrase distincte', euCurveView(bundOff).bund.unavailableLabel, BUND_UNAVAILABLE.no_observation_at_as_of);
check('les deux phrases du Bund diffèrent', BUND_UNAVAILABLE.series_unavailable !== BUND_UNAVAILABLE.no_observation_at_as_of, true);

// =============================================================================
section('Séances décalées, absentes, maturité manquante (vraie route)');

const sh = euCurveView(FX.shifted);
const shm1 = sh.variants[0].sessions[1];
check('−1 mois visé le 06/04/2026 (lundi de Pâques)', shm1.targetDateText, '06/04/2026');
check('… séance servie la dernière publiée avant (Vendredi saint aussi férié)', [shm1.dateText, shm1.shifted], ['02/04/2026', true]);
check(
  'le décalage est dit',
  sh.variants[0].notes.includes('−1 mois : séance du 02/04/2026, la dernière publiée avant le 06/04/2026.'),
  true
);

const fs = euCurveView(FX.first_session);
check('première séance du flux : la section reste servie', fs.state, 'ready');
check('les deux comparaisons sans séance ne sont PAS tracées', fs.variants[0].sessions.map((s) => s.field), ['asOf', null, null]);
check(
  'et elles sont nommées, date visée comprise',
  fs.variants[0].notes,
  [
    '−1 mois (visée le 06/08/2004) : aucune séance publiée à cette date ou avant.',
    '−1 an (visée le 06/09/2003) : aucune séance publiée à cette date ou avant.',
  ]
);
check('… et leurs cases restent null, jamais 0', fs.variants[0].rows.every((r) => r.m1 === null && r.y1 === null), true);

const tm = euCurveView(FX.tenor_missing);
const allR = tm.variants[1];
check('maturité absente : null à sa place, pas la valeur voisine', allR.rows.find((r) => r.tenor === '30Y').asOf, null);
check('… 20 ans intact à côté', allR.rows.find((r) => r.tenor === '20Y').asOf, 4.4230251201);
check(
  'maturité manquante dite en français, sans report',
  allR.notes[0],
  'Dernière séance (13/11/2026) : maturité sans valeur à cette séance — 30 ans ; aucune valeur d’un autre jour n’est reportée.'
);
check('la variante AAA n’est pas touchée', tm.variants[0].notes, []);

// =============================================================================
section('Absences de toute la route');

const eu = euCurveView(FX.ecb_unavailable);
check('client BCE absent → unavailable nommé', [eu.state, eu.unavailableReason, eu.unavailableReasonLabel], ['unavailable', 'ecb_unavailable', EU_CURVE_UNAVAILABLE.ecb_unavailable]);
const down = euCurveView(FX.all_down);
check('toutes les séries tombent (vraie route : source none, data null)', [down.state, down.unavailableReasonLabel], ['unavailable', EU_CURVE_NO_SESSION]);
const unk = clone(FX.ecb_unavailable);
unk.unavailable_reason = 'raison_future';
const uv = euCurveView(unk);
check('raison inconnue : aucune phrase inventée, le code est gardé', [uv.state, uv.unavailableReasonLabel, uv.unavailableReason], ['unavailable', null, 'raison_future']);
check('corps illisible → malformed', euCurveView({ source: 'ecb', data: {} }).state, 'malformed');
check('data null sans source ni raison → malformed', euCurveView({ data: null }).state, 'malformed');
check('rien du tout → malformed', euCurveView(null).state, 'malformed');
const unitOther = clone(L);
unitOther.data.unit = 'basis_points';
check('unité inconnue : reconnue comme telle', euCurveView(unitOther).unitIsPercent, false);
const extra = clone(L);
extra.data.variants.aa = clone(extra.data.variants.aaa);
const ev = euCurveView(extra);
check('variante inconnue : rien à l’écran, mais comptée', [ev.variants.length, ev.unknownVariants], [2, ['aa']]);

// =============================================================================
section('Formats');

check('taux sans signe', formatRate(2.6407938612), '2,64 %');
check('taux null → tiret', formatRate(null), '—');
check('un zéro mesuré reste un zéro', formatRate(0), '0,00 %');
check('maturités en français', ['3M', '1Y', '10Y', '30Y'].map(tenorLabel), ['3 mois', '1 an', '10 ans', '30 ans']);

// =============================================================================
section('Page Macro : une section, une requête');

const ids = MACRO_SECTIONS.map((x) => x.id);
check('la section suit la courbe américaine', ids.indexOf('courbe-euro') - ids.indexOf('courbe'), 1);
check('aucun groupe étendu demandé', MACRO_SECTIONS.find((x) => x.id === 'courbe-euro').group, null);
const page = read('src/pages/MacroPage.jsx');
check('montée sous LazySection', page.includes('<LazySection id="courbe-euro">'), true);
const hook = read('src/hooks/useMacroEuCurve.js');
check('le hook relaie `enabled`', (hook.match(/\benabled,/g) || []).length, 1);
const api = read('src/lib/api.js');
check('fetcher : la route BCE', api.includes("'/api/v1/macro/eu/curve'"), true);
const comp = read('src/components/macro/EuCurveSection.jsx');
check('le modèle est rendu AVANT les graphiques', comp.indexOf('view.method.sentence') < comp.indexOf('<VariantCard'), true);
check('aucun sélecteur de variante : les deux sont rendues', /useState/.test(comp), false);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/macro/euCurveLabels.js').replace(/export const FORBIDDEN_EU_CURVE_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'euCurveLabels.js': labelsSrc,
  'macroEuCurve.js': read('src/utils/macroEuCurve.js'),
  'EuCurveSection.jsx': comp,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('élevé').test('un niveau élevé ici'), true);
check('témoin négatif (frontière de mot)', wordRe('cher').test('afficherait chercher'), false);
check('la liste contient des mots accentués', FORBIDDEN_EU_CURVE_WORDS.some((w) => /[éèà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  const hits = FORBIDDEN_EU_CURVE_WORDS.filter((w) => wordRe(w).test(code));
  check(`${name} : aucun mot de jugement`, hits, []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|greenMid|redMid|pnlTextHex|heatmapColors|TrendingUp|TrendingDown|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
check('la logique ne recalcule aucun écart', /value\s*-\s*|\)\s*-\s*\(/.test(stripComments(FILES['macroEuCurve.js'])), false);
check('aucun tri du contenu', /\.sort\(/.test(stripComments(FILES['macroEuCurve.js'])), false);
check('aucune borne imposée', /Math\.min|Math\.max|clamp/.test(FILES['macroEuCurve.js']), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:macro-eu-curve déclaré dans package.json', pkg.scripts['check:macro-eu-curve'], 'node scripts/check-macro-eu-curve.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
