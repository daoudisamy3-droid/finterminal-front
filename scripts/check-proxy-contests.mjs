/**
 * Vérification du bloc « Courses aux procurations » de l'onglet Gouvernance
 * (R42-3), sur le bloc `proxy_contests` que le back #528 sert à côté de `data`.
 *
 * Entrée : `scripts/fixtures/governance_contestations_2026_12_03.json`, sorti
 * de la VRAIE route du back, jeu écrit par le VRAI job sur la vraie SEC —
 * `gen_governance_contestations_2026_12_03.py`. Les cas absents du réel (jeu
 * périmé, motif inconnu, corps d'avant #528) sont DÉRIVÉS d'un corps réel par
 * une seule modification nommée.
 *
 *     node scripts/check-proxy-contests.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { proxyContestsView } from '../src/utils/proxyContests.js';
import { extractGovernance } from '../src/utils/tickerData.js';
import {
  FILER_UNNAMED,
  FORBIDDEN_CONTEST_WORDS,
  UNREAD_TEXT,
} from '../src/components/governance/proxyContestsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(read('scripts/fixtures/governance_contestations_2026_12_03.json'));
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

section('La fixture est celle qu’on croit');
check('la provenance nomme la vraie route et le vrai job',
  ['vraie route', 'vrai job', 'vraie SEC'].every((s) => FX._provenance.includes(s)), true);

section('Des dépôts : PSX');
const psx = proxyContestsView(FX.PSX);
const raw = FX.PSX.proxy_contests;
check('état « filings », total SERVI et non recompté', [psx.state, psx.total], ['filings', raw.total]);
check('liste coupée à 25, dite coupée', [psx.filings.length, psx.truncated, raw.total > 25], [25, true, true]);
check('ordre servi, jamais retrié', psx.filings.map((f) => f.key), raw.filings.map((f) => f.accession_no));
check('décompte par formulaire servi', psx.byForm.reduce((n, f) => n + f.count, 0), raw.total);
check('chaque ligne a date, formulaire et un déposant nommé',
  psx.filings.every((f) => f.filingDate && f.form && f.filers.length > 0 && f.filers.every((p) => p.name)), true);
check('déposant recopié tel quel', psx.filings[0].filers[0].name, raw.filings[0].filers[0].name);
check('`by_issuer` recopié', psx.filings.map((f) => f.byIssuer), raw.filings.map((f) => f.by_issuer));
check('fenêtre et jour de relecture servis', [psx.windowStart, psx.checkedOn], [raw.window_start, raw.checked_on]);

section('Zéro cité : EOG et JNJ');
for (const s of ['EOG', 'JNJ']) {
  const v = proxyContestsView(FX[s]);
  check(`${s} : zéro daté, aucune ligne`, [v.state, v.total, v.filings.length, Boolean(v.checkedOn), Boolean(v.windowStart)],
    ['zero', 0, 0, true, true]);
}

section('Non relu : jamais un zéro');
const tmdx = proxyContestsView(FX.TMDX);
check('TMDX hors du jeu', [tmdx.state, tmdx.reason, tmdx.reasonKnown, tmdx.total], ['unread', 'not_in_dataset', true, undefined]);
const muet = proxyContestsView(FX.EOG_base_injoignable);
check('base injoignable', [muet.state, muet.reason, muet.reasonKnown], ['unread', 'store_unreachable', true]);
check('deux motifs, deux phrases qui n’affirment rien',
  Object.values(UNREAD_TEXT).every((t) => t.startsWith('Non relu') && t.includes('Rien n’est affirmé')), true);
const inconnu = clone(FX.TMDX);
inconnu.proxy_contests_unavailable_reason = 'MOTIF_FUTUR';
check('motif inconnu : son code', [proxyContestsView(inconnu).reason, proxyContestsView(inconnu).reasonKnown], ['MOTIF_FUTUR', false]);
const sansTotal = clone(FX.EOG);
delete sansTotal.proxy_contests.total;
check('bloc sans total : non relu, pas zéro', proxyContestsView(sansTotal).state, 'unread');

section('Péremption, nom absent, corps d’avant #528');
const vieux = clone(FX.EOG);
Object.assign(vieux.proxy_contests, { stale: true, checked_age_days: 15 });
check('jeu périmé signalé avec son âge', [proxyContestsView(vieux).stale, proxyContestsView(vieux).checkedAgeDays], [true, 15]);
const anonyme = clone(FX.PSX);
anonyme.proxy_contests.filings[0].filers[0].name = null;
check('déposant sans nom : null, puis son CIK', [
  proxyContestsView(anonyme).filings[0].filers[0].name,
  FILER_UNNAMED(5),
], [null, 'Déposant sans nom (CIK 5)']);
const ancien = clone(FX.EOG);
delete ancien.proxy_contests;
check('corps d’avant #528 : non servi', proxyContestsView(ancien).served, false);
check('données nulles : non servi', proxyContestsView(null).served, false);

section('Branchement, et le code ne juge pas');
check('extractGovernance expose `contests`', extractGovernance(FX.PSX).contests, psx);
check('rendu dans l’onglet', /<ProxyContestsBlock contests=\{data\.contests\} \/>/.test(read('src/pages/ticker-tabs/GovernanceTab.jsx')), true);
const SRC = ['src/components/governance/ProxyContestsBlock.jsx', 'src/utils/proxyContests.js', 'src/components/governance/proxyContestsLabels.js'];
const code = SRC.map((f) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('\n')
  .replace(/export const FORBIDDEN_CONTEST_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_CONTEST_WORDS) check(`mot interdit absent : « ${w} »`, code.includes(w), false);
check('aucune couleur sémantique ni hex', /semantic-(positive|negative|warning)|#[0-9a-f]{6}\b/.test(code), false);
check('aucun total recompté sur la liste', /total:\s*[\w.?]*filings[\w.?]*\.length/.test(code), false);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
