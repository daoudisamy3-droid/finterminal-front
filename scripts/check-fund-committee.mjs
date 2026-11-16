/**
 * Vérification du comité noté sur la page Fonds : `/fund/committee`,
 * `/fund/committee/scores` et `/fund/committee/ranking`.
 *
 * Entrée : `scripts/fixtures/fund_committee_2026_11_16.json`, sorti des VRAIES
 * routes du back sur deux bases d'exemple (agents et symboles fictifs, verdicts
 * figés par le vrai passage du soir), produit par
 * `gen_fund_committee_2026_11_16.py`, plus les réponses de PRODUCTION (comité
 * vide) lues par le MCP le 2026-11-16.
 *
 * Aucun payload n'est écrit à la main : les cas absents (état inconnu, verdict
 * glissé dans une ligne non figée, forme illisible) sont DÉRIVÉS d'un payload
 * réel par une seule modification nommée.
 *
 *     node scripts/check-fund-committee.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { FUND_EMPTY, FUND_FAILED, FUND_MALFORMED, FUND_PENDING, FUND_READY, FUND_UNREACHABLE } from '../src/utils/fundBook.js';
import {
  claimText,
  committeeView,
  committeeWindowText,
  entryView,
  rankingView,
  scoresView,
  strengthView,
} from '../src/utils/fundCommittee.js';
import {
  COMMITTEE_FIT_REASONS,
  COMMITTEE_SIDES,
  COMMITTEE_STATES,
  COMMITTEE_STATE_REASONS,
} from '../src/components/fund/fundLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'fund_committee_2026_11_16.json'), 'utf-8'));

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
section('Production — comité vide');
{
  const c = committeeView(FX.prod.committee);
  check('aucune affirmation → empty, pas unreachable', c.state, FUND_EMPTY);
  check('chemin d’écriture dit même vide', c.writePath,
    'Aucune route ni aucun outil ne permet d’inscrire une affirmation ou de figer un verdict depuis l’extérieur : une ligne inscrite ne se réécrit pas.');
  const s = scoresView(FX.prod.scores);
  check('taux : empty', s.state, FUND_EMPTY);
  check('taux global : tiret + seuil SERVI compté en verdicts figés', s.overall,
    { value: '—', note: 'disponible à partir de 25 verdicts figés — 0 aujourd’hui', settled: 0 });
  check('aucun agent', s.agents.length, 0);
  check('réserve d’indépendance verbatim', s.independence, FX.prod.scores.data.independence.note);
  const r = rankingView(FX.prod.ranking);
  check('classement : empty', r.state, FUND_EMPTY);
  check('too_few_agents → phrase', r.fitReason, COMMITTEE_FIT_REASONS.too_few_agents);
  check('aucun avantage de côté servi → rien', r.sideAdvantage, null);
  check('aucune partie non jouée → aucune phrase', r.notPlayed, null);
  check('réserve d’indépendance du classement verbatim', r.independence, FX.prod.ranking.data.independence.note);
}

// =============================================================================
section('Base injoignable — sortie de la vraie route');
{
  check('committee → unreachable, PAS empty', committeeView(FX.unreachable).state, FUND_UNREACHABLE);
  check('raison servie gardée', committeeView(FX.unreachable).reason, 'store_unreachable');
  check('scores sur la même enveloppe → unreachable', scoresView(FX.unreachable).state, FUND_UNREACHABLE);
  check('ranking sur la même enveloppe → unreachable', rankingView(FX.unreachable).state, FUND_UNREACHABLE);
}

// =============================================================================
section('Affirmations — les cinq états, sortis de la vraie route');
{
  const v = committeeView(FX.committee);
  const served = FX.committee.data.entries;
  check('état ready', v.state, FUND_READY);
  check('ordre SERVI gardé (plus récent d’abord)', v.rows.map((r) => r.key), served.map((e) => e.claim.id));
  check('les cinq états présents dans l’exemple', [...new Set(v.rows.map((r) => r.stateKey))].sort(),
    ['awaiting_pass', 'frozen', 'pending', 'unknown', 'unresolved']);
  check('coupe dite avec les deux comptes', v.window, '50 affirmations affichées sur 675 : les plus anciennes ne sont pas affichées.');
  check('coupe marquée', v.truncated, true);
  check('comptes de la page, dans l’ordre de la table', v.counts,
    '44 verdict figé · 2 en attente · 1 sans réponse possible · 1 tranchable, pas encore figé · 2 non lisible');

  const by = (state) => v.rows.filter((r) => r.stateKey === state);
  const frozen = by('frozen');
  check('SEUL frozen porte un verdict', v.rows.filter((r) => r.verdict).every((r) => r.stateKey === 'frozen'), true);
  check('chaque frozen a son verdict', frozen.every((r) => r.verdict !== null), true);
  check('aucun échéancier sous frozen', frozen.every((r) => r.schedule === null), true);

  const aw = by('awaiting_pass')[0];
  check('awaiting_pass : aucun verdict, aucun rendement', aw.verdict, null);
  check('awaiting_pass : raison nommée', aw.reason, COMMITTEE_STATE_REASONS.awaiting_evening_pass);
  check('awaiting_pass : dates connues servies', aw.schedule, { base: '01/09/2026', maturity: '31/10/2026' });

  const un = by('unresolved')[0];
  check('unresolved : pas un échec, et dit', /pas un échec/.test(un.reason), true);
  check('unresolved : aucun verdict', un.verdict, null);

  const unk = by('unknown').map((r) => r.reasonRaw).sort();
  check('unknown : deux raisons distinctes, jamais pending', unk, ['currency_unknown', 'series_unavailable']);
  check('unknown : traduites', by('unknown').every((r) => r.reason !== null), true);
  check('pending : échéance pas atteinte', by('pending')[0].reason, COMMITTEE_STATE_REASONS.maturity_not_reached);

  // La ligne figée d'exemple : rendement servi, fenêtre servie, aucune arithmétique.
  const raw = served.find((e) => e.state === 'frozen');
  const f = v.rows.find((r) => r.key === raw.claim.id);
  check('verdict servi traduit', f.verdict.holds, raw.verdict.claim_holds ? 'Tenue' : 'Non tenue');
  check('fenêtre du verdict = séances servies',
    f.verdict.window, `du ${raw.verdict.base_session.slice(8, 10)}/${raw.verdict.base_session.slice(5, 7)}/${raw.verdict.base_session.slice(0, 4)} au ${raw.verdict.end_session.slice(8, 10)}/${raw.verdict.end_session.slice(5, 7)}/${raw.verdict.end_session.slice(0, 4)}`);
  check('côté traduit', f.sideLabel, COMMITTEE_SIDES[raw.claim.side]);
  check('argument verbatim', f.argument, raw.claim.argument);
  check('heure naïve servie → aucun fuseau affirmé', f.stamp.endsWith('UTC'), false);

  check('agent filtré servi', committeeView(FX.committee_agent).rows.every((r) => r.agent === 'agent-exemple-seul'), true);
  check('filtre non coupé → phrase complète', committeeView(FX.committee_agent).window, '8 affirmations, de la plus récente à la plus ancienne.');
}

section('Affirmations — cas dérivés d’un payload réel');
{
  const base = FX.committee.data.entries;
  const aw = structuredClone(base.find((e) => e.state === 'awaiting_pass'));
  aw.verdict = { claim_holds: true, total_return_pct: 12.3, base_session: '2026-09-01', end_session: '2026-11-02' };
  check('un verdict glissé dans awaiting_pass n’est PAS lu', entryView(aw).verdict, null);
  const odd = structuredClone(base[0]);
  odd.state = 'teleported';
  odd.state_reason = 'moon_phase';
  check('état inconnu → aucun libellé', entryView(odd).stateLabel, null);
  check('raison inconnue → aucun libellé, brute gardée', [entryView(odd).reason, entryView(odd).reasonRaw], [null, 'moon_phase']);
  const fr = structuredClone(base.find((e) => e.state === 'frozen'));
  fr.verdict.claim_holds = null;
  check('claim_holds non booléen → aucun mot de verdict', entryView(fr).verdict.holds, null);
  check('seuil en POINTS : -4 → « -4,00 % »',
    claimText({ variable: 'total_return', unit: 'percent', comparator: '>=', threshold: -4, horizon_days: 30 }),
    'Rendement total ≥ -4,00 % à 30 j');
  check('baissier ≤', claimText({ variable: 'total_return', unit: 'percent', comparator: '<=', threshold: 5, horizon_days: 90 }),
    'Rendement total ≤ +5,00 % à 90 j');
  check('variable hors table → aucune phrase', claimText({ variable: 'price_level', unit: 'percent', comparator: '>=', threshold: 1 }), null);
  check('unité autre → aucune phrase', claimText({ variable: 'total_return', unit: 'fraction', comparator: '>=', threshold: 1 }), null);
  const writable = structuredClone(FX.committee);
  writable.data.write_path.api_or_mcp_write = '/api/v1/fund/committee';
  check('une écriture servie → la phrase « aucune route » tombe', committeeView(writable).writePath, null);
  check('singulier', committeeWindowText({ rows_returned: 1, rows_available: 1, truncated: false }), '1 affirmation, de la plus récente à la plus ancienne.');
  check('forme illisible → malformed', committeeView({ source: 'committee_claim', data: { entries: null } }).state, FUND_MALFORMED);
  check('autre source → malformed', committeeView({ ...FX.committee, source: 'committee_verdict' }).state, FUND_MALFORMED);
  check('chargement → pending', committeeView(undefined, { isLoading: true }).state, FUND_PENDING);
  check('erreur → failed', committeeView(undefined, { isError: true }).state, FUND_FAILED);
}

// =============================================================================
section('Taux de réussite — sortie de la vraie route');
{
  const s = scoresView(FX.scores);
  const d = FX.scores.data;
  check('état ready', s.state, FUND_READY);
  check('taux global servi, formaté en %', s.overall.value, `+${(d.overall.value * 100).toFixed(2).replace('.', ',')} %`);
  check('nombre de soldes servi', s.overall.settled, d.overall.observations);
  check('agents dans l’ordre SERVI (plus soldé d’abord)', s.agents.map((a) => a.agent), d.by_agent.map((a) => a.agent));
  const seul = s.agents.find((a) => a.agent === 'agent-exemple-seul');
  check('agent sous le seuil → tiret + ses deux comptes', seul.all, { value: '—', note: 'disponible à partir de 25 verdicts figés — 8 aujourd’hui' });
  check('côté jamais joué : compte 0, jamais 0 %', seul.bear, { value: '—', note: 'disponible à partir de 25 verdicts figés — 0 aujourd’hui' });
  check('liste complète → aucune phrase de coupe', s.window, null);
  check('coupe servie → dite', scoresView(FX.scores_cut).window, '2 agents affichés sur 4 : les moins soldés ne sont pas affichés.');
  check('coupe : global INCHANGÉ (tous les verdicts)', scoresView(FX.scores_cut).overall, s.overall);
}

// =============================================================================
section('Classement — sortie de la vraie route');
{
  const r = rankingView(FX.ranking);
  const d = FX.ranking.data;
  check('état ready', r.state, FUND_READY);
  check('ajusté → aucune raison', r.fitReason, null);
  check('parties dites', r.games, '330 parties jouées · 272 décisive(s) · 58 nul(s)');
  check('tirage figé d’un seul côté : compté, jamais joué', r.notPlayed,
    'Comptés, jamais joués : 1 tirage(s) figé(s) d’un seul côté, 0 sur deux fenêtres différentes.');
  check('avantage de côté avec son erreur-type', r.sideAdvantage, '+0,09 (erreur-type 0,14)');
  check('agents dans l’ordre SERVI, jamais par force', r.agents.map((a) => a.agent), d.by_agent.map((a) => a.agent));
  const first = d.by_agent[0];
  check('force signée, sans unité, avec erreur-type', r.agents[0].strength,
    { value: `${first.strength.value > 0 ? '+' : ''}${first.strength.value.toFixed(2).replace('.', ',').replace('-', '-')}`, note: `erreur-type ${first.strength.standard_error.toFixed(2).replace('.', ',')}` });
  check('bilan par agent', r.agents[0].record, `${first.wins} gagnée(s) · ${first.losses} perdue(s) · ${first.draws} nul(s)`);
  check('côtés tirés', r.agents[0].sides, `${first.as_bull} haussier · ${first.as_bear} baissier`);

  const small = rankingView(FX.ranking_small);
  check('petite base : ajustée mais sous le seuil → tiret + parties comptées',
    small.agents.map((a) => a.strength), [
      { value: '—', note: 'disponible à partir de 100 parties — 12 aujourd’hui' },
      { value: '—', note: 'disponible à partir de 100 parties — 12 aujourd’hui' },
    ]);
  check('petite base : aucune raison globale (le modèle a tourné)', small.fitReason, null);

  check('force : agent sans partie décisive → phrase',
    strengthView({ value: null, unavailable_reason: 'no_decisive_game', observations: 3, observations_required: 100 }).note,
    'aucune partie décisive : seulement des nuls');
  check('force : raison inconnue → code brut', strengthView({ value: null, unavailable_reason: 'xyz' }).note, 'xyz');
  check('force nulle mesurée → 0,00, pas un tiret', strengthView({ value: 0, standard_error: 0.1 }).value, '0,00');
  const g = structuredClone(FX.ranking);
  g.data.fit = { ...g.data.fit, unavailable_reason: 'graph_not_connected', side_advantage: null, side_advantage_se: null };
  check('graphe non connexe → phrase propre', rankingView(g).fitReason, COMMITTEE_FIT_REASONS.graph_not_connected);
  check('forme illisible → malformed', rankingView({ source: 'committee_verdict', data: { fit: null } }).state, FUND_MALFORMED);
}

// =============================================================================
section('Ce que l’écran s’interdit');
{
  const FILES = ['src/pages/FundPage.jsx', 'src/utils/fundCommittee.js', 'src/components/fund/fundLabels.js', 'src/hooks/useFundBook.js'];
  const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const served = FILES.map((f) => stripComments(read(f))).join('\n');
  const FORBIDDEN = ['acheter', 'achetez', 'vendre', 'vendez', 'recommandé', 'recommandation', 'conseil', 'opportunité', 'meilleur', 'pire', 'champion', 'gagnant', 'perdant', 'fiable', 'bon', 'mauvais', 'excellent', 'attractif'];
  const hits = FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(served));
  check('aucun mot de jugement', hits, []);
  check('témoin accentué positif', /(^|[^\p{L}])opportunité([^\p{L}]|$)/iu.test('une opportunité rare'), true);
  check('témoin négatif (pas de sous-chaîne)', /(^|[^\p{L}])pire([^\p{L}]|$)/iu.test('empire'), false);
  check('aucune teinte sémantique', /semantic-(positive|negative|warning)/.test(served), false);
  check('aucune flèche ni badge de tendance', /TrendBadge|TrendingUp|TrendingDown|ArrowUp|ArrowDown|Trophy|Medal/.test(served), false);
  check('aucun hexadécimal', /#[0-9a-fA-F]{3,6}\b/.test(served), false);
  check('aucun tri (ni affirmations, ni agents)', /\.sort\(/.test(served), false);
  check('aucun seuil écrit en dur (25 soldes, 100 parties)', /\b(25|100)\b/.test(stripComments(read('src/utils/fundCommittee.js'))), false);
  check('aucun appel d’écriture vers le comité', /apiClient\.(post|put|patch|delete)\(['"`]\/api\/v1\/fund/.test(read('src/lib/api.js')), false);
  check('cinq états traduits', Object.keys(COMMITTEE_STATES), ['frozen', 'pending', 'unresolved', 'awaiting_pass', 'unknown']);
  check('libellés d’état distincts', new Set(Object.values(COMMITTEE_STATES)).size, 5);
  check('sept raisons traduites et distinctes', new Set(Object.values(COMMITTEE_STATE_REASONS)).size, 7);
  check('le verdict n’est lu que sous frozen (garde dans le lecteur)', /entry\.state === 'frozen' && entry\.verdict/.test(read('src/utils/fundCommittee.js')), true);
  check('trois routes branchées', ['/api/v1/fund/committee\'', '/api/v1/fund/committee/scores', '/api/v1/fund/committee/ranking'].every((p) => read('src/lib/api.js').includes(p)), true);
}

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
