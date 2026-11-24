/**
 * Vérification du bloc « Ce que la circulaire balise encore » de l'onglet
 * Gouvernance (R42-2), sur les trois blocs que le back #525 ajoute à
 * `GET /ticker/{s}/governance` : politique de trading des initiés, calendrier
 * des attributions (règle 402(x)), composition du groupe de pairs.
 *
 * Entrées :
 *  - `scripts/fixtures/governance_circulaire_2026_11_24.json`, sorti de la
 *    VRAIE route du back, application montée dans le processus, vrai
 *    `EDGARService` (contact SEC du poste) — `gen_governance_circulaire_2026_11_24.py`.
 *  - `scripts/fixtures/governance_circulaire_prod_2026_11_24.json`, les trois
 *    blocs de TMDX servis par la PRODUCTION, lus au MCP le même jour.
 *
 * Aucun payload écrit à la main : les cas absents (circulaire illisible, corps
 * d'avant #525, statut inconnu, drapeau non booléen, texte coupé) sont DÉRIVÉS
 * d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-proxy-circular.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { circularView, formatAsTagged, triState } from '../src/utils/proxyCircular.js';
import { extractGovernance } from '../src/utils/tickerData.js';
import {
  CLOSE_TOTAL,
  FLAG_LABELS,
  FORBIDDEN_CIRCULAR_WORDS,
  PEERS_TRUNCATED,
  TRI_STATE_TEXT,
} from '../src/components/governance/circularLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'governance_circulaire_2026_11_24.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'governance_circulaire_prod_2026_11_24.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => circularView(body.data);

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

check('six cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 6);
check('la provenance nomme la vraie route, #525 et le contact SEC',
  ['vraie route', '#525', 'contact SEC du poste'].every((s) => FX._provenance.includes(s)), true);
check('enveloppe { source, data }', [FX.TMDX.source, typeof FX.TMDX.data], ['edgar', 'object']);
for (const k of ['insider_trading_policy', 'award_timing', 'peer_group_composition']) {
  check(`TMDX : ${k} de la vraie route = celui de PRODUCTION`, FX.TMDX.data[k], PROD.TMDX.data[k]);
}
check('TMDX : couverture 402(x) et champs dégradés = production',
  [FX.TMDX.data.coverage.awards_close_to_mnpi_rows, FX.TMDX.data.counters.degraded_fields],
  [PROD.TMDX.data.coverage.awards_close_to_mnpi_rows, PROD.TMDX.data.counters.degraded_fields]);
check('AIXA.DE : 404 out_of_coverage', [FX['AIXA.DE']._http_status, FX['AIXA.DE'].error], [404, 'out_of_coverage']);
check('aucun champ dégradé sur les cinq titres US',
  ['TMDX', 'JNJ', 'EOG', 'DIS', 'MPWR'].map((s) => FX[s].data.counters.degraded_fields.length), [0, 0, 0, 0, 0]);

// =============================================================================
section('Le normaliseur porte la vue');

check('extractGovernance expose `circular`', extractGovernance(FX.TMDX).circular, view(FX.TMDX));
check('un refus hors US ne fabrique aucune vue', extractGovernance({ unavailable: true, detail: 'x' }).circular, undefined);

// =============================================================================
section('Tri-états : publié vrai, publié faux, non balisé');

check('true → true', triState(true), true);
check('false → false', triState(false), false);
check('null → null', triState(null), null);
check('"false" (chaîne) → null, n’affirme rien', triState('false'), null);
check('0 → null', triState(0), null);
check('libellés des trois valeurs', [TRI_STATE_TEXT(true), TRI_STATE_TEXT(false), TRI_STATE_TEXT(null)],
  ['Oui, tel que balisé', 'Non, tel que balisé', 'Non balisé']);
check('les trois drapeaux ont un libellé', Object.keys(FLAG_LABELS).sort(),
  ['dates_predetermined', 'mnpi_considered', 'mnpi_disclosure_timed_for_comp_value']);

const flags = (s) => view(FX[s]).flags.map((f) => f.value);
check('TMDX : politique oui, drapeaux null / null / false', [view(FX.TMDX).policyAdopted, flags('TMDX')], [true, [null, null, false]]);
check('JNJ : drapeaux false / true / false', flags('JNJ'), [false, true, false]);
check('EOG : drapeaux false / null / false', flags('EOG'), [false, null, false]);
check('DIS : drapeaux true / true / false', flags('DIS'), [true, true, false]);
check('MPWR : drapeaux null / false / false', flags('MPWR'), [null, false, false]);
check('politique adoptée chez les cinq', ['TMDX', 'JNJ', 'EOG', 'DIS', 'MPWR'].map((s) => view(FX[s]).policyAdopted), [true, true, true, true, true]);

// =============================================================================
section('Tableau 402(x) — tel que balisé');

const tmdx = view(FX.TMDX);
check('TMDX : published, total SERVI 5, 5 lignes', [tmdx.closeStatus, tmdx.closeTotal, tmdx.closeRows.length], ['published', 5, 5]);
check('TMDX : ordre servi, jamais retrié', tmdx.closeRows.map((r) => r.executiveMember), FX.TMDX.data.award_timing.awards_close_to_mnpi.map((r) => r.executive_member));
check('TMDX : le texte publié est un NOM', tmdx.closeRows[0].publishedText, 'Anil Ranganath');
check('TMDX : date du FAIT servie telle quelle', tmdx.closeRows.map((r) => r.factDate), ['2025-02-24', '2025-02-24', '2025-02-24', '2025-02-24', '2025-02-25']);
check('TMDX : montants servis', [tmdx.closeRows[4].exercisePrice, tmdx.closeRows[4].grantDateFairValue, tmdx.closeRows[4].underlyingSecurities], [73, 4360147, 90185]);
check('TMDX : variation non balisée (Corcoran) reste null', tmdx.closeRows[2].marketPriceChangeAsTagged, null);
check('clés de ligne distinctes', new Set(tmdx.closeRows.map((r) => r.key)).size, 5);

const jnj = view(FX.JNJ);
check('JNJ : le texte publié est une DATE en texte, recopiée', jnj.closeRows.map((r) => r.publishedText), Array(5).fill('2/15/2025'));
check('JNJ : date du fait = fin d’exercice, pas une date d’attribution', jnj.closeRows[0].factDate, '2025-12-28');
check('JNJ : type d’attribution servi', jnj.closeRows[0].awardTypeMember, 'us-gaap:EmployeeStockOptionMember');

check('variation telle que balisée : 3.47 → « 3,47 »', formatAsTagged(3.47), '3,47');
check('variation telle que balisée : 0.0057 → « 0,0057 », jamais ×100', formatAsTagged(0.0057), '0,0057');
check('variation absente → tiret', formatAsTagged(null), '—');

check('EOG, DIS, MPWR : none_declared, liste vide, total 0',
  ['EOG', 'DIS', 'MPWR'].map((s) => [view(FX[s]).closeStatus, view(FX[s]).closeRows.length, view(FX[s]).closeTotal]),
  [['none_declared', 0, 0], ['none_declared', 0, 0], ['none_declared', 0, 0]]);

const coupe = clone(FX.TMDX);
coupe.data.award_timing.awards_close_to_mnpi = coupe.data.award_timing.awards_close_to_mnpi.slice(0, 2);
check('liste bornée : total servi gardé, jamais recompté', [view(coupe).closeRows.length, view(coupe).closeTotal], [2, 5]);
check('phrase « montrées sur déclarées »', CLOSE_TOTAL(2, 5), '2 ligne(s) montrée(s) sur 5 déclarée(s)');
check('phrase total non servi', CLOSE_TOTAL(2, null), '2 ligne(s) servie(s), total non servi');

const inconnu = clone(FX.EOG);
inconnu.data.award_timing.awards_close_to_mnpi_status = 'STATUT_FUTUR';
check('statut inconnu : son code, non reconnu', [view(inconnu).closeStatus, view(inconnu).closeStatusKnown], ['STATUT_FUTUR', false]);

const nonBalise = clone(FX.EOG);
Object.assign(nonBalise.data.award_timing, {
  mnpi_considered: null, dates_predetermined: null, mnpi_disclosure_timed_for_comp_value: null,
  awards_close_to_mnpi_status: 'not_tagged', awards_close_to_mnpi_total: null, awards_close_to_mnpi: null,
});
const nb = view(nonBalise);
check('not_tagged : liste null, total null, trois drapeaux null', [nb.closeStatus, nb.closeRows, nb.closeTotal, nb.flags.map((f) => f.value)],
  ['not_tagged', null, null, [null, null, null]]);

const chaine = clone(FX.EOG);
chaine.data.insider_trading_policy.adopted = 'true';
check('drapeau en chaîne : null, jamais vrai', view(chaine).policyAdopted, null);

// =============================================================================
section('Composition des pairs');

check('TMDX : texte servi entier, 387 caractères', [tmdx.peers.chars, tmdx.peers.truncated, tmdx.peers.text.length], [387, false, 387]);
check('DIS : 1 440 caractères, pas coupé', [view(FX.DIS).peers.chars, view(FX.DIS).peers.truncated], [1440, false]);
const long = clone(FX.DIS);
Object.assign(long.data.peer_group_composition, { truncated: true, chars: 3100 });
check('texte coupé : tri-état vrai', view(long).peers.truncated, true);
check('phrase de coupure', PEERS_TRUNCATED(3100), 'Texte coupé à 2 000 caractères sur 3100 : la suite est dans la circulaire.');
const sansPairs = clone(FX.EOG);
sansPairs.data.peer_group_composition = null;
check('pairs null : aucune vue de texte', view(sansPairs).peers, null);

// =============================================================================
section('Circulaire illisible, corps d’avant #525');

const illisible = clone(FX.EOG);
Object.assign(illisible.data, { insider_trading_policy: null, award_timing: null, peer_group_composition: null });
illisible.data.counters.degraded_fields = ['circular_facts'];
const il = view(illisible);
check('illisible : servi, illisible, rien d’affirmé', [il.served, il.unreadable, il.policyAdopted, il.flags.map((f) => f.value), il.closeStatus],
  [true, true, null, [null, null, null], null]);
check('lisible : unreadable faux', view(FX.EOG).unreadable, false);
const ancien = clone(FX.EOG);
delete ancien.data.insider_trading_policy;
delete ancien.data.award_timing;
delete ancien.data.peer_group_composition;
check('corps d’avant #525 : non servi', view(ancien).served, false);
check('données nulles : non servi', circularView(null).served, false);

// =============================================================================
section('Le code ne juge pas, ne convertit pas, ne recompte pas');

const SRC = ['src/components/governance/ProxyCircularBlock.jsx', 'src/utils/proxyCircular.js', 'src/components/governance/circularLabels.js'];
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map((f) => stripComments(read(f))).join('\n');
const codeSansListe = code.replace(/export const FORBIDDEN_CIRCULAR_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_CIRCULAR_WORDS) {
  check(`mot interdit absent : « ${w} »`, codeSansListe.includes(w), false);
}
const servedTexts = ['TMDX', 'JNJ', 'EOG', 'DIS', 'MPWR'].map((s) => view(FX[s]).peers.text.toLowerCase()).join(' ');
check('les mots interdits ne viennent pas non plus des textes servis du panel',
  FORBIDDEN_CIRCULAR_WORDS.filter((w) => servedTexts.includes(w)), []);
check('aucune multiplication de la variation (×100)', /\*\s*100|100\s*\*/.test(code), false);
check('la variation n’est jamais formatée en pour cent', /formatPercent/.test(code), false);
check('aucun recomptage ni tri des lignes', /closeRows\.(filter|reduce|sort)\(|\.length\s*\?\?|reduce\(/.test(code), false);
check('aucun repli d’un total sur 0', /(Total|total)\w*\s*(\?\?|\|\|)\s*0/.test(code), false);
check('aucun `Boolean(` sur un tri-état', /Boolean\(/.test(code), false);
check('aucune date fabriquée', /Date\.now\(|new Date\(/.test(code), false);
check('aucune couleur sémantique, icône de validation ni flèche', /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|ShieldCheck|CheckCircle|BadgeCheck|AlertTriangle|XCircle|#[0-9a-f]{3,6}\b/i.test(code), false);
check('aucune « date d’attribution » affichée comme libellé de colonne', /label: 'Date d’attribution'/.test(code), false);

// =============================================================================
section('Branchement');

const tab = read('src/pages/ticker-tabs/GovernanceTab.jsx');
check('bloc importé', /import ProxyCircularBlock/.test(tab), true);
// R43-2 insère les résultats de vote ENTRE les résolutions et ce bloc (les
// voix suivent les résolutions qu'elles tranchent) : la garde reste « après
// les résolutions, juste avant le pied de page », votes seuls entre les deux.
check('rendu après les résolutions et les votes, avant le pied de page',
  /<VotingProposalsList[\s\S]*?\/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<MeetingVotesBlock votes=\{data\.meetingVotes\} \/>\s*<ProxyCircularBlock circular=\{data\.circular\} \/>\s*<ProxyFooter/.test(tab), true);
const td = read('src/utils/tickerData.js');
check('extractGovernance passe par circularView', /circular: circularView\(d\)/.test(td), true);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
