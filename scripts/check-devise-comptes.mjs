/**
 * Vérification (F163) : la devise des COMPTES n'est jamais déduite de celle de la
 * COTATION.
 *
 *     node scripts/check-devise-comptes.mjs
 *
 * Mesuré au MCP le 2026-12-25 sur NVO (en portefeuille) : `/profile` sort de FMP
 * avec `currency: "USD"` et sans `financialCurrency`, `/ratios` sert
 * `currency_check.financial_currency: "DKK"`. L'écran prenait
 * `financialCurrency ?? currency` et affichait les comptes en dollars.
 *
 * Trois parties :
 * 1. `accountsCurrencyOf` sur les corps de production figés
 *    (`fixtures/devise_comptes_prod_2026_12_25.json`, et TCEHY de
 *    `profile_sec_entity_2026_11_16.json`, profil Yahoo qui porte la devise) ;
 * 2. le résultat résiduel : B₀ et le BPA prévu dans LEUR devise, pas celle du cours ;
 * 3. un balayage de `src/` : aucun `financialCurrency ?? …` ne subsiste (le repli
 *    sur la cotation), prouvé d'abord sur des chaînes écrites exprès.
 *
 * Sortie par CODE DE RETOUR.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractProfile, extractRatios } from '../src/utils/tickerData.js';
import { accountsCurrencyOf } from '../src/utils/accountsCurrency.js';
import { equityValuationView } from '../src/utils/equityValuation.js';
import { formatCurrency } from '../src/utils/format.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const SRC = join(ROOT, 'src');
const load = (name) => JSON.parse(readFileSync(join(HERE, 'fixtures', name), 'utf8'));

let passed = 0;
const failures = [];
function check(label, ok, detail = '') {
  if (ok) passed += 1;
  else failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
}

const prod = load('devise_comptes_prod_2026_12_25.json');
const nvoProfile = extractProfile(prod.NVO.profile);
const nvoRatios = extractRatios(prod.NVO.ratios);
const aaplProfile = extractProfile(prod.AAPL.profile);
const aaplRatios = extractRatios(prod.AAPL.ratios);

// --- 1. La règle ---------------------------------------------------------------
check('NVO : le profil FMP ne porte pas la devise des comptes', nvoProfile.financialCurrency === null,
  String(nvoProfile.financialCurrency));
check('NVO : la cotation est en USD', nvoProfile.currency === 'USD', String(nvoProfile.currency));
const nvo = accountsCurrencyOf(nvoProfile, nvoRatios);
check('NVO : comptes en DKK, lus dans /ratios', nvo === 'DKK', String(nvo));
check('NVO, /ratios absent : aucune devise, jamais USD', accountsCurrencyOf(nvoProfile, null) === null,
  String(accountsCurrencyOf(nvoProfile, null)));
check('NVO, /ratios en chargement : aucune devise', accountsCurrencyOf(nvoProfile, undefined) === null);
check('NVO, seul le bloc des montants : DKK',
  accountsCurrencyOf(nvoProfile, { currencyCheck: null, amounts: nvoRatios.amounts }) === 'DKK');
check('NVO, profil absent : DKK lu dans /ratios', accountsCurrencyOf(null, nvoRatios) === 'DKK');

const aapl = accountsCurrencyOf(aaplProfile, aaplRatios);
check('AAPL : comptes en USD, comme le cours (écran inchangé)', aapl === 'USD', String(aapl));
check('AAPL, /ratios absent : montant nu plutôt qu’un dollar supposé',
  accountsCurrencyOf(aaplProfile, null) === null);

const tcehyBody = load('profile_sec_entity_2026_11_16.json').TCEHY;
const tcehy = extractProfile(tcehyBody);
check('TCEHY : profil Yahoo, cotation USD', tcehy.currency === 'USD', String(tcehy.currency));
check('TCEHY : comptes en CNY lus dans le profil, sans /ratios', accountsCurrencyOf(tcehy, null) === 'CNY',
  String(accountsCurrencyOf(tcehy, null)));
check('TCEHY : le profil passe devant /ratios', accountsCurrencyOf(tcehy, nvoRatios) === 'CNY');

// Le montant affiché : 102 Md de couronnes ne s'écrivent plus en dollars.
const shown = formatCurrency(102_000_000_000, nvo);
check('NVO : un montant des comptes ne porte pas « $ »', !shown.includes('$'), shown);
check('NVO : un montant des comptes porte DKK', shown.includes('DKK'), shown);
check('AAPL : un montant des comptes porte « $ »', formatCurrency(1000, aapl).includes('$'));

// --- 2. Le résultat résiduel ----------------------------------------------------
const view = equityValuationView(prod.NVO.equity_valuation);
check('NVO : la vue de valorisation se lit', view?.state === 'content', String(view?.state));
const ri = view?.residualIncome ?? {};
check('NVO : B₀ en devise des comptes (DKK)', ri.bookCurrency === 'DKK', String(ri.bookCurrency));
check('NVO : BPA prévu en devise de la prévision (DKK)', ri.epsCurrency === 'DKK', String(ri.epsCurrency));
check('NVO : la cotation reste USD', view?.quoteCurrency === 'USD', String(view?.quoteCurrency));
check('NVO : B₀ servi 43,6649', ri.bookValuePerShare === 43.6649, String(ri.bookValuePerShare));
const b0 = formatCurrency(ri.bookValuePerShare, ri.bookCurrency);
check('NVO : B₀ affiché sans « $ »', !b0.includes('$') && b0.includes('DKK'), b0);
const eps = formatCurrency(ri.epsNext, ri.epsCurrency);
check('NVO : BPA prévu affiché sans « $ »', !eps.includes('$') && eps.includes('DKK'), eps);

// Prévision FMP sans devise : le BPA sort nu, jamais dans la devise du cours.
const unverified = equityValuationView({
  ...prod.NVO.equity_valuation,
  data: {
    ...prod.NVO.equity_valuation.data,
    residual_income: {
      ...prod.NVO.equity_valuation.data.residual_income,
      currencies: { accounts: 'DKK', estimate: null, quote: 'USD' },
      currency_unverified: true,
    },
  },
});
check('Prévision sans devise : BPA sans devise', unverified?.residualIncome?.epsCurrency === null);

const block = readFileSync(join(SRC, 'components', 'valuation', 'EquityValuationBlock.jsx'), 'utf8');
check('Bloc : B₀ formaté avec ri.bookCurrency', block.includes('formatCurrency(ri.bookValuePerShare, ri.bookCurrency)'));
check('Bloc : BPA prévu formaté avec ri.epsCurrency', block.includes('formatCurrency(ri.epsNext, ri.epsCurrency)'));

// --- 3. Le repli sur la cotation a disparu de src/ ------------------------------
const FALLBACK = /financialCurrency\s*\?\?/;
check('Motif : attrape le repli écrit exprès', FALLBACK.test('profile?.financialCurrency ?? profile?.currency ?? null'));
check('Motif : attrape le repli sans chaînage', FALLBACK.test('p.financialCurrency??p.currency'));
check('Motif : laisse passer la lecture directe', !FALLBACK.test('profile?.financialCurrency'));

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(js|jsx|mjs)$/.test(name)) out.push(p);
  }
  return out;
}
const files = walk(SRC);
check('Balayage : des fichiers lus', files.length > 100, String(files.length));
for (const file of files) {
  const text = readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
  check(`Aucun repli sur la cotation : ${relative(ROOT, file)}`, !FALLBACK.test(text));
}

// OverviewTab n'en fait plus usage depuis F163-2 : « CA attendu » n'a plus de devise.
for (const tab of ['FundamentalsTab', 'AnalystsTab', 'CalendarTab']) {
  const text = readFileSync(join(SRC, 'pages', 'ticker-tabs', `${tab}.jsx`), 'utf8');
  check(`${tab} lit useAccountsCurrency`, text.includes('useAccountsCurrency('));
}
const header = readFileSync(join(SRC, 'components', 'ticker', 'TickerHeader.jsx'), 'utf8');
check('En-tête : pastille lue par accountsCurrencyOf', header.includes('accountsCurrencyOf(profile, ratios)'));

if (failures.length) {
  console.error(`ECHEC — ${failures.length} sur ${failures.length + passed}`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`OK — ${passed}/${passed} verifications`);
