/**
 * Vérification de la page Fonds : `/fund/book` et `/fund/scorecard`.
 *
 * Entrées, dans `scripts/fixtures/` :
 *
 *   fund_prod_2026_11_16.json            réponses de PRODUCTION (livre vide),
 *                                        lues par le MCP le 2026-11-16
 *   fund_book_scorecard_2026_11_16.json  sorties des VRAIES routes du back sur
 *                                        une base d'exemple (symboles fictifs
 *                                        EXA…EXD), produites par
 *                                        `gen_fund_book_scorecard_2026_11_16.py`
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
import { FUND_LINE_STATUS, FUND_PENDING_REASONS } from '../src/components/fund/fundLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(HERE, 'fixtures', name), 'utf-8'));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');

const PROD = load('fund_prod_2026_11_16.json');
const EX = load('fund_book_scorecard_2026_11_16.json');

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
    s.metrics[0], { key: 'hit_rate', label: 'Taux de réussite (lignes soldées)', unit: 'fraction', counted: 'lignes soldées', value: '—', note: 'disponible à partir de 25 lignes soldées — 0 aujourd’hui' });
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
section('Ce que l’écran s’interdit');
{
  const FILES = ['src/pages/FundPage.jsx', 'src/utils/fundBook.js', 'src/components/fund/fundLabels.js', 'src/hooks/useFundBook.js'];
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
  check('route déclarée', /path="\/fonds"/.test(read('src/main.jsx')), true);
  check('route dans le test navigateur', /'\/fonds'/.test(read('scripts/smoke-pages.mjs')), true);
  check('entrée de navigation', /to: '\/fonds'/.test(read('src/components/layout/Sidebar.jsx')), true);
  check('trois états de ligne traduits', Object.keys(FUND_LINE_STATUS), ['PENDING_ENTRY', 'OPEN', 'CLOSED']);
}

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
