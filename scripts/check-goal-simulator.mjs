/**
 * Simulateur d'objectif (R64-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/goal_simulator_2026_11_18.json`, produite par la vraie
 * route `GET /api/v1/goal/simulate` du back (#394), montée dans FastAPI et
 * appelée par TestClient (`gen_goal_simulator_2026_11_18.py`). Calcul sans
 * source : chaque cas est un jeu de paramètres nommé, rien n'est écrit à la
 * main. `fv_daoudi` est identique au corps de production lu au MCP
 * (`goal_simulator`) le 2026-11-18 : 77 399,40 € au taux effectif, 79 463,38 €
 * au témoin `taux/12`, écart 2 063,98 € (+2,67 %).
 *
 *     node scripts/check-goal-simulator.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  EMPTY_GOAL_FORM,
  buildGoalParams,
  durationMonths,
  durationReasonLabel,
  goalView,
  monthsText,
  parseInput,
  refusalLines,
} from '../src/utils/goalSimulator.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'goal_simulator_2026_11_18.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const FILES = [
  'src/utils/goalSimulator.js',
  'src/components/tools/GoalSimulatorSection.jsx',
  'src/components/tools/goalLabels.js',
  'src/hooks/useGoalSimulation.js',
  'src/pages/ToolsPage.jsx',
];
const SRC = FILES.map(read);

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

// Les montants sont formatés par Intl fr-FR : espace fine insécable en
// séparateur de milliers. On compare après l'avoir ramenée à une espace simple.
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);
const ok = { isLoading: false, isError: false };
const view = (k) => goalView(FX[k].body, ok);

console.log('La fixture sort de la vraie route');
check('douze cas, neuf 200 et trois 422',
  Object.entries(FX).filter(([k]) => k !== '_provenance').map(([, v]) => v._http_status).sort(),
  [200, 200, 200, 200, 200, 200, 200, 200, 200, 422, 422, 422]);
check('source servie : computed', FX.fv_daoudi.body.source, 'computed');

console.log('\nValeur future sur le cas réel (identique à la production lue au MCP)');
const fv = view('fv_daoudi');
check('prêt, grandeur « Valeur future »', [fv.state, fv.solveLabel], ['ready', 'Valeur future']);
check('au taux effectif saisi : 77 399,40 €', sp(fv.effective), '77 399,40 €');
check('témoin taux/12 : 79 463,38 €', sp(fv.witness), '79 463,38 €');
check('écart servi, signé : +2 063,98 € (+2,67 %)', sp(fv.gap), '+2 063,98 € (+2,67 %)');
check('production : mêmes nombres au bit près que la route',
  [FX.fv_daoudi.body.data.result.future_value_eur, FX.fv_daoudi.body.data.witness.future_value_eur, FX.fv_daoudi.body.data.witness.gap_eur],
  [77399.40341344432, 79463.3822171853, 2063.9788037409744]);
check('détails servis : versé et part due au rendement',
  fv.details.map(([k, v]) => [k, sp(v)]),
  [['Total versé (départ compris)', '36 327,92 €'], ['Part due au rendement saisi', '41 071,48 €']]);
check('taux mensuels servis, quatre décimales, sans signe',
  [fv.effectiveRate, fv.witnessRate], ['0,5654 %', '0,5833 %']);
check('paramètres relus du serveur, pas du formulaire',
  fv.inputs.map(([k, v]) => [k, sp(v)]),
  [['Taux annuel saisi', '7,00 %'], ['Montant de départ', '327,92 €'], ['Versement mensuel', '150,00 €'],
    ['Durée', '240 mois (20 ans)'], ['Versement', 'en fin de mois']]);

console.log('\nLes phrases de méthode sont servies, rendues telles quelles');
check('convention effective = phrase servie', fv.conventionEffective, FX.fv_daoudi.body.data.conventions.effective);
check('convention témoin = phrase servie', fv.conventionWitness, FX.fv_daoudi.body.data.conventions.exceljet);
check('non compris : impôt, frais, inflation (servi)', fv.notIncluded, ['impôt', 'frais', 'inflation']);
check('hypothèse = phrase servie', fv.hypothesis, FX.fv_daoudi.body.data.hypothesis);
check('aucune phrase de convention recopiée dans le front',
  SRC.some((s) => s.includes('(1+a)^(1/12)') || s.includes('convention des exemples')), false);

console.log('\nDébut de mois, taux nul');
const beg = view('fv_begin');
check('début de mois : 77 829,86 €, libellé', [sp(beg.effective), beg.inputs.at(-1)[1]], ['77 829,86 €', 'en début de mois']);
const zero = view('fv_zero_rate');
check('taux 0 : valeur future = versements, écart mesuré à 0', [sp(zero.effective), sp(zero.gap)], ['36 327,92 €', '0,00 € (0,00 %)']);
check('taux 0 : la part due au rendement est un zéro mesuré, pas un tiret', sp(zero.details[1][1]), '0,00 €');

console.log('\nVersement mensuel');
const pmt = view('pmt_target');
check('100 000 € en 20 ans : 194,53 € par mois, témoin 189,42 €', [sp(pmt.effective), sp(pmt.witness)], ['194,53 €', '189,42 €']);
check('écart négatif servi avec son signe', sp(pmt.gap), '-5,11 € (-2,63 %)');
check('pas de phrase de versement négatif', pmt.notice, null);
const alone = view('pmt_start_alone');
check('départ seul suffisant : montant négatif gardé', sp(alone.effective), '-11,70 €');
check('… et la phrase le dit', /négatif/.test(alone.notice ?? ''), true);
check('drapeau tri-état : seul true déclenche la phrase',
  goalView({ ...FX.pmt_target.body, data: { ...FX.pmt_target.body.data, result: { ...FX.pmt_target.body.data.result, start_alone_reaches_target: null } } }, ok).notice,
  null);

console.log('\nDurée');
const np = view('nper_target');
check('50 000 € à 150 €/mois : 186 mois (15 ans et 6 mois)', np.effective, '186 mois (15 ans et 6 mois)');
check('témoin : 184 mois, écart −2 mois', [np.witness, np.gap], ['184 mois (15 ans et 4 mois)', '-2 mois']);
check('durée exacte servie avant arrondi', sp(np.details[0][1]), '185,72 mois');
for (const [k, code] of [['nper_already', 'goal_already_reached'], ['nper_unreachable', 'goal_unreachable'], ['nper_beyond', 'beyond_max_months']]) {
  const v = view(k);
  check(`${code} : aucune durée, la raison est dite (jamais 0)`,
    [v.effective, v.reason === durationReasonLabel(code), v.reason !== code, v.gap],
    [null, true, true, '—']);
}
check('raison inconnue : code gardé', durationReasonLabel('autre_raison'), 'autre_raison');
check('mise en forme des mois', [monthsText(1), monthsText(12), monthsText(25), monthsText(null)],
  ['1 mois', '12 mois (1 an)', '25 mois (2 ans et 1 mois)', '—']);

console.log('\nRefus 422 : une réponse, sous ses deux formes');
check('chaîne du module rendue telle quelle', refusalLines(FX.refused_missing.body.detail), ['solve=fv exige months']);
check('taux hors borne : phrase servie', refusalLines(FX.refused_rate.body.detail), ['annual_rate_pct doit être dans ]-99 ; 100]']);
check('liste de FastAPI : champ traduit, motif servi',
  refusalLines(FX.refused_months.body.detail), ['Durée : refusé par le serveur (Input should be less than or equal to 1200).']);
check('refus → état refused', goalView({ refused: true, detail: FX.refused_rate.body.detail }, ok).state, 'refused');
check('le refus passe avant l’erreur', goalView({ refused: true, detail: 'x' }, { isError: true }).state, 'refused');

console.log('\nLes autres états');
check('rien soumis → idle', goalView(undefined, { idle: true }).state, 'idle');
check('chargement → pending', goalView(undefined, { isLoading: true }).state, 'pending');
check('erreur → failed', goalView(undefined, { isError: true }).state, 'failed');
check('corps sans résultat → malformed', goalView({ source: 'computed', data: {} }, ok).state, 'malformed');
check('grandeur inconnue → malformed',
  goalView({ ...FX.fv_daoudi.body, data: { ...FX.fv_daoudi.body.data, solve: 'irr' } }, ok).state, 'malformed');

console.log('\nLa saisie devient des paramètres, sans taux par défaut');
check('formulaire vide : aucun envoi, le taux est réclamé',
  [buildGoalParams(EMPTY_GOAL_FORM).params, buildGoalParams(EMPTY_GOAL_FORM).errors.some((e) => /aucun n’est proposé/.test(e))],
  [null, true]);
check('aucun taux pré-rempli dans le formulaire vide', EMPTY_GOAL_FORM.rate, '');
check('virgule française et espaces', [parseInput('327,92'), parseInput('1 000'), parseInput('1 000,5'), parseInput('')], [327.92, 1000, 1000.5, null]);
check('saisie illisible → NaN', Number.isNaN(parseInput('7%')), true);
check('20 ans → 240 mois ; 1 an 6 mois → 18', [durationMonths('20', ''), durationMonths('1', '6')], [240, 18]);
check('année décimale refusée, jamais arrondie', Number.isNaN(durationMonths('1,5', '')), true);
const daoudi = buildGoalParams({ ...EMPTY_GOAL_FORM, rate: '7', present: '327,92', contribution: '150', years: '20' });
check('le cas réel produit les paramètres de la fixture',
  daoudi.params, { solve: 'fv', annual_rate_pct: 7, timing: 'end', present_value: 327.92, monthly_contribution: 150, months: 240 });
check('… identiques à ceux envoyés à la vraie route', (() => {
  const p = FX.fv_daoudi._params;
  return [p.solve, p.annual_rate_pct, p.present_value, p.monthly_contribution, p.months];
})(), [daoudi.params.solve, daoudi.params.annual_rate_pct, daoudi.params.present_value, daoudi.params.monthly_contribution, daoudi.params.months]);
const stray = buildGoalParams({ ...EMPTY_GOAL_FORM, rate: '7', contribution: '150', target: '9999', years: '20' });
check('un objectif saisi ne voyage pas avec une valeur future', 'target_value' in stray.params, false);
check('départ vide : non envoyé (le serveur prend 0 et le relit)', 'present_value' in stray.params, false);
const nperMissing = buildGoalParams({ ...EMPTY_GOAL_FORM, solve: 'nper', rate: '7', contribution: '150' });
check('durée cherchée sans objectif : refus nommé avant l’envoi',
  [nperMissing.params, nperMissing.errors], [null, ['Objectif : à saisir pour chercher « durée ».']]);
check('taux négatif saisi : envoyé tel quel, la borne est celle du serveur',
  buildGoalParams({ ...EMPTY_GOAL_FORM, rate: '-20', contribution: '10', years: '1' }).params.annual_rate_pct, -20);

console.log('\nLe front ne calcule rien');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripComments).join('\n');
check('aucune puissance ni logarithme (la formule vit au back)', /Math\.(pow|log|exp)|\*\*/.test(code), false);
check('aucun écart recalculé (witness − result)', /future_value_eur\s*-|monthly_contribution_eur\s*-|months_whole\s*-/.test(code), false);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);
check('la clé de requête porte les paramètres soumis', /queryKey: \['goal', 'simulate', params\]/.test(SRC[3]), true);
check('la requête ne part pas sans soumission', /enabled: params !== null/.test(SRC[3]), true);

