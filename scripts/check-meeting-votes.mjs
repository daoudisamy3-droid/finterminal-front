/**
 * Vérification du bloc « Résultats des votes en assemblée » de l'onglet
 * Gouvernance (R43-2), sur le bloc `meeting_votes` que le back #530 ajoute à
 * `GET /ticker/{s}/governance` (dernier 8-K, rubrique 5.07).
 *
 * Entrées :
 *  - `scripts/fixtures/governance_votes_2026_11_24.json`, sorti de la VRAIE
 *    route du back, application montée dans le processus, vrai `EDGARService`
 *    (contact SEC du poste) — `gen_governance_votes_2026_11_24.py`.
 *  - `scripts/fixtures/governance_votes_prod_2026_11_24.json`, le bloc d'EOG
 *    servi par la PRODUCTION, lu au MCP le même jour.
 *
 * Aucun payload écrit à la main : les cas absents du panel (liste d'un scrutin
 * disputé, liste bornée, ligne non reprise, raisons d'absence, corps d'avant
 * #530) sont DÉRIVÉS d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-meeting-votes.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { meetingVotesView, withGroupHeaders, KNOWN_REASONS } from '../src/utils/meetingVotes.js';
import { extractGovernance } from '../src/utils/tickerData.js';
import {
  COLUMN_LABELS,
  FORBIDDEN_VOTES_WORDS,
  FREQUENCY_LABELS,
  REASON_TEXT,
  RESULTS_COUNT,
  TABLES_NOT_READ,
  VOTES_NOT_READ,
  reasonSentence,
} from '../src/components/governance/meetingVotesLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'governance_votes_2026_11_24.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'governance_votes_prod_2026_11_24.json'), 'utf-8'));
const NL = JSON.parse(readFileSync(join(HERE, 'fixtures', 'governance_votes_non_lus_2026_12_16.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => meetingVotesView(body.data);
const US = ['EOG', 'TMDX', 'PSX', 'RS', 'ARDX', 'KEX', 'DIS'];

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

check('neuf cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 9);
check('la provenance nomme la vraie route, #530 et le contact SEC',
  ['vraie route', '#530', 'contact SEC du poste'].every((s) => FX._provenance.includes(s)), true);
check('enveloppe { source, data }', [FX.EOG.source, typeof FX.EOG.data], ['edgar', 'object']);
check('EOG : le bloc de la vraie route = celui de PRODUCTION', FX.EOG.data.meeting_votes, PROD.EOG.data.meeting_votes);
check('EOG : raison null en production comme sur la vraie route',
  [FX.EOG.data.meeting_votes_unavailable_reason, PROD.EOG.data.meeting_votes_unavailable_reason], [null, null]);
check('AIXA.DE : 404 out_of_coverage', [FX['AIXA.DE']._http_status, FX['AIXA.DE'].error], [404, 'out_of_coverage']);
check('NVO : aucun proxy, aucun 8-K', [FX.NVO.data.unavailable_reason, FX.NVO.data.meeting_votes, FX.NVO.data.meeting_votes_unavailable_reason],
  ['no_proxy_filed', null, 'no_8k_filed']);
check('les sept titres US servent un bloc sans raison d’absence',
  US.map((s) => [FX[s].data.meeting_votes !== null, FX[s].data.meeting_votes_unavailable_reason]), US.map(() => [true, null]));

// =============================================================================
section('Le normaliseur porte la vue');

check('extractGovernance expose `meetingVotes`', extractGovernance(FX.EOG).meetingVotes, view(FX.EOG));
check('un refus hors US ne fabrique aucune vue', extractGovernance({ unavailable: true, detail: 'x' }).meetingVotes, undefined);

// =============================================================================
section('Voix telles que publiées');

const eog = view(FX.EOG);
check('EOG : 11 lus, 11 montrés, total SERVI', [eog.results.length, eog.resultsTotal], [11, 11]);
check('EOG : ordre servi, jamais retrié', eog.results.map((r) => r.label), FX.EOG.data.meeting_votes.results.map((r) => r.label));
check('EOG : Chandler, voix publiées', [eog.results[0].for, eog.results[0].against, eog.results[0].abstain, eog.results[0].broker_non_votes, eog.results[0].pct_published],
  [463782715, 2696345, 202456, 23613040, 99.42]);
check('EOG : colonne « refus » absente de tous les tableaux → non montrée', eog.columns, ['for', 'against', 'abstain', 'broker_non_votes', 'pct_published']);
check('EOG : auditeur sans non-votes de courtiers → null, jamais 0', eog.results[9].broker_non_votes, null);
check('EOG : deux libellés repris du texte avant le tableau', eog.results.filter((r) => r.labelSource === 'text_before_table').length, 2);
check('EOG : un pourcentage seulement s’il est publié (11 sur 11 ici)', eog.results.every((r) => r.pct_published !== null), true);

const ardx = view(FX.ARDX);
check('ARDX : élection en « refus », pas de « contre » pour les candidats', [ardx.results[0].withheld, ardx.results[0].against], [4616480, null]);
check('ARDX : les deux colonnes coexistent, aucun pourcentage publié', ardx.columns, ['for', 'against', 'withheld', 'abstain', 'broker_non_votes']);
check('ARDX : un vote de fréquence, à part, voix servies', ardx.frequency.map((f) => [f.one_year, f.two_years, f.three_years, f.abstain, f.broker_non_votes]),
  [[141539889, 671451, 3426669, 2152793, 41417148]]);
check('ARDX : colonnes de fréquence', ardx.frequencyColumns, ['one_year', 'two_years', 'three_years', 'abstain', 'broker_non_votes']);
check('sans vote de fréquence : liste vide (EOG)', eog.frequency, []);

const kex = view(FX.KEX);
const kexAuditor = kex.results.find((r) => r.label && r.label.includes('KPMG'));
check('KEX : 0 non-vote de courtier PUBLIÉ reste 0', kexAuditor.broker_non_votes, 0);

const tmdx = view(FX.TMDX);
check('TMDX : trois libellés null, jamais inventés', tmdx.results.filter((r) => r.label === null).length, 3);
check('TMDX : un libellé null n’a pas de source dite « texte »',
  tmdx.results.filter((r) => r.label === null).map((r) => r.labelSource === 'text_before_table'), [false, false, false]);

check('RS : lu en tableaux seulement (9 servis, résolutions en phrases non reprises)', [view(FX.RS).tablesOnly, view(FX.RS).resultsTotal], [true, 9]);
check('DIS : 16 résultats, le plus lourd du panel', view(FX.DIS).results.length, 16);
check('panel : aucune ligne non reprise', US.map((s) => view(FX[s]).rowsNotRead), US.map(() => 0));
check('panel : aucun groupe (aucun scrutin disputé au dernier 8-K)', US.flatMap((s) => view(FX[s]).results.filter((r) => r.group)).length, 0);
check('clés de ligne distinctes (DIS)', new Set(view(FX.DIS).results.map((r) => r.key)).size, 16);

// =============================================================================
section('Cas dérivés d’un corps réel');

const dispute = clone(FX.PSX);
dispute.data.meeting_votes.results.forEach((r, i) => { if (i < 2) r.group = "Company's Nominees"; else if (i < 4) r.group = "Elliott's Nominees"; });
const dr = withGroupHeaders(view(dispute).results);
check('scrutin disputé : un en-tête à chaque changement de liste, ordre servi',
  dr.map((r) => (r.kind === 'group' ? `[${r.group}]` : 'ligne')),
  ["[Company's Nominees]", 'ligne', 'ligne', "[Elliott's Nominees]", 'ligne', 'ligne', '[null]', 'ligne', 'ligne']);
check('les lignes sans liste après une liste ne tombent pas sous la dernière',
  dr.findIndex((r) => r.kind === 'group' && r.group === null), 6);
check('sans groupe : aucun en-tête', withGroupHeaders(eog.results).filter((r) => r.kind === 'group').length, 0);

const borne = clone(FX.DIS);
borne.data.meeting_votes.results = borne.data.meeting_votes.results.slice(0, 5);
check('liste bornée : total servi gardé, jamais recompté', [view(borne).results.length, view(borne).resultsTotal], [5, 16]);
check('phrase « montrés sur lus »', RESULTS_COUNT(5, 16), '5 résultat(s) montré(s) sur 16 lu(s)');
check('phrase total non servi', RESULTS_COUNT(5, null), '5 résultat(s) servi(s), total non servi');
check('phrase entière', RESULTS_COUNT(11, 11), '11 résultat(s) lu(s)');

const nonLue = clone(FX.EOG);
nonLue.data.meeting_votes.rows_not_read = 2;
check('ligne non reprise : comptée telle que servie', view(nonLue).rowsNotRead, 2);

const sansTableau = clone(FX.EOG);
Object.assign(sansTableau.data.meeting_votes, { results: [], results_total: 0, frequency: [] });
sansTableau.data.meeting_votes_unavailable_reason = 'no_vote_table_in_document';
const st = view(sansTableau);
check('aucun tableau : le dépôt reste nommé, la raison est dite, aucune ligne',
  [st.filing.filingDate, st.reason, st.reasonKnown, st.results.length], ['2026-05-21', 'no_vote_table_in_document', true, 0]);

const panne = clone(FX.EOG);
Object.assign(panne.data, { meeting_votes: null, meeting_votes_unavailable_reason: 'source_unavailable' });
check('SEC injoignable : aucun dépôt, raison connue', [view(panne).filing, view(panne).reason, view(panne).reasonKnown], [null, 'source_unavailable', true]);

const inconnue = clone(FX.EOG);
Object.assign(inconnue.data, { meeting_votes: null, meeting_votes_unavailable_reason: 'RAISON_FUTURE' });
check('raison inconnue : son code, non reconnue', [view(inconnue).reason, view(inconnue).reasonKnown], ['RAISON_FUTURE', false]);

const ancien = clone(FX.EOG);
delete ancien.data.meeting_votes;
delete ancien.data.meeting_votes_unavailable_reason;
check('corps d’avant #530 : non servi', view(ancien).served, false);
check('données nulles : non servi', meetingVotesView(null).served, false);

const chaine = clone(FX.EOG);
chaine.data.meeting_votes.results[0].for = '463782715';
check('une voix en chaîne n’est pas un nombre : null', view(chaine).results[0].for, null);
const tablesChaine = clone(FX.EOG);
tablesChaine.data.meeting_votes.tables_only = 'true';
check('`tables_only` en chaîne : null, jamais vrai', view(tablesChaine).tablesOnly, null);

// =============================================================================
section('Tableaux vus mais non lus (F138, back #1182)');

const nem = view(NL.NEM);
const adpt = view(NL.ADPT);
const cvx = view(NL.CVX);
check('NEM : 12 résultats servis, 2 tableaux refusés', [nem.results.length, nem.tablesNotRead], [12, 2]);
check('ADPT : aucun résultat, 4 tableaux refusés', [adpt.results.length, adpt.reason, adpt.tablesNotRead], [0, 'no_vote_table_in_document', 4]);
check('CVX : tout lu, 17 résultats, 0 refusé', [cvx.results.length, cvx.tablesNotRead], [17, 0]);
check('ADPT : ne pas dire « aucun tableau »', reasonSentence(adpt), VOTES_NOT_READ);
check('lignes refusées, liste vide : même phrase',
  reasonSentence({ reason: 'no_vote_table_in_document', rowsNotRead: 12, tablesNotRead: null }), VOTES_NOT_READ);
check('rien de refusé : la raison du back reste (dérivé)', reasonSentence(st), REASON_TEXT.no_vote_table_in_document);
check('autre raison : inchangée', reasonSentence(view(panne)), REASON_TEXT.source_unavailable);
check('raison inconnue : pas de phrase', reasonSentence(view(inconnue)), undefined);
check('corps d’avant #1182 : compte absent → null, jamais 0', view(FX.EOG).tablesNotRead, null);
check('phrase du compte', TABLES_NOT_READ(2), '2 tableau(x) de votes vu(s) dans ce dépôt mais non lu(s) : leurs résultats n’apparaissent pas ici.');
const bloc = read('src/components/governance/MeetingVotesBlock.jsx');
check('le compte est rendu hors de la liste, donc aussi quand elle est vide',
  [/\{hasContent && <VotesContent[\s\S]*TABLES_NOT_READ\(/.test(bloc) || /TABLES_NOT_READ\([\s\S]*\{hasContent && <VotesContent/.test(bloc), bloc.indexOf('TABLES_NOT_READ(votes') < bloc.indexOf('function VotesContent')], [true, true]);

// =============================================================================
section('Libellés');

check('les sept raisons du back ont une phrase', [...KNOWN_REASONS].sort(), Object.keys(REASON_TEXT).sort());
check('six colonnes de voix libellées', Object.keys(COLUMN_LABELS), ['for', 'against', 'withheld', 'abstain', 'broker_non_votes', 'pct_published']);
check('cinq colonnes de fréquence libellées', Object.keys(FREQUENCY_LABELS), ['one_year', 'two_years', 'three_years', 'abstain', 'broker_non_votes']);

// =============================================================================
section('Le code ne juge pas, ne calcule pas, ne recompte pas');

const SRC = ['src/components/governance/MeetingVotesBlock.jsx', 'src/utils/meetingVotes.js', 'src/components/governance/meetingVotesLabels.js'];
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map((f) => stripComments(read(f))).join('\n');
const codeSansListe = code.replace(/export const FORBIDDEN_VOTES_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_VOTES_WORDS) {
  check(`mot interdit absent : « ${w} »`, new RegExp(`(^|[^\\p{L}])${w}`, 'u').test(codeSansListe), false);
}
// Exception mesurée, et c'est celle du back : la note servie NIE toute issue
// (« Aucune issue (adoptée, rejetée) n'est déduite »). On épingle cette seule
// négation au lieu de retirer les mots de la liste.
const servedLabels = US.flatMap((s) => view(FX[s]).results.map((r) => r.label ?? '')).join(' ').toLowerCase();
check('les mots interdits ne viennent pas des libellés servis du panel (anglais)',
  FORBIDDEN_VOTES_WORDS.filter((w) => servedLabels.includes(w)), []);
const note = (view(FX.EOG).note ?? '').toLowerCase();
check('seuls « adopté » et « rejeté » paraissent dans la note servie, dans sa négation',
  [FORBIDDEN_VOTES_WORDS.filter((w) => note.includes(w)), note.includes('aucune issue (adoptée, rejetée)')], [['adopté', 'rejeté'], true]);
check('aucune addition, division ni multiplication de voix', /reduce\(|\bfor\s*[+/*]|\/\s*total|\*\s*100|100\s*\*/.test(code), false);
check('aucun tri des lignes', /\.sort\(/.test(code), false);
check('aucun repli d’une voix ou d’un total sur 0', /(\?\?|\|\|)\s*0\b/.test(code), false);
check('le pourcentage n’est jamais multiplié par 100', /formatPercent\([^)]*alreadyPercent: true/.test(code), true);
check('aucun `Boolean(` sur un tri-état', /Boolean\(/.test(code), false);
check('aucune date fabriquée', /Date\.now\(|new Date\(/.test(code), false);
check('aucune couleur sémantique, icône de validation ni flèche', /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|ShieldCheck|CheckCircle|BadgeCheck|AlertTriangle|XCircle|ThumbsUp|ThumbsDown|#[0-9a-f]{3,6}\b/i.test(code), false);

// =============================================================================
section('Branchement');

const tab = read('src/pages/ticker-tabs/GovernanceTab.jsx');
check('bloc importé', /import MeetingVotesBlock/.test(tab), true);
check('rendu juste après les résolutions, avant la circulaire',
  /<VotingProposalsList[\s\S]*?\/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<MeetingVotesBlock votes=\{data\.meetingVotes\} \/>\s*<ProxyCircularBlock/.test(tab), true);
const td = read('src/utils/tickerData.js');
check('extractGovernance passe par meetingVotesView', /meetingVotes: meetingVotesView\(d\)/.test(td), true);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
