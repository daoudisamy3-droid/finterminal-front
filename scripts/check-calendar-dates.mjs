/**
 * Dates clés d'une action (F2-d) : lecture de GET /ticker/{symbol}/calendar-dates.
 *
 *     node scripts/check-calendar-dates.mjs
 *
 * Fixture : scripts/fixtures/calendar_dates_2026_11_22.json, produite par la
 * VRAIE route du back (gen_calendar_dates_2026_11_22.py), Yahoo lu en direct le
 * 2026-11-22. AAPL : résultats le 2027-01-28, détachement et paiement passés.
 * RIO.L : paiement non servi, aucune estimation, liste de résultats vide.
 * EOG : détachement et paiement À VENIR, et `next_earnings_date` null alors
 * qu'une date de résultats (passée) est servie. ZZZZNOPE : 404 nu.
 * Cas CONSTRUITS (annoncés) : plus de 8 dates, `is_upcoming` null, codes
 * d'absence, enveloppe vide. Aucun appel réseau, aucun calcul financier.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readCalendarDates, dayStatusLabel, missingDayLabel, daysPhrase } from '../src/utils/calendarDates.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(readFileSync(join(HERE, 'fixtures', 'calendar_dates_2026_11_22.json'), 'utf-8'));
const aapl = fx.AAPL.body;
const rio = fx['RIO.L'].body;
const eog = fx.EOG.body;

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) console.log(`  ok  ${label}`);
  else {
    failures += 1;
    console.log(`  FAIL ${label}\n       attendu ${e}\n       obtenu  ${a}`);
  }
}
const env = (data) => ({ source: 'yfinance', data: { ...aapl.data, ...data } });

console.log('1. RIO.L (vraie route)');
const r = readCalendarDates(rio);
check('source', r.source, 'yfinance');
check('note verbatim', r.note, rio.data.note);
check('nextEarnings null', r.nextEarnings, null);
check('EPS moyen null, pas 0', r.epsEstimates.average, null);
check('EPS bas/haut null', [r.epsEstimates.low, r.epsEstimates.high], [null, null]);
check('CA null', r.revenueEstimates, { low: null, average: null, high: null });
check('détachement passé', r.exDividend, { date: '2026-08-13', daysUntil: -101, upcoming: false });
check('paiement non servi → null', r.payment, null);
check('motif du paiement', r.paymentReasonLabel, 'non servi par la source');
check('historique vide', r.earningsHistory, []);

console.log('2. AAPL (vraie route)');
const a = readCalendarDates(aapl);
check('nextEarnings', a.nextEarnings, { date: '2027-01-28', daysUntil: 67 });
check('EPS', a.epsEstimates, { low: 2.83, average: 2.91057, high: 3.18 });
check('CA', a.revenueEstimates, { low: 154257600000, average: 156429989490, high: 158132000000 });
check('détachement passé', a.exDividend, { date: '2026-11-12', daysUntil: -10, upcoming: false });
check('paiement passé', a.payment, { date: '2026-11-16', daysUntil: -6, upcoming: false });
check('historique : à venir en tête', a.earningsHistory, [{ date: '2027-01-28', upcoming: true }]);

console.log('3. EOG : à venir, et une date passée jamais « prochaine »');
const e = readCalendarDates(eog);
check('détachement à venir', e.exDividend, { date: '2027-01-15', daysUntil: 54, upcoming: true });
check('paiement à venir', e.payment, { date: '2027-01-29', daysUntil: 68, upcoming: true });
check('next_earnings_date null → nextEarnings null', e.nextEarnings, null);
check('la date passée reste dans l’historique, passée', e.earningsHistory, [{ date: '2026-11-05', upcoming: false }]);
const stale = readCalendarDates(env({ next_earnings_date: '2026-11-05', earnings_dates: eog.data.earnings_dates }));
check('une next_earnings_date passée n’est pas « prochaine »', stale.nextEarnings, null);

console.log('4. Libellés');
check('dayStatusLabel à venir', dayStatusLabel('2027-01-15', true), '15/01/2027 (à venir)');
check('dayStatusLabel passé', dayStatusLabel('2026-11-12', false), '12/11/2026 (passé)');
check('dayStatusLabel null', dayStatusLabel('2026-11-20', null), '20/11/2026 (statut non servi)');
check('missingDayLabel avec motif', missingDayLabel('non servi par la source'), '— (non servi par la source)');
check('missingDayLabel sans motif', missingDayLabel(null), '— (aucun motif servi)');
check('jours futurs', daysPhrase(67), 'dans 67 jours');
check('jour unique', daysPhrase(1), 'dans 1 jour');
check('jours passés', daysPhrase(-10), 'il y a 10 jours');
check('aujourd’hui', daysPhrase(0), "aujourd'hui");
check('jours non servis', daysPhrase(null), null);

console.log('5. Ordre de l’historique (construit) : à venir d’abord, passées récentes d’abord, 8 au plus');
const dates = (list) => list.map(([date, d]) => ({ date, is_upcoming: d > 0, days_until: d }));
const many = readCalendarDates(
  env({
    earnings_dates: dates([
      ['2026-07-28', -89], ['2027-02-01', 100], ['2026-11-02', 8], ['2026-04-28', -180], ['2026-01-27', -270],
      ['2025-10-28', -362], ['2025-07-29', -453], ['2025-04-29', -545], ['2025-01-28', -636], ['2024-10-29', -726],
    ]),
  }),
);
check('8 au total', many.earningsHistory.length, 8);
check(
  'ordre',
  many.earningsHistory.map((x) => x.date),
  ['2026-11-02', '2027-02-01', '2026-07-28', '2026-04-28', '2026-01-27', '2025-10-28', '2025-07-29', '2025-04-29'],
);

console.log('6. is_upcoming null : troisième état, jamais « passé »');
const unk = readCalendarDates(
  env({
    ex_dividend: { date: '2026-11-10', is_upcoming: null, days_until: null },
    earnings_dates: [
      { date: '2026-11-02', is_upcoming: true, days_until: 8 },
      { date: '2026-12-01', is_upcoming: null, days_until: null },
      { date: '2026-07-28', is_upcoming: false, days_until: -89 },
    ],
  }),
);
check('détachement : upcoming null', unk.exDividend.upcoming, null);
check('historique : à venir, passées, inconnues', unk.earningsHistory.map((x) => x.upcoming), [true, false, null]);

console.log('7. Absences : un code inconnu n’est jamais vide, rien n’est 0');
const why = readCalendarDates(
  env({
    ex_dividend: { date: null, is_upcoming: null, days_until: null },
    dividend_payment: { date: null, is_upcoming: null, days_until: null, unavailable_reason: 'zzz' },
    unavailable_reason: 'source_unavailable',
  }),
);
check('motif de la réponse', why.exDividendReasonLabel, 'source indisponible');
check('code inconnu nommé', why.paymentReasonLabel, 'motif non documenté (zzz)');
const empty = readCalendarDates({ source: 'yfinance', data: {} });
check(
  'enveloppe vide',
  [empty.nextEarnings, empty.epsEstimates.average, empty.revenueEstimates.average, empty.exDividend, empty.payment, empty.earningsHistory],
  [null, null, null, null, null, []],
);
check('enveloppe absente', readCalendarDates(undefined).nextEarnings, null);
check('404 nu : le détail du back est celui de la fixture', fx.ZZZZNOPE.body.detail, 'Ticker ZZZZNOPE introuvable');

console.log('8. Câblage');
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
check('famille déclarée', read('src/lib/api.js').includes("CALENDAR_DATES: 'calendar-dates'"), true);
check('Synthèse monte la carte compacte', /<KeyDatesCard[^>]*variant="compact"/.test(read('src/pages/ticker-tabs/OverviewTab.jsx')), true);
check('Calendrier monte la carte complète', /<KeyDatesCard[^>]*variant="full"/.test(read('src/pages/ticker-tabs/CalendarTab.jsx')), true);
// F37 (2026-11-28) : la Synthèse lit désormais ces dates, pour le détachement
// annoncé seulement — par le hook et la lecture communs, jamais le corps brut.
check('Synthèse : le détachement annoncé passe par la lecture commune', read('src/hooks/useTickerDividends.js').includes('useTickerCalendarDates'), true);
check('UpcomingEventsCard ne lit pas le corps brut', read('src/components/overview/UpcomingEventsCard.jsx').includes('calendar-dates'), false);
check('NextEarningsCard non modifiée', read('src/components/calendar/NextEarningsCard.jsx').includes('calendar-dates'), false);
check('manifeste : route déclarée deux fois (Synthèse, Événements)', (read('src/navigation/manifest.js').match(/calendar-dates/g) ?? []).length, 2);
const card = read('src/components/calendar/KeyDatesCard.jsx');
check('aucun « yfinance » par défaut', /\?\?\s*'yfinance'/.test(card), false);
check('titre sans fournisseur écrit en dur', card.includes('Dates clés (yfinance)'), false);
check('aucune conversion de date', /new Date|toLocale|Intl\./.test(card + read('src/utils/calendarDates.js')), false);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
