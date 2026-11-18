/**
 * Vérification de la section « Titres détenus par la Fed (SOMA) » de la page
 * Macro (`/macro/soma/holdings`, back `#386`).
 *
 * Entrée : `scripts/fixtures/macro_fed_holdings_2026_11_18.json`, sorti de la
 * VRAIE route du back avec le VRAI client NY Fed (réseau réel le 2026-11-18),
 * produit par `gen_macro_fed_holdings_2026_11_18.py`. Le corps `latest` est
 * recoupé avec le corps de PRODUCTION lu au MCP (`macro_fed_holdings`) le même
 * matin : date du 10/11/2026, 8 jours, 652 dates, total
 * 6 364 922 126 861,2 $, identité à 0 $, profil 22,81 / 10,98 / 20,06 / 10,80 /
 * 35,36 % — épinglés ci-dessous tels que la production les a servis.
 *
 * Les variantes (identité cassée, poste vide, date d'avant absente, détail
 * muet, détail qui ne se rapproche pas, NY Fed muette, client absent) sortent
 * de la même route sur le résumé et le détail réellement lus, une modification
 * nommée chacune. Les cas qu'aucune route ne produit (raison inconnue, forme
 * illisible) sont DÉRIVÉS d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-macro-fed-holdings.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  ageText,
  fedHoldingsView,
  formatBnUsd,
  formatBnUsdChange,
  formatExactUsd,
  formatShare,
} from '../src/utils/macroFedHoldings.js';
import {
  FORBIDDEN_SOMA_WORDS,
  SOMA_IDENTITY_LABEL,
  SOMA_LINE_UNAVAILABLE,
  SOMA_PROFILE_UNAVAILABLE,
  SOMA_UNAVAILABLE,
} from '../src/components/macro/fedHoldingsLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_fed_holdings_2026_11_18.json'), 'utf-8'));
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
section('La fixture est la production (corps lu au MCP le 2026-11-18)');

const L = FX.latest;
const LD = L.data;
check('source NY Fed', L.source, 'nyfed');
check('date du 10/11, 8 jours, dates voisines', [LD.as_of, LD.data_age_days, LD.previous_date, LD.year_ago_date], ['2026-11-10', 8, '2026-11-04', '2025-11-05']);
check('fenêtre depuis le 2014-05-21, 652 dates, choisie après la mesure', [LD.window.from, LD.window.to, LD.window.weeks, LD.window.chosen_after_measurement], ['2014-05-21', '2026-11-10', 652, true]);
check('total = production', [LD.total.value_usd, LD.total.change_1w_usd, LD.total.change_1y_usd], [6364922126861.2, 7305000000, 212374691501.2]);
// [clé, montant, semaine, an] servis par la production, recopiés du MCP.
const PROD = [
  ['bills', 580659926700, 7305000000, 385167000000],
  ['notesbonds', 3597864734500, 0, 37134589500],
  ['frn', 22873047100, 0, 8574682100],
  ['tips', 277655585900, 0, -32060567500],
  ['agencies', 2347000000, 0, 0],
  ['mbs', 1876203782906.7, 0, -185889274508],
  ['cmbs', 7318049754.5, 0, -551738090.8],
];
check(
  'les sept postes = production, dans l’ordre servi',
  LD.components.map((c) => [c.key, c.value_usd, c.change_1w_usd, c.change_1y_usd]),
  PROD
);
check('identité de production : tient, 0 $', [LD.identity.status, LD.identity.gap_usd, LD.identity.components_sum_usd], ['holds', 0, 6364922126861.2]);
check('compensation TIPS = production, hors du total', [LD.tips_inflation_compensation.value_usd, LD.tips_inflation_compensation.in_total], [107553674104, false]);
check('historique : 104 dates, 20/11/2024 → 10/11/2026', [LD.history_total.length, LD.history_total[0], LD.history_total.at(-1)], [104, ['2024-11-20', 6469931304599.8], ['2026-11-10', 6364922126861.2]]);
check(
  'profil = production (434 lignes, cinq parts)',
  [LD.maturity_profile.status, LD.maturity_profile.rows, LD.maturity_profile.total_par_usd, LD.maturity_profile.buckets.map((b) => b.share_pct)],
  ['ok', 434, 4479053294200, [22.81, 10.98, 20.06, 10.8, 35.36]]
);

// =============================================================================
section('Le total d’abord, et son identité');

const v = fedHoldingsView(L);
check('ready', v.state, 'ready');
check('date, âge, dates des variations', [v.asOfText, v.ageText, v.previousDateText, v.yearAgoDateText], ['10/11/2026', 'données vieilles de 8 jours', '04/11/2026', '05/11/2025']);
check('total en milliards de dollars', sp(v.total.valueText), '6 364,92 Md$');
check('… le montant exact au dollar reste au survol', sp(v.total.exactText), '6 364 922 126 861,20 $');
check('variations signées, même échelle', [sp(v.total.change1wText), sp(v.total.change1yText)], ['+7,31 Md$', '+212,37 Md$']);
const I = v.identity;
check('identité tenue, phrase de la table', [I.status, I.label, I.decomposes], ['holds', SOMA_IDENTITY_LABEL.holds, true]);
check('somme et écart servis (l’écart au dollar)', [sp(I.sumText), sp(I.gapText), I.toleranceText], ['6 364,92 Md$', '0,00 $', '0,001 %']);
check('historique : 104 points en Md$, ordre servi', [v.history.length, v.historyFirstText, v.historyLastText, v.history.at(-1).total], [104, '20/11/2024', '10/11/2026', 6364.9221268612]);

// =============================================================================
section('Les sept postes, dans l’ordre servi');

check('sept postes, ordre servi (aucun tri)', v.components.map((c) => c.key), PROD.map((p) => p[0]));
check('libellés servis, jamais une clé machine', v.components.map((c) => c.label), LD.components.map((c) => c.label));
const mbs = v.components.find((c) => c.key === 'mbs');
check('MBS : montant, semaine nulle mesurée, an signé', [sp(mbs.valueText), sp(mbs.change1wText), sp(mbs.change1yText)], ['1 876,20 Md$', '0,00 Md$', '-185,89 Md$']);
check('un zéro servi reste un zéro, jamais un tiret', [sp(formatBnUsdChange(0)), mbs.change1wMissing], ['0,00 Md$', false]);
const agencies = v.components.find((c) => c.key === 'agencies');
check('petit poste lisible à la même échelle', sp(agencies.valueText), '2,35 Md$');

check('compensation TIPS : à part, hors du total, note servie', [sp(v.tips.valueText), v.tips.outsideTotal, v.tips.note], ['107,55 Md$', true, LD.tips_inflation_compensation.note]);
const tipsOnly = clone(L);
tipsOnly.data.tips_inflation_compensation.in_total = null;
check('… `in_total` non servi à false : pas de phrase « hors du total »', fedHoldingsView(tipsOnly).tips.outsideTotal, false);

// =============================================================================
section('Le profil d’échéances du Trésor');

const P = v.profile;
check('servi, scope servi', [P.ok, P.scope], [true, LD.maturity_profile.scope]);
check('cinq tranches, ordre et parts servis', P.buckets.map((b) => [b.label, b.shareText]), [
  ['≤ 1 an', '22,81 %'],
  ['1 à 2 ans', '10,98 %'],
  ['2 à 5 ans', '20,06 %'],
  ['5 à 10 ans', '10,80 %'],
  ['> 10 ans', '35,36 %'],
]);
check('nominal du Trésor et nombre de lignes', [sp(P.totalParText), P.rows], ['4 479,05 Md$', 434]);
check('rapprochement par poste, libellé servi, écart 0', P.reconciliation.map((r) => [r.field, r.relDiffText]), [
  ['Trésor, bills', '0,0000 %'],
  ['Trésor, notes et obligations', '0,0000 %'],
  ['Trésor, taux variable (FRN)', '0,0000 %'],
  ['Trésor, TIPS (nominal)', '0,0000 %'],
]);
check('la barre se dessine (montants servis positifs)', P.barDrawable, true);
const neg = clone(L);
neg.data.maturity_profile.buckets[2].par_usd = -1;
check('… un montant négatif : pas de barre (flexGrow l’ignorerait)', fedHoldingsView(neg).profile.barDrawable, false);

// =============================================================================
section('Une absence n’emporte pas le reste');

const br = fedHoldingsView(FX.identity_broken);
check('identité cassée : nommée, écart servi signé', [br.identity.status, sp(br.identity.gapText), br.identity.decomposes], ['broken', '-1 000 000 000,00 $', false]);
check('… phrase distincte de « tient »', br.identity.label !== SOMA_IDENTITY_LABEL.holds, true);
check('… et le profil tombe avec sa raison (le résumé ne se rapproche plus)', [br.profile.ok, br.profile.unavailableLabel], [false, SOMA_PROFILE_UNAVAILABLE.detail_does_not_reconcile]);
check('… l’écart du rapprochement est montré', br.profile.reconciliation.find((r) => r.field === 'Trésor, bills').relDiffText !== '0,0000 %', true);

const cm = fedHoldingsView(FX.component_missing);
const cmMbs = cm.components.find((c) => c.key === 'mbs');
check('poste vide : sa phrase, jamais 0', [cmMbs.value, cmMbs.valueText, cmMbs.unavailableLabel], [null, '—', SOMA_LINE_UNAVAILABLE.non_numeric_value]);
check('… identité non vérifiable, le poste dit par son libellé servi', [cm.identity.status, cm.identity.decomposes, cm.identity.missing], ['not_checkable', false, ['MBS d\'agence']]);
check('… les six autres restent', cm.components.filter((c) => c.value !== null).length, 6);
check('… compte des postes sans valeur', cm.unavailableCount, 1);

const np = fedHoldingsView(FX.no_previous_week);
check('date d’avant absente : variation « — », jamais 0', [np.total.change1wText, np.total.change1wMissing, np.previousDateText], ['—', true, null]);
check('… l’année et le montant restent', [sp(np.total.valueText), sp(np.total.change1yText)], ['6 364,92 Md$', '+212,37 Md$']);

const du = fedHoldingsView(FX.detail_unreachable);
check('détail muet : profil non servi, phrase', [du.profile.ok, du.profile.unavailableLabel], [false, SOMA_PROFILE_UNAVAILABLE.detail_unreachable]);
check('… le total et les postes restent', [sp(du.total.valueText), du.components.length], ['6 364,92 Md$', 7]);
const dr = fedHoldingsView(FX.detail_does_not_reconcile);
check('détail qui ne se rapproche pas : phrase, et pas de tranches', [dr.profile.unavailableReason, dr.profile.buckets], ['detail_does_not_reconcile', undefined]);

const nu = fedHoldingsView(FX.nyfed_unreachable);
check('NY Fed muette : unavailable nommé, aucun zéro', [FX.nyfed_unreachable.source, nu.state, nu.unavailableReasonLabel], ['none', 'unavailable', SOMA_UNAVAILABLE.nyfed_unreachable]);
const cl = fedHoldingsView(FX.client_missing);
check('client absent : phrase distincte', [cl.state, cl.unavailableReasonLabel], ['unavailable', SOMA_UNAVAILABLE.client_missing]);
check('les deux phrases d’absence diffèrent', SOMA_UNAVAILABLE.nyfed_unreachable !== SOMA_UNAVAILABLE.client_missing, true);
check('les cinq raisons du profil ont cinq phrases distinctes', new Set(Object.values(SOMA_PROFILE_UNAVAILABLE)).size, 5);

// =============================================================================
section('Valeurs inconnues et formes illisibles');

const unk = clone(FX.nyfed_unreachable);
unk.unavailable_reason = 'raison_future';
const uk = fedHoldingsView(unk);
check('raison de réponse inconnue : code gardé, aucune phrase', [uk.unavailableReason, uk.unavailableReasonLabel], ['raison_future', null]);
const unkP = clone(FX.detail_unreachable);
unkP.data.maturity_profile.unavailable_reason = 'raison_future';
check('raison de profil inconnue : code gardé, aucune phrase', [fedHoldingsView(unkP).profile.unavailableReason, fedHoldingsView(unkP).profile.unavailableLabel], ['raison_future', null]);
const unkId = clone(L);
unkId.data.identity.status = 'statut_futur';
unkId.data.identity.decomposes_total = 'oui';
const ui = fedHoldingsView(unkId).identity;
check('statut d’identité inconnu : pas de phrase, et pas de rangement sous le total', [ui.label, ui.decomposes], [null, false]);
const types = clone(FX.detail_unreachable);
types.data.maturity_profile.unavailable_reason = 'unknown_security_type';
types.data.maturity_profile.unknown_types = ['Strips'];
check('type de titre inconnu : la phrase et le type servi', [fedHoldingsView(types).profile.unavailableLabel, fedHoldingsView(types).profile.unknownTypes], [SOMA_PROFILE_UNAVAILABLE.unknown_security_type, ['Strips']]);
check('corps sans postes → malformed', fedHoldingsView({ source: 'nyfed', data: { total: {}, components: [] } }).state, 'malformed');
check('data null sans source none → malformed', fedHoldingsView({ source: 'nyfed', data: null }).state, 'malformed');
check('rien du tout → malformed', fedHoldingsView(null).state, 'malformed');

// =============================================================================
section('Formats');

check('null → tiret', [formatBnUsd(null), formatBnUsdChange(null), formatExactUsd(null), formatShare(null)], ['—', '—', '—', '—']);
check('âge', [ageText(1), ageText(0), ageText(null)], ['données vieilles de 1 jour', 'données du jour', null]);

// =============================================================================
section('Page Macro : une section, une requête');

const ids = MACRO_SECTIONS.map((x) => x.id);
check('la section suit « Liquidité Fed »', ids.indexOf('titres-fed') - ids.indexOf('liquidite'), 1);
check('aucun groupe étendu demandé', MACRO_SECTIONS.find((x) => x.id === 'titres-fed').group, null);
const page = read('src/pages/MacroPage.jsx');
check('montée sous LazySection', page.includes('<LazySection id="titres-fed">'), true);
const hook = read('src/hooks/useMacroFedHoldings.js');
check('le hook relaie `enabled`', (hook.match(/\benabled,/g) || []).length, 1);
const api = read('src/lib/api.js');
check('fetcher : la route du SOMA', api.includes("'/api/v1/macro/soma/holdings'"), true);
const comp = read('src/components/macro/FedHoldingsSection.jsx');
check('l’identité est rendue AVANT les postes', comp.indexOf('id.label') < comp.indexOf('function ComponentsCard'), true);
check('les postes ne se rangent sous le total que si l’identité tient', /paddingLeft: decomposed \?/.test(comp), true);
check('la compensation TIPS est rendue hors du tableau des postes', comp.indexOf('tips.label') > comp.indexOf('</table>'), true);
check('la barre des tranches : largeurs par flexGrow sur le montant servi', /flexGrow: b\.par/.test(comp), true);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/macro/fedHoldingsLabels.js').replace(/export const FORBIDDEN_SOMA_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'fedHoldingsLabels.js': labelsSrc,
  'macroFedHoldings.js': read('src/utils/macroFedHoldings.js'),
  'FedHoldingsSection.jsx': comp,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('défavorable').test('un contexte défavorable ici'), true);
check('témoin négatif (frontière de mot)', wordRe('record').test('recordé'), false);
check('la liste contient des mots accentués', FORBIDDEN_SOMA_WORDS.some((x) => /[éèêà]/.test(x)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_SOMA_WORDS.filter((x) => wordRe(x).test(code)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|greenMid|redMid|pnlTextHex|heatmapColors|TrendingUp|TrendingDown|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
const served = JSON.stringify(LD);
check('les textes servis ne portent aucun mot de jugement', FORBIDDEN_SOMA_WORDS.filter((x) => wordRe(x).test(served)), []);
const logic = stripComments(FILES['macroFedHoldings.js']);
check('la logique ne recalcule ni variation, ni écart, ni part', /(value_usd|components_sum_usd|par_usd|total_par_usd)\s*[-/]\s*[\w(]/.test(logic), false);
check('… témoin : la garde voit une opération sur un champ', /(value_usd|components_sum_usd|par_usd|total_par_usd)\s*[-/]\s*[\w(]/.test('b.par_usd / total'), true);
check('aucune somme des postes', /\.reduce\(/.test(logic), false);
check('aucun tri du contenu', /\.sort\(/.test(logic), false);
check('aucune borne imposée', /Math\.min|Math\.max|clamp/.test(logic), false);
check('une seule échelle : le milliard, une seule constante', (logic.match(/1e9/g) || []).length, 1);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:macro-fed-holdings déclaré dans package.json', pkg.scripts['check:macro-fed-holdings'], 'node scripts/check-macro-fed-holdings.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
