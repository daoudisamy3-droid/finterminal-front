/**
 * Portefeuille › DCA — objectif contre versements (F2-c) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/portfolio_dca_2026_11_28.json` (forme v2, retraits et
 * apport net, F32 ; `gen_portfolio_dca_2026_11_28.py`), produite par les VRAIES
 * routes `GET /api/v1/portfolio/dca` et `PUT /api/v1/portfolio/dca/target` du
 * back, montées dans FastAPI et appelées par HTTP sur une base SQLite
 * d'EXEMPLE (`gen_portfolio_dca_2026_11_21.py`) : les 422 sont ceux de pydantic
 * et de FastAPI. Le corps de production, lu au MCP (`portfolio_dca`) le
 * 2026-11-21, a la même forme ; il n'est PAS figé : il porte les vrais
 * versements.
 *
 *     node scripts/check-dca.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  DCA_TARGET_MESSAGES,
  backValidationMessages,
  dcaView,
  isoDay,
  monthLabel,
  parseEur,
  setAtLabel,
  signedEur,
  validateDcaTarget,
} from '../src/utils/portfolioDca.js';
import { DCA_REASONS, DCA_STATUS_LABELS } from '../src/components/portfolio/dcaLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'portfolio_dca_2026_11_28.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const FILES = [
  'src/utils/portfolioDca.js',
  'src/components/portfolio/dca/DcaSection.jsx',
  'src/components/portfolio/dcaLabels.js',
  'src/hooks/usePortfolioDca.js',
];
const SRC = FILES.map(read);

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}
const sp = (s) => (typeof s === 'string' ? s.replace(/[  ]/g, ' ') : s);
const ok = { isLoading: false, isError: false };
const view = (k) => dcaView(FX[k].body, ok);

console.log('Les fixtures sortent des vraies routes');
check('cinq GET à 200', ['dca_target', 'dca_single_bound', 'dca_no_target', 'dca_fx_unknown', 'dca_no_deposit'].map((k) => FX[k]._http_status), [200, 200, 200, 200, 200]);
check('deux PUT à 200, quatre à 422',
  ['put_ok', 'put_single_bound', 'put_min_zero', 'put_max_zero', 'put_max_below_min', 'put_missing_min'].map((k) => FX[k]._http_status),
  [200, 200, 422, 422, 422, 422]);
check('corps PLAT, forme v2', [('data' in FX.dca_target.body), FX.dca_target.body.shape_version], [false, 'v2']);

console.log('\nObjectif 150 à 300 € : cinq statuts, dans l’ordre servi');
const v = view('dca_target');
check('prêt, objectif servi', [v.state, sp(v.target.min), sp(v.target.max)], ['ready', '150,00 €', '300,00 €']);
check('sept mois, du plus ancien au plus récent (ordre servi)', v.months.map((m) => m.key),
  ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
check('mois en français, tranchés dans la chaîne', [v.months[0].month, v.months[3].month], ['mai 2026', 'août 2026']);
check('les cinq statuts, libellés neutres', v.months.map((m) => m.status), [
  'Dans l’objectif', 'Au-dessus de l’objectif', 'Aucun versement', 'Sous l’objectif',
  'Dans l’objectif', 'Au-dessus de l’objectif', 'Mois en cours']);
check('écarts SERVIS, signés', v.months.map((m) => sp(m.gap)),
  ['0,00 €', '+50,00 €', '-150,00 €', '-40,68 €', '0,00 €', '+20,00 €', '-90,00 €']);
check('versé servi, au centime (août : trois taux)', v.months.map((m) => sp(m.deposited)),
  ['200,00 €', '350,00 €', '0,00 €', '109,32 €', '150,00 €', '320,00 €', '60,00 €']);
check('juillet : 0 versé est un ZÉRO mesuré, pas un tiret', [sp(v.months[2].deposited), v.months[2].depositedKnown], ['0,00 €', true]);
check('le mois en cours est marqué', v.months.map((m) => m.inProgress), [false, false, false, false, false, false, true]);
const aug = v.months[3];
check('août : trois versements détaillés, taux à quatre décimales, euros servis',
  aug.deposits.map((d) => [d.date, sp(d.native), d.rate, sp(d.eur)]),
  [['05/08/2026', '40,00 €', null, '40,00 €'], ['12/08/2026', '$ 50,00', '0,8662', '43,31 €'], ['26/08/2026', '$ 30,00', '0,8671', '26,01 €']]);
check('registre incomplet : trois achats avant le premier versement, total servi',
  [v.coverage.incomplete, v.coverage.earlyCount, sp(v.coverage.earlyEur), v.coverage.firstDeposit, v.coverage.monthsServed],
  [true, 3, '132,22 €', '07/05/2026', 7]);
check('note de change servie, rendue telle quelle', v.fxNote, FX.dca_target.body.fx.note);
check('heure de saisie tranchée, sans fuseau inventé (la base d’exemple n’en sert pas)',
  [v.target.setAt, FX.dca_target.body.target.set_at.endsWith('+00:00')], [`${isoDay(FX.dca_target.body.target.set_at)} à ${FX.dca_target.body.target.set_at.slice(11, 16)}`, false]);
check('production : le fuseau servi (+00:00) est dit UTC', setAtLabel('2026-09-07T12:56:28.501236+00:00'), '07/09/2026 à 12:56 UTC');

console.log('\nRetraits et apport net (F32) : servis à côté, jamais soustraits des versements');
check('retiré servi par mois, un zéro est un zéro', v.months.map((m) => sp(m.withdrawn)),
  ['0,00 €', '0,00 €', '40,00 €', '17,32 €', '200,00 €', '0,00 €', '0,00 €']);
check('apport net servi, négatif compris', v.months.map((m) => sp(m.net)),
  ['200,00 €', '350,00 €', '-40,00 €', '92,00 €', '-50,00 €', '320,00 €', '60,00 €']);
check('septembre : plus retiré que versé, la situation reste jugée sur le versé',
  [sp(v.months[4].deposited), v.months[4].status], ['150,00 €', 'Dans l’objectif']);
check('la paire de change de juin n’est dans aucune liste', [v.months[1].withdrawals.length, v.months[1].deposits.length], [0, 2]);
check('retrait en dollars : date, montant natif, taux, euros servis',
  v.months[3].withdrawals.map((d) => [d.date, sp(d.native), d.rate, sp(d.eur)]),
  [['20/08/2026', '$ 20,00', '0,8660', '17,32 €']]);
check('le retrait d’avant le premier versement est compté', v.coverage.withdrawalsBefore, 1);
const w = view('dca_withdrawal_fx_unknown').months[5];
check('retrait sans taux : retiré et net disent le taux, versé et situation restent',
  [w.withdrawn, w.net, sp(w.deposited), w.status],
  ['taux de change inconnu', 'taux de change inconnu', '320,00 €', 'Au-dessus de l’objectif']);
check('versement sans taux : le retiré reste, le net dit le taux',
  [sp(view('dca_fx_unknown').months[4].withdrawn), view('dca_fx_unknown').months[4].net], ['200,00 €', 'taux de change inconnu']);
const old = dcaView({ ...FX.dca_target.body, months: [{ month: '2026-05', deposited_eur: 200, gap_eur: 0, status: 'within_target', deposits: [] }] }, ok).months[0];
check('réponse sans les champs (ancienne forme) : « non servi », jamais 0', [old.withdrawn, old.net, old.withdrawals], ['non servi', 'non servi', []]);
check('l’écran dit sur quoi porte la situation', /sur les versements seuls/.test(SRC[1]), true);

console.log('\nUne seule borne : rien ne peut être « au-dessus »');
const s = view('dca_single_bound');
check('plafond absent → null, jamais 0', [s.target.max, s.target.maxRaw], [null, null]);
check('juin et octobre dans l’objectif', [s.months[1].status, s.months[5].status], ['Dans l’objectif', 'Dans l’objectif']);
check('aucun mois au-dessus', s.months.some((m) => m.status === DCA_STATUS_LABELS.above_target), false);

console.log('\nSans objectif : montants servis, statuts et écarts null, dit une fois');
const n = view('dca_no_target');
check('prêt, sans objectif, raison traduite', [n.state, n.noTarget, n.reason], ['ready', true, DCA_REASONS.no_target_set]);
check('statuts null sur TOUS les mois', n.months.every((m) => m.status === null), true);
check('écart : « sans objectif », jamais 0', n.months.map((m) => [m.gap, m.gapReason])[0], [null, 'sans objectif']);
check('versé toujours servi', sp(n.months[1].deposited), '350,00 €');

console.log('\nUn versement sans taux : « taux de change inconnu », jamais 0');
const f = view('dca_fx_unknown');
const sep = f.months[4];
check('septembre : versé null servi', FX.dca_fx_unknown.body.months[4].deposited_eur, null);
check('… rendu « taux de change inconnu »', [sep.deposited, sep.depositedKnown, sep.degraded], ['taux de change inconnu', false, 'taux de change inconnu']);
check('… écart et statut absents, la raison est le taux', [sep.gap, sep.gapReason, sep.status], [null, 'taux de change inconnu', null]);
check('… la ligne sans taux le dit, l’autre garde son montant',
  sep.deposits.map((d) => sp(d.eur)), ['150,00 €', 'taux de change inconnu']);

console.log('\nAucun versement enregistré : un état, pas une panne');
const z = view('dca_no_deposit');
check('état no_deposit, raison traduite', [z.state, z.reason], ['no_deposit', DCA_REASONS.no_deposit_recorded]);

console.log('\nLes autres états');
check('chargement', dcaView(undefined, { isLoading: true }).state, 'loading');
check('erreur', dcaView(undefined, { isError: true }).state, 'failed');
check('corps sans mois → malformed', dcaView({ target: null }, ok).state, 'malformed');
check('code inconnu gardé tel quel', dcaView({ ...FX.dca_target.body, unavailable_reason: 'autre' }, ok).reason, 'autre');

console.log('\nLa saisie : mêmes refus que le back, avec ses mots');
const backMsg = (k) => backValidationMessages({ response: { status: FX[k]._http_status, data: FX[k].body } });
check('minimum nul : message du back = message du front',
  [backMsg('put_min_zero'), validateDcaTarget('0', '').errors.min_eur], [[DCA_TARGET_MESSAGES.minPositive], DCA_TARGET_MESSAGES.minPositive]);
check('plafond nul : idem',
  [backMsg('put_max_zero'), validateDcaTarget('150', '0').errors.max_eur], [[DCA_TARGET_MESSAGES.maxPositive], DCA_TARGET_MESSAGES.maxPositive]);
check('plafond sous le minimum (garde sur le corps entier) : idem',
  [backMsg('put_max_below_min'), validateDcaTarget('200', '100').errors.max_eur], [[DCA_TARGET_MESSAGES.maxBelowMin], DCA_TARGET_MESSAGES.maxBelowMin]);
check('minimum absent (liste de FastAPI) : le champ est nommé', backMsg('put_missing_min'), ['min_eur : Field required']);
check('le front refuse le minimum vide avant d’envoyer', validateDcaTarget('', '300').body, null);
check('saisie valide : le corps envoyé est celui du PUT réel',
  validateDcaTarget('150', '300').body, FX.put_ok._body_sent);
check('plafond vide → max_eur null (une seule borne), jamais 0',
  validateDcaTarget('150', '').body, FX.put_single_bound._body_sent);
check('virgule française et espaces', [parseEur('150,50'), parseEur('1 000'), parseEur(''), Number.isNaN(parseEur('abc'))], [150.5, 1000, null, true]);
check('le PUT rend la cible enregistrée, datée', [FX.put_ok.body.min_eur, FX.put_ok.body.max_eur, typeof FX.put_ok.body.set_at], [150, 300, 'string']);
check('une panne (pas un 422) ne s’invente pas de cause', backValidationMessages({ response: { status: 503 } }), null);
check('jamais alert()', /\balert\(/.test(SRC[1]), false);
check('le message de réussite est dans la page (role=status)', /role="status"/.test(SRC[1]) && /Objectif enregistré le/.test(SRC[1]), true);

console.log('\nLe front ne calcule aucun montant');
const stripC = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripC).join('\n');
check('aucune soustraction ni somme de champs servis', /(deposited_eur|gap_eur|min_eur|max_eur|amount_eur|withdrawn_eur|net_eur)\s*[-+*/]/.test(code), false);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);
check('aucun Date ni conversion de fuseau', /new Date|toLocale|Intl\.DateTimeFormat/.test(code), false);
check('aucun tri des mois', /\.sort\(|\.reverse\(/.test(code), false);
check('signedEur : + devant un écart positif seulement', [sp(signedEur(20)), sp(signedEur(-1)), sp(signedEur(0)), signedEur(null)], ['+20,00 €', '-1,00 €', '0,00 €', null]);
check('mois illisible gardé tel que servi', monthLabel('2026-13'), '2026-13');
check('la mutation n’invalide que la clé du DCA', /invalidateQueries\(\{ queryKey: \['portfolio', 'dca'\], exact: true \}\)/.test(SRC[3]), true);
const api = read('src/lib/api.js');
const putSrc = api.slice(api.indexOf('export async function putDcaTarget'), api.indexOf('export async function fetchDividendsCalendar'));
check('le PUT n’avale aucune erreur (aucun catch)',
  [putSrc.includes("apiClient.put('/api/v1/portfolio/dca/target'"), /catch/.test(putSrc)], [true, false]);

console.log('\nAucun verdict, aucune couleur de réussite ou d’échec');
const JUDGMENT = ['retard', 'manquement', 'échec', 'réussite', 'bravo', 'insuffisant', 'conseil', 'recommande',
  'bon', 'mauvais', 'objectif atteint', 'objectif manqué', 'félicitations', 'attention', 'alerte', 'excellent'];
const hits = JUDGMENT.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').test(code));
check('aucun mot de jugement dans ce qui atteint l’écran', hits, []);
check('témoin : la recherche voit un mot accentué', /(?<![\p{L}])réussite(?![\p{L}])/iu.test('une réussite'), true);
check('témoin : la liste contient des mots accentués', JUDGMENT.some((w) => /[éè]/.test(w)), true);
check('aucune couleur sémantique, aucun badge de tendance', /semantic-|TrendBadge|TrendingUp|TrendingDown/.test(code), false);
check('aucune couleur littérale', /#[0-9a-fA-F]{3,6}\b|rgb\(|hsl\(/.test(code), false);

console.log('\nLa page est branchée');
const page = read('src/pages/PortfolioPage.jsx');
check('le panneau DCA monte la section, puis les perçus, puis le calendrier au défilement',
  /<DcaSection \/>\s*<ReceivedDividends \/>\s*<LazySection id="dca-dividendes-a-venir">/.test(page), true);
check('la garde de /summary n’enveloppe plus la section DCA', /SummaryGate[^]*?<DcaSection/.test(page.slice(page.indexOf('function DcaPanel'), page.indexOf('function ReceivedDividends'))), false);
const manifest = read('src/navigation/manifest.js');
check('le manifeste déclare /dca, son PUT et le calendrier',
  ["get(`${P}/dca`)", '`PUT ${P}/dca/target`', "get(`${P}/dividends/calendar`)"].every((s) => manifest.includes(s)), true);
check('pas de grille à douze colonnes', /grid-cols-12/.test(code), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
