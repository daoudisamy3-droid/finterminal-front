/**
 * Vérification du bloc « Frais et rendements publiés des fonds halal US »
 * (Portefeuille › Performance, R52-2), sur `GET /portfolio/halal-etf-costs`
 * (back #545).
 *
 * Entrées :
 *  - `scripts/fixtures/halal_etf_costs_2026_11_24.json`, sorti de la VRAIE
 *    route du back, application montée dans le processus, vrai
 *    `EDGARService` (contact SEC du poste) ; SEC muette SIMULÉE (503) —
 *    `gen_halal_etf_costs_2026_11_24.py`.
 *  - `scripts/fixtures/halal_etf_costs_prod_2026_11_24.json`, extrait du corps
 *    servi par la PRODUCTION, lu au MCP le même jour (SPUS, UMMA, AMAPX).
 *
 * Aucun payload écrit à la main : les cas absents (classe illisible, frais
 * ambigu, indice non attribuable, rapport ancien, raison inconnue) sont
 * DÉRIVÉS d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-halal-etf-costs.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { halalEtfCostsView, indexReturnFor, returnsAt } from '../src/utils/halalEtfCosts.js';
import { formatCurrency, formatPercent } from '../src/utils/format.js';
import {
  EXPENSE_KINDS,
  EXPENSE_REASONS,
  FORBIDDEN_HALAL_ETF_COSTS_WORDS,
  HALAL_ETF_COSTS_MEANINGS,
  INDEX_LABEL_REASONS,
  INDEX_REASONS,
  ROW_REASONS,
  SALES_LOADS,
} from '../src/components/portfolio/halalEtfCostsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'halal_etf_costs_2026_11_24.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'halal_etf_costs_prod_2026_11_24.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => halalEtfCostsView(body);
const pct = (v, withSign = true) => formatPercent(v, { alreadyPercent: true, withSign });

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
section('Les fixtures sont celles qu’on croit');

check('deux cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')), ['served', 'sec_unavailable']);
check('la provenance nomme la vraie route et le contact SEC', ['vraie route', 'contact SEC du poste'].every((s) => FX._provenance.includes(s)), true);
check('enveloppe { source, family, data }', [FX.served.source, FX.served.family, Array.isArray(FX.served.data.funds)], ['sec_ncsr', 'halal_etf_costs', true]);
check('SEC muette : la route entière sort en 503', FX.sec_unavailable._http_status, 503);
const bySymbol = Object.fromEntries(FX.served.data.funds.map((f) => [f.symbol, f]));
for (const p of PROD.data.funds) {
  check(`${p.symbol} : la ligne de la vraie route = celle de PRODUCTION, champ pour champ`, bySymbol[p.symbol], p);
}
check('compteurs et sens identiques à la production',
  [FX.served.data.funds_read, FX.served.data.meaning, FX.served.data.expense_ratio_kind, FX.served.data.as_of],
  [PROD.data.funds_read, PROD.data.meaning, PROD.data.expense_ratio_kind, PROD.data.as_of]);

// =============================================================================
section('Les quatre états');

check('chargement', halalEtfCostsView(undefined, { isLoading: true }).state, 'pending');
check('erreur (503)', halalEtfCostsView(undefined, { isError: true }).state, 'failed');
check('chargement passe avant l’erreur', halalEtfCostsView(undefined, { isLoading: true, isError: true }).state, 'pending');
const sansListe = clone(FX.served);
delete sansListe.data.funds;
check('corps sans liste de fonds', view(sansListe).state, 'malformed');
check('réponse nulle', view(null).state, 'malformed');
check('contenu', view(FX.served).state, 'content');

// =============================================================================
section('Les onze classes, dans l’ordre servi');

const v = view(FX.served);
check('onze classes, ordre servi jamais retrié', v.funds.map((f) => f.symbol),
  ['SPUS', 'HLAL', 'UMMA', 'AMAGX', 'AMIGX', 'AMANX', 'AMINX', 'AMDWX', 'AMIDX', 'AMAPX', 'AMIPX']);
check('compteur SERVI (11 sur 11)', [v.fundsRead, v.fundsServed], [11, 11]);
check('clés distinctes', new Set(v.funds.map((f) => f.key)).size, 11);
check('sens servi traduit', v.meaningText, HALAL_ETF_COSTS_MEANINGS.published_costs_and_past_returns_at_the_report_date_not_a_ranking);
check('nature du frais traduite', v.kindText, EXPENSE_KINDS.actual_paid_over_the_fiscal_year_not_the_prospectus_ratio);
check('rendements passés dits passés', v.returnsArePast, true);
check('exercices à deux dates (SPUS au 30/11/2025, les autres au 31/05/2026) : la phrase s’affiche', v.periodsDiffer, true);
check('aucune classe indisponible', v.funds.map((f) => f.unavailableCode), Array(11).fill(null));

// =============================================================================
section('Frais : déjà en pour cent, jamais multipliés');

const spus = v.funds[0];
check('SPUS : 0,45 % (servi 0.45)', [spus.expenseRatioPct, pct(spus.expenseRatioPct, false)], [0.45, '0,45 %']);
check('SPUS : 50 $ pour 10 000 $', formatCurrency(spus.paidPer10kUsd, 'USD', 0), '$ 50');
check('AMDWX : 1,12 %, 142 $', [pct(v.funds[7].expenseRatioPct, false), v.funds[7].paidPer10kUsd], ['1,12 %', 142]);
check('chaque frais affiché = le champ servi', v.funds.map((f) => f.expenseRatioPct), FX.served.data.funds.map((f) => f.expense_ratio_pct));
check('nom de SP Funds resserré, rien d’autre', spus.fundName, 'SP Funds S&P 500 Sharia Industry Exclusions ETF');
check('Amana : classe de parts servie', [v.funds[3].fundName, v.funds[3].className], ['Amana Growth Fund', 'INVESTOR SHARES']);

// =============================================================================
section('Rendements par horizon, indice large sur la MÊME période');

check('SPUS : 1 an +20,37 %, 5 ans +17,33 %, pas de 10 ans', [
  returnsAt(spus, '1y').map((r) => pct(r.returnPct)), returnsAt(spus, '5y').map((r) => pct(r.returnPct)), returnsAt(spus, '10y').length,
], [['+20,37 %'], ['+17,33 %'], 0]);
check('SPUS : depuis le lancement le 17/12/2019', returnsAt(spus, 'other').map((r) => [r.start, r.returnPct]), [['2019-12-17', 18.33]]);
check('SPUS : deux indices larges servis, libellés déposés', spus.indexes.map((i) => i.label),
  ['S&P 500 Shariah Industry Exclusions Index', 'S&P 500® Total Return Index']);
check('SPUS : indice S&P 500 sur la période 1 an = +15,00 %', pct(indexReturnFor(spus.indexes[1], returnsAt(spus, '1y')[0])), '+15,00 %');
check('SPUS : indice charia sur 5 ans = +16,73 %', indexReturnFor(spus.indexes[0], returnsAt(spus, '5y')[0]), 16.73);
const umma = v.funds[2];
check('UMMA : pas de 5 ans servi, aucun inventé', returnsAt(umma, '5y').length, 0);
check('UMMA : indice MSCI ACWI ex USA, +32,77 % sur 1 an', [umma.indexes[0].label, indexReturnFor(umma.indexes[0], returnsAt(umma, '1y')[0])],
  ['MSCI AC WORLD INDEX ex USA Net (USD)', 32.77]);
const amapx = v.funds[9];
check('AMAPX : indice à -1,58 % sur 5 ans, signe servi', pct(indexReturnFor(amapx.indexes[0], returnsAt(amapx, '5y')[0])), '-1,58 %');
check('Amana : indice sans nom déposé, phrase et non code', [amapx.indexes[0].label, amapx.indexes[0].labelReasonText],
  [null, INDEX_LABEL_REASONS.no_label_in_filing]);
check('les huit classes Amana : aucun libellé, toutes la même phrase', v.funds.slice(3).map((f) => f.indexes[0].labelReasonCode),
  Array(8).fill('no_label_in_filing'));
check('Amana : « sans frais d’entrée » traduit', amapx.returns.map((r) => r.salesLoadText), Array(3).fill(SALES_LOADS.without));
check('SPUS : aucune mention de frais d’entrée (non servie)', spus.returns.map((r) => r.salesLoadText), [null, null, null]);
check('un indice sur une AUTRE période ne se met pas en regard', indexReturnFor(spus.indexes[0], { start: '2020-01-01', end: '2025-11-30' }), null);
check('rapport, date et lien servis', [spus.periodEnd, spus.filingDate, spus.ageDays, spus.url], ['2025-11-30', '2026-02-09', 359, FX.served.data.funds[0].url]);
check('aucun rapport ancien', v.funds.map((f) => f.stale), Array(11).fill(false));

// =============================================================================
section('Cas dérivés d’un corps réel');

const illisible = clone(FX.served);
Object.assign(illisible.data.funds[1], { unavailable_reason: 'document_unreadable', expense_ratio_pct: null, returns: [], broad_indexes: [] });
const il = view(illisible).funds[1];
check('classe illisible : sa raison, aucun frais inventé', [il.unavailableText, il.expenseRatioPct, il.returns.length], [ROW_REASONS.document_unreadable, null, 0]);
const ambigu = clone(FX.served);
Object.assign(ambigu.data.funds[0], { expense_ratio_pct: null, expense_ratio_unavailable_reason: 'expense_ratio_ambiguous' });
check('frais ambigu : null + sa raison, jamais 0,00 %', [view(ambigu).funds[0].expenseRatioPct, view(ambigu).funds[0].expenseReasonText],
  [null, EXPENSE_REASONS.expense_ratio_ambiguous]);
const nonAttribuable = clone(FX.served);
Object.assign(nonAttribuable.data.funds[2], { broad_indexes: [], index_unavailable_reason: 'index_not_attributable' });
check('indice non attribuable : la phrase, aucun indice', [view(nonAttribuable).funds[2].indexes.length, view(nonAttribuable).funds[2].indexReasonText],
  [0, INDEX_REASONS.index_not_attributable]);
const ancien = clone(FX.served);
Object.assign(ancien.data.funds[0], { stale: true, age_days: 520 });
check('rapport ancien : signalé, l’âge servi', [view(ancien).funds[0].stale, view(ancien).funds[0].ageDays], [true, 520]);
const staleTexte = clone(FX.served);
staleTexte.data.funds[0].stale = 'true';
check('stale non booléen : null, n’affirme rien', view(staleTexte).funds[0].stale, null);
const raison = clone(FX.served);
raison.data.funds[4].unavailable_reason = 'raison_future';
check('raison inconnue : son code, aucune phrase', [view(raison).funds[4].unavailableCode, view(raison).funds[4].unavailableText], ['raison_future', null]);
const proto = clone(FX.served);
proto.data.funds[4].unavailable_reason = 'toString';
check('raison au nom d’une propriété d’objet : aucune phrase', view(proto).funds[4].unavailableText, null);
const sens = clone(FX.served);
sens.data.meaning = 'sens_futur';
check('sens inconnu : son code, aucune phrase', [view(sens).meaningCode, view(sens).meaningText], ['sens_futur', null]);
const nonResolus = clone(FX.served);
nonResolus.data.unresolved_symbols = ['UMMA'];
check('symboles non résolus servis', view(nonResolus).unresolved, ['UMMA']);
const memeDate = clone(FX.served);
memeDate.data.funds = memeDate.data.funds.slice(1);
check('une seule date de clôture : pas de phrase sur les périodes', view(memeDate).periodsDiffer, false);
const compteur = clone(FX.served);
compteur.data.funds_read = null;
check('compteur absent : null, jamais recompté', view(compteur).fundsRead, null);

// =============================================================================
section('Le code ne juge pas, ne trie pas, ne multiplie pas');

const SRC = ['src/components/portfolio/HalalEtfCostsCard.jsx', 'src/utils/halalEtfCosts.js', 'src/components/portfolio/halalEtfCostsLabels.js'];
const stripComments = (s) => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const code = SRC.map((f) => stripComments(read(f))).join('\n');
const codeSansListe = code.replace(/export const FORBIDDEN_HALAL_ETF_COSTS_WORDS = \[[\s\S]*?\];/, '').toLowerCase();
for (const w of FORBIDDEN_HALAL_ETF_COSTS_WORDS) {
  check(`mot interdit absent : « ${w} »`, codeSansListe.includes(w), false);
}
check('aucun tri ni classement', /\.sort\(|\.toSorted\(|\brank\w*\s*[(=]/i.test(code), false);
check('aucune multiplication d’un pourcentage', /(pct|Pct|percent)\w*\s*\*|\*\s*100/.test(code), false);
check('aucun recomptage (reduce, length sur les lus)', /reduce\(|unavailableCode\s*===\s*null\)\.length/.test(code), false);
check('aucun repli d’une valeur sur 0', /\?\?\s*0\b|\|\|\s*0\b/.test(code), false);
check('aucun seuil d’âge recopié du back', /\b495\b/.test(code), false);
check('aucune couleur sémantique, icône de validation ni flèche',
  /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|ShieldCheck|CheckCircle|BadgeCheck|ArrowUp|ArrowDown|#[0-9a-f]{3,6}\b/i.test(code), false);
check('aucun `Boolean(` sur un tri-état', /Boolean\(/.test(code), false);

// =============================================================================
section('Branchement');

const page = read('src/pages/PortfolioPage.jsx');
check('carte importée et montée au défilement après le benchmark', [
  /import HalalEtfCostsCard/.test(page),
  /<BenchmarkSection active \/>[\s\S]*<LazySection id="performance-frais-fonds-halal">\s*\{\(visible\) => <HalalEtfCostsCard active=\{visible\} \/>\}/.test(page),
], [true, true]);
const api = read('src/lib/api.js');
check('fetcher sur la route', /fetchHalalEtfCosts[\s\S]{0,120}'\/api\/v1\/portfolio\/halal-etf-costs'/.test(api), true);
const manifest = read('src/navigation/manifest.js');
check('route déclarée au sous-onglet Performance', /key: 'performance'[\s\S]*?get\(`\$\{P\}\/halal-etf-costs`\)[\s\S]*?\]/.test(manifest), true);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
