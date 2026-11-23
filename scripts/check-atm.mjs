/**
 * Vérification du bloc « Programme de vente d'actions au fil du marché » de
 * l'onglet Qualité (R13-3), sur le bloc `atm_program` de `/quality` (back #504,
 * arbitrage back #502 option C : deux lignes, jamais additionnées).
 *
 * Entrées :
 *  - `scripts/fixtures/quality_atm_2026_11_23.json`, sorti de la VRAIE route
 *    `/quality?years=1` du back, application montée dans le processus, vrais
 *    `EDGARService` (contact SEC du poste, plein texte `efts.sec.gov`) et
 *    `YFinanceService` — `gen_quality_atm_2026_11_23.py`.
 *  - `scripts/fixtures/quality_atm_prod_2026_11_23.json`, ce que la PRODUCTION
 *    sert pour CRWD (bloc entier) et MSTR (comptes, bornes de la liste), lu au
 *    MCP le même jour.
 *
 * Aucun payload écrit à la main : les cas absents (serveur d'avant #504,
 * recherche incomplète, raison ou sens inconnus) sont DÉRIVÉS d'un corps réel
 * par une seule modification nommée.
 *
 *     node scripts/check-atm.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { qualityView } from '../src/utils/quality.js';
import { atmView } from '../src/utils/atmProgram.js';
import {
  ATM_MEANINGS,
  ATM_REASONS,
  COUNT_REASONS,
  COMPLETENESS_UNKNOWN_NOTE,
  FORBIDDEN_ATM_WORDS,
  INCOMPLETE_NOTE,
  LINE_LABELS,
} from '../src/components/quality/atmLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'quality_atm_2026_11_23.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'quality_atm_prod_2026_11_23.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => atmView(qualityView(body));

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
section('Les fixtures sont celles qu’on croit');

check('sept cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 7);
check('la provenance nomme la vraie route et le plein texte', ['vraie route', 'contact SEC du poste', 'efts.sec.gov'].every((s) => FX._provenance.includes(s)), true);
check('le bloc est sur l’enveloppe, pas dans `data`', ['atm_program' in FX.MSTR, 'atm_program' in FX.MSTR.data], [true, false]);
check('CRWD : bloc de la vraie route = bloc de PRODUCTION, champ pour champ', FX.CRWD.atm_program, PROD.CRWD.atm_program);
const mstrFx = FX.MSTR.atm_program;
check('MSTR : comptes de la vraie route = comptes de production',
  [mstrFx.search_complete, mstrFx.prospectus_supplements.count, mstrFx.registrations.count],
  [PROD.MSTR.search_complete, PROD.MSTR.prospectus_supplements_count, PROD.MSTR.registrations_count]);
check('MSTR : premier et dernier supplément = production',
  [mstrFx.prospectus_supplements.filings[0], mstrFx.prospectus_supplements.filings.at(-1)],
  [PROD.MSTR.first_supplement, PROD.MSTR.last_supplement]);
check('MSTR : enregistrement = production', mstrFx.registrations.filings, [PROD.MSTR.registration]);

// =============================================================================
section('qualityView recopie l’enveloppe');

const q = qualityView(FX.MSTR);
check('bloc servi', [q.atmServed, q.atm.source, q.atmUnavailableReason], [true, 'sec_full_text_search', null]);
const qa = qualityView(FX['AIXA.DE']);
check('refus : bloc null ET clé servie', [qa.atmServed, qa.atm, qa.atmUnavailableReason], [true, null, 'out_of_coverage']);
check('les scores restent servis sur un refus', Array.isArray(qa.years) && qa.years.length > 0, true);
check('l’auditeur et les étagères restent lus à côté', [qa.auditorServed, qa.shelfServed], [true, true]);

// =============================================================================
section('MSTR — deux lignes, dans l’ordre de l’arbitrage, jamais additionnées');

const mstr = view(FX.MSTR);
check('contenu, deux lignes dans l’ordre', [mstr.state, mstr.lines.map((l) => l.id)], ['content', ['prospectus_supplements', 'registrations']]);
check('libellés des deux lignes', mstr.lines.map((l) => l.label), [LINE_LABELS.prospectus_supplements, LINE_LABELS.registrations]);
check('31 suppléments, 1 enregistrement, comptes SERVIS', mstr.lines.map((l) => l.count), [31, 1]);
check('31 dépôts listés, tous 424B5', [mstr.lines[0].filings.length, [...new Set(mstr.lines[0].filings.map((f) => f.form))]], [31, ['424B5']]);
check('ordre servi (plus récent d’abord), jamais retrié', mstr.lines[0].filings.map((f) => f.accession), mstrFx.prospectus_supplements.filings.map((f) => f.accession_number));
check('chaque dépôt garde son lien servi', mstr.lines[0].filings.every((f, i) => f.url === mstrFx.prospectus_supplements.filings[i].url), true);
check('clés distinctes', new Set(mstr.lines[0].filings.map((f) => f.key)).size, 31);
check('aucun total des deux lignes dans la vue', 'total' in mstr || 'sum' in mstr, false);
check('recherche complète : aucune note', mstr.completenessNote, null);
check('sens servi traduit', mstr.meaningText, ATM_MEANINGS.mention_of_an_at_the_market_program_not_an_issuance);
check('fenêtre servie', [mstr.windowStart, mstr.asOf], ['2023-11-23', '2026-11-23']);
check('expressions cherchées servies', mstr.phrases, ['"at-the-market"', '"at the market offering"']);

// =============================================================================
section('RIOT, ARDX, CRWD, EOG — un zéro mesuré n’est pas une absence');

const riot = view(FX.RIOT);
check('RIOT : 2 suppléments, 1 enregistrement', riot.lines.map((l) => l.count), [2, 1]);
const ardx = view(FX.ARDX);
check('ARDX : 0 supplément (mesuré), 1 enregistrement', [ardx.lines[0].count, ardx.lines[0].empty, ardx.lines[1].count], [0, true, 1]);
const crwd = view(FX.CRWD);
check('CRWD : S-3ASR du 2026-09-11 seul', [crwd.lines[0].empty, crwd.lines[1].filings.map((f) => [f.form, f.filingDate])], [true, [['S-3ASR', '2026-09-11']]]);
const eog = view(FX.EOG);
check('EOG : deux zéros mesurés, deux lignes vides dites', [eog.lines.map((l) => l.count), eog.lines.map((l) => l.empty)], [[0, 0], [true, true]]);

// =============================================================================
section('Recherche incomplète : jamais 0, les dépôts lus restent');

const incomplet = clone(FX.MSTR);
incomplet.atm_program.search_complete = false;
for (const k of ['prospectus_supplements', 'registrations']) {
  incomplet.atm_program[k].count = null;
  incomplet.atm_program[k].count_unavailable_reason = 'full_text_search_incomplete';
}
const inc = view(incomplet);
check('compte null : null, pas 0', inc.lines.map((l) => l.count), [null, null]);
check('sa raison traduite', inc.lines.map((l) => l.countReasonText), [COUNT_REASONS.full_text_search_incomplete, COUNT_REASONS.full_text_search_incomplete]);
check('les dépôts lus restent listés', inc.lines[0].filings.length, 31);
check('aucune ligne dite vide', inc.lines.map((l) => l.empty), [false, false]);
check('note d’incomplétude', inc.completenessNote, INCOMPLETE_NOTE);

const videIncomplet = clone(FX.EOG);
videIncomplet.atm_program.prospectus_supplements.count = null;
videIncomplet.atm_program.prospectus_supplements.count_unavailable_reason = 'full_text_search_incomplete';
check('liste vide SANS compte : jamais « aucun dépôt »', view(videIncomplet).lines[0].empty, false);

const raisonInconnue = clone(FX.EOG);
raisonInconnue.atm_program.registrations.count = null;
raisonInconnue.atm_program.registrations.count_unavailable_reason = 'raison_future';
const ri0 = view(raisonInconnue).lines[1];
check('raison de compte inconnue : son code, aucune phrase', [ri0.countReasonCode, ri0.countReasonText], ['raison_future', null]);

const nonBool = clone(FX.EOG);
nonBool.atm_program.search_complete = 'true';
check('search_complete non booléen : complétude inconnue', view(nonBool).completenessNote, COMPLETENESS_UNKNOWN_NOTE);

const compteTexte = clone(FX.EOG);
compteTexte.atm_program.prospectus_supplements.count = '0';
check('compte non numérique : null, jamais 0', view(compteTexte).lines[0].count, null);

// =============================================================================
section('Refus : une phrase par raison, refus avant erreur');

const aixa = view(FX['AIXA.DE']);
check('hors couverture', [aixa.state, aixa.reasonCode, aixa.reasonText, aixa.retryable], ['refused', 'out_of_coverage', ATM_REASONS.out_of_coverage, false]);
check('symbole inconnu : la route entière sort en 404, pas le bloc', FX.ZZZZQ._http_status, 404);
const muette = clone(FX['AIXA.DE']);
muette.atm_program_unavailable_reason = 'source_unavailable';
const mu = view(muette);
check('SEC muette : seule raison à relancer', [mu.reasonText, mu.retryable], [ATM_REASONS.source_unavailable, true]);
const inconnue = clone(FX['AIXA.DE']);
inconnue.atm_program_unavailable_reason = 'raison_future';
const ri = view(inconnue);
check('raison inconnue : son code, aucune phrase', [ri.reasonCode, ri.reasonText, ri.retryable], ['raison_future', null, false]);
check('quatre raisons, quatre phrases distinctes', new Set(Object.values(ATM_REASONS)).size, 4);
check('les quatre raisons du back sont traduites', Object.keys(ATM_REASONS).sort(), [
  'empty_submissions', 'not_in_sec_ticker_table', 'out_of_coverage', 'source_unavailable',
]);

// =============================================================================
section('Cas dérivés d’un corps réel');

const avant = clone(FX.MSTR);
delete avant.atm_program;
delete avant.atm_program_unavailable_reason;
check('serveur d’avant #504 (clé absente) : rien', view(avant), { state: 'absent' });
const sensInconnu = clone(FX.MSTR);
sensInconnu.atm_program.meaning = 'sens_futur';
const si = view(sensInconnu);
check('sens inconnu : son code, aucune phrase', [si.meaningCode, si.meaningText], ['sens_futur', null]);
check('réponse nulle : rien', atmView(null), null);

// =============================================================================
section('Le code ne juge pas, n’additionne pas et ne compte pas d’actions');

const SRC = ['src/components/quality/AtmProgramBlock.jsx', 'src/utils/atmProgram.js', 'src/components/quality/atmLabels.js'];
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const code = SRC.map((f) => strip(read(f))).join('\n');
const codeSansListe = code.replace(/export const FORBIDDEN_ATM_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_ATM_WORDS) {
  check(`mot interdit absent : « ${w} »`, codeSansListe.includes(w), false);
}
check('aucune somme des deux comptes', /\.count\s*\+|reduce\(/.test(code), false);
check('aucun repli d’un compte sur 0', /count\s*(\?\?|\|\|)\s*0/.test(code), false);
check('aucun nombre d’actions lu', /shares|share_count|nombre d’actions placées/.test(code), false);
check('aucune couleur sémantique ni flèche de tendance', /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|AlertTriangle|#[0-9a-f]{3,6}\b/i.test(code), false);
check('aucun `Boolean(` sur le tri-état', /Boolean\(/.test(code), false);

// =============================================================================
section('Branchement dans l’onglet');

const tab = read('src/pages/ticker-tabs/QualityTab.jsx');
check('AtmProgramBlock importé et rendu dans les deux états', [/import AtmProgramBlock/.test(tab), (tab.match(/<AtmProgramBlock view=\{view\} \/>/g) || []).length], [true, 2]);
check('posé juste sous les étagères, dans les deux états', (tab.match(/<ShelfBlock view=\{view\} \/>\s*<AtmProgramBlock view=\{view\} \/>/g) || []).length, 2);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
