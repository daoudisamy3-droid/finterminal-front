/**
 * Vérification de la section « Détroits et canaux — passages de navires » de
 * la page Macro (`/macro/portwatch/chokepoints`, back `#378`, FMI PortWatch).
 *
 * Entrée : `scripts/fixtures/macro_chokepoints_2026_11_18.json`, sorti de la
 * VRAIE route du back avec le VRAI client PortWatch (réseau réel le
 * 2026-11-18), produit par `gen_macro_chokepoints_2026_11_18.py`. Le corps
 * `latest` est recoupé avec le corps de PRODUCTION lu au MCP
 * (`macro_chokepoints`) le même matin : dernière date 15/11/2026, 3 jours,
 * 28 détroits — les comptes épinglés ci-dessous sont ceux que la production a
 * servis.
 *
 * Les variantes (jour manquant, base nulle, PortWatch muet, réponse vide,
 * client absent) sortent de la même route, une modification nommée chacune.
 * Les cas qu'aucune route ne produit (raison inconnue, forme illisible) sont
 * DÉRIVÉS d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-macro-chokepoints.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  ageText,
  chokepointsView,
  compareView,
  formatChange,
  formatCount,
  formatTonnes,
} from '../src/utils/macroChokepoints.js';
import { CP_CHANGE_REASON, CP_UNAVAILABLE, FORBIDDEN_CP_WORDS } from '../src/components/macro/chokepointsLabels.js';
import { MACRO_SECTIONS } from '../src/components/macro/extendedLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'macro_chokepoints_2026_11_18.json'), 'utf-8'));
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
const byId = (body, id) => body.data.chokepoints.find((c) => c.id === id);
check('source PortWatch', L.source, 'imf_portwatch');
check('dernière date 15/11, 3 jours, fenêtre lue depuis le 14/10/2025', [LD.as_of, LD.data_age_days, LD.read_window_from], ['2026-11-15', 3, '2025-10-14']);
check('28 détroits, ordre par identifiant', [LD.count, LD.chokepoints.length, LD.chokepoints[0].id, LD.chokepoints[27].id], [28, 28, 'chokepoint1', 'chokepoint28']);
// [id, nom, total 7 j, il y a un an, variation, cargo, pétroliers, jours sans passage] — production lue au MCP.
const PROD = [
  ['chokepoint1', 'Suez Canal', 323, 315, 2.54, 218, 105, 0],
  ['chokepoint5', 'Malacca Strait', 1609, 1727, -6.83, 1062, 547, 0],
  ['chokepoint6', 'Strait of Hormuz', 16, 559, -97.14, 13, 3, 14],
  ['chokepoint14', 'Luzon Strait', 743, 399, 86.22, 500, 243, 0],
  ['chokepoint26', 'Bering Strait', 12, 12, 0, 9, 3, 227],
  ['chokepoint28', 'Kerch Strait', 3, 89, -96.63, 0, 3, 103],
];
check(
  'six détroits = production, au compte près',
  PROD.map(([id]) => {
    const c = byId(L, id);
    return [id, c.name, c.passages.total.last_7d, c.passages.total.same_7d_year_ago, c.passages.total.change_pct, c.passages.cargo.last_7d, c.passages.tanker.last_7d, c.zero_passage_days];
  }),
  PROD
);
check('Suez : tonnage estimé de production', byId(L, 'chokepoint1').capacity_estimated_t.last_7d, 13393267);
check('Ormuz : 52 semaines, dernière = total servi', [byId(L, 'chokepoint6').weekly_passages.length, byId(L, 'chokepoint6').weekly_passages.at(-1)], [52, ['2026-11-15', 16]]);
check(
  'la décomposition tient sur les 28 (total = cargo + pétroliers), mesurée au back',
  LD.chokepoints.every((c) => c.passages.total.last_7d === c.passages.cargo.last_7d + c.passages.tanker.last_7d),
  true
);

// =============================================================================
section('L’en-tête : date, fenêtre, note du tonnage, citation');

const v = chokepointsView(L);
check('ready', v.state, 'ready');
check('date et âge servis', [v.asOfText, v.ageText, v.readFromText], ['15/11/2026', 'données vieilles de 3 jours', '14/10/2025']);
check('fenêtre servie : 7 jours, 364 jours, 52 semaines', [v.sumDays, v.offsetDays, v.weeks], [7, 364, 52]);
check('compte servi = détroits reçus', [v.count, v.countMatches], [28, true]);
check('note du tonnage servie, telle quelle', v.tonnageNote, LD.tonnage_note);
check('… elle dit « ESTIMÉ »', v.tonnageNote.includes('ESTIMÉ'), true);
check('règle de décomposition servie', v.decomposition, LD.decomposition);
check('citation demandée par la source, telle quelle', v.citation, 'Sources: UN Global Platform; IMF PortWatch (portwatch.imf.org)');
check('conditions du FMI, lien https servi', v.termsUrl, 'https://www.imf.org/external/terms.htm');
check('rythme hebdomadaire dit', [v.cadence, typeof v.cadenceText], ['weekly', 'string']);
check('aucun détroit arrêté à une autre date en production', v.lagging, 0);

// =============================================================================
section('Les détroits, dans l’ordre servi');

check('28 lignes, ordre servi (aucun tri)', v.chokepoints.map((c) => c.id), LD.chokepoints.map((c) => c.id));
const hz = v.chokepoints.find((c) => c.id === 'chokepoint6');
check('Ormuz : comptes servis', [formatCount(hz.total.last), formatCount(hz.total.ago), formatChange(hz.total.change)], ['16', '559', '-97,14 %']);
check('Malacca : milliers séparés, sans conversion', sp(formatCount(v.chokepoints.find((c) => c.id === 'chokepoint5').total.last)), '1 609');
check('Suez : tonnage en tonnes, dit tel que servi', sp(formatTonnes(v.chokepoints[0].tonnage.last)), '13 393 267 t');
const kerch = v.chokepoints.find((c) => c.id === 'chokepoint28');
check('Kerch : un 0 cargo publié reste « 0 », jamais un tiret', [formatCount(kerch.cargo.last), formatChange(kerch.cargo.change)], ['0', '-100,00 %']);
const bering = v.chokepoints.find((c) => c.id === 'chokepoint26');
check('Béring : une variation nulle reste « 0,00 % », sans raison', [formatChange(bering.total.change), bering.total.changeReason], ['0,00 %', null]);
check('Béring : 227 jours sans passage, servis', bering.zeroDays, 227);
check('Luzon : variation positive signée', formatChange(v.chokepoints.find((c) => c.id === 'chokepoint14').total.change), '+86,22 %');
check('historique hebdomadaire : 52 points, aucun trou en production', [hz.weekly.length, hz.weeklyMissing], [52, 0]);

// =============================================================================
section('Une absence n’emporte pas le reste');

const md = chokepointsView(FX.missing_day);
const mdHz = md.chokepoints.find((c) => c.id === 'chokepoint6');
check('jour manquant : la somme d’Ormuz est « — », jamais 0', [mdHz.total.last, formatCount(mdHz.total.last)], [null, '—']);
check('… la variation dit pourquoi', [mdHz.total.changeReason, mdHz.total.changeReasonLabel], ['last_missing', CP_CHANGE_REASON.last_missing]);
check('… le compte d’il y a un an reste', formatCount(mdHz.total.ago), '559');
check('… la dernière semaine est coupée et comptée', [mdHz.weekly.at(-1).passages, mdHz.weeklyMissing], [null, 1]);
check('… les 27 autres détroits restent entiers', md.chokepoints.filter((c) => c.total.last !== null).length, 27);
check('… Suez inchangé', formatCount(md.chokepoints[0].total.last), '323');

const zb = chokepointsView(FX.zero_base).chokepoints.find((c) => c.id === 'chokepoint26');
check('base nulle il y a un an : 0 affiché, variation absente nommée', [formatCount(zb.total.ago), formatChange(zb.total.change), zb.total.changeReason], ['0', '—', 'zero_base']);
check('… jamais un infini ni un 0 %', zb.total.change, null);

const ya = compareView({ last_7d: 10, same_7d_year_ago: null, change_pct: null });
check('jour manquant il y a un an : sa raison à lui', ya.changeReason, 'year_ago_missing');
check('trois raisons, trois phrases distinctes', new Set(Object.values(CP_CHANGE_REASON)).size, 3);

for (const key of ['portwatch_unreachable', 'empty_response', 'client_missing']) {
  const u = chokepointsView(FX[key]);
  check(`${key} : unavailable nommé, aucun zéro`, [FX[key].source, u.state, u.unavailableReasonLabel], ['none', 'unavailable', CP_UNAVAILABLE[FX[key].unavailable_reason]]);
}
check('les phrases d’absence diffèrent toutes', new Set(Object.values(CP_UNAVAILABLE)).size, Object.keys(CP_UNAVAILABLE).length);
check('une lecture vide n’est pas un trafic nul (la phrase le dit)', CP_UNAVAILABLE.portwatch_empty_response.includes('pas un trafic nul'), true);

// =============================================================================
section('Valeurs inconnues et formes illisibles');

const unk = clone(FX.client_missing);
unk.unavailable_reason = 'raison_future';
const uk = chokepointsView(unk);
check('raison inconnue : code gardé, aucune phrase', [uk.unavailableReason, uk.unavailableReasonLabel], ['raison_future', null]);
const lag = clone(L);
lag.data.chokepoints[3].last_date = '2026-11-12';
const lv = chokepointsView(lag);
check('détroit arrêté à une autre date : dit', [lv.chokepoints[3].lastDateDiffers, lv.chokepoints[3].lastDateText, lv.lagging], [true, '12/11/2026', 1]);
const cnt = clone(L);
cnt.data.count = 29;
check('compte servi ≠ détroits reçus : dit', chokepointsView(cnt).countMatches, false);
const freq = clone(L);
freq.data.update_frequency = 'daily';
check('rythme inconnu : aucune phrase inventée', chokepointsView(freq).cadenceText, null);
const badUrl = clone(L);
badUrl.data.terms_url = 'javascript:alert(1)';
check('lien des conditions non https : non rendu', chokepointsView(badUrl).termsUrl, null);
check('corps sans détroits → malformed', chokepointsView({ source: 'imf_portwatch', data: { chokepoints: [] } }).state, 'malformed');
check('data null sans source none → malformed', chokepointsView({ source: 'imf_portwatch', data: null }).state, 'malformed');
check('rien du tout → malformed', chokepointsView(null).state, 'malformed');

// =============================================================================
section('Formats');

check('null → tiret', [formatCount(null), formatTonnes(null), formatChange(null)], ['—', '—', '—']);
check('âge', [ageText(1), ageText(0), ageText(null)], ['données vieilles de 1 jour', 'données du jour', null]);

// =============================================================================
section('Page Macro : une section, une requête');

const ids = MACRO_SECTIONS.map((x) => x.id);
check('la section suit le gaz', ids.indexOf('detroits') - ids.indexOf('gaz'), 1);
check('aucun groupe étendu demandé', MACRO_SECTIONS.find((x) => x.id === 'detroits').group, null);
const page = read('src/pages/MacroPage.jsx');
check('montée sous LazySection', page.includes('<LazySection id="detroits">'), true);
const hook = read('src/hooks/useMacroChokepoints.js');
check('le hook relaie `enabled`', (hook.match(/\benabled,/g) || []).length, 1);
const api = read('src/lib/api.js');
check('fetcher : la route des détroits', api.includes("'/api/v1/macro/portwatch/chokepoints'"), true);
const comp = read('src/components/macro/ChokepointsSection.jsx');
check('la note du tonnage est rendue AVANT le tableau', comp.indexOf('view.tonnageNote}') < comp.indexOf('function TableCard'), true);
check('la citation est rendue', comp.includes('{view.citation}'), true);
check('le lien sortant est un vrai lien sûr', [comp.match(/target="_blank"/g)?.length, comp.match(/rel="noopener noreferrer"/g)?.length], [1, 1]);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const labelsSrc = read('src/components/macro/chokepointsLabels.js').replace(/export const FORBIDDEN_CP_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'chokepointsLabels.js': labelsSrc,
  'macroChokepoints.js': read('src/utils/macroChokepoints.js'),
  'ChokepointsSection.jsx': comp,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
// Contrôle du contrôle : une regex accentuée qui ne trouve rien en silence
// passerait pour un succès.
check('témoin positif accentué', wordRe('fermé').test('un détroit fermé ici'), true);
check('témoin négatif (frontière de mot)', wordRe('crise').test('chrysocrisement'), false);
check('la liste contient des mots accentués', FORBIDDEN_CP_WORDS.some((x) => /[éèêà]/.test(x)), true);
for (const [name, src] of Object.entries(FILES)) {
  const code = stripComments(src);
  check(`${name} : aucun mot de jugement`, FORBIDDEN_CP_WORDS.filter((x) => wordRe(x).test(code)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative)|greenStrong|redStrong|greenMid|redMid|pnlTextHex|heatmapColors|TrendingUp|TrendingDown|TrendBadge/.test(code), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(code), false);
}
const served = JSON.stringify(LD);
check('les textes servis ne portent aucun mot de jugement', FORBIDDEN_CP_WORDS.filter((x) => wordRe(x).test(served)), []);
const logic = stripComments(FILES['macroChokepoints.js']);
check('la logique ne recalcule aucune variation', /(last_7d|same_7d_year_ago|last|ago)\s*[-/]\s*[\w(]/.test(logic), false);
check('… témoin : la garde voit une soustraction de champs', /(last_7d|same_7d_year_ago|last|ago)\s*[-/]\s*[\w(]/.test('(b.last_7d - b.same_7d_year_ago)'), true);
check('aucune somme des tonnages', /tonnage[\w.]*\s*\+/.test(logic), false);
check('aucun tri du contenu', /\.sort\(/.test(logic) || /\.sort\(/.test(stripComments(comp)), false);
check('aucune borne imposée', /Math\.min|Math\.max|clamp/.test(logic), false);
check('aucune conversion d’unité', /\/\s*1000|\*\s*1000|1e3|1e6/.test(logic), false);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:macro-chokepoints déclaré dans package.json', pkg.scripts['check:macro-chokepoints'], 'node scripts/check-macro-chokepoints.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
