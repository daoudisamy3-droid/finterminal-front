/**
 * Vérification de la page Fonds : `/fund/book`, `/fund/scorecard` et `/fund/proposals`.
 *
 * Entrées, dans `scripts/fixtures/` :
 *
 *   fund_prod_2026_11_16.json            réponses de PRODUCTION (livre vide),
 *                                        lues par le MCP le 2026-11-16
 *   fund_book_scorecard_2026_11_16.json  sorties des VRAIES routes du back sur
 *                                        une base d'exemple (symboles fictifs
 *                                        EXA…EXD), produites par
 *                                        `gen_fund_book_scorecard_2026_11_16.py`
 *   fund_proposals_2026_11_16.json       journal : vraie route `get_fund_proposals`
 *                                        sur la même base d'exemple, plus la
 *                                        réponse de production (vide) lue par le MCP
 *
 * Aucun payload n'est écrit à la main ici : les cas absents des deux fichiers
 * (raison inconnue, forme illisible) sont DÉRIVÉS d'un payload réel par une
 * seule modification nommée.
 *
 *     node scripts/check-fund.mjs        code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  FUND_EMPTY,
  FUND_FAILED,
  FUND_MALFORMED,
  FUND_PENDING,
  FUND_READY,
  FUND_UNREACHABLE,
  bookView,
  metricView,
  scorecardView,
  signedEur,
  unpricedNotice,
} from '../src/utils/fundBook.js';
import { proposalsView, servedStamp, windowText } from '../src/utils/fundProposals.js';
import { FUND_LINE_STATUS, FUND_PENDING_REASONS, FUND_PROPOSAL_ACTIONS } from '../src/components/fund/fundLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(HERE, 'fixtures', name), 'utf-8'));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');

const PROD = load('fund_prod_2026_11_16.json');
const EX = load('fund_book_scorecard_2026_11_16.json');
const JR = load('fund_proposals_2026_11_16.json');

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
section('Production — livre vide');
{
  const v = bookView(PROD.book);
  check('livre vide → empty, pas unreachable', v.state, FUND_EMPTY);
  check('devises du livre servies', v.currencies, ['EUR', 'USD']);
  const s = scorecardView(PROD.scorecard);
  check('tableau de bord sans proposition → empty', s.state, FUND_EMPTY);
  check('aucun poste', s.roles.length, 0);
  check('taux de réussite : tiret + seuil compté en lignes soldées',
    s.metrics[0], { key: 'hit_rate', label: 'Taux de réussite (lignes soldées)', unit: 'fraction', counted: 'lignes soldées', value: '—', note: 'disponible à partir de 25 lignes soldées — 0 aujourd’hui', gross: null });
  check('payload sans convention de frais → aucun « après frais » affirmé', s.metrics.map((m) => m.gross), [null, null, null, null]);
  check('payload sans convention de frais → aucune phrase de frais', s.feesSentence, null);
  check('coefficient d’information : seuil compté en horizons',
    s.metrics[3].note, 'disponible à partir de 17 horizons écoulés — 0 aujourd’hui');
  check('alpha : seuil servi (756), compté en séances',
    s.book.regression.find((m) => m.key === 'alpha_annualized_pct').note,
    'disponible à partir de 756 séances — 0 aujourd’hui');
  check('bêta : seuil servi (378)',
    s.book.regression.find((m) => m.key === 'beta').note,
    'disponible à partir de 378 séances — 0 aujourd’hui');
  check('performance sans séance → tiret, jamais 0 %', s.book.twr, '—');
  check('référence nommée depuis la convention', s.benchmark, 'ISDW.L');
  check('quatre réserves du back, verbatim', s.caveats, PROD.scorecard.data.caveats);
  check('arrêté servi', s.asOf, '15/11/2026');
}

// =============================================================================
section('Base injoignable — sortie de la vraie route');
{
  check('book → unreachable, PAS empty', bookView(EX.unreachable).state, FUND_UNREACHABLE);
  check('raison servie gardée', bookView(EX.unreachable).reason, 'store_unreachable');
  check('scorecard → unreachable', scorecardView(EX.unreachable).state, FUND_UNREACHABLE);
}

// =============================================================================
section('Livre d’exemple — les trois états de ligne');
{
  const v = bookView(EX.book);
  check('état ready', v.state, FUND_READY);
  check('ordre servi gardé', v.lines.map((l) => l.symbol), ['EXA', 'EXB', 'EXC.T', 'EXD']);
  check('comptes', v.counts, { lines: 4, open: 1, unpriced: 0, pending: 2, closed: 1 });
  check('libellés d’état', v.lines.map((l) => l.statusLabel), ['Ouverte', 'Soldée', 'En attente d’entrée', 'En attente d’entrée']);
  check('devise hors livre → raison nommée',
    v.lines[2].pendingReason, FUND_PENDING_REASONS.fx_unsupported_currency);
  check('aucune séance après → attente normale nommée',
    v.lines[3].pendingReason, FUND_PENDING_REASONS.no_session_after_proposal);
  check('ligne ouverte : aucune raison d’attente', v.lines[0].pendingReason, null);
  check('entrée en devise de cotation, avec sa date', v.lines[0].entry, '$ 100,00 le 09/11/2026');
  check('ligne en attente : entrée tiret', v.lines[2].entry, '—');
  check('ligne en attente : valeur tiret, jamais 0', v.lines[2].value, '—');
  check('ligne en attente : écart tiret', v.lines[2].pnl, '—');
  check('sortie dite sur la ligne soldée', v.lines[1].exit, '$ 46,00 le 12/11/2026');
  check('écart négatif signé, sans couleur', v.lines[1].pnl, '-80,00 €');
  check('écart positif signé', v.lines[0].pnl, '+110,00 €');
  check('valeur datée de sa séance', v.lines[0].lastSession, '13/11/2026');
  check('conviction sur l’échelle servie', v.lines[0].conviction, '4 / 5');
  check('horizon en jours', v.lines[2].horizon, '365 j');
  check('jour de proposition servi, sans fuseau du lecteur', v.lines[3].proposedOn, '13/11/2026');
  // Séparateur de milliers d'`Intl` fr-FR : espace fine insécable (U+202F).
  check('total = lignes OUVERTES seulement', v.totals.value, '1 110,00 €');
  check('écart du total', v.totals.pnl, '+110,00 €');
  check('aucune ligne non valorisée → aucune phrase', v.unpricedNotice, null);
  check('thèse servie telle quelle', v.lines[0].thesis, EX.book.data.lines[0].thesis);
}

section('Taux de change non lu (D240) — sortie de la vraie route, BCE muette');
{
  const FX = load('fund_book_taux_2026_12_21.json');
  const line = bookView(FX.book).lines[0];
  check('raison servie', line.pendingReasonRaw, 'fx_rate_unavailable');
  check('motif dit à l’écran', line.pendingReason,
    'le taux de change de la première clôture n’a pas été lu : la ligne reste en attente');
  check('entrée tiret, jamais un montant inventé', [line.entry, line.value], ['—', '—']);
}

section('Taux de réussite avant frais à côté du net (F162, D241) — sortie de la vraie route, 26 lignes soldées');
{
  const BR = load('fund_scorecard_brut_2026_12_25.json');
  const s = scorecardView(BR.scorecard);
  const [hit, vsRef, mean, ic] = s.metrics;
  check('état ready', s.state, FUND_READY);
  check('26 lignes soldées', s.counts.closed, 26);
  check('le net est dit « après frais » (le back le dit dans convention.fees)',
    [hit.label, vsRef.label, mean.label],
    ['Taux de réussite (lignes soldées), après frais', 'Réussite contre la référence, après frais', 'Rendement moyen réalisé, après frais']);
  check('le coefficient d’information n’est ni net ni brut : libellé inchangé, aucun brut', [ic.label, ic.gross], ['Coefficient d’information (rangs)', null]);
  check('taux de réussite : net puis brut', [hit.value, hit.gross.value], ['+65,38 %', '+80,77 %']);
  check('réussite contre la référence : net puis brut', [vsRef.value, vsRef.gross.value], ['+57,69 %', '+73,08 %']);
  check('rendement moyen : net puis brut', [mean.value, mean.gross.value], ['+2,19 %', '+4,25 %']);
  check('le brut dit sur combien de lignes il porte', hit.gross.observations, '26 lignes soldées');
  check('le brut est dit « avant frais »', hit.gross.label, 'avant frais');
  check('le brut servi est plus haut que le net (4 lignes gagnent avant frais, perdent après)', hit.gross.value > hit.value, true);
  check('phrase de convention, lue dans convention.fees',
    s.feesSentence,
    'Frais supposés : 1 % à l’achat et 1 % à la vente, sur le montant de chaque ordre. Le rendement du livre, séance par séance, reste avant frais.');
  const role = s.roles[0];
  check('un poste sous le seuil : net et brut tirets, une seule phrase de seuil',
    [role.metrics[0].value, role.metrics[0].gross.value, role.metrics[0].note, role.metrics[0].gross.note],
    ['—', '—', 'disponible à partir de 25 lignes soldées — 13 aujourd’hui', null]);

  // Cas dérivés de ce payload réel, une modification nommée chacun.
  const noGross = structuredClone(BR.scorecard);
  delete noGross.data.overall.hit_rate_gross;
  check('brut absent du payload → rien d’affiché à côté, le net reste',
    [scorecardView(noGross).metrics[0].gross.value, scorecardView(noGross).metrics[0].gross.observations, scorecardView(noGross).metrics[0].value],
    ['—', null, '+65,38 %']);
  const notNet = structuredClone(BR.scorecard);
  notNet.data.convention.fees.net_of_fees = [];
  check('le back ne dit pas que la grandeur est nette → ni « après frais » ni brut',
    [scorecardView(notNet).metrics[0].label, scorecardView(notNet).metrics[0].gross], ['Taux de réussite (lignes soldées)', null]);
  const oddFees = structuredClone(BR.scorecard);
  oddFees.data.convention.fees.charged_on = 'sell_only';
  check('convention de frais inconnue → aucune phrase paraphrasée', scorecardView(oddFees).feesSentence, null);
  const frac = structuredClone(BR.scorecard);
  frac.data.convention.fees.assumed_fee_rate = 0.0025;
  frac.data.convention.fees.book_returns = 'net';
  check('taux fractionnaire écrit en français, livre net → pas de réserve',
    scorecardView(frac).feesSentence,
    'Frais supposés : 0,25 % à l’achat et 0,25 % à la vente, sur le montant de chaque ordre.');
  check('chargement → pending', scorecardView(undefined, { isLoading: true }).state, FUND_PENDING);
  check('erreur → failed', scorecardView(undefined, { isError: true }).state, FUND_FAILED);
  const src = read('src/pages/FundPage.jsx');
  check('l’écran affiche le brut et la phrase de frais', /m\.gross/.test(src) && /view\.feesSentence/.test(src), true);
}

section('Livre — cas dérivés d’un payload réel');
{
  // Une ligne ouverte sans valorisation : le back la sort du total et la compte.
  const derived = structuredClone(EX.book);
  derived.data.totals.unpriced_lines = 2;
  check('2 non valorisées → phrase', bookView(derived).unpricedNotice, '2 lignes ouvertes sans valorisation, exclues du total.');
  check('1 non valorisée → singulier', unpricedNotice(1), '1 ligne ouverte sans valorisation, exclue du total.');
  const unknown = structuredClone(EX.book);
  unknown.data.lines[0].status = 'TELEPORTED';
  check('état inconnu → aucun libellé', bookView(unknown).lines[0].statusLabel, null);
  const odd = structuredClone(EX.book);
  odd.data.lines[3].pending_reason = 'moon_phase';
  check('raison d’attente inconnue → rien, pas le code', bookView(odd).lines[3].pendingReason, null);
  check('raison brute gardée pour diagnostic', bookView(odd).lines[3].pendingReasonRaw, 'moon_phase');
  const nullTotal = structuredClone(EX.book);
  nullTotal.data.totals.value_eur = null;
  check('total null → tiret et marqué non servi', [bookView(nullTotal).totals.value, bookView(nullTotal).totals.served], ['—', false]);
  check('forme illisible → malformed', bookView({ source: 'fund_book', data: { lines: null } }).state, FUND_MALFORMED);
  check('autre source → malformed', bookView({ ...EX.book, source: 'fund_journal' }).state, FUND_MALFORMED);
  check('chargement → pending', bookView(undefined, { isLoading: true }).state, FUND_PENDING);
  check('erreur → failed', bookView(undefined, { isError: true }).state, FUND_FAILED);
  check('zéro mesuré signé sans +', signedEur(0), '0,00 €');
}

// =============================================================================
section('Tableau de bord d’exemple');
{
  const s = scorecardView(EX.scorecard);
  check('état ready', s.state, FUND_READY);
  check('comptes globaux', s.counts, { proposals: 5, positions: 4, pending: 2, open: 1, closed: 1 });
  check('un solde sur 25 → dit', s.metrics[0].note, 'disponible à partir de 25 lignes soldées — 1 aujourd’hui');
  check('postes dans l’ordre SERVI', s.roles.map((r) => r.role), EX.scorecard.data.by_role.map((r) => r.role));
  check('performance hors flux servie, en %', s.book.twr, '+2,78 %');
  check('plus forte baisse servie', s.book.maxDrawdown, '-1,98 %');
  check('fenêtre de séances', s.book.window, 'du 09/11/2026 au 13/11/2026');
  const sante = s.roles.find((r) => r.role === 'analyste-sante');
  check('poste sans séance → performance tiret', sante.book.twr, '—');
  const derived = structuredClone(EX.scorecard);
  derived.data.overall.information_coefficient = { ...derived.data.overall.information_coefficient, unavailable_reason: 'no_conviction_spread' };
  check('même conviction partout → raison propre, pas un seuil',
    /attendre n’y changera rien/.test(scorecardView(derived).metrics[3].note), true);
  check('valeur servie → formatée selon son unité',
    metricView({ value: 0.64, unavailable_reason: null, observations: 30, observations_required: 25 }, 'fraction').value, '+64,00 %');
  check('raison inconnue → code brut', metricView({ value: null, unavailable_reason: 'xyz' }, 'number').note, 'xyz');
}

// =============================================================================
section('Journal — production (vide)');
{
  const v = proposalsView(JR.fund_proposals_prod);
  check('journal vide → empty, pas unreachable', v.state, FUND_EMPTY);
  check('chemin d’écriture dit même sur un journal vide', v.writePath,
    'Aucune route ni aucun outil ne permet d’écrire dans ce journal depuis l’extérieur. L’heure est prise par l’horloge de la base, pas par l’équipe. Une ligne inscrite n’est jamais modifiée ni supprimée.');
}

section('Journal — sortie de la vraie route');
{
  const v = proposalsView(JR.journal);
  check('état ready', v.state, FUND_READY);
  check('ordre SERVI gardé (plus récent d’abord)', v.rows.map((r) => r.key), [5, 4, 3, 2, 1]);
  check('acte d’ouverture traduit', v.rows[0].actionLabel, FUND_PROPOSAL_ACTIONS.BUY);
  check('acte de solde traduit', v.rows[1].actionLabel, FUND_PROPOSAL_ACTIONS.EXIT);
  check('heure naïve servie → aucun fuseau affirmé', v.rows[0].stamp, '13/11/2026 22:00');
  check('conviction sur l’échelle servie', v.rows[0].conviction, '5 / 5');
  check('horizon en jours', v.rows[2].horizon, '365 j');
  // Séparateur de milliers d'`Intl` fr-FR : espace fine insécable (U+202F).
  check('taille fictive en euros', v.rows[0].notional, '1 000,00 €');
  check('thèse verbatim', v.rows[4].thesis, JR.journal.data.proposals[4].thesis);
  check('notes absentes → null, rien d’affiché', v.rows[0].notes, null);
  check('fenêtre complète dite', v.window, '5 propositions, de la plus récente à la plus ancienne.');
  check('non coupé', v.truncated, false);

  const t = proposalsView(JR.truncated);
  check('coupe servie → dite avec les deux comptes', t.window, '2 propositions affichées sur 5 : les plus anciennes ne sont pas affichées.');
  check('coupe marquée', t.truncated, true);
  check('coupe : les deux plus récentes', t.rows.map((r) => r.key), [5, 4]);

  const r = proposalsView(JR.by_role);
  check('filtre servi gardé', r.filter, { role: 'analyste-energie', symbol: null });
  check('filtre : seules ses lignes', r.rows.map((x) => x.role), ['analyste-energie', 'analyste-energie']);

  check('base injoignable → unreachable, PAS empty', proposalsView(JR.unreachable).state, FUND_UNREACHABLE);
  check('raison servie gardée', proposalsView(JR.unreachable).reason, 'store_unreachable');
}

section('Journal — cas dérivés d’un payload réel');
{
  check('heure UTC servie (Postgres) → nommée', servedStamp('2026-11-13T22:00:00+00:00'), '13/11/2026 22:00 UTC');
  check('Z → UTC', servedStamp('2026-11-13T22:00:00Z'), '13/11/2026 22:00 UTC');
  check('autre décalage → tel quel, jamais converti', servedStamp('2026-11-13T23:00:00+01:00'), '13/11/2026 23:00 +01:00');
  check('microsecondes tolérées', servedStamp('2026-11-13T22:00:00.123456+00:00'), '13/11/2026 22:00 UTC');
  check('horodatage illisible → tiret', servedStamp('hier soir'), '—');
  check('horodatage absent → tiret', servedStamp(null), '—');
  const odd = structuredClone(JR.journal);
  odd.data.proposals[0].action = 'SHORT';
  check('acte inconnu → aucun libellé, pas le code', proposalsView(odd).rows[0].actionLabel, null);
  const noted = structuredClone(JR.journal);
  noted.data.proposals[0].notes = 'Exemple : note libre.';
  check('notes servies → affichées', proposalsView(noted).rows[0].notes, 'Exemple : note libre.');
  const writable = structuredClone(JR.journal);
  writable.data.write_path.http_write_route = '/api/v1/fund/proposals';
  check('une route d’écriture servie → la phrase « aucune route » tombe',
    /Aucune route/.test(proposalsView(writable).writePath ?? ''), false);
  const noWp = structuredClone(JR.journal);
  delete noWp.data.write_path;
  check('chemin d’écriture absent → rien affirmé', proposalsView(noWp).writePath, null);
  check('forme illisible → malformed', proposalsView({ source: 'fund_journal', data: { proposals: null } }).state, FUND_MALFORMED);
  check('autre source → malformed', proposalsView({ ...JR.journal, source: 'fund_book' }).state, FUND_MALFORMED);
  check('chargement → pending', proposalsView(undefined, { isLoading: true }).state, FUND_PENDING);
  check('erreur → failed', proposalsView(undefined, { isError: true }).state, FUND_FAILED);
  check('singulier', windowText({ rows_served: 1, rows_available: 1, truncated: false }), '1 proposition, de la plus récente à la plus ancienne.');
}

// =============================================================================
section('Ce que l’écran s’interdit');
{
  const FILES = ['src/pages/FundPage.jsx', 'src/utils/fundBook.js', 'src/utils/fundProposals.js', 'src/components/fund/fundLabels.js', 'src/hooks/useFundBook.js'];
  const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  const served = FILES.map((f) => stripComments(read(f))).join('\n');
  // Mots de jugement, recherchés par frontière de mot, commentaires retirés.
  const FORBIDDEN = ['acheter', 'achetez', 'vendre', 'vendez', 'recommandé', 'recommandation', 'conseil', 'opportunité', 'surperformance', 'sous-performance', 'bon', 'mauvais', 'excellent', 'attractif'];
  const hits = FORBIDDEN.filter((w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(served));
  check('aucun mot de jugement', hits, []);
  check('témoin accentué positif (le motif voit les accents)', /(^|[^\p{L}])opportunité([^\p{L}]|$)/iu.test('une opportunité rare'), true);
  check('témoin négatif (pas de sous-chaîne)', /(^|[^\p{L}])bon([^\p{L}]|$)/iu.test('bonjour'), false);
  check('aucune teinte sémantique', /semantic-(positive|negative|warning)/.test(served), false);
  check('aucune flèche ni badge de tendance', /TrendBadge|TrendingUp|TrendingDown|ArrowUp|ArrowDown/.test(served), false);
  check('aucun hexadécimal', /#[0-9a-fA-F]{3,6}\b/.test(served), false);
  check('aucun tri des lignes ou des postes', /\.sort\(/.test(served), false);
  check('aucun appel d’écriture', /apiClient\.(post|put|patch|delete)\(['"`]\/api\/v1\/fund/.test(read('src/lib/api.js')), false);
  check('aucun seuil écrit en dur (25, 17, 378, 756)', /\b(378|756)\b/.test(served), false);
  check('bandeau « aucun ordre » présent', /Aucun ordre n’a jamais été passé/.test(read('src/components/fund/fundLabels.js')), true);
  // F1-c : l'écran est au registre de main.jsx, l'adresse vient du manifeste.
  check('route déclarée', /'\/fonds': FundPage,/.test(read('src/main.jsx')), true);
  check('route dans le test navigateur', /'\/fonds'/.test(read('scripts/smoke-pages.mjs')), true);
  // F1-d : la barre latérale est partie ; l'onglet vient du manifeste, que la coquille lit.
  check('entrée de navigation', /key: 'fonds',\s*num: 7,/.test(read('src/navigation/manifest.js')) && read('src/components/shell/MainTabs.jsx').includes('NAV.map'), true);
  check('trois états de ligne traduits', Object.keys(FUND_LINE_STATUS), ['PENDING_ENTRY', 'OPEN', 'CLOSED']);
  check('deux actes du journal traduits', Object.keys(FUND_PROPOSAL_ACTIONS), ['BUY', 'EXIT']);
  check('aucun mot de marché dans les actes', /achat|vente|ordre/i.test(Object.values(FUND_PROPOSAL_ACTIONS).join(' ')), false);
  check('aucun appel avec paramètre d’écriture sur le journal', /fund\/proposals['"`],\s*\{/.test(read('src/lib/api.js')), false);
}

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
