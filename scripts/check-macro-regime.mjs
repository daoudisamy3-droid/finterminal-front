/**
 * Vérification des deux sections « régime » de la page Macro :
 * `/macro/us/regime/stress` et `/macro/us/regime/inflation-liquidity`.
 *
 * Entrées :
 * - `scripts/fixtures/macro_regime_2026_11_16.json`, sorti des VRAIES routes
 *   du back ; le corps plein de l'axe stress est écrit par le VRAI job
 *   `refresh_macro_regime.run` sur la vraie série NFCI (`fredgraph.csv`,
 *   recoupée au MCP sur ses trois derniers points), produit par
 *   `gen_macro_regime_2026_11_16.py` ;
 * - `scripts/fixtures/macro_regime_prod_2026_11_16.json`, les corps de
 *   PRODUCTION lus par le MCP le 2026-11-16 (stress : `no_rows`).
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue,
 * percentile hors bornes, clé inconnue, forme illisible) sont DÉRIVÉS d'un
 * payload réel par une seule modification nommée.
 *
 *     node scripts/check-macro-regime.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { formatProbability, inflationLiquidityView, stressView } from '../src/utils/macroRegime.js';
import {
  FORBIDDEN_REGIME_WORDS,
  REGIME_SERIES_LABELS,
  STRESS_FIT_REASONS,
  STRESS_UNAVAILABLE,
} from '../src/components/macro/regimeLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_regime_2026_11_16.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_regime_prod_2026_11_16.json'), 'utf-8'));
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
// Intl fr-FR sépare les milliers par une espace fine insécable : on normalise
// pour comparer, sans rien changer à ce que l'écran affiche.
const plain = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);

// =============================================================================
section('Les fixtures sont celles qu’on croit');

check('le vrai job a écrit la ligne pleine (code 0)', FX.job_exit_full, 0);
check('le vrai job sort en 1 quand l’estimateur renonce', FX.job_exit_short, 1);
check('NFCI lu = NFCI servi par le MCP sur les trois dernières semaines', FX.nfci_last_points, [
  ['2026-10-23', -0.471],
  ['2026-10-30', -0.465],
  ['2026-11-06', -0.462],
]);
check('production : axe stress sans aucune ligne', PROD.stress.unavailable_reason, 'no_rows');
check('production : dix séries lues', PROD.inflation.data.series_not_read, []);
// La même route, rejouée sur les séries publiques, rend l'axe inflation de la
// production au chiffre près : la fixture « partielle » n'est pas un autre monde.
check(
  'axe inflation rejoué = axe inflation de production',
  FX.inflation_partial.data.inflation,
  PROD.inflation.data.inflation
);

// =============================================================================
section('Axe stress — les absences nommées');

const prodStress = stressView(PROD.stress);
check('production no_rows → unavailable', prodStress.state, 'unavailable');
check('… avec sa phrase, pas un incident', prodStress.unavailableReasonLabel, STRESS_UNAVAILABLE.no_rows);
const unreachable = stressView(FX.stress_store_unreachable);
check('base injoignable → unavailable', [unreachable.state, unreachable.unavailableReason], ['unavailable', 'store_unreachable']);
check('… phrase distincte de no_rows', unreachable.unavailableReasonLabel !== prodStress.unavailableReasonLabel, true);
check('table vide (vraie route) = production', stressView(FX.stress_no_rows), prodStress);
const unknownReason = clone(PROD.stress);
unknownReason.unavailable_reason = 'raison_future';
const uv = stressView(unknownReason);
check('raison inconnue : aucune phrase inventée, le code est gardé', [uv.state, uv.unavailableReasonLabel, uv.unavailableReason], ['unavailable', null, 'raison_future']);
check('corps illisible → malformed, jamais « absent »', stressView({ source: 'none', data: null }).state, 'malformed');
check('rien du tout → malformed', stressView(null).state, 'malformed');

// =============================================================================
section('Axe stress — la ligne pleine (vrai calcul sur NFCI)');

const s = stressView(FX.stress);
check('ready', s.state, 'ready');
check('probabilité servie, pas recalculée', s.probability, FX.stress.data.stress_probability);
check('sous 1 % : trois chiffres significatifs, jamais « 0,04 % » ni « 0,00 % »', s.probabilityText, '0,0357 %');
check('3·10⁻⁵ ne s’écrit pas comme un zéro', formatProbability(0.00003), '0,003 %');
check('seuil servi 0,5 → 50,00 %', s.thresholdText, '50,00 %');
check('régime nommé comme un état du modèle', s.regimeLabel.startsWith('Régime calme du modèle'), true);
check('date du calcul et son âge', s.computedText, '16/11/2026 (aujourd’hui)');
check('dernière semaine observée et SON âge, distinct', s.lastObservationText, '06/11/2026 (il y a 10 jours)');
check('les deux dates ne sont jamais fusionnées', s.computedText !== s.lastObservationText, true);
check('historique dit avec sa profondeur', plain(s.historyText), '2 914 semaines depuis le 08/01/1971');
check('base filtrée expliquée', typeof s.basisLabel === 'string' && s.basisLabel.includes('retard'), true);
check('52 semaines servies sur 2 914', [s.points.length, s.pointsServed, s.pointsTotal], [52, 52, 2914]);
check('série dans [0, 1] : axe fixé', s.pointsInBounds, true);
check('aucune raison de renoncement sur une ligne pleine', [s.noProbabilityReason, s.noProbabilityLabel], [null, null]);
check('weeks=8 → 8 points', stressView(FX.stress_weeks_8).points.length, 8);
check('dernier point = probabilité servie', s.points[s.points.length - 1].probability, s.probability);

const outOfBounds = clone(FX.stress);
outOfBounds.data.series[0].stress_probability = 1.2;
check('un point hors [0, 1] libère l’axe au lieu d’être rogné', stressView(outOfBounds).pointsInBounds, false);
const stressed = clone(FX.stress);
stressed.data.regime = 'stressed';
stressed.data.stress_probability = 0.91;
check('régime agité : son nom de modèle', stressView(stressed).regimeLabel.startsWith('Régime agité du modèle'), true);
const unknownRegime = clone(FX.stress);
unknownRegime.data.regime = 'troisieme';
check('régime inconnu : aucun libellé', stressView(unknownRegime).regimeLabel, null);

// =============================================================================
section('Axe stress — l’estimateur a renoncé');

const np = stressView(FX.stress_no_probability);
check('ready : la ligne existe', np.state, 'ready');
check('probabilité null, jamais 0', [np.probability, np.probabilityText], [null, '—']);
check('aucun régime affiché sans probabilité', [np.regime, np.regimeLabel], [null, null]);
check('raison servie traduite', np.noProbabilityLabel, STRESS_FIT_REASONS.insufficient_observations);
check('aucune série tracée', np.points.length, 0);
const fitFailed = clone(FX.stress_no_probability);
fitFailed.data.unavailable_reason = 'fit_failed';
fitFailed.data.fit_error = 'LinAlgError: singular matrix';
const ff = stressView(fitFailed);
check('fit_failed : phrase et message relayé tel quel', [ff.noProbabilityLabel, ff.fitError], [STRESS_FIT_REASONS.fit_failed, 'LinAlgError: singular matrix']);

check('formatProbability(0) est un zéro mesuré', formatProbability(0), '0,00 %');
check('formatProbability(0,5)', formatProbability(0.5), '50,00 %');
check('formatProbability(null)', formatProbability(null), '—');
check('aucun signe sur une probabilité', formatProbability(0.25).startsWith('+'), false);

// =============================================================================
section('Inflation et liquidité — production');

const iv = inflationLiquidityView(PROD.inflation);
check('ready', iv.state, 'ready');
check('deux axes, dans l’ordre', iv.axes.map((a) => a.name), ['inflation', 'liquidity']);
check(
  'six séries d’inflation dans l’ordre servi',
  iv.axes[0].rows.map((r) => r.key),
  Object.keys(PROD.inflation.data.inflation.series)
);
check(
  'quatre de liquidité dans l’ordre servi',
  iv.axes[1].rows.map((r) => r.key),
  Object.keys(PROD.inflation.data.liquidity.series)
);
check('aucune clé inconnue', [iv.axes[0].unknownKeys, iv.axes[1].unknownKeys], [[], []]);
check('aucune série manquante annoncée', iv.notReadText, null);
check('base commune nommée avec sa date', iv.axes[0].baseSentence.includes('02/01/2003'), true);
check('base NON partagée dite avant les lignes', iv.axes[1].baseSentence.includes('ne se comparent pas'), true);
const cpi = iv.axes[0].rows[0];
check('CPI : variation signée, servie', cpi.valueText, '+3,72 %');
check('CPI : date de la position', cpi.dateText, '01/09/2026');
check('CPI : percentile servi, pas recalculé', [cpi.percentile, cpi.percentileText], [82.33, '82,33']);
check('CPI : marque de position 0-1', cpi.percentileMark, 0.8233);
check('CPI : base dite', plain(cpi.baseText), 'depuis le 01/02/2003, 283 observations');
check(
  'CPI : la dernière observation sans variation est dite, avec les deux dates',
  cpi.latestNote,
  'Dernière observation au 01/10/2026 : il manque l’observation d’un an plus tôt. La position affichée est celle du 01/09/2026.'
);
check('PCE : aucune note de décalage', iv.axes[0].rows[2].latestNote, null);
const be5 = iv.axes[0].rows.find((r) => r.key === 'BREAKEVEN_5Y');
check('point mort = NIVEAU, sans signe', be5.valueText, '2,30 %');
check('libellés de grandeur servis', [cpi.quantityLabel, be5.quantityLabel], ['variation sur un an', 'niveau']);
check('chaque ligne lue porte sa base', iv.axes.flatMap((a) => a.rows).every((r) => !r.read || r.baseText), true);
check('dix lignes lues', iv.axes.flatMap((a) => a.rows).filter((r) => r.read).length, 10);
check('aucune alerte « peu robuste » en production', iv.axes.flatMap((a) => a.rows).filter((r) => r.fewEpisodesText).length, 0);

// =============================================================================
section('Inflation et liquidité — absences (vraie route)');

const partial = inflationLiquidityView(FX.inflation_partial);
check('une jambe en panne : la section reste servie', partial.state, 'ready');
const net = partial.axes[1].rows.find((r) => r.key === 'NET_LIQUIDITY');
check('la ligne reste, avec sa raison', [net.read, net.valueText, net.unavailableReason], [false, '—', 'no_observation']);
check('… et aucune position dessinée', net.percentileMark, null);
check(
  'série non lue annoncée en tête, nommée en français',
  partial.notReadText,
  `1 série sur 10 non lue à cet appel : ${REGIME_SERIES_LABELS.NET_LIQUIDITY}.`
);
const down = inflationLiquidityView(FX.inflation_all_down);
check('toutes en panne → unavailable, pas dix lignes de tirets', down.state, 'unavailable');
check('… avec le compte', down.unavailableReasonLabel.startsWith('Aucune des 10 séries'), true);
const noKey = inflationLiquidityView(FX.inflation_fred_key_missing);
check('clé FRED absente → unavailable nommé', [noKey.state, noKey.unavailableReason], ['unavailable', 'fred_key_missing']);
check('… phrase de configuration', noKey.unavailableReasonLabel.includes('clé FRED'), true);

const few = clone(PROD.inflation);
few.data.liquidity.series.M2.few_episodes = true;
few.data.liquidity.series.M2.episodes = 2;
const fewRow = inflationLiquidityView(few).axes[1].rows.find((r) => r.key === 'M2');
check('peu de franchissements : dit, avec le seuil SERVI', fewRow.fewEpisodesText, '2 franchissements de la médiane, moins que les 10 retenus : percentile peu robuste');
const oob = clone(PROD.inflation);
oob.data.inflation.series.CPI.percentile = 120;
check('percentile hors bornes : nombre affiché, aucune marque', [inflationLiquidityView(oob).axes[0].rows[0].percentileText, inflationLiquidityView(oob).axes[0].rows[0].percentileMark], ['120,00', null]);
const unk = clone(PROD.inflation);
unk.data.inflation.series.NOUVELLE = { ...unk.data.inflation.series.CPI };
const unkView = inflationLiquidityView(unk);
check('clé inconnue : rien à l’écran', unkView.axes[0].rows.some((r) => r.key === 'NOUVELLE'), false);
check('… mais comptée', unkView.axes[0].unknownKeys, ['NOUVELLE']);
check('corps illisible → malformed', inflationLiquidityView({ source: 'fred', data: {} }).state, 'malformed');

// =============================================================================
section('Page Macro : deux sections, une requête chacune');

const ids = MACRO_SECTIONS.map((x) => x.id);
check('les deux sections existent', ['regime-stress', 'regime-inflation'].every((i) => ids.includes(i)), true);
check('elles suivent « Stress financier »', [ids.indexOf('regime-stress') - ids.indexOf('stress'), ids.indexOf('regime-inflation') - ids.indexOf('regime-stress')], [1, 1]);
check('aucune ne demande de groupe étendu', MACRO_SECTIONS.filter((x) => x.id.startsWith('regime-')).map((x) => x.group), [null, null]);
const page = read('src/pages/MacroPage.jsx');
check('montées dans la page sous LazySection', ['<LazySection id="regime-stress">', '<LazySection id="regime-inflation">'].every((t) => page.includes(t)), true);
const hooks = read('src/hooks/useMacroRegime.js');
check('les deux hooks relaient `enabled`', (hooks.match(/\benabled,/g) || []).length, 2);
const api = read('src/lib/api.js');
check('fetchers : les deux routes', ['/api/v1/macro/us/regime/stress', '/api/v1/macro/us/regime/inflation-liquidity'].every((u) => api.includes(u)), true);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/macro/regimeLabels.js').replace(/export const FORBIDDEN_REGIME_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'regimeLabels.js': labelsSrc,
  'macroRegime.js': read('src/utils/macroRegime.js'),
  'RegimeStressSection.jsx': read('src/components/macro/RegimeStressSection.jsx'),
  'RegimeInflationLiquiditySection.jsx': read('src/components/macro/RegimeInflationLiquiditySection.jsx'),
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('élevé').test('un niveau élevé ici'), true);
check('témoin négatif (frontière de mot)', wordRe('bon').test('bonne bonification'), false);
check('la liste contient des mots accentués', FORBIDDEN_REGIME_WORDS.some((w) => /[éèà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  const hits = FORBIDDEN_REGIME_WORDS.filter((w) => wordRe(w).test(code));
  check(`${name} : aucun mot de jugement`, hits, []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|greenMid|redMid|pnlTextHex|heatmapColors|TrendingUp|TrendingDown|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
check('la logique ne rogne rien', /Math\.min|Math\.max|clamp/.test(FILES['macroRegime.js']), false);
check('la position est un `left`, jamais une largeur proportionnelle', /width:\s*`\$\{/.test(FILES['RegimeInflationLiquiditySection.jsx']), false);
check('aucun tri du contenu', /\.sort\(/.test(stripComments(FILES['macroRegime.js'])), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:macro-regime déclaré dans package.json', pkg.scripts['check:macro-regime'], 'node scripts/check-macro-regime.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
