/**
 * F165 — les dividendes de la fiche : comparaison à un an, « versé »,
 * prochain détachement, frise, croissance.
 *
 * ## LES DÉFAUTS (audit d'affichage du 25/12, constats Z2-2, Z6-1, Z6-3,
 * Z6-4, Z6-5, Z2-1, Z5-6)
 *
 * 1. « Δ vs N-1 » comparait au versement PRÉCÉDENT dès que la fréquence n'était
 *    pas `Quarterly` (toujours sur Yahoo) : RIO comparait son solde à son acompte.
 * 2. « Dernier dividende versé · Versé » dès le détachement, avant le paiement.
 * 3. « Prochain dividende » prenait le plus lointain des annoncés.
 * 4. La frise perdait un détachement du jour et un versement dont le
 *    détachement était passé.
 * 5. Un dividende annoncé (date future, FMP) était « le dernier » de la carte
 *    Dividendes de Valorisation.
 * 6. Fréquence affichée en anglais brut.
 * 7. Croissance : `dividend` (brut) lu avant `adjDividend` sur la voie FMP.
 *
 * Fixture : vraie route (`fixtures/gen_dividendes_fiche_2026_12_27.py`), KO lu
 * au MCP de production, un cas de division DÉRIVÉ.
 *
 *     node scripts/check-dividendes-fiche.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { computeDividendStats, extractDividendsList } from '../src/utils/tickerData.js';
import {
  yearAgoComparison,
  nextExDividend,
  lastExDividend,
  paymentStatus,
  dividendTimelineEvents,
  dividendFrequencyLabel,
  inDaysText,
  daysFrom,
} from '../src/utils/dividendCalendar.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'dividendes_fiche_2026_12_27.json'), 'utf-8')
);

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? 'OK ' : 'KO '} ${label}`);
  if (!ok) {
    console.log(`     attendu : ${JSON.stringify(expected)}`);
    console.log(`     obtenu  : ${JSON.stringify(actual)}`);
  }
}

const r3 = (v) => (v == null ? v : Math.round(v * 1000) / 1000);
const list = (key) => extractDividendsList(FIX[key]);
const cmp = (key, date) => {
  const l = list(key);
  const c = yearAgoComparison(l, l.findIndex((d) => d.date === date));
  return c && [c.previousDate, c.previousAmount, r3(c.rate)];
};

// 0. Les corps sont ceux de la vraie route.
check('RIO, EOG, O : Yahoo ; KO : FMP', ['RIO', 'EOG', 'O', 'prod:KO'].map((k) => FIX[k].source), ['yfinance', 'yfinance', 'yfinance', 'fmp']);

// 1. Un an plus tôt, pas le versement précédent.
check('RIO : le solde d’août 2026 face au solde d’août 2025', cmp('RIO', '2026-08-14'), ['2025-08-15', 1.48, 0.426]);
check('RIO : l’acompte de mars 2026 face à celui de mars 2025', cmp('RIO', '2026-03-06'), ['2025-03-07', 2.25, 0.129]);
check('EOG : trimestriel, un an plus tôt', cmp('EOG', '2026-10-16'), ['2025-10-17', 1.02, 0]);
check('EOG : un exceptionnel face à celui d’un an plus tôt', cmp('EOG', '2022-12-14'), ['2021-12-14', 2, -0.25]);
check('O : mensuel, le voisin le plus proche d’un an plus tôt', cmp('O', '2025-10-31'), ['2024-11-01', 0.264, 0.023]);
check('KO : FMP, un an plus tôt', cmp('prod:KO', '2026-12-01'), ['2025-12-01', 0.51, 0.039]);
check('KO : rien à un an dans les cinq lignes servies', cmp('prod:KO', '2026-09-15'), null);
check('RIO : l’exceptionnel de juillet 2009 sans pendant reste sans comparaison', cmp('RIO', '2009-07-08'), null);
check('la plus ancienne ligne : rien', (() => { const l = list('RIO'); return yearAgoComparison(l, l.length - 1); })(), null);

// 2. « Versé » seulement après le paiement.
const ko = list('prod:KO');
const koDec = ko.find((d) => d.date === '2026-12-01');
check('KO : détaché le 01/12, versé le 15/12 — vu le 10/12', paymentStatus(koDec, '2026-12-10'), { status: 'pending', date: '2026-12-15' });
check('KO : vu le 15/12, versé', paymentStatus(koDec, '2026-12-15'), { status: 'paid', date: '2026-12-15' });
check('Yahoo : aucune date de versement, rien d’affirmé', paymentStatus(list('RIO')[0], '2026-12-27'), { status: 'unknown', date: null });

// 3. Le plus proche à venir, le jour même compris.
check('KO vu le 01/06 : le 15/06, pas le 01/12', nextExDividend(ko, '2026-06-01')?.date, '2026-06-15');
check('KO vu le 15/06 : le jour même', nextExDividend(ko, '2026-06-15')?.date, '2026-06-15');
check('KO vu le 27/12 : plus rien d’annoncé', nextExDividend(ko, '2026-12-27'), null);
check('dernier détaché vu le 27/12', lastExDividend(ko, '2026-12-27')?.date, '2026-12-01');
check('dernier détaché vu le 10/09 : pas l’annoncé du 15/09', lastExDividend(ko, '2026-09-10')?.date, '2026-06-15');

// 4. La frise.
const frise = (today) => dividendTimelineEvents(ko, today, 90).map((e) => `${e.type}:${e.date}`).sort();
check('vu le 05/12 : le versement du 15/12 entre, détachement passé', frise('2026-12-05'), ['payment:2026-12-15']);
check('vu le 01/12 : le détachement du jour entre', frise('2026-12-01'), ['dividend:2026-12-01', 'payment:2026-12-15']);
check('vu le 16/12 : rien', frise('2026-12-16'), []);
check('aujourd’hui écrit en toutes lettres', [inDaysText(0), inDaysText(1), inDaysText(14)], ['aujourd’hui', 'dans 1 jour', 'dans 14 jours']);
check('écart en jours, sans fuseau', [daysFrom('2026-12-27', '2026-12-27'), daysFrom('2026-12-27', '2027-01-16')], [0, 20]);

// 5. La carte Dividendes de Valorisation : jamais un annoncé comme dernier.
const statsJuin = computeDividendStats(FIX['prod:KO'], new Date('2026-09-10T12:00:00'));
check('KO vu le 10/09 : dernier = 15/06, pas l’annoncé du 15/09', [statsJuin?.lastExDate, statsJuin?.lastAmount], ['2026-06-15', 0.53]);
const statsRio = computeDividendStats(FIX.RIO, new Date('2026-12-27T12:00:00'));
check('RIO vu le 27/12 : dernier = 14/08', [statsRio?.lastExDate, statsRio?.lastAmount], ['2026-08-14', 2.11]);

// 6. La fréquence en français, un code inconnu tu.
check('fréquences', ['Quarterly', 'Monthly', 'Semi-Annual', 'Annual', 'Irregular', null].map(dividendFrequencyLabel), ['trimestriel', 'mensuel', 'semestriel', 'annuel', null, null]);

// 7. `adjDividend` d'abord : une division dans la fenêtre ne fausse rien.
const div = list('division:KO');
check('division dérivée : le brut d’avant la division est bien doublé dans le corps', FIX['division:KO'].data.dividends.find((d) => d.date === '2025-12-01').dividend, 1.02);
check('division dérivée : le montant lu est l’ajusté', div.find((d) => d.date === '2025-12-01')?.amount, 0.51);
check('division dérivée : la comparaison à un an reste +3,9 %', (() => { const c = yearAgoComparison(div, 0); return c && r3(c.rate); })(), 0.039);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
