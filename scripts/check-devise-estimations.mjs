/**
 * Vérification (F163-2) : une estimation d'analyste n'est jamais écrite dans la
 * devise de la COTATION, ni dans une devise SUPPOSÉE.
 *
 *     node scripts/check-devise-estimations.mjs
 *
 * Mesuré au MCP le 2026-12-25 : `/analyst-estimates` (Yahoo) sert
 * `earningsCurrency` et `revenueCurrency` ligne à ligne ; NVO est en DKK (cotation
 * USD), RIO.L en USD (cotation GBp). `/calendar-dates` ne sert AUCUNE devise pour
 * `revenue_estimates`. L'écran retombait sur la cotation (FMP, Z1-6 / Z5-11),
 * donnait au CA la devise du BPA (Z1-3) et étiquetait « CA attendu » de la devise
 * des comptes (Z1-5).
 *
 * Fixture : `fixtures/analyst_estimates_devises_2026_12_25.json` (corps du MCP).
 * Les cas où les deux devises DIVERGENT n'existent sur aucun titre mesuré : ils
 * sont construits à partir du corps réel de NVO, et dits tels quels.
 *
 * Sortie par CODE DE RETOUR.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractAnalystEstimatesV2 } from '../src/utils/tickerData.js';
import { estimatesCurrencyNote, forwardEstimatesView, formatLargeAmount } from '../src/utils/analysts.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const SRC = join(ROOT, 'src');
const fx = JSON.parse(readFileSync(join(HERE, 'fixtures', 'analyst_estimates_devises_2026_12_25.json'), 'utf8'));
const TODAY = new Date('2026-12-25T12:00:00Z');

let passed = 0;
const failures = [];
function check(label, ok, detail = '') {
  if (ok) passed += 1;
  else failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
}
const view = (body) => forwardEstimatesView(extractAnalystEstimatesV2(body), { today: TODAY });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- 1. NVO : couronnes, jamais dollars -------------------------------------------
const nvo = view(fx.NVO);
check('NVO : deux exercices', nvo?.rows.length === 2, String(nvo?.rows.length));
check('NVO : BPA en DKK', same(nvo.epsCurrencies, ['DKK']), JSON.stringify(nvo.epsCurrencies));
check('NVO : CA en DKK', same(nvo.revenueCurrencies, ['DKK']), JSON.stringify(nvo.revenueCurrencies));
const nvoRevenue = formatLargeAmount(nvo.rows[0].revenueAvg, nvo.rows[0].revenueCurrency);
check('NVO : CA 2026 écrit en DKK', nvoRevenue === '311,46 Md DKK', nvoRevenue);
check('NVO : aucun « $ » dans le CA', !nvoRevenue.includes('$'), nvoRevenue);
check('NVO : note « en DKK »', estimatesCurrencyNote(nvo) === "BPA et chiffre d'affaires en DKK, devise servie avec le consensus.",
  estimatesCurrencyNote(nvo));

// --- 2. Une devise ne se déduit pas d'une autre ------------------------------------
const rio = view(fx['RIO.L']);
check('RIO.L : CA en USD (cotation GBp)', same(rio.revenueCurrencies, ['USD']));

const row = (body, patch) => ({ ...body, data: body.data.map((r) => ({ ...r, ...patch })) });
// Z1-3 : le CA a sa devise, qui n'est pas celle du BPA.
const diverge = view(row(fx.NVO, { revenueCurrency: 'USD' }));
check('Z1-3 : le CA garde SA devise quand elle diffère du BPA',
  same(diverge.revenueCurrencies, ['USD']) && same(diverge.epsCurrencies, ['DKK']));
check('Z1-3 : la note nomme les deux',
  estimatesCurrencyNote(diverge) === "BPA en DKK ; chiffre d'affaires en USD.", estimatesCurrencyNote(diverge));
// Devise du CA non servie : montant nu, pas la devise du BPA, pas `reportedCurrency`.
const noRev = view(row(fx.NVO, { revenueCurrency: null }));
check('CA sans devise servie : liste vide', same(noRev.revenueCurrencies, []));
check('CA sans devise servie : montant nu',
  formatLargeAmount(noRev.rows[0].revenueAvg, noRev.rows[0].revenueCurrency) === '311,46 Md');
check('CA sans devise servie : la note le dit',
  estimatesCurrencyNote(noRev) === 'BPA en DKK ; devise du chiffre d\'affaires non servie.', estimatesCurrencyNote(noRev));
// `reportedCurrency` seule (corps d'avant les deux clés) ne vaut aucune devise.
const legacy = view({ ...fx.NVO, data: fx.NVO.data.map(({ earningsCurrency, revenueCurrency, ...r }) => r) });
check('Sans earningsCurrency ni revenueCurrency : aucune devise déduite',
  same([legacy.epsCurrencies, legacy.revenueCurrencies], [[], []]));
// Une seule ligne sans devise : dit « sur certaines lignes ».
const partial = view({ ...fx.NVO, data: [fx.NVO.data[0], { ...fx.NVO.data[1], revenueCurrency: null }] });
check('Une ligne sans devise : la note le dit',
  estimatesCurrencyNote(partial) === "BPA en DKK ; chiffre d'affaires en DKK (non servie sur certaines lignes).",
  estimatesCurrencyNote(partial));

// --- 3. Le repli sur la cotation a disparu -----------------------------------------
check('forwardEstimatesView ignore un repli passé en option',
  same(forwardEstimatesView(extractAnalystEstimatesV2(fx.NVO), { fallbackCurrency: 'USD', today: TODAY }).revenueCurrencies, ['DKK']));
const aaplLike = view({ source: 'fmp', data: fx.NVO.data.map((r) => ({
  date: r.date, revenueAvg: r.revenueAvg, epsAvg: r.epsAvg, numAnalystsEps: 3, numAnalystsRevenue: 3 })) });
check('Ligne FMP sans devise : aucune devise, quoi que dise le profil', same([aaplLike.epsCurrencies, aaplLike.revenueCurrencies], [[], []]));
check('Ligne FMP sans devise : note « sans symbole »',
  estimatesCurrencyNote(aaplLike) === 'Devise non servie par la source : montants affichés sans symbole.');

// --- 4. Balayage de src/ ------------------------------------------------------------
function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(js|jsx|mjs)$/.test(name)) out.push(p);
  }
  return out;
}
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const FALLBACK = /fallbackCurrency|currencyAssumed/;
check('Motif : attrape fallbackCurrency écrit exprès', FALLBACK.test('forwardEstimatesView(e, { fallbackCurrency })'));
check('Motif : laisse passer un commentaire', !FALLBACK.test(strip('// fallbackCurrency\nconst a = 1;')));
for (const file of walk(SRC)) {
  check(`Aucun repli de devise d'estimation : ${relative(ROOT, file)}`, !FALLBACK.test(strip(readFileSync(file, 'utf8'))));
}
const keyDates = strip(readFileSync(join(SRC, 'components', 'calendar', 'KeyDatesCard.jsx'), 'utf8'));
check('KeyDatesCard : plus de prop currency', !/currency/i.test(keyDates.replace(/Devise du chiffre/g, '')));
check('KeyDatesCard : « CA attendu » sans symbole', keyDates.includes("formatLargeNumber(v, '')"));

if (failures.length) {
  console.error(`ECHEC — ${failures.length} sur ${failures.length + passed}`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`OK — ${passed}/${passed} verifications`);
