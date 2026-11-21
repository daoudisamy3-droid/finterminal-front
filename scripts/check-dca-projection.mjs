/**
 * Fourchette d'un plan de versements (F18) — sur le payload RÉEL.
 *
 * Fixtures :
 * - `fixtures/dca_projection_2026_11_20.json`, produite par la vraie route
 *   `GET /api/v1/portfolio/dca/projection` du back (#427), montée dans FastAPI
 *   avec les vrais RiskService, YFinanceService et EcbClient (réseau réel) sur
 *   une base SQLite d'EXEMPLE à titres publics (`gen_dca_projection_2026_11_20.py`) ;
 * - `fixtures/dca_projection_prod_2026_11_20.json`, le corps de production lu
 *   au MCP (`portfolio_dca_projection(7, 500, 36)`) le 2026-11-20.
 *
 *     node scripts/check-dca-projection.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  DCA_REASONS,
  EMPTY_DCA_FORM,
  buildDcaParams,
  dcaProjectionView,
  dcaReasonLabel,
  isoDay,
  stripPositions,
} from '../src/utils/dcaProjection.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'dca_projection_2026_11_20.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'dca_projection_prod_2026_11_20.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const FILES = [
  'src/utils/dcaProjection.js',
  'src/components/tools/DcaProjectionSection.jsx',
  'src/components/tools/dcaProjectionLabels.js',
  'src/hooks/useDcaProjection.js',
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

// Intl fr-FR sépare les milliers par une espace fine insécable : ramenée à une
// espace simple avant de comparer.
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);
const ok = { isLoading: false, isError: false };
// Ce que `fetchDcaProjection` rend : le corps sur 200, une valeur sur 422 et 404.
function fetched(entry) {
  const b = entry.body;
  if (entry._http_status === 200) return b;
  if (entry._http_status === 422) return { refused: true, detail: b.detail };
  if (entry._http_status === 404 && b.error === 'out_of_coverage') return { unavailable: true, detail: b.detail };
  throw new Error(`statut inattendu ${entry._http_status}`);
}
const view = (k, src = FX) => dcaProjectionView(fetched(src[k]), ok);

console.log('Les fixtures sortent de la vraie route');
check('huit cas : quatre 200, trois 422, un 404',
  Object.entries(FX).filter(([k]) => k !== '_provenance').map(([, v]) => v._http_status).sort(),
  [200, 200, 200, 200, 404, 422, 422, 422]);
check('corps PLAT (aucune enveloppe source/data)', ['source' in FX.sample_36.body, 'data' in FX.sample_36.body], [false, false]);
check('forme 1, servie', [FX.sample_36.body.shape_version, PROD.prod_36.body.shape_version], [1, 1]);

console.log('\nProduction (lue au MCP le 2026-11-20) : 7 %, 500 € par mois, 3 ans');
const pv = view('prod_36', PROD);
check('prête', pv.state, 'ready');
check('8 chemins sur 10 entre 13 975 € et 27 736 €', [sp(pv.band.p10), sp(pv.band.p90)], ['13 975 €', '27 736 €']);
check('médiane 19 375 €, moyenne 20 313 €', [sp(pv.band.p50), sp(pv.band.mean)], ['19 375 €', '20 313 €']);
check('41,68 % des chemins finissent sous le versé', pv.band.below, '41,68 %');
check('versé 18 318 €, sans aléa 20 291 €', [sp(pv.paidIn), sp(pv.goalFv)], ['18 318 €', '20 291 €']);
check('MESURÉ : la médiane (19 375 €) est SOUS le chiffre sans aléa (20 291 €)',
  PROD.prod_36.body.replay.p50_eur < PROD.prod_36.body.goal_simulator_fv_eur, true);
check('départ = valeur du portefeuille servie, au centime', sp(pv.inputs[1][1]), '318,26 €');
check('au 19/11/2026, 6 lignes', [pv.asOf, pv.lines], ['19/11/2026', 6]);
check('témoin : σ 29,58 %, écarts servis signés',
  [pv.witness.sigma, pv.witness.gaps, pv.witness.belowGap], ['29,58 %', ['-4,44 %', '-0,67 %', '+2,73 %'], '+1,73 pt']);
check('sensibilité : deux fenêtres datées, dans l’ordre servi',
  pv.sensitivity.rows.map((r) => [r.label, r.window, r.sigma]),
  [['σ glissante la plus basse', 'du 14/05/2025 au 11/11/2025', '22,67 %'],
    ['σ glissante la plus haute', 'du 13/12/2024 au 25/06/2025', '33,31 %']]);
check('sensibilité : 126 séances, 349 fenêtres', [pv.sensitivity.rolling, pv.sensitivity.windows], [126, 349]);
check('fenêtre rejouée : 474 séances, 454 blocs de 21, seuil 250',
  [pv.window.first, pv.window.last, pv.window.sessions, pv.window.blocks, pv.window.blockSessions, pv.window.minSessions],
  ['13/12/2024', '18/11/2026', 474, 454, 21, 250]);
check('100 000 tirages, graine servie', [sp(pv.draws), pv.seed], ['100 000', 20261120]);

console.log('\nLes phrases de méthode sont servies, rendues telles quelles');
const pb = PROD.prod_36.body;
check('hypothèse servie', pv.hypothesis, pb.hypothesis);
check('composition servie', pv.composition, pb.composition);
check('loi du rejeu et loi du témoin servies', [pv.lawReplay, pv.lawNormal], [pb.laws.replay, pb.laws.normal]);
check('base du départ servie', pv.presentValueBasis, pb.present_value_basis);
check('non compris : impôt, frais, inflation (servi)', pv.notIncluded, ['impôt', 'frais', 'inflation']);
const stripC = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripC).join('\n');
check('aucune phrase servie recopiée dans le front',
  [pb.hypothesis, pb.composition, pb.laws.replay, pb.laws.normal].some((t) => code.includes(t.slice(0, 40))), false);

console.log('\nCas d’exemple (vraie route, six titres publics)');
const s36 = view('sample_36');
check('fourchette, médiane, versé', [sp(s36.band.p10), sp(s36.band.p50), sp(s36.band.p90), sp(s36.paidIn)],
  ['22 191 €', '25 818 €', '30 014 €', '22 960 €']);
check('5 ans d’historique rejoués : 1 241 séances', s36.window.sessions, 1241);
const r0 = view('sample_rate0_120');
check('taux 0 sur 10 ans : la médiane finit SOUS le versé (54,77 % des chemins)',
  [r0.band.below, FX.sample_rate0_120.body.replay.p50_eur < FX.sample_rate0_120.body.paid_in_eur], ['54,77 %', true]);
check('taux 0 : le chiffre sans aléa égale le versé', sp(r0.goalFv) === sp(r0.paidIn), true);
const nc = view('sample_no_contribution');
check('aucun versement : versement 0,00 € lu, versé servi = départ servi',
  [sp(nc.inputs[2][1]), FX.sample_no_contribution.body.paid_in_eur === FX.sample_no_contribution.body.inputs.present_value_eur],
  ['0,00 €', true]);
check('aucun versement : la part sous le versé reste servie (le départ est versé)', nc.band.below !== 'sans objet : rien de versé', true);

console.log('\nUne fourchette absente dit sa raison, le chiffre sans aléa reste');
const one = view('single_line');
check('une seule ligne : prête, sans bande, raison nommée',
  [one.state, one.band, one.strip, one.reason], ['ready', null, null, DCA_REASONS.insufficient_positions]);
check('… ni témoin ni sensibilité', [one.witness, one.sensitivity], [null, null]);
check('… versé et chiffre sans aléa servis', [sp(one.paidIn), sp(one.goalFv)], ['18 874 €', '20 972 €']);
check('… fenêtre vide dite « — », pas une date', [one.window.first, one.window.sessions], ['—', 0]);
check('quatre raisons, quatre phrases distinctes', new Set(Object.values(DCA_REASONS)).size, 4);
check('raison inconnue : code gardé', dcaReasonLabel('autre_raison'), 'autre_raison');
check('sans raison servie : une phrase, jamais un tiret nu',
  dcaProjectionView({ ...FX.single_line.body, unavailable_reason: null }, ok).reason.length > 10, true);

console.log('\nPortefeuille vide et refus : des réponses, pas des pannes');
const empty = view('empty_book');
check('404 out_of_coverage → unavailable, phrase du serveur', [empty.state, empty.detail], ['unavailable', FX.empty_book.body.detail]);
check('taux hors borne : phrase du module', view('refused_rate').lines, ['annual_rate_pct doit être dans ]-99 ; 100]']);
check('durée hors borne : liste de FastAPI, champ traduit',
  view('refused_months').lines, ['Durée : refusé par le serveur (Input should be less than or equal to 120).']);
check('versement négatif : liste de FastAPI, champ traduit',
  view('refused_contribution').lines, ['Versement mensuel : refusé par le serveur (Input should be greater than or equal to 0).']);
check('le refus passe avant l’erreur', dcaProjectionView({ refused: true, detail: 'x' }, { isError: true }).state, 'refused');
check('le portefeuille vide passe avant l’erreur', dcaProjectionView({ unavailable: true, detail: 'x' }, { isError: true }).state, 'unavailable');

console.log('\nLes autres états');
check('rien soumis → idle', dcaProjectionView(undefined, { idle: true }).state, 'idle');
check('chargement → pending', dcaProjectionView(undefined, { isLoading: true }).state, 'pending');
check('erreur (503) → failed', dcaProjectionView(undefined, { isError: true }).state, 'failed');
check('corps sans fenêtre → malformed', dcaProjectionView({ inputs: {}, paid_in_eur: 1, replay: null }, ok).state, 'malformed');
check('corps du simulateur d’objectif (enveloppe) → malformed',
  dcaProjectionView({ source: 'computed', data: {} }, ok).state, 'malformed');

console.log('\nLa bande : des positions, jamais des chiffres');
const st = pv.strip;
check('cinq repères, tous dans [0, 100]', Object.values(st).every((v) => v >= 0 && v <= 100) && Object.keys(st).length === 5, true);
check('ordre p10 < médiane < p90', st.p10 < st.p50 && st.p50 < st.p90, true);
check('le plus bas à 0, le plus haut à 100 (p10 et p90 en production)', [st.p10, st.p90], [0, 100]);
check('versé et sans aléa entre p10 et p90', st.paidIn > st.p10 && st.goalFv < st.p90, true);
check('repère manquant ou tous égaux → pas de bande',
  [stripPositions({ a: 1, b: null }), stripPositions({ a: 2, b: 2 })], [null, null]);

console.log('\nLa saisie devient des paramètres, sans défaut');
check('formulaire vide : aucun envoi, trois champs réclamés',
  [buildDcaParams(EMPTY_DCA_FORM).params, buildDcaParams(EMPTY_DCA_FORM).errors.length], [null, 3]);
check('aucun taux ni versement pré-rempli', [EMPTY_DCA_FORM.rate, EMPTY_DCA_FORM.contribution, EMPTY_DCA_FORM.years], ['', '', '']);
const prodForm = buildDcaParams({ rate: '7', contribution: '500', years: '3', months: '' });
check('le cas de production produit ses paramètres', prodForm.params, PROD.prod_36._params);
check('virgule française', buildDcaParams({ rate: '6,5', contribution: '150,50', years: '', months: '18' }).params,
  { annual_rate_pct: 6.5, monthly_contribution: 150.5, months: 18 });
check('versement 0 accepté (ce n’est pas un vide)', buildDcaParams({ rate: '5', contribution: '0', years: '1', months: '' }).params.monthly_contribution, 0);
check('borne de durée laissée au serveur : 11 ans part tel quel',
  buildDcaParams({ rate: '5', contribution: '1', years: '11', months: '' }).params.months, 132);
check('année décimale refusée', buildDcaParams({ rate: '5', contribution: '1', years: '1,5', months: '' }).params, null);
check('dates tranchées dans la chaîne', [isoDay('2026-11-19'), isoDay(null)], ['19/11/2026', '—']);

console.log('\nLe front ne calcule aucun montant');
check('aucune puissance, exponentielle ni logarithme', /Math\.(pow|log|exp|sqrt)|\*\*/.test(code), false);
check('aucun écart recalculé entre champs servis', /_eur\s*[-/]\s*[a-z]|_pct\s*[-/]/.test(code), false);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);
check('aucun Date ni conversion de fuseau', /new Date|toLocale|Intl\.DateTimeFormat/.test(code), false);
check('la clé de requête porte les paramètres soumis', /queryKey: \['portfolio', 'dca', 'projection', params\]/.test(SRC[3]), true);
check('la requête ne part pas sans soumission', /enabled: params !== null/.test(SRC[3]), true);
const api = read('src/lib/api.js');
check('le fetcher intercepte 422 et 404 out_of_coverage, rien d’autre',
  /fetchDcaProjection[\s\S]{0,700}status === 422[\s\S]{0,300}status === 404 && body\?\.error === 'out_of_coverage'[\s\S]{0,120}throw err/.test(api), true);

