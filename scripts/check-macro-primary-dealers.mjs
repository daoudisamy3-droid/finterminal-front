/**
 * Vérification de la section « Primary dealers — positions nettes » de la page
 * Macro (`/macro/primary-dealers/positions`, back `#365`).
 *
 * Entrée : `scripts/fixtures/macro_primary_dealers_2026_11_17.json`, sorti de
 * la VRAIE route du back avec le VRAI client NY Fed (réseau réel le
 * 2026-11-17), produit par `gen_macro_primary_dealers_2026_11_17.py`. Le corps
 * `latest` est recoupé ligne par ligne avec le corps de PRODUCTION lu au MCP
 * (`macro_primary_dealers`) le même soir : semaine du 04/11/2026, 13 jours,
 * 123 semaines, total 467 271 M$, identité à 0 M$ — les 19 nets, variations et
 * centiles sont épinglés ci-dessous tels que la production les a servis.
 *
 * Les variantes (série muette, identité cassée, ligne sans valeur, semaine
 * d'avant absente, NY Fed muette, client absent) sortent de la même route sur
 * les séries réellement lues, une modification nommée chacune. Les cas qu'aucune
 * route ne produit (raison inconnue, forme illisible) sont DÉRIVÉS d'un corps
 * réel par une seule modification nommée.
 *
 *     node scripts/check-macro-primary-dealers.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  ageText,
  formatMusd,
  formatMusdChange,
  formatPercentile,
  primaryDealersView,
} from '../src/utils/macroPrimaryDealers.js';
import {
  FORBIDDEN_PD_WORDS,
  PD_GROUP_LABEL,
  PD_IDENTITY_LABEL,
  PD_LINE_UNAVAILABLE,
  PD_UNAVAILABLE,
} from '../src/components/macro/primaryDealersLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_primary_dealers_2026_11_17.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// Intl fr-FR sépare les milliers par une espace fine insécable : on compare
// sur une espace ordinaire pour que les attendus restent lisibles.
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);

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
section('La fixture est la production (corps lu au MCP le 2026-11-17)');

const L = FX.latest;
const LD = L.data;
check('source NY Fed', L.source, 'nyfed');
check('semaine du 04/11, 13 jours', [LD.as_of, LD.data_age_days], ['2026-11-04', 13]);
check('fenêtre SBN2024, 123 semaines', [LD.window.series_break, LD.window.from, LD.window.to, LD.window.weeks], ['SBN2024', '2024-07-03', '2026-11-04', 123]);
check('19 lignes, aucune indisponible', [LD.lines.length, LD.unavailable_keyids], [19, []]);
// [clé, net, variation, centile] servis par la production, recopiés du MCP.
const PROD = [
  ['treasury_total_incl_tips', 467271, 14512, 75.6],
  ['treasury_bills', 92044, -7813, 81.3],
  ['treasury_coupons_le2y', 74983, 14320, 59.3],
  ['treasury_coupons_2_3y', 16578, -15522, 40.7],
  ['treasury_coupons_3_6y', 58500, 13526, 13],
  ['treasury_coupons_6_7y', 30371, 3038, 53.7],
  ['treasury_coupons_7_11y', 37315, -432, 53.7],
  ['treasury_coupons_11_21y', 71419, 3685, 96.7],
  ['treasury_coupons_gt21y', 42026, 561, 45.5],
  ['treasury_frn', 2890, -1893, 8.9],
  ['tips_le2y', 28492, 2886, 100],
  ['tips_2_6y', 8439, 1111, 91.1],
  ['tips_6_11y', 3267, 1143, 52.8],
  ['tips_gt11y', 947, -98, 78.9],
  ['agency_ex_mbs_total', 14893, -2965, 47.2],
  ['agency_mbs_total', 115529, -612, 38.2],
  ['corporate_total', 18316, 6039, 92.7],
  ['municipal_total', 13338, -1410, 29.3],
  ['abs_total', 11739, -684, 87.8],
];
check(
  'les 19 lignes = production, dans l’ordre servi',
  LD.lines.map((l) => [l.key, l.net_musd, l.change_1w_musd, l.percentile_in_break]),
  PROD
);
check('identité de production : tient, 0 M$', [LD.treasury_total.identity.status, LD.treasury_total.identity.gap_musd], ['holds', 0]);
check('historique du total : 123 semaines, dernière = net servi', [LD.treasury_total.history.length, LD.treasury_total.history.at(-1)], [123, ['2026-11-04', 467271]]);

// =============================================================================
section('Le total d’abord, et son identité');

const v = primaryDealersView(L);
check('ready', v.state, 'ready');
check('date et âge servis', [v.asOfText, v.ageText], ['04/11/2026', 'données vieilles de 13 jours']);
check('libellé servi « y compris TIPS »', v.total.label, 'Trésor, total y compris TIPS');
check('le libellé d’origine de la NY Fed est rendu tel que servi', v.total.nyfedLabel, LD.treasury_total.nyfed_label);
check('… et il dit « excluding TIPS » : on ne le cache pas', v.total.nyfedLabel.includes('excluding TIPS'), true);
const T = v.total.line;
check('total en M$, sans conversion', sp(T.netText), '467 271 M$');
check('variation servie, signée', sp(T.changeText), '+14 512 M$');
check('centile servi et sa fenêtre', [T.percentileText, T.weeks, v.window.fromText, v.window.toText], ['75,6', 123, '03/07/2024', '04/11/2026']);
const I = v.total.identity;
check('identité tenue, phrase de la table', [I.status, I.label, I.decomposes], ['holds', PD_IDENTITY_LABEL.holds, true]);
check('somme, écart, tolérance servis', [sp(I.sumText), sp(I.gapText), sp(I.toleranceText)], ['467 271 M$', '0 M$', '2 M$']);
check('un écart nul reste « 0 M$ », jamais un tiret', sp(formatMusdChange(0)), '0 M$');
check('historique : 123 points, ordre servi', [v.total.history.length, v.total.historyFirstText, v.total.historyLastText], [123, '03/07/2024', '04/11/2026']);

// =============================================================================
section('Les lignes, dans l’ordre servi, groupées');

check('deux groupes dans l’ordre servi', v.groups.map((g) => [g.key, g.label, g.lines.length]), [
  ['treasury', PD_GROUP_LABEL.treasury, 14],
  ['other', PD_GROUP_LABEL.other, 5],
]);
const flat = v.groups.flatMap((g) => g.lines);
check('19 lignes, ordre servi (aucun tri)', flat.map((l) => l.key), PROD.map((p) => p[0]));
check('le total seul est marqué total', flat.filter((l) => l.isTotal).map((l) => l.key), ['treasury_total_incl_tips']);
check('variation négative signée', sp(flat.find((l) => l.key === 'treasury_coupons_2_3y').changeText), '-15 522 M$');
check('centile entier servi', flat.find((l) => l.key === 'treasury_coupons_3_6y').percentileText, '13,0');
check('centile 100 : marque au bout, jamais coupée', [flat.find((l) => l.key === 'tips_le2y').percentileLeft], [100]);
check('aucune ligne décalée d’une semaine en production', flat.filter((l) => l.asOfDiffers).length, 0);
check('libellés servis, jamais un identifiant NY Fed à l’écran', flat.every((l) => l.label && !l.label.startsWith('PDPOS')), true);

// =============================================================================
section('Une absence n’emporte pas le reste');

const td = primaryDealersView(FX.tips_series_down);
const tdLine = td.groups.flatMap((g) => g.lines).find((l) => l.key === 'tips_gt11y');
check('série TIPS muette : sa ligne seule tombe, phrase servie', [tdLine.ok, tdLine.unavailableLabel], [false, PD_LINE_UNAVAILABLE.series_unreachable]);
check('… les 18 autres restent', td.groups.flatMap((g) => g.lines).filter((l) => l.ok).length, 18);
check('… identité non vérifiable, nommée', [td.total.identity.status, td.total.identity.label, td.total.identity.decomposes], ['not_checkable', PD_IDENTITY_LABEL.not_checkable, false]);
check('… la série manquante dite par son libellé servi', td.total.identity.missing, ['TIPS > 11 ans']);
check('… le total reste affiché', sp(td.total.line.netText), '467 271 M$');
check('… compte des lignes non servies', [td.unavailableCount, td.unavailableLabels], [1, ['TIPS > 11 ans']]);

const br = primaryDealersView(FX.identity_broken);
check('identité cassée : nommée, écart servi signé', [br.total.identity.status, sp(br.total.identity.gapText), br.total.identity.decomposes], ['broken', '-100 M$', false]);
check('… phrase distincte de « tient »', br.total.identity.label !== PD_IDENTITY_LABEL.holds, true);
check('… bills servis tels que modifiés (92 144)', sp(br.groups[0].lines.find((l) => l.key === 'treasury_bills').netText), '92 144 M$');

const nn = primaryDealersView(FX.no_numeric);
const nnLine = nn.groups.flatMap((g) => g.lines).find((l) => l.key === 'abs_total');
check('ligne sans valeur numérique : sa phrase, jamais 0', [nnLine.ok, nnLine.unavailableLabel, nnLine.netText], [false, PD_LINE_UNAVAILABLE.no_numeric_value_in_break, undefined]);

const np = primaryDealersView(FX.no_previous_week).groups.flatMap((g) => g.lines).find((l) => l.key === 'agency_mbs_total');
check('semaine d’avant absente : variation « — », jamais 0', [np.changeText, np.changeMissing], ['—', true]);
check('… le net et le centile restent', [sp(np.netText), np.percentileText, np.weeks], ['115 529 M$', '38,5', 122]);

const nu = primaryDealersView(FX.nyfed_unreachable);
check('NY Fed muette : unavailable nommé, aucun zéro', [FX.nyfed_unreachable.source, nu.state, nu.unavailableReasonLabel], ['none', 'unavailable', PD_UNAVAILABLE.nyfed_unreachable]);
const cm = primaryDealersView(FX.client_missing);
check('client absent : phrase distincte', [cm.state, cm.unavailableReasonLabel], ['unavailable', PD_UNAVAILABLE.client_missing]);
check('les deux phrases d’absence diffèrent', PD_UNAVAILABLE.nyfed_unreachable !== PD_UNAVAILABLE.client_missing, true);

// =============================================================================
section('Valeurs inconnues et formes illisibles');

const unk = clone(FX.nyfed_unreachable);
unk.unavailable_reason = 'raison_future';
const uk = primaryDealersView(unk);
check('raison de réponse inconnue : code gardé, aucune phrase', [uk.unavailableReason, uk.unavailableReasonLabel], ['raison_future', null]);
const unkLine = clone(FX.no_numeric);
unkLine.data.lines[18].unavailable_reason = 'raison_future';
const ul = primaryDealersView(unkLine).groups[1].lines[4];
check('raison de ligne inconnue : code gardé, aucune phrase', [ul.unavailableReason, ul.unavailableLabel], ['raison_future', null]);
const unkId = clone(L);
unkId.data.treasury_total.identity.status = 'statut_futur';
unkId.data.treasury_total.identity.decomposes_total = 'oui';
const ui = primaryDealersView(unkId).total.identity;
check('statut d’identité inconnu : pas de phrase, et pas de rangement sous le total', [ui.label, ui.decomposes], [null, false]);
const out = clone(L);
out.data.lines[1].percentile_in_break = 140;
check('centile hors [0, 100] : chiffre rendu, sans marque', [primaryDealersView(out).groups[0].lines[1].percentileText, primaryDealersView(out).groups[0].lines[1].percentileLeft], ['140,0', null]);
const lag = clone(L);
lag.data.lines[5].as_of = '2026-10-28';
check('ligne arrêtée à une autre semaine : dit', [primaryDealersView(lag).groups[0].lines[5].asOfDiffers, primaryDealersView(lag).groups[0].lines[5].asOfText], [true, '28/10/2026']);
check('corps sans lignes → malformed', primaryDealersView({ source: 'nyfed', data: { lines: [] } }).state, 'malformed');
check('data null sans source none → malformed', primaryDealersView({ source: 'nyfed', data: null }).state, 'malformed');
check('rien du tout → malformed', primaryDealersView(null).state, 'malformed');

// =============================================================================
section('Formats');

check('null → tiret', [formatMusd(null), formatMusdChange(null), formatPercentile(null)], ['—', '—', '—']);
check('âge', [ageText(1), ageText(0), ageText(null)], ['données vieilles de 1 jour', 'données du jour', null]);

// =============================================================================
section('Page Macro : une section, une requête');

const ids = MACRO_SECTIONS.map((x) => x.id);
check('la section suit « Positionnement »', ids.indexOf('primary-dealers') - ids.indexOf('positionnement'), 1);
check('aucun groupe étendu demandé', MACRO_SECTIONS.find((x) => x.id === 'primary-dealers').group, null);
const page = read('src/pages/MacroPage.jsx');
check('montée sous LazySection', page.includes('<LazySection id="primary-dealers">'), true);
const hook = read('src/hooks/useMacroPrimaryDealers.js');
check('le hook relaie `enabled`', (hook.match(/\benabled,/g) || []).length, 1);
const api = read('src/lib/api.js');
check('fetcher : la route des primary dealers', api.includes("'/api/v1/macro/primary-dealers/positions'"), true);
const comp = read('src/components/macro/PrimaryDealersSection.jsx');
check('l’identité est rendue AVANT le tableau', comp.indexOf('id.label') < comp.indexOf('function LinesCard'), true);
check('les tranches ne se rangent sous le total que si l’identité tient', /const indent = decomposed && /.test(comp), true);
check('le centile est une marque de position (left), jamais une largeur', [/left: `calc\(\$\{left\}%/.test(comp), /width: `\$\{/.test(comp)], [true, false]);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/macro/primaryDealersLabels.js').replace(/export const FORBIDDEN_PD_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'primaryDealersLabels.js': labelsSrc,
  'macroPrimaryDealers.js': read('src/utils/macroPrimaryDealers.js'),
  'PrimaryDealersSection.jsx': comp,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('extrême').test('une valeur extrême ici'), true);
check('témoin négatif (frontière de mot)', wordRe('pari').test('comparaison'), false);
check('la liste contient des mots accentués', FORBIDDEN_PD_WORDS.some((x) => /[éèêà]/.test(x)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_PD_WORDS.filter((x) => wordRe(x).test(code)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|greenMid|redMid|pnlTextHex|heatmapColors|TrendingUp|TrendingDown|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
const served = JSON.stringify(LD);
check('les textes servis ne portent aucun mot de jugement', FORBIDDEN_PD_WORDS.filter((x) => wordRe(x).test(served)), []);
const logic = stripComments(FILES['macroPrimaryDealers.js']);
check('la logique ne recalcule ni variation ni écart', /(net_musd|components_sum_musd|net)\s*-\s*[\w(]/.test(logic), false);
check('… témoin : la garde voit une soustraction de champs', /(net_musd|components_sum_musd|net)\s*-\s*[\w(]/.test('line.net_musd - prev'), true);
check('aucun tri du contenu', /\.sort\(/.test(logic), false);
check('aucune borne imposée', /Math\.min|Math\.max|clamp/.test(logic), false);
check('aucune conversion d’unité', /\/\s*1000|\*\s*1000|1e3|1e6/.test(logic), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:macro-primary-dealers déclaré dans package.json', pkg.scripts['check:macro-primary-dealers'], 'node scripts/check-macro-primary-dealers.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