console.log('\nAucun verdict, aucune couleur de gain ou de perte');
const JUDGMENT = ['signal', 'opportunité', 'conseil', 'conseillé', 'recommande', 'acheter', 'vendre', 'bon', 'mauvais',
  'excellent', 'risqué', 'prudent', 'agressif', 'garanti', 'prévision', 'promet', 'rentable', 'idéal'];
const hits = JUDGMENT.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').test(code));
check('aucun mot de jugement dans ce qui atteint l’écran', hits, []);
check('témoin : la recherche voit un mot accentué', /(?<![\p{L}])opportunité(?![\p{L}])/iu.test('une opportunité'), true);
check('témoin : la liste contient des mots accentués', JUDGMENT.some((w) => /[éè]/.test(w)), true);
check('la phrase servie « jamais une prévision » est une négation, hors du code',
  /prévision/.test(FX.fv_daoudi.body.data.hypothesis) && /jamais une prévision/.test(FX.fv_daoudi.body.data.hypothesis), true);
check('aucune couleur sémantique positive/négative, aucun badge de tendance',
  /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown/.test(code), false);
check('aucune couleur littérale', /#[0-9a-fA-F]{3,6}\b|rgb\(|hsl\(/.test(code), false);

console.log('\nLa page est branchée');
// F1-c : l'écran est au registre de main.jsx, l'adresse vient du manifeste.
check('route /outils', read('src/main.jsx').includes("'/outils': ToolsPage,"), true);
// F1-d : la barre latérale est partie ; l'onglet vient du manifeste, que la coquille lit.
check('page dans les onglets de la coquille', /key: 'outils',\s*num: 9,/.test(read('src/navigation/manifest.js')) && read('src/components/shell/MainTabs.jsx').includes('NAV.map'), true);
check('page dans le smoke', read('scripts/smoke-pages.mjs').includes("'/outils'"), true);
check('pas de grille à douze colonnes', /grid-cols-12/.test(code), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
