/**
 * Vérification de la section « PIB en temps réel (GDPNow) » de la page Macro
 * (`/macro/us/gdpnow`, back `#315`).
 *
 * Entrée : `scripts/fixtures/macro_gdpnow_2026_11_17.json`, sorti de la VRAIE
 * route du back avec le VRAI client de la Fed d'Atlanta (réseau réel le
 * 2026-11-17), produit par `gen_macro_gdpnow_2026_11_17.py`. Le poste n'a pas
 * de clé FRED : la valeur vient de l'export public `fredgraph.csv`, et
 * `last_updated` est recopié du corps de production lu au MCP le même jour.
 * Le corps `latest` porte les valeurs de production (3,481 pour T4 2026,
 * estimation du 09/11, 52 jours, 1,311 pt sur 574, 61 trimestres, 0,611).
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue,
 * nature inconnue, forme illisible) sont DÉRIVÉS d'un corps réel par une seule
 * modification nommée.
 *
 *     node scripts/check-macro-gdpnow.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { daysText, formatGrowth, formatPoints, formatShare, gdpnowView, quarterLabel, utcText } from '../src/utils/macroGdpnow.js';
import {
  FORBIDDEN_GDPNOW_WORDS,
  GDPNOW_ALL_DOWN,
  GDPNOW_CURRENT_UNAVAILABLE,
  GDPNOW_ERROR_UNAVAILABLE,
  GDPNOW_HORIZON_LABEL,
  GDPNOW_WORKBOOK_UNAVAILABLE,
} from '../src/components/macro/gdpnowLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_gdpnow_2026_11_17.json'), 'utf-8'));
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
section('La fixture est celle qu’on croit (valeurs de production lues au MCP le 2026-11-17)');

const L = FX.latest;
const LC = L.data.current;
const LW = L.data.workbook;
check('source FRED', L.source, 'fred');
check('estimation de modèle déclarée', L.data.kind, 'model_estimate');
check('T4 2026 à 3,481', [LC.quarter, LC.value], ['2026-10-01', 3.481]);
check('datée par FRED, comme en production', [LC.estimate_date, LC.fred_last_updated], ['2026-11-09', '2026-11-09 11:02:40-06']);
check('52 jours avant la fin du trimestre', LC.days_before_quarter_end, 52);
check('erreur de sa classe : 1,311 sur 574', [LC.expected_error.mae, LC.expected_error.n], [1.311, 574]);
check('classeur : 6 estimations, 61 trimestres, 0,611', [LW.evolution.length, LW.track_record.length, LW.accuracy.mae], [6, 61, 0.611]);
check('palmarès 2026T3 = production', LW.track_record[0], {
  quarter: '2026-07-01',
  quarter_end: '2026-09-30',
  model_final: 3.2721,
  bea_advance: 3.3696,
  error: 0.0976,
  advance_release_date: '2026-10-29',
  release_date_basis: 'tracking_archives',
});

// =============================================================================
section('Dernière estimation — l’étiquette avant le chiffre, l’erreur à côté');

const v = gdpnowView(L);
check('ready', v.state, 'ready');
check('étiquette « Estimation de modèle »', v.kindLabel, 'Estimation de modèle');
check('phrase de nature écrite parce que le payload le dit', typeof v.kindSentence === 'string' && v.kindSentence.includes('pas une statistique publiée'), true);
check('modèle nommé, verbatim', v.model, L.data.model);
check('cible du modèle dite', v.judgedAgainstText, 'l’estimation avancée du BEA, elle-même révisée ensuite');
const c = v.current;
check('trimestre en clair', c.quarterText, 'T4 2026');
check('valeur signée, deux décimales', c.valueText, '+3,48 %');
check('date de l’estimation, jamais l’heure de lecture', [c.estimateDateText, c.estimateDateFromFred], ['09/11/2026', true]);
check('position servie, dite en clair', c.positionText, '52 jours avant la fin du trimestre');
check('classe de position traduite', c.horizonLabel, 'Plus de 30 jours avant la fin du trimestre');
check('erreur de SA position : 1,31 pt, pas le palmarès global', c.expectedError.maeText, '1,31 pt');
check('… sur 574 estimations, 46 % à moins d’un point', [c.expectedError.n, c.expectedError.withinText], [574, '46,0 %']);
check('… hors 2020, servi', c.expectedErrorExcludes, ['2020']);
check(
  'le classeur porte la même estimation',
  c.workbookMatchText,
  'Même valeur que l’estimation du classeur de la Fed d’Atlanta du 09/11/2026.'
);

// =============================================================================
section('Les trois classes de position, par la vraie route');

const late = gdpnowView(FX.late_class).current;
check('10/12 : 21 jours, classe 0 à 30', [late.positionText, late.horizonClass], ['21 jours avant la fin du trimestre', '0_to_30_days_before_quarter_end']);
check('… erreur 0,92 pt', late.expectedError.maeText, '0,92 pt');
const after = gdpnowView(FX.after_class).current;
check('05/01 : après la fin du trimestre', [after.positionText, after.horizonClass], ['5 jours après la fin du trimestre', 'after_quarter_end']);
check('… erreur 0,71 pt', after.expectedError.maeText, '0,71 pt');
check('la position courante est marquée dans les trois classes', gdpnowView(FX.late_class).workbook.horizons.map((h) => h.isCurrent), [false, true, false]);
check('trois classes, ordre servi', v.workbook.horizons.map((h) => [h.label, h.maeText, h.n]), [
  [GDPNOW_HORIZON_LABEL.more_than_30_days_before_quarter_end, '1,31 pt', 574],
  [GDPNOW_HORIZON_LABEL['0_to_30_days_before_quarter_end'], '0,92 pt', 588],
  [GDPNOW_HORIZON_LABEL.after_quarter_end, '0,71 pt', 591],
]);
check('aucune classe inconnue', v.workbook.unknownHorizons, []);

// =============================================================================
section('Classeur : évolution, palmarès, précision');

const w = v.workbook;
check('évolution dans l’ordre servi', w.evolution.map((p) => p.dateText), ['29/10/2026', '02/11/2026', '03/11/2026', '04/11/2026', '06/11/2026', '09/11/2026']);
check('première estimation et son texte source verbatim', [w.evolution[0].valueText, w.evolution[0].releases], ['+3,22 %', 'Initial GDPNow 26:Q4 forecast']);
check('palmarès : 61 lignes, ordre servi', [w.trackRecord.length, w.trackRecord[0].quarterText, w.trackRecord[60].quarterText], [61, 'T3 2026', 'T3 2011']);
check('écart SERVI (BEA − modèle), jamais recalculé', [w.trackRecord[0].errorText, w.trackRecord[3].errorText], ['+0,10 pt', '-1,58 pt']);
check('un trimestre négatif reste négatif', w.trackRecord.find((r) => r.quarter === '2025-01-01').modelText, '-2,73 %');
check('date de publication et sa provenance', [w.trackRecord[0].releaseDateText, w.trackRecord[0].releaseBasisText], ['29/10/2026', 'archives du classeur']);
check('provenance « palmarès » sur les plus anciennes', w.trackRecord[60].releaseBasisText, 'palmarès');
check('2020 marqué hors précision, lu dans `excludes`', w.trackRecord.filter((r) => r.excluded).map((r) => r.quarterText), ['T4 2020', 'T3 2020', 'T2 2020', 'T1 2020']);
check('précision servie', [w.accuracy.n, w.accuracy.maeText, w.accuracy.rmseText, w.accuracy.biasText], [57, '0,61 pt', '0,84 pt', '+0,02 pt']);
check('parts sans signe', [w.accuracy.withinText, w.accuracy.signText], ['82,5 %', '96,5 %']);
check('heure de lecture découpée de la servie, jamais convertie', /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2} UTC$/.test(w.readAtText), true);

// =============================================================================
section('Deux blocs, deux status : une absence n’emporte pas l’autre');

const wd = gdpnowView(FX.workbook_down);
check('classeur muet : la valeur reste', [wd.state, wd.current.valueText], ['ready', '+3,48 %']);
check('… erreur attendue nommée, jamais 0', [wd.current.expectedError, wd.current.errorUnavailableLabel], [null, GDPNOW_ERROR_UNAVAILABLE.workbook_unavailable]);
check('… classeur nommé', wd.workbook.unavailableLabel, GDPNOW_WORKBOOK_UNAVAILABLE.source_unavailable);
check('… aucune phrase de concordance sans classeur', wd.current.workbookMatchText, null);
const wm = gdpnowView(FX.workbook_client_missing);
check('client absent : phrase distincte', wm.workbook.unavailableLabel, GDPNOW_WORKBOOK_UNAVAILABLE.client_missing);
check('les deux phrases du classeur diffèrent', GDPNOW_WORKBOOK_UNAVAILABLE.source_unavailable !== GDPNOW_WORKBOOK_UNAVAILABLE.client_missing, true);

const nl = gdpnowView(FX.no_last_updated).current;
check('sans last_updated : valeur servie, date absente', [nl.valueText, nl.estimateDateText, nl.positionText], ['+3,48 %', '—', null]);
check('… erreur nommée (position inconnue)', [nl.expectedError, nl.errorUnavailableLabel], [null, GDPNOW_ERROR_UNAVAILABLE.estimate_date_unknown]);

const fk = gdpnowView(FX.fred_key_missing);
check('clé FRED absente : source atlantafed, section servie', [FX.fred_key_missing.source, fk.state], ['atlantafed', 'ready']);
check('… valeur nommée, jamais 0', [fk.current.status, fk.current.unavailableLabel], ['unavailable', GDPNOW_CURRENT_UNAVAILABLE.fred_key_missing]);
check('… le classeur reste', fk.workbook.status, 'ok');
check('… aucune classe marquée sans position', fk.workbook.horizons.some((h) => h.isCurrent), false);
const fd = gdpnowView(FX.fred_down);
check('FRED muet : phrase distincte', fd.current.unavailableLabel, GDPNOW_CURRENT_UNAVAILABLE.source_unavailable);

const ad = gdpnowView(FX.all_down);
check('rien n’a répondu (source none) : unavailable nommé', [FX.all_down.source, ad.state, ad.unavailableReasonLabel], ['none', 'unavailable', GDPNOW_ALL_DOWN]);

// =============================================================================
section('Valeurs inconnues et formes illisibles');

const unk = clone(FX.fred_down);
unk.data.current.unavailable_reason = 'raison_future';
const uk = gdpnowView(unk).current;
check('raison inconnue : aucune phrase inventée, code gardé', [uk.unavailableLabel, uk.unavailableReason], [null, 'raison_future']);
const kind = clone(L);
kind.data.kind = 'published_statistic';
const kv = gdpnowView(kind);
check('une autre nature : ni étiquette ni phrase de modèle supposées', [kv.kindLabel, kv.kindSentence, kv.isModelEstimate], [null, null, false]);
const mis = clone(L);
mis.data.current.workbook_estimate_date = null;
check(
  'FRED et classeur divergents : dit, sans choisir',
  gdpnowView(mis).current.workbookMatchText,
  'Aucune estimation du classeur de la Fed d’Atlanta n’égale cette valeur : FRED et le classeur ne parlent pas (encore) de la même estimation.'
);
check('corps sans blocs → malformed', gdpnowView({ source: 'fred', data: {} }).state, 'malformed');
check('data null → malformed', gdpnowView({ source: 'none', data: null }).state, 'malformed');
check('rien du tout → malformed', gdpnowView(null).state, 'malformed');

// =============================================================================
section('Formats');

check('croissance négative', formatGrowth(-0.2761), '-0,28 %');
check('un zéro mesuré reste un zéro', formatGrowth(0), '0,00 %');
check('null → tiret', [formatGrowth(null), formatPoints(null), formatShare(null)], ['—', '—', '—']);
check('points non signés pour une erreur absolue', formatPoints(1.311, { signed: false }), '1,31 pt');
check('trimestres', ['2026-01-01', '2026-04-01', '2026-07-01', '2026-10-01'].map(quarterLabel), ['T1 2026', 'T2 2026', 'T3 2026', 'T4 2026']);
check('jours', [daysText(1), daysText(0), daysText(-1)], ['1 jour avant la fin du trimestre', 'le dernier jour du trimestre', '1 jour après la fin du trimestre']);
check('heure ISO découpée', utcText('2026-11-17T01:04:53+00:00'), '17/11/2026 01:04 UTC');

// =============================================================================
section('Page Macro : une section, une requête');

const ids = MACRO_SECTIONS.map((x) => x.id);
check('la section suit « Cycle et récession »', ids.indexOf('pib-temps-reel') - ids.indexOf('cycle'), 1);
check('aucun groupe étendu demandé', MACRO_SECTIONS.find((x) => x.id === 'pib-temps-reel').group, null);
const page = read('src/pages/MacroPage.jsx');
check('montée sous LazySection', page.includes('<LazySection id="pib-temps-reel">'), true);
const hook = read('src/hooks/useMacroGdpnow.js');
check('le hook relaie `enabled`', (hook.match(/\benabled,/g) || []).length, 1);
const api = read('src/lib/api.js');
check('fetcher : la route GDPNow', api.includes("'/api/v1/macro/us/gdpnow'"), true);
const comp = read('src/components/macro/GdpnowSection.jsx');
check('l’étiquette est rendue AVANT la valeur', comp.indexOf('view.kindLabel') < comp.indexOf('c.valueText'), true);
check('l’erreur de sa position est dans la même carte que la valeur', comp.indexOf('c.expectedError.maeText') > comp.indexOf('c.valueText') && comp.indexOf('c.expectedError.maeText') < comp.indexOf('function WorkbookCards'), true);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/macro/gdpnowLabels.js').replace(/export const FORBIDDEN_GDPNOW_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'gdpnowLabels.js': labelsSrc,
  'macroGdpnow.js': read('src/utils/macroGdpnow.js'),
  'GdpnowSection.jsx': comp,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('récession').test('une récession ici'), true);
check('témoin négatif (frontière de mot)', wordRe('bon').test('bonne obligation'), false);
check('la liste contient des mots accentués', FORBIDDEN_GDPNOW_WORDS.some((x) => /[éèà]/.test(x)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  const hits = FORBIDDEN_GDPNOW_WORDS.filter((x) => wordRe(x).test(code));
  check(`${name} : aucun mot de jugement`, hits, []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|greenMid|redMid|pnlTextHex|heatmapColors|TrendingUp|TrendingDown|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
// Les textes servis aussi : l'évolution porte l'anglais de l'Atlanta Fed.
const served = JSON.stringify(L.data);
check('les textes servis ne portent aucun mot de jugement', FORBIDDEN_GDPNOW_WORDS.filter((x) => wordRe(x).test(served)), []);
const logic = stripComments(FILES['macroGdpnow.js']);
// Visée sur les champs servis : la forme générale `)-(` attrapait les
// expressions régulières de date (`(\d{4})-(\d{2})`), mesuré au premier passage.
check('la logique ne recalcule aucun écart', /(bea_advance|model_final|value|mae|quarter_end|estimate_date)\s*-\s*[\w(]/.test(logic), false);
check('… témoin : la garde voit une soustraction de champs', /(bea_advance|model_final)\s*-\s*[\w(]/.test('r.bea_advance - r.model_final'), true);
check('aucun tri du contenu', /\.sort\(/.test(logic), false);
check('aucune borne imposée', /Math\.min|Math\.max|clamp/.test(logic), false);
// Seul le test de signe (`> 0`, pour le « + ») est permis.
check('aucun seuil de croissance écrit', /value\s*[<>]=?\s*-?(?:[1-9]|0\.\d)/.test(logic), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:macro-gdpnow déclaré dans package.json', pkg.scripts['check:macro-gdpnow'], 'node scripts/check-macro-gdpnow.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
