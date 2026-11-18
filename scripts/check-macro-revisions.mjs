/**
 * Vérification de la section « Chiffres publiés et révisions (ALFRED) » de la
 * page Macro (`/macro/us/revisions/{clé}`, back `#382`).
 *
 * Entrée : `scripts/fixtures/macro_revisions_2026_11_18.json`, sorti de la
 * VRAIE route du back avec le VRAI `FredClient`, dont seul le transport HTTP
 * rejoue le gel RÉEL de R61-0 (millésimes ALFRED lus le 2026-11-18) — le poste
 * n'a pas de clé FRED. Produit par `gen_macro_revisions_2026_11_18.py`. Le
 * corps des emplois est recoupé avec le corps de PRODUCTION lu au MCP
 * (`macro_us_revisions('NONFARM_PAYROLLS')`) le même matin : les nombres
 * épinglés ci-dessous sont ceux que la production a servis.
 *
 * Les variantes (sans clé, FRED en 500, réponse tronquée, réponse vide, clé
 * hors panel) sortent de la même route. Les cas qu'aucune route ne produit
 * (raison inconnue, unité inconnue, forme illisible) sont DÉRIVÉS d'un corps
 * réel par une seule modification nommée.
 *
 *     node scripts/check-macro-revisions.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  formatAbsRevision,
  formatRevision,
  formatValue,
  periodText,
  revisionsView,
  statText,
} from '../src/utils/macroRevisions.js';
import {
  FORBIDDEN_REV_WORDS,
  REV_FLIPS_NULL,
  REV_SERIES_DEFAULT,
  REV_STATS,
  REV_UNAVAILABLE,
  REVISION_SERIES,
} from '../src/components/macro/revisionsLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_revisions_2026_11_18.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// Intl fr-FR sépare les milliers par une espace fine insécable : on compare
// sur une espace ordinaire pour que les attendus restent lisibles.
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);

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
section('La fixture est la production (emplois, corps lu au MCP le 2026-11-18)');

const P = FX.latest.NONFARM_PAYROLLS;
const PD = P.data;
check('source FRED, série PAYEMS', [P.source, PD.series, PD.series_id], ['fred', 'NONFARM_PAYROLLS', 'PAYEMS']);
// Production lue au MCP : stats et stats_without_2020, champ par champ.
check('statistiques = production', PD.stats, {
  n: 127, mean_abs: 88.7165, median_abs: 63, p90_abs: 186, max_abs: 697, max_date: '2020-03-01',
  mean_signed: -11.7244, share_nonzero: 1, scale_mean_abs_latest: 478.9843, ratio_to_scale: 0.1852, sign_flips: 5,
});
check('sans 2020 = production', PD.stats_without_2020, {
  n: 115, mean_abs: 82.2174, median_abs: 63, p90_abs: 178, max_abs: 448, max_date: '2021-11-01',
  mean_signed: -9.5565, share_nonzero: 1, scale_mean_abs_latest: 225.8522, ratio_to_scale: 0.364, sign_flips: 5,
});
check('fenêtre = production', PD.window, {
  from: '2016-01-01', to: '2026-07-01', first_release_cutoff: '2026-08-20', min_age_days: 90, observations: 127, complete: 127, missing: [],
});
check('dernier millésime = production', PD.latest_vintage, '2026-11-06');
check(
  'trois plus récentes et la plus ancienne = production',
  [PD.observations[0], PD.observations[1], PD.observations[2], PD.observations.at(-1)].map((o) => [o.date, o.first_release_date, o.first, o.latest, o.revision]),
  [
    ['2026-07-01', '2026-08-07', -23, -10, 13],
    ['2026-06-01', '2026-07-02', 57, 31, -26],
    ['2026-05-01', '2026-06-05', 172, 63, -109],
    ['2016-01-01', '2016-02-05', 151, 133, -18],
  ]
);
check('mars 2020 : la plus grande révision, servie', PD.observations.find((o) => o.date === '2020-03-01').revision, -697);

// Les six séries : révision moyenne de R61-0, aucune observation manquante.
const R61_0 = {
  NONFARM_PAYROLLS: [88.7165, 127, '2026-11-06'],
  GDP: [0.9167, 42, '2026-10-29'],
  UNEMPLOYMENT: [0.0421, 126, '2026-11-06'],
  CPI: [0.057, 126, '2026-11-10'],
  RETAIL_SALES: [0.4394, 127, '2026-11-17'],
  INDUSTRIAL_PRODUCTION: [0.3412, 127, '2026-11-17'],
};
check(
  'six séries servies, moyennes de R61-0 au chiffre près',
  Object.fromEntries(Object.entries(FX.latest).map(([k, b]) => [k, [b.data.stats.mean_abs, b.data.window.complete, b.data.latest_vintage]])),
  R61_0
);
check('les six clés du sélecteur = les clés du corps', REVISION_SERIES.map((s) => s.key), Object.keys(FX.latest));
// Le 422 de la route nomme les clés valides : elles sont exactement celles du sélecteur.
check('422 d’une clé hors panel : la route liste les six clés du sélecteur', [FX.unknown_key.http_status, FX.unknown_key.body.detail.includes(`['CPI', 'GDP', 'INDUSTRIAL_PRODUCTION', 'NONFARM_PAYROLLS', 'RETAIL_SALES', 'UNEMPLOYMENT']`)], [422, true]);
check('série par défaut : les emplois', REV_SERIES_DEFAULT, 'NONFARM_PAYROLLS');

// =============================================================================
section('L’en-tête : la note avant les nombres, la fenêtre');

const v = revisionsView(P);
check('ready', v.state, 'ready');
check('libellé servi, tel quel', v.label, 'Emplois salariés non agricoles, variation d\'un mois');
check('note servie, telle quelle', v.note, PD.note);
check('… elle dit « pas le « vrai » chiffre »', v.note.includes('pas le « vrai » chiffre'), true);
check('grandeur traduite', v.quantityText, 'variation d’un mois, calculée dans un même millésime');
check('fenêtre en mois', [v.windowFromText, v.windowToText, v.cutoffText, v.minAgeDays], ['01/2016', '07/2026', '20/08/2026', 90]);
check('comptes de la fenêtre', [v.completeCount, v.observationsCount, v.missing], [127, 127, []]);
check('dernier millésime', v.latestVintageText, '06/11/2026');

// =============================================================================
section('Unités : milliers des deux côtés, pourcentage révisé en points');

const o0 = v.observations[0];
check('ordre servi, les plus récentes d’abord (aucun tri)', v.observations.map((o) => o.date), PD.observations.map((o) => o.date));
check('emplois juillet 2026 : -23 → -10, révision +13 milliers', [o0.periodText, o0.firstReleaseText, o0.firstText, o0.latestText, o0.revisionText], ['07/2026', '07/08/2026', '-23 milliers', '-10 milliers', '+13 milliers']);
check('révision négative signée', v.observations[2].revisionText, '-109 milliers');
check('révision moyenne : « 88,7 milliers »', statText(PD.stats, REV_STATS.find((r) => r.key === 'mean_abs'), PD.unit), '88,7 milliers');
check('révision signée : « -11,7 milliers »', statText(PD.stats, REV_STATS.find((r) => r.key === 'mean_signed'), PD.unit), '-11,7 milliers');
check('part révisée : fraction 1 → « 100,0 % »', statText(PD.stats, REV_STATS.find((r) => r.key === 'share_nonzero'), PD.unit), '100,0 %');
check('rapport : nombre nu « 0,185 »', statText(PD.stats, REV_STATS.find((r) => r.key === 'ratio_to_scale'), PD.unit), '0,185');
check('plus grande révision et sa date', [statText(PD.stats, REV_STATS.find((r) => r.key === 'max_abs'), PD.unit), v.maxDateText, v.maxDateWithout2020Text], ['697,0 milliers', '03/2020', '11/2021']);

const gdp = revisionsView(FX.latest.GDP);
const g0 = gdp.observations[0];
check('PIB : trimestriel, dit en trimestres', [gdp.quarterly, gdp.windowFromText, gdp.windowToText, g0.periodText], [true, 'T1 2016', 'T2 2026', 'T2 2026']);
check('PIB : 1,5 % → 2,2 %, révision en POINTS', [g0.firstText, g0.latestText, g0.revisionText], ['1,50 %', '2,20 %', '+0,700 pt']);
check('PIB : révision moyenne en points', statText(FX.latest.GDP.data.stats, REV_STATS[1], 'percent'), '0,917 pt');

const un = revisionsView(FX.latest.UNEMPLOYMENT);
check('chômage : une révision nulle reste « 0,000 pt », mesurée', [un.observations[0].revisionText, un.observations[0].unrevised], ['0,000 pt', true]);
check('chômage : changements de signe sans objet (null servi), phrase dédiée', [FX.latest.UNEMPLOYMENT.data.stats.sign_flips, statText(FX.latest.UNEMPLOYMENT.data.stats, REV_STATS.at(-1), 'percent'), typeof REV_FLIPS_NULL], [null, null, 'string']);
check('chômage : 42,1 % des mois révisés', statText(FX.latest.UNEMPLOYMENT.data.stats, REV_STATS.find((r) => r.key === 'share_nonzero'), 'percent'), '42,1 %');

const ip = revisionsView(FX.latest.INDUSTRIAL_PRODUCTION);
check('production : -0,007054 pt reste lisible (« -0,007 pt », pas « -0,01 »)', ip.observations[0].revisionText, '-0,007 pt');
const cpi = revisionsView(FX.latest.CPI);
check('CPI : variation d’un mois en %', [cpi.quantityText, cpi.observations[0].firstText], ['variation d’un mois en %, calculée dans un même millésime', '0,07 %']);

// =============================================================================
section('Absences : quatre raisons, quatre phrases, jamais une révision nulle');

for (const key of ['fred_key_missing', 'fred_unavailable', 'truncated', 'no_rows']) {
  const u = revisionsView(FX[key]);
  check(`${key} : unavailable nommé, aucun nombre`, [FX[key].source, FX[key].data, u.state, u.unavailableReason, u.unavailableReasonLabel], ['none', null, 'unavailable', key, REV_UNAVAILABLE[key]]);
}
check('les phrases d’absence diffèrent toutes', new Set(Object.values(REV_UNAVAILABLE)).size, Object.keys(REV_UNAVAILABLE).length);
check('une lecture vide n’est pas une absence de révision (la phrase le dit)', REV_UNAVAILABLE.no_rows.includes('pas une absence de révision'), true);
check('une réponse tronquée n’est jamais servie en partie (la phrase le dit)', REV_UNAVAILABLE.truncated.includes('rien n’est affiché'), true);

// =============================================================================
section('Valeurs inconnues et formes illisibles');

const unk = clone(FX.no_rows);
unk.unavailable_reason = 'raison_future';
check('raison inconnue : code gardé, aucune phrase', [revisionsView(unk).unavailableReason, revisionsView(unk).unavailableReasonLabel], ['raison_future', null]);
const unit = clone(P);
unit.data.unit = 'unite_future';
const uv = revisionsView(unit);
check('unité inconnue : nombre nu, unité nommée, aucune devinée', [uv.unitKnown, uv.observations[0].firstText, uv.observations[0].revisionText], [false, '-23,00', '+13,00']);
const qty = clone(P);
qty.data.quantity = 'grandeur_future';
check('grandeur inconnue : aucune phrase inventée', revisionsView(qty).quantityText, null);
const miss = clone(P);
miss.data.window.missing = ['2025-10-01'];
check('observation manquante : nommée en mois', revisionsView(miss).missingText, ['10/2025']);
check('corps sans observations → malformed', revisionsView({ source: 'fred', data: { series: 'GDP' } }).state, 'malformed');
check('data null sans source none → malformed', revisionsView({ source: 'fred', data: null }).state, 'malformed');
check('rien du tout → malformed', revisionsView(null).state, 'malformed');

// =============================================================================
section('Formats');

check('null → tiret', [formatValue(null, 'percent'), formatRevision(null, 'percent'), formatAbsRevision(null, 'percent')], ['—', '—', '—']);
check('milliers séparés', sp(formatValue(-20500, 'thousands_persons')), '-20 500 milliers');
check('période hors format : telle quelle', [periodText('2026'), periodText(null)], ['2026', '—']);

// =============================================================================
section('Page Macro : une section, une requête');

const ids = MACRO_SECTIONS.map((x) => x.id);
check('la section suit GDPNow', ids.indexOf('revisions') - ids.indexOf('pib-temps-reel'), 1);
check('aucun groupe étendu demandé', MACRO_SECTIONS.find((x) => x.id === 'revisions').group, null);
const page = read('src/pages/MacroPage.jsx');
check('montée sous LazySection', page.includes('<LazySection id="revisions">'), true);
const hook = read('src/hooks/useMacroRevisions.js');
check('le hook relaie `enabled` et la série', [hook.includes('enabled: enabled && Boolean(seriesKey)'), hook.includes("['macro', 'us', 'revisions', seriesKey]")], [true, true]);
const api = read('src/lib/api.js');
check('fetcher : la route des révisions', api.includes('`/api/v1/macro/us/revisions/${encodeURIComponent(seriesKey)}`'), true);
const comp = read('src/components/macro/RevisionsSection.jsx');
check('la note est rendue AVANT les statistiques et le tableau', comp.indexOf('{view.note}') < comp.indexOf('function StatsCard') && comp.indexOf('{view.note}') > 0, true);
check('le sélecteur reste visible dans tous les états (toolbar du cadre)', comp.includes('toolbar={<SeriesPicker'), true);
const shell = read('src/components/macro/SectionShell.jsx');
check('le cadre rend la toolbar avant le corps', shell.indexOf('{toolbar &&') < shell.indexOf('{body}'), true);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/macro/revisionsLabels.js').replace(/export const FORBIDDEN_REV_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'revisionsLabels.js': labelsSrc,
  'macroRevisions.js': read('src/utils/macroRevisions.js'),
  'RevisionsSection.jsx': comp,
  'useMacroRevisions.js': hook,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('prévision').test('une prévision ici'), true);
check('témoin négatif (frontière de mot)', wordRe('fausse').test('fausserait'), false);
check('la liste contient des mots accentués', FORBIDDEN_REV_WORDS.some((x) => /[éèêà]/.test(x)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_REV_WORDS.filter((x) => wordRe(x).test(code)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|greenMid|redMid|pnlTextHex|heatmapColors|TrendingUp|TrendingDown|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
// EXCEPTION MESURÉE, et elle est du back : sa note dit « ni une prévision de
// révision », dans sa propre NÉGATION. On l'épingle à cet endroit, une fois
// par série, plutôt que de retirer le mot de la liste.
const servedTexts = Object.values(FX.latest).map((b) => JSON.stringify(b.data).replace('ni une prévision de révision', ''));
check('textes servis : aucun mot de jugement hors la négation de la note', servedTexts.map((t) => FORBIDDEN_REV_WORDS.filter((x) => wordRe(x).test(t))), Object.keys(FX.latest).map(() => []));
check('… la négation est bien là, une fois par série', Object.values(FX.latest).map((b) => (JSON.stringify(b.data).match(/ni une prévision de révision/g) || []).length), [1, 1, 1, 1, 1, 1]);
const logic = stripComments(FILES['macroRevisions.js']);
check('la logique ne recalcule aucune révision', /(latest|first)\s*-\s*[\w(]/.test(logic), false);
check('… témoin : la garde voit une soustraction de champs', /(latest|first)\s*-\s*[\w(]/.test('o.latest - o.first'), true);
check('aucun tri du contenu', /\.sort\(/.test(logic) || /\.sort\(/.test(stripComments(comp)), false);
check('aucune borne imposée', /Math\.min|Math\.max|clamp/.test(logic), false);
check('les barres ont UNE teinte (aucune couleur par signe)', [(comp.match(/<Bar\b/g) || []).length, /<Cell\b/.test(comp)], [1, false]);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:macro-revisions déclaré dans package.json', pkg.scripts['check:macro-revisions'], 'node scripts/check-macro-revisions.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