console.log('\nAucun verdict, aucune couleur de gain ou de perte');
const JUDGMENT = ['signal', 'opportunité', 'conseil', 'conseillé', 'recommande', 'acheter', 'vendre', 'bon', 'mauvais',
  'excellent', 'risqué', 'prudent', 'agressif', 'garanti', 'garantie', 'promet', 'rentable', 'idéal', 'pessimiste', 'optimiste'];
const hits = JUDGMENT.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').test(code));
check('aucun mot de jugement dans ce qui atteint l’écran', hits, []);
check('« prévision » absent du front (la négation servie reste au back)', /prévision/iu.test(code), false);
check('témoin : la recherche voit un mot accentué', /(?<![\p{L}])opportunité(?![\p{L}])/iu.test('une opportunité'), true);
check('témoin : la liste contient des mots accentués', JUDGMENT.some((w) => /[éè]/.test(w)), true);
check('aucune couleur sémantique positive/négative, aucun badge de tendance',
  /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown/.test(code), false);
check('aucune couleur littérale', /#[0-9a-fA-F]{3,6}\b|rgb\(|hsl\(/.test(code), false);

console.log('\nLa page est branchée');
// F1-f-3 : chaque outil est un sous-onglet ; l'ordre se lit dans `PANELS`.
check('section montée sur la page Outils, après le simulateur',
  /\{ key: 'objectif', Panel: GoalSimulatorSection \},\s*\{ key: 'versements', Panel: DcaProjectionSection \}/.test(read('src/pages/ToolsPage.jsx')), true);
check('page /outils dans le smoke', read('scripts/smoke-pages.mjs').includes("'/outils'"), true);
check('pas de grille à douze colonnes', /grid-cols-12/.test(code), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
