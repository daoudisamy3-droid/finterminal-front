/**
 * F100 : le plus haut et le plus bas sur un an disent leur base
 * (`high_low_52w_basis`, back D133). `npm run check:base-52-semaines`.
 * Corps des VRAIES routes : `gen_base_52_semaines_2026_12_07.py`.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contractView } from '../src/utils/globalScreener.js';
import { tearSheetView } from '../src/utils/tearSheet.js';
import { extractQuote } from '../src/utils/tickerData.js';
import { watchlistView } from '../src/utils/watchlist.js';
import { yearRangeGroups, yearRangeLine, yearRangeNote } from '../src/utils/yearRange.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const F = JSON.parse(read('scripts/fixtures/base_52_semaines_2026_12_07.json'));
const body = (k) => F[k].body;

let total = 0;
let failed = 0;
function check(label, actual, expected = true) {
  total += 1;
  if (JSON.stringify(actual) === JSON.stringify(expected)) return;
  failed += 1;
  console.error(`ECHEC ${label}\n  attendu ${JSON.stringify(expected)}\n  obtenu  ${JSON.stringify(actual)}`);
}

const SEANCE = 'Plus haut et plus bas sur 52 semaines : touchés en séance, pas en clôture.';
const CLOTURE = 'Plus haut et plus bas sur 52 semaines : ceux des clôtures, pas des cours touchés en séance.';

// --- La cotation : la clé traverse le normaliseur, les valeurs ne bougent pas.
const q = extractQuote(body('quote'));
check('quote : base', q.yearRangeBasis, 'intraday');
check('quote : plus haut servi', q.yearHigh, body('quote').data[0].yearHigh);
check('quote : phrase', yearRangeLine(q.yearRangeBasis, q.yearRangeBasisReason), SEANCE);
const fmp = extractQuote(body('quote_fmp'));
check('FMP : base null', fmp.yearRangeBasis, null);
check('FMP : raison', fmp.yearRangeBasisReason, 'basis_not_measured_for_source');
const fmpLine = yearRangeLine(fmp.yearRangeBasis, fmp.yearRangeBasisReason);
check('FMP : non établi', fmpLine.includes('non établi (pas mesuré pour cette source)'));

// --- La liste suivie et la présélection mondiale : base sur l'enveloppe.
const w = watchlistView(body('watchlist'));
check('watchlist : phrase', yearRangeLine(w.yearRangeBasis, w.yearRangeBasisReason), CLOTURE);
const s = contractView(body('screener'));
check('screener : phrase', yearRangeLine(s.yearRangeBasis, s.yearRangeBasisReason), SEANCE);
check('watchlist sans payload', watchlistView(null).yearRangeBasis, null);
check('screener sans payload', contractView(null).yearRangeBasis, null);

// Les deux bases d'un même titre diffèrent vraiment (ARDX).
const ardx = body('watchlist').items.find((i) => i.symbol === 'ARDX');
check('ARDX : séance au-dessus des clôtures', q.yearHigh > ardx.high_52w);

// --- La fiche synthèse : une note sous chacun des deux chiffres.
const price = (payload) => tearSheetView(payload).rubrics.find((r) => r.key === 'price').rows;
const notesOf = (payload, key) => price(payload).find((r) => r.key === key).notes;
for (const key of ['high_52w', 'low_52w']) {
  check(`fiche ${key}`, notesOf(body('tear_sheet'), key), ['touché en séance, pas en clôture']);
}
const avant = structuredClone(body('tear_sheet'));
for (const key of ['high_52w', 'low_52w']) {
  delete avant.data.rubrics.price[key].high_low_52w_basis;
  delete avant.data.rubrics.price[key].high_low_52w_basis_unavailable_reason;
}
check('fiche d’avant D133 : aucune note', notesOf(avant, 'high_52w'), []);
const vide = structuredClone(body('tear_sheet'));
vide.data.rubrics.price.high_52w.value = null;
check('fiche : valeur absente, aucune note de base', notesOf(vide, 'high_52w'), []);

// --- Les marchés : base par ligne.
const items = (k) => Object.entries(body(k).data).map(([label, entry]) => ({ label, entry }));
for (const k of ['indices', 'forex', 'commodities']) {
  const g = yearRangeGroups(items(k));
  check(`${k} : un seul groupe`, g.length, 1);
  check(`${k} : toutes les lignes`, g[0].all);
  check(`${k} : clôtures`, g[0].text.startsWith('ceux des clôtures (cours du moment compris)'));
}
for (const k of ['forex_sans_heures', 'commodities_sans_contrat']) {
  const g = yearRangeGroups(items(k));
  check(`${k} : un seul groupe`, g.length, 1);
  check(`${k} : non établi`, g[0].text.includes('non établi'));
  check(`${k} : aucun code brut`, /_/.test(g[0].text), false);
}

// --- Absence et codes inconnus.
check('rien de servi : rien', yearRangeLine(undefined, undefined), null);
check('note : rien de servi', yearRangeNote(null, null), null);
check('groupes : rien de servi', yearRangeGroups([{ label: 'X', entry: { high_52w: 1 } }]), []);
check('groupes : liste absente', yearRangeGroups(undefined), []);
check('base inconnue écrite telle quelle', yearRangeLine('vwap', null).includes('base servie « vwap »'));
check('raison inconnue écrite telle quelle', yearRangeLine(null, 'autre_raison').includes('non établi (autre_raison)'));

// --- Chaque écran lit la base servie, aucun ne l'écrit en dur.
const ECRANS = {
  'src/components/ticker/TickerHeader.jsx': '<YearRangeLine',
  'src/components/prices/TechnicalStats.jsx': '<YearRangeLine',
  'src/components/portfolio/WatchlistSection.jsx': '<YearRangeLine',
  'src/components/screener/GlobalScreenerPanel.jsx': '<YearRangeLine',
  'src/components/markets/indices/IndicesTable.jsx': '<YearRangeNote',
  'src/components/markets/forex/ForexTable.jsx': '<YearRangeNote',
  'src/components/markets/forex/EurUsdHero.jsx': '<YearRangeNote',
  'src/components/markets/commodities/CommoditiesTab.jsx': '<YearRangeNote',
};
for (const [path, tag] of Object.entries(ECRANS)) {
  const src = read(path);
  check(`${path} : rend la base`, src.includes(tag));
  check(`${path} : pas de base en dur`, /basis="|'intraday'|touchés? en séance/.test(src), false);
}

console.log(failed ? `${failed} échec(s) sur ${total}` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
