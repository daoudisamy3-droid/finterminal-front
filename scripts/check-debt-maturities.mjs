// Échéancier de la dette (F116) — vue pure, sur la sortie de la vraie route.
// `npm run check:debt-maturities`
import { readFileSync } from 'node:fs';
import { debtMaturitiesView } from '../src/utils/debtMaturities.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/debt_maturities_2026_12_12.json'));
// La série telle que `extractFundamentalsLong` la rend : indexée par année.
const debt = (s) => Object.fromEntries((FX[s].body.data.concepts.long_term_debt?.series ?? []).map((p) => [p.year, p]));
const view = (s) => debtMaturitiesView(FX[s].body.data.debt_maturities, debt(s));

let total = 0;
let failed = 0;
function check(name, got, want) {
  total += 1;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failed += 1;
    console.log(`ECHEC ${name} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
  }
}
// Les espaces de milliers et de décimales de Intl ne sont pas des espaces simples.
const flat = (s) => (s === null || s === undefined ? s : s.replace(/\s/g, ' '));
const amounts = (v) => v.rows.map((r) => flat(r.amount));

const kex = view('KEX');
check('KEX contenu', kex.state, 'content');
check('KEX six tranches', kex.rows.length, 6);
check('KEX fins de période, depuis la clôture', kex.rows.map((r) => r.until),
  ['12/2026', '12/2027', '12/2028', '12/2029', '12/2030', null]);
check('KEX clôture et retard', [kex.end, kex.lagYears, kex.family], ['31/12/2025', 0, 'fixed']);
check('KEX zéro publié reste un montant', amounts(kex)[3].startsWith('0'), true);
check('KEX aucune tranche absente', kex.rows.some((r) => r.amount === '—'), false);
check('KEX devise', amounts(kex)[1].includes('$'), true);

check('JPM périodes glissantes', view('JPM').family, 'rolling');

const oxy = view('OXY');
check('OXY un exercice de retard', [oxy.end, oxy.latestEnd, oxy.lagYears], ['31/12/2024', '31/12/2025', 1]);
check('OXY tranches absentes : tiret, jamais 0', amounts(oxy).slice(4), ['—', '—']);
check('OXY dette du dernier bilan rappelée', typeof oxy.latestDebt, 'string');
check('à jour : pas de rappel du bilan', view('KEX').latestDebt, null);

// TTAN (D153) : échéancier retiré, la phrase cite les deux clôtures et le zéro publié.
const ttan = view('TTAN');
check('TTAN sans échéancier', [ttan.state, ttan.rows], ['none', []]);
check('TTAN raison servie', FX.TTAN.body.data.debt_maturities.reason, 'long_term_debt_zero_at_latest_close');
check('TTAN dernier échéancier daté', ttan.reason.includes('31/01/2025'), true);
check('TTAN bilan du zéro daté', ttan.reason.includes('31/01/2026'), true);
check('TTAN pas « pas de dette »', /pas de dette|aucune dette/i.test(ttan.reason), false);
check('TTAN pas la phrase par défaut', ttan.reason.includes('non servi'), false);

for (const [symbol, reason] of [
  ['EOG', 'first_year_not_filed'],
  ['XOM', 'first_year_not_filed'],
  ['RIO', 'ifrs_schedule_not_read'],
  ['RGLD', 'schedule_elapsed'],
  ['TMDX', 'no_schedule_filed'],
  ['AIXA.DE', 'source_without_schedule'],
]) {
  const v = view(symbol);
  check(`${symbol} sans échéancier`, [v.state, v.rows], ['none', []]);
  check(`${symbol} raison servie`, FX[symbol].body.data.debt_maturities.reason, reason);
  check(`${symbol} raison en français, sans code`, v.reason.length > 20 && !v.reason.includes('_'), true);
}
check('pas déposé n’est pas pas de dette', view('TMDX').reason.includes('ne veut pas dire'), true);
check('EOG date du dernier échéancier citée', view('EOG').reason.includes('/20'), true);
check('raison inconnue : rien de la machine à l’écran',
  debtMaturitiesView({ reason: 'new_machine_code' }).reason.includes('_'), false);
check('bloc absent', debtMaturitiesView(null).state, 'absent');
check('bloc sans tranches', debtMaturitiesView({ reason: null }).state, 'absent');

const files = [
  'src/utils/debtMaturities.js',
  'src/components/fundamentals/debtMaturitiesLabels.js',
  'src/components/fundamentals/DebtMaturitiesCard.jsx',
];
const WORDS = /\b(alerte|suspect|élevée?|faible|inquiétant|signal|acheter|vendre|confortable|solide|fragile|risque)\b/i;
for (const f of files) {
  const code = read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  check(`${f} sans mot de jugement`, code.match(WORDS)?.[0] ?? null, null);
  check(`${f} sans couleur de gain`, /semantic-(positive|negative)|#[0-9a-fA-F]{6}/.test(code), false);
  check(`${f} sans total`, /reduce\(|\btotal\b/i.test(code), false);
}

const pkg = JSON.parse(read('package.json'));
check('check:debt-maturities déclaré', pkg.scripts['check:debt-maturities'], 'node scripts/check-debt-maturities.mjs');
check('le normaliseur passe le bloc', read('src/utils/tickerData.js').includes('debtMaturities: d.debt_maturities ?? null'), true);
check('la vue monte le bloc', read('src/pages/ticker-tabs/FundamentalsTab.jsx').includes('block={data.debtMaturities}'), true);

console.log(failed ? `${failed}/${total} vérifications en échec` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
