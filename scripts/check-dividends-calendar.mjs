/**
 * Portefeuille › DCA — dividendes à venir (F2-c) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/portfolio_dca_2026_11_21.json` (clés `calendar*`),
 * produite par la VRAIE route `GET /api/v1/portfolio/dividends/calendar` du
 * back avec le vrai `YFinanceService` (réseau réel) sur sept lignes d'EXEMPLE
 * à titres publics, dont `AIXA` et `AIXA.DE` qui partagent une cotation ; la
 * source rendue muette sur `KO` seul ; un portefeuille vide
 * (`gen_portfolio_dca_2026_11_21.py`). Le corps de production, lu au MCP
 * (`portfolio_dividends_calendar`) le 2026-11-21, a la même forme (EOG : 15/01
 * et 29/01/2027, AIXA et AIXA.DE passés au 14/05/2026) ; il n'est pas figé.
 *
 * UN CAS CONSTRUIT, annoncé : un détachement passé dont le PAIEMENT est à
 * venir. Aucune ligne réelle ne le portait le jour du gel (RIO était déjà
 * payé) ; il est dérivé de la ligne RIO servie en ne changeant que les champs
 * de date du paiement.
 *
 *     node scripts/check-dividends-calendar.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { calendarView, daysLabel } from '../src/utils/dividendsCalendar.js';
import { CALENDAR_REASONS, CALENDAR_TIMING_LABELS } from '../src/components/portfolio/dcaLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'portfolio_dca_2026_11_21.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const FILES = [
  'src/utils/dividendsCalendar.js',
  'src/components/portfolio/dca/DividendsCalendarCard.jsx',
  'src/hooks/useDividendsCalendar.js',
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
const ok = { isLoading: false, isError: false };
const body = FX.calendar.body;
const v = calendarView(body, ok);
const row = (t, vw = v) => vw.rows.find((r) => r.ticker === t);

console.log('La fixture sort de la vraie route');
check('trois réponses à 200', ['calendar', 'calendar_silent', 'calendar_empty'].map((k) => FX[k]._http_status), [200, 200, 200]);
check('corps PLAT, forme v1', [('data' in body), body.shape_version], [false, 'v1']);

console.log('\nSept lignes, dans l’ordre servi');
check('prêt, sept lignes, compteurs servis', [v.state, v.count, v.upcomingCount], ['ready', 7, 3]);
check('ordre servi, jamais retrié', v.rows.map((r) => r.ticker), body.items.map((i) => i.ticker));
check('le à-venir en tête (ordre du back)', v.rows.slice(0, 3).map((r) => r.timingLabel), Array(3).fill(CALENDAR_TIMING_LABELS.upcoming));
const eog = row('EOG');
check('EOG : détachement et paiement servis, jours servis', [eog.exDate, eog.exWhen, eog.payDate, eog.payWhen],
  ['15/01/2027', `dans ${body.items.find((i) => i.ticker === 'EOG').ex_dividend.days_until} j`, '29/01/2027',
    `dans ${body.items.find((i) => i.ticker === 'EOG').dividend_payment.days_until} j`]);
const rio = row('RIO');
check('RIO : passé, jours signés négatifs dits « il y a »', [rio.timingLabel, rio.exDate, rio.exWhen], ['Passé', '14/08/2026', 'il y a 99 j']);

console.log('\nAIXA et AIXA.DE : deux lignes, une cotation, rien d’additionné');
const a = row('AIXA');
const ad = row('AIXA.DE');
check('les deux lignes existent, même cotation', [a.quoteSymbol, ad.quoteSymbol], ['AIXA.DE', 'AIXA.DE']);
check('les deux sont marquées « cotation partagée »', [a.shared, ad.shared], [true, true]);
check('la cotation n’est écrite que si elle diffère du ticker', [a.quoteShown, ad.quoteShown], ['AIXA.DE', null]);
check('une ligne seule n’est pas marquée', [eog.shared, rio.shared], [false, false]);
check('paiement absent : « — » avec sa raison, jamais dérivé', [a.payDate, a.payReason], [null, CALENDAR_REASONS.not_served_by_source]);

console.log('\nDeux absences, deux phrases');
const tmdx = row('TMDX');
check('TMDX : non servi par la source (un fait)', [tmdx.timing, tmdx.timingLabel, tmdx.exDate], [null, CALENDAR_REASONS.not_served_by_source, null]);
const sv = calendarView(FX.calendar_silent.body, ok);
const ko = row('KO', sv);
check('KO muet : source muette (rappeler peut servir), la ligne reste', [ko.timing, ko.timingLabel], [null, CALENDAR_REASONS.source_unavailable]);
check('… les autres lignes restent servies', sv.rows.length, 7);
check('les deux phrases diffèrent', CALENDAR_REASONS.not_served_by_source !== CALENDAR_REASONS.source_unavailable, true);
check('raison inconnue : code gardé',
  calendarView({ ...body, items: [{ ...body.items[6], unavailable_reason: 'autre_code' }] }, ok).rows[0].timingLabel, 'autre_code');

console.log('\nDétachement passé, paiement à venir (cas construit depuis RIO)');
const rioItem = body.items.find((i) => i.ticker === 'RIO');
const built = { ...rioItem, dividend_payment: { ...rioItem.dividend_payment, date: '2026-12-02', is_upcoming: true, days_until: 11 } };
const bv = calendarView({ ...body, items: [built] }, ok).rows[0];
check('le status servi reste « past »', built.status, 'past');
check('… la ligne dit « Paiement à venir », pas « Passé »', [bv.timing, bv.timingLabel], ['payment_upcoming', 'Paiement à venir']);
check('… paiement daté, jours servis', [bv.payDate, bv.payWhen], ['02/12/2026', 'dans 11 j']);
check('paire à l’envers (servie false) nommée ; null ne l’est pas',
  [calendarView({ ...body, items: [{ ...rioItem, pair_consistent: false }] }, ok).rows[0].pairInverted, a.pairInverted], [true, false]);

console.log('\nLes autres états');
const e = calendarView(FX.calendar_empty.body, ok);
check('portefeuille vide : 200, items [] → empty', [e.state, e.count], ['empty', 0]);
check('chargement, erreur, corps illisible',
  [calendarView(undefined, { isLoading: true }).state, calendarView(undefined, { isError: true }).state, calendarView({}, ok).state],
  ['loading', 'failed', 'malformed']);
check('note servie rendue telle quelle', v.note, body.note);
check('date du calendrier tranchée', v.asOf, `${body.as_of.slice(8, 10)}/${body.as_of.slice(5, 7)}/${body.as_of.slice(0, 4)}`);
check('jours : signe servi, zéro = aujourd’hui', [daysLabel(3), daysLabel(0), daysLabel(-5), daysLabel(null)], ['dans 3 j', 'aujourd’hui', 'il y a 5 j', null]);

console.log('\nAucun montant, aucun calcul de date');
const stripC = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripC).join('\n');
check('aucun montant formaté', /formatCurrency|formatLargeNumber/.test(code), false);
check('aucun Date ni conversion de fuseau', /new Date|Date\.now|toLocale|Intl\.DateTimeFormat/.test(code), false);
check('aucun tri', /\.sort\(|\.reverse\(/.test(code), false);
check('aucun repli numérique « || 0 » ni « ?? 0 » sur une date', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);
check('monté au défilement, la requête attend la visibilité', /enabled: !enabled \|\| query\.isLoading|isLoading: !enabled/.test(SRC[1]) && /enabled,/.test(SRC[2]), true);

console.log('\nAucun verdict, aucune couleur');
const JUDGMENT = ['garanti', 'promis', 'revenu assuré', 'conseil', 'recommande', 'acheter', 'vendre', 'bon', 'mauvais',
  'opportunité', 'rendement élevé', 'attractif', 'alerte'];
const hits = JUDGMENT.filter((w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu').test(code));
check('aucun mot de jugement dans ce qui atteint l’écran', hits, []);
check('témoin : la liste contient des mots accentués', JUDGMENT.some((w) => /[éè]/.test(w)), true);
check('témoin : la recherche voit un mot accentué', /(?<![\p{L}])opportunité(?![\p{L}])/iu.test('une opportunité'), true);
check('aucune couleur sémantique, aucun badge de tendance', /semantic-|TrendBadge|TrendingUp|TrendingDown/.test(code), false);
check('aucune couleur littérale', /#[0-9a-fA-F]{3,6}\b|rgb\(|hsl\(/.test(code), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
