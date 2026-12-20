/**
 * Vérification de R9-2 — les montants des comptes (EV, EBITDA, flux libre,
 * dette, trésorerie, flottant) dans l'onglet Valorisation.
 *
 * ## LE CONTRAT (back #274, `docs/phase0/info-normalisees.md`)
 *
 * `/ratios` (voie yfinance) porte `data.amounts` : quatre montants dans la
 * devise des COMPTES (`amounts.currency`), l'EV tel que Yahoo le sert et
 * `null` + `quote_and_financial_currency_differ` quand cotation et comptes
 * diffèrent, `floatShares` brut avec `float_exceeds_shares_outstanding`
 * (tri-état), deux dates ISO. Devise des comptes absente → les cinq montants
 * `null` + `currency_unknown`. Aucune conversion.
 *
 * ## ENTRÉES
 *
 *   ratios_amounts_2026_11_16.json — sortie de la VRAIE route `get_ratios`
 *       avec le vrai YFinanceService (réseau réel) : NOVO-B.CO, NVO, RIO,
 *       RIO.L, AIXA.DE, 6525.T, symbole inconnu ; `currency_unknown` produit
 *       par la vraie fonction `info_amounts` — gen_ratios_amounts_2026_11_16.py.
 *   ratios_amounts_prod_2026_11_16.json — corps de production de NVO lu par
 *       le MCP.
 *
 * Les attendus chiffrés sont calculés à la main depuis les montants servis,
 * pas recopiés de la sortie du lecteur.
 *
 *     node scripts/check-info-amounts.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractRatios } from '../src/utils/tickerData.js';
import { evEbitdaMultiple, infoAmountsView } from '../src/utils/infoAmounts.js';
import {
  EV_EBITDA_NEGATIVE_BASE_NOTE,
  FLOAT_EXCEEDS_NOTE,
  INFO_AMOUNTS_REASONS,
  INFO_AMOUNTS_REASONS_SHORT,
  NOT_SERVED_TEXT,
} from '../src/components/valuation/infoAmountsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const load = (f) => JSON.parse(readFileSync(join(HERE, 'fixtures', f), 'utf-8'));
const FIX = load('ratios_amounts_2026_11_16.json');
const PROD = load('ratios_amounts_prod_2026_11_16.json');
const read = (...p) => readFileSync(join(HERE, '..', ...p), 'utf-8');
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '');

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

const view = (body) => infoAmountsView(extractRatios(body));
const row = (v, key) => v.rows.find((r) => r.key === key);
const texts = (v) => v.rows.map((r) => r.text);

// 1. Cotation et comptes dans la même devise : l'EV est servi tel quel.
{
  const v = view(FIX['NOVO-B.CO']);
  check('NOVO-B.CO : bloc servi, comptes en DKK', [v.served, v.currency, v.reason], [true, 'DKK', null]);
  check('NOVO-B.CO : EV 1 315 882 270 720 DKK', row(v, 'enterpriseValue').text, '1,32 Bn DKK');
  check('NOVO-B.CO : EBITDA 181 555 003 392 DKK', row(v, 'ebitda').text, '181,56 Md DKK');
  check('NOVO-B.CO, avant D229 : le flux 32 748 875 776 DKK est celui de Yahoo', [row(v, 'leveredFreeCashflow').text, row(v, 'freeCashflow')], ['32,75 Md DKK', undefined]);
  check('NOVO-B.CO : valeur exacte au survol', row(v, 'enterpriseValue').full.replace(/\s/g, ' '), '1 315 882 270 720 DKK');
  check('NOVO-B.CO : aucune ligne sans montant', v.rows.map((r) => r.absenceText), [null, null, null, null, null]);
  check('NOVO-B.CO : aucun bandeau de raison', v.reasonText, null);
  check('NOVO-B.CO : flottant 3 155 652 643 actions', v.float.text, '3,16 Md d’actions'.replace('’', "'"));
  check('NOVO-B.CO : flottant sous le nombre d’actions, aucune note', v.float.exceeds, false);
  check('NOVO-B.CO : dates lues sans décalage', [v.mostRecentQuarterText, v.lastFiscalYearEndText], ['30/09/2026', '31/12/2025']);
}

// 2. NVO : cote en USD, publie en DKK — EV retenu, les quatre montants restent.
{
  const v = view(FIX.NVO);
  const ev = row(v, 'enterpriseValue');
  check('NVO : EV retenu par le back', [ev.value, ev.withheld, ev.text], [null, true, '—']);
  check('NVO : la ligne dit pourquoi, jamais un tiret nu', ev.absenceText, INFO_AMOUNTS_REASONS_SHORT.quote_and_financial_currency_differ);
  check('NVO : le bandeau porte la phrase entière', v.reasonText, INFO_AMOUNTS_REASONS.quote_and_financial_currency_differ);
  check('NVO : cotation USD lue dans `currency_check`, comptes DKK', [v.quoteCurrency, v.currency], ['USD', 'DKK']);
  check('NVO : mêmes montants des comptes que NOVO-B.CO (écart 0 mesuré par le back)', texts(v).slice(1), texts(view(FIX['NOVO-B.CO'])).slice(1));
}

// 3. RIO : le flottant dépasse le nombre d'actions, et la note le dit.
{
  const v = view(FIX.RIO);
  check('RIO : EV servi en dollars (cotation et comptes USD)', row(v, 'enterpriseValue').text, '154,44 Md $');
  check('RIO : flottant 1 432 362 316 actions', v.float.text, "1,43 Md d'actions");
  check('RIO : `float_exceeds_shares_outstanding` vrai', v.float.exceeds, true);
  check('RIO : la note de périmètre existe et ne calcule aucune part', /Aucune part flottante/.test(FLOAT_EXCEEDS_NOTE), true);
}

// 4. RIO.L : cote en pence, publie en dollars — le taux de pence n'entre nulle part.
{
  const v = view(FIX['RIO.L']);
  check('RIO.L : comptes USD, EV retenu', [v.currency, row(v, 'enterpriseValue').value, v.reason], ['USD', null, 'quote_and_financial_currency_differ']);
  check('RIO.L : montants identiques à RIO, aucun facteur 100', texts(v).slice(1), texts(view(FIX.RIO)).slice(1));
  check('RIO.L : EBITDA 22 911 000 576 USD', row(v, 'ebitda').text, '22,91 Md $');
}

// 5. AIXA.DE : flottant non servi — une absence nommée, pas un zéro ni un « non ».
{
  const v = view(FIX['AIXA.DE']);
  check('AIXA.DE : EV 3 081 792 256 EUR', row(v, 'enterpriseValue').text, '3,08 Md €');
  check('AIXA.DE : trésorerie 944 825 024 EUR', row(v, 'totalCash').text, '944,83 M €');
  check('AIXA.DE : flottant absent dit « non servi »', [v.float.value, v.float.text, v.float.absenceText], [null, '—', NOT_SERVED_TEXT]);
  check('AIXA.DE : tri-état `null`, jamais `false`', v.float.exceeds, null);
}

// 6. 6525.T : exercice clos en mars, lu et jamais supposé en décembre.
{
  const v = view(FIX['6525.T']);
  check('6525.T : exercice clos le 31/03/2026', v.lastFiscalYearEndText, '31/03/2026');
  check('6525.T : comptes en JPY', v.currency, 'JPY');
}

// 7. Devise des comptes absente : cinq montants retenus, le flottant reste.
{
  const v = view(FIX['currency_unknown:NOVO-B.CO']);
  check('currency_unknown : raison servie', v.reason, 'currency_unknown');
  check('currency_unknown : les cinq lignes nomment leur absence', v.rows.map((r) => r.absenceText), Array(5).fill(INFO_AMOUNTS_REASONS_SHORT.currency_unknown));
  check('currency_unknown : aucun montant fabriqué', v.rows.map((r) => r.value), [null, null, null, null, null]);
  check('currency_unknown : le flottant (des actions) reste servi', v.float.text, "3,16 Md d'actions");
}

// 8. Symbole inconnu : un 404 nu, que `fetchTickerData` laisse lever.
check('ZZZQEXEMPLE.DE : 404 sans marqueur de couverture', [FIX['ZZZQEXEMPLE.DE']._http_status, FIX['ZZZQEXEMPLE.DE'].error ?? null], [404, null]);

// 9. Production : NVO lu au MCP rend le même écran que la route rejouée.
{
  const p = view(PROD.NVO);
  const f = view(FIX.NVO);
  check('production NVO : mêmes textes que la route rejouée', [texts(p), p.float.text, p.reasonText], [texts(f), f.float.text, f.reasonText]);
  check('production NVO : EBITDA en couronnes', row(p, 'ebitda').text, '181,56 Md DKK');
}

// 10. Les bords du lecteur.
check('rien à lire : `null`', infoAmountsView(null), null);
check('corps sans bloc (voie FMP, back d’avant #274) : non servi, rien inventé', infoAmountsView(extractRatios({ source: 'fmp', data: { pegRatio: 1 } })), { served: false, source: 'fmp' });
{
  const base = FIX.NVO;
  const odd = { ...base, data: { ...base.data, amounts: { ...base.data.amounts, reason: 'xyz' } } };
  const v = view(odd);
  check('raison inconnue : son code reste sous la ligne, aucune phrase inventée', [row(v, 'enterpriseValue').absenceText, v.reasonText], ['xyz', null]);
}
{
  const base = FIX['NOVO-B.CO'];
  const z = { ...base, data: { ...base.data, amounts: { ...base.data.amounts, totalCash: 0 } } };
  check('zéro servi : un zéro, jamais une absence', [row(view(z), 'totalCash').text.startsWith('0'), row(view(z), 'totalCash').absenceText], [true, null]);
  const n = { ...base, data: { ...base.data, amounts: { ...base.data.amounts, totalDebt: null } } };
  check('null non retenu : « non servi par la source »', row(view(n), 'totalDebt').absenceText, NOT_SERVED_TEXT);
}

// F40 : le multiple EV/EBITDA de la carte Valorisation.
{
  const F40 = load('ratios_ev_ebitda_2026_11_28.json');
  const multiple = (cle) => evEbitdaMultiple(extractRatios(F40[cle]));
  check('TTAN : EBITDA -74 085 000 servi, le multiple -96,285 est retenu', multiple('TTAN'), { value: null, note: EV_EBITDA_NEGATIVE_BASE_NOTE });
  check('EOG : EBITDA positif, le multiple servi', multiple('EOG'), { value: F40.EOG.data.enterpriseToEbitda, note: null });
  check('valeur d’entreprise négative, EBITDA positif : le multiple reste', multiple('ev_negative:EOG'), { value: F40['ev_negative:EOG'].data.enterpriseToEbitda, note: null });
  check('sans bloc `amounts` : base inconnue, rien n’est retiré', multiple('no_amounts:TTAN'), { value: -96.285, note: null });
  check('rien à lire : ni valeur ni phrase', evEbitdaMultiple(null), { value: null, note: null });
}

// F156 (back D229) : deux flux libres, deux lignes.
{
  const F156 = load('flux_libre_2026_12_20.json');
  const flux = (cle) => ['freeCashflow', 'leveredFreeCashflow'].map((k) => row(view(F156[cle]), k).text);
  check('EOG : 7 912 000 000 déposés, 5 560 249 856 chez Yahoo', flux('EOG'), ['7,91 Md $', '5,56 Md $']);
  check('KO : 14 282 000 000 déposés, 4 349 000 192 chez Yahoo', flux('KO'), ['14,28 Md $', '4,35 Md $']);
  check('RIO : pas de flux déposé, celui de Yahoo reste', flux('RIO'), ['—', '3,60 Md $']);
  check('RIO : la raison est dite, jamais « non servi par la source »', row(view(F156.RIO), 'freeCashflow').absenceText, 'Calculé seulement sur des comptes en normes américaines et en dollars.');
}

// 11. Le code servi.
const UTIL = strip(read('src', 'utils', 'infoAmounts.js'));
const BLOCK = strip(read('src', 'components', 'valuation', 'InfoAmountsBlock.jsx'));
const TAB = strip(read('src', 'pages', 'ticker-tabs', 'ValuationTab.jsx'));
const LABELS = strip(read('src', 'components', 'valuation', 'infoAmountsLabels.js'));
check('le lecteur ne recompose pas l’EV (aucune somme ni différence des montants)', /(totalDebt|totalCash|ebitda|enterpriseValue|[cC]ashflow)\s*[-+*/]/.test(UTIL), false);
check('aucune part flottante calculée', /floatShares\s*\//.test(UTIL), false);
check('aucune conversion de devise dans le lecteur', /rate|fx|eurEquivalent/i.test(UTIL), false);
check('le bloc est monté dans l’onglet, sur la requête des ratios', TAB.includes('<InfoAmountsBlock query={ratiosQuery} />'), true);
check('le bloc est hors de la branche des quatre cartes', TAB.indexOf('<InfoAmountsBlock') > TAB.indexOf('<ValuationCard title="Dividendes"'), true);
check('aucune couleur sémantique dans le bloc', /semantic-(positive|negative|warning)/.test(BLOCK), false);
check('aucun tri des montants', /\.sort\(/.test(UTIL + BLOCK), false);
{
  const words = ['sous-évalué', 'surévalué', 'cher', 'bon marché', 'acheter', 'vendre', 'attractif', 'risqué', 'sain', 'fragile'];
  const served = LABELS + BLOCK;
  const hits = words.filter((w) => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(served));
  check('aucun mot de jugement dans les libellés et le bloc', hits, []);
  check('témoin du contrôle : un mot accentué de la liste est bien trouvé', new RegExp('(^|[^\\p{L}])surévalué([^\\p{L}]|$)', 'iu').test('un titre surévalué'), true);
}

console.log(`\n${checks - failures}/${checks} vérifications passent`);
if (failures > 0) {
  console.log(`${failures} échec(s)`);
  process.exit(1);
}
