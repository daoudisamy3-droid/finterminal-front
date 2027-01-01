// Marchés › Indices, la fiche d'un indice sur tout son historique (F192) — vue
// pure, sur les corps de la VRAIE route (`gen_index_detail_2027_01_01.py`).
// `npm run check:index-detail`
import { readFileSync } from 'node:fs';
import { INDEX_DETAIL_CODES, indexCode, indexDetailView } from '../src/utils/indexDetail.js';
import { NAV, PENDING_ROUTES } from '../src/navigation/manifest.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/index_detail_2027_01_01.json'));

let total = 0;
let failed = 0;
function check(name, got, want) {
  total += 1;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failed += 1;
    console.log(`ECHEC ${name} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
  }
}
const flat = (s) => (typeof s === 'string' ? s.replace(/\s/g, ' ') : s);

// S&P 500 : depuis 1928, la pire baisse de 1929-1932. Recoupé au MCP de production le 01/01/2027.
const sp = indexDetailView(FX['^GSPC']);
check('S&P 500 prêt', sp.state, 'ready');
check('S&P 500 nom servi', sp.indexName, 'S&P 500');
check('S&P 500 première séance', sp.firstSession, '26/01/1928');
check('S&P 500 séances', sp.sessions, 24849);
check('S&P 500 séance en cours écartée', sp.excludedPartial, '31/12/2026');
check('S&P 500 pire baisse', flat(sp.drawdown.max), '-86,19 %');
check('S&P 500 pire baisse datée', [sp.drawdown.peak, sp.drawdown.trough], ['16/09/1929', '01/06/1932']);
check('S&P 500 niveau retrouvé', sp.drawdown.recovery, 'niveau d’avant la baisse retrouvé le 22/09/1954');
check('S&P 500 jours jusqu’au niveau retrouvé', flat(sp.recoveryDays), '9 137');
check('S&P 500 10 ans : en baisse sur tous les mois, pas sur les points',
  [sp.rolling[3].negative, sp.rolling[3].n, sp.rolling[3].points.length], [119, 1067, 89]);
check('S&P 500 10 ans : le plus bas daté', [flat(sp.rolling[3].min.value), sp.rolling[3].min.month], ['-9,90 %', '08/1939']);
check('S&P 500 courbe échantillonnée dite', sp.rollingSampled, true);
check('S&P 500 mois en cours à part', [sp.running.month, flat(sp.running.value)], ['12/2026', '-0,18 %']);
check('S&P 500 douze mois du calendrier', sp.months.length, 12);
check('S&P 500 janvier : 98 années', sp.months[0].n, 98);

// La base : celle d'un indice de COURS, jamais celle des ETF sectoriels.
for (const k of ['^GSPC', '^FCHI', '^N225']) {
  const v = indexDetailView(FX[k]);
  check(`${k} base servie telle quelle`, v.basis, "cours de l'indice, dividendes non réinvestis");
  check(`${k} note de saisonnalité servie telle quelle`, v.seasonalityNote, FX[k].data.seasonality.note);
}

// CAC 40 et Nikkei : d'autres places, d'autres débuts.
const cac = indexDetailView(FX['^FCHI']);
check('CAC 40 depuis 1990', [cac.indexName, cac.firstSession, cac.sessions], ['CAC 40', '01/03/1990', 9356]);
check('CAC 40 pire baisse', [flat(cac.drawdown.max), cac.drawdown.peak, cac.drawdown.trough], ['-65,29 %', '04/09/2000', '12/03/2003']);
check('CAC 40 aucune séance en cours', cac.excludedPartial, null);
const nk = indexDetailView(FX['^N225']);
check('Nikkei depuis 1965', [nk.indexName, nk.firstSession], ['Nikkei 225', '05/01/1965']);
check('Nikkei pire baisse datée', [flat(nk.drawdown.max), nk.drawdown.peak, nk.drawdown.trough], ['-81,87 %', '29/12/1989', '10/03/2009']);

// Pannes et formes.
const sans = indexDetailView(FX.SANS_YAHOO);
check('sans Yahoo : raison, jamais un zéro', [sans.state, sans.reason], ['none', 'yfinance_not_configured']);
check('sans Yahoo : phrase d’indice', sans.reasonLabel, 'Le service de cours n’est pas configuré côté serveur : aucune séance n’a été lue.');
check('raison inconnue : aucun libellé, le code reste', indexDetailView({ source: 'none', data: null, unavailable_reason: 'raison_future' }).reasonLabel, null);
check('chargement', indexDetailView(undefined, { isLoading: true }).state, 'pending');
check('panne', indexDetailView(undefined, { isError: true }).state, 'failed');
check('corps sans courbe : illisible', indexDetailView({ source: 'yfinance', data: { symbol: '^GSPC' } }).state, 'failed');

// Le panneau : les douze de la route, le VIX exclu.
check('VIX refusé par la route (422 réel)', FX.HORS_PANNEAU.detail.error, 'unknown_index');
check('les douze codes sont ceux que la route sert',
  [...INDEX_DETAIL_CODES].sort(), FX.HORS_PANNEAU.detail.valid_symbols.map((s) => s.replace('^', '')).sort());
check('codes des lignes de la liste', [indexCode({ symbol: '^GSPC' }), indexCode({ symbol: '^FCHI' }), indexCode({ symbol: '^VIX' }), indexCode({})],
  ['GSPC', 'FCHI', null, null]);

// Aucune prévision, aucun verdict, aucune teinte dans le rendu.
const files = ['src/utils/indexDetail.js', 'src/components/markets/indices/IndexDetail.jsx', 'src/components/markets/indices/indexDetailLabels.js'];
const JUDGE = /\b(prévision|prévoit|attendu|acheter|vendre|surévalué|sous-évalué|bon moment|opportunit)/i;
for (const f of files) {
  const lines = read(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l));
  check(`${f} : aucun mot de prévision ou de jugement hors commentaire`, lines.filter((l) => JUDGE.test(l)), []);
}
check('aucune teinte de gain ou de perte', /semantic-(positive|negative)|pnlTextHex|text-(green|red)-/.test(read('src/components/markets/indices/IndexDetail.jsx')), false);
check('la base est écrite à l’écran', read('src/components/markets/indices/IndexDetail.jsx').includes('Base : {view.basis'), true);

// Câblage : le sous-onglet Indices lit la route, elle n'attend plus ; l'Aperçu ne la lit pas.
const marches = NAV.find((t) => t.key === 'marches');
const sub = (key) => marches?.subs?.find((s) => s.key === key);
check('Indices déclare la route', sub('indices')?.backRoutes.includes('GET /api/v1/markets/indices/{symbol}'), true);
check('Aperçu ne la déclare pas', sub('apercu')?.backRoutes.includes('GET /api/v1/markets/indices/{symbol}'), false);
check('route sortie de PENDING_ROUTES', 'GET /api/v1/markets/indices/{symbol}' in PENDING_ROUTES, false);
const page = read('src/pages/MarketsPage.jsx');
check('seul le sous-onglet Indices ouvre la fiche', [page.split('<IndicesTab detail />').length - 1, page.split('<IndicesTab />').length - 1], [1, 1]);

if (failed) {
  console.log(`${failed} échec(s) sur ${total} vérifications`);
  process.exit(1);
}
console.log(`${total}/${total} vérifications passent`);
