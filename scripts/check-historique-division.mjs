/**
 * F101 : un historique amputé par une division d'actions est dit avec la phrase
 * du serveur (503 `history_truncated`, back D134). `npm run check:historique-division`.
 * Corps des VRAIES routes : `gen_historique_division_2026_12_07.py`. Le rendu de
 * chaque bloc est dans `tests/historiqueDivision.test.jsx`.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tearSheetView } from '../src/utils/tearSheet.js';
import { chartNotes, technicalsView } from '../src/utils/technicals.js';
import { retryUnlessTruncated, truncatedDetail, TRUNCATED_FALLBACK } from '../src/utils/truncatedHistory.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const F = JSON.parse(read('scripts/fixtures/historique_division_2026_12_07.json'));
const errorOf = (k) => ({ response: { status: F[k].http_status, data: F[k].body } });

let total = 0;
let failed = 0;
function check(label, actual, expected = true) {
  total += 1;
  if (JSON.stringify(actual) === JSON.stringify(expected)) return;
  failed += 1;
  console.error(`ECHEC ${label}\n  attendu ${JSON.stringify(expected)}\n  obtenu  ${JSON.stringify(actual)}`);
}

// --- La phrase servie, telle quelle, et aucune relance.
const AMPUTES = [
  'ohlcv', 'ohlcv_semaine', 'technicals', 'volatility', 'volatility_cones', 'risk_metrics',
  'technicals_veille', 'technicals_sans_calendrier',
];
for (const k of AMPUTES) {
  check(`${k} : phrase servie`, truncatedDetail(errorOf(k)), F[k].body.detail);
  check(`${k} : aucune relance`, retryUnlessTruncated(0, errorOf(k)), false);
}
check('veille : division nommée', F.technicals_veille.body.detail.includes('1 pour 10 datée du 08/12/2026'));
check('sans calendrier : aucune division affirmée', /Division d'actions/.test(truncatedDetail(errorOf('technicals_sans_calendrier'))), false);

// --- Toute autre erreur garde son message et sa relance.
for (const k of ['technicals_panne', 'inconnu']) {
  check(`${k} : pas une amputation`, truncatedDetail(errorOf(k)), null);
  check(`${k} : une relance`, [0, 1].map((n) => retryUnlessTruncated(n, errorOf(k))), [true, false]);
}
check('réseau coupé', truncatedDetail(new Error('Network Error')), null);
check('aucune erreur', truncatedDetail(null), null);
const muet = errorOf('technicals');
muet.response.data = { error: 'history_truncated', detail: null };
check('phrase absente : aucune cause inventée', truncatedDetail(muet), TRUNCATED_FALLBACK);

// --- Les indicateurs techniques.
const tech = (k) => technicalsView(undefined, { isLoading: false, isError: true, error: errorOf(k) });
check('indicateurs : phrase servie', chartNotes(tech('technicals'), null), [F.technicals.body.detail]);
check('indicateurs en panne : état inchangé', tech('technicals_panne').state, 'error');

// --- La fiche synthèse : volatilité, bêta, plus forte baisse.
const sheet = tearSheetView(F.tear_sheet.body);
const risk = sheet.rubrics.find((r) => r.key === 'risk').rows;
check('fiche : trois chiffres de risque', risk.map((r) => r.key).sort(), ['beta', 'max_drawdown', 'volatility']);
for (const r of risk) {
  check(`fiche ${r.key} : raison`, r.reasonText, 'Historique de cours incomplet chez la source.');
  check(`fiche ${r.key} : division nommée`, r.toolDetail.includes('3 pour 1 datée du 07/12/2026'));
}
check('fiche : aucun outil dit « sans réponse »', sheet.toolsUnavailable, []);
const panne = structuredClone(F.tear_sheet.body);
panne.data.tools.ticker_volatility.error = null;
const enPanne = tearSheetView(panne);
check('fiche : une vraie panne reste dite', enPanne.toolsUnavailable.map((t) => t.key), ['ticker_volatility']);
check(
  'fiche : et garde sa phrase',
  enPanne.rubrics.find((r) => r.key === 'risk').rows.find((r) => r.key === 'volatility').reasonCode,
  'tool_unavailable'
);

// --- Chaque bloc lit la phrase servie ; aucun n'écrit de division en dur.
for (const p of [
  'src/components/overview/PriceChart.jsx',
  'src/components/prices/PerformanceTable.jsx',
  'src/components/prices/PricesChart.jsx',
  'src/components/prices/VolatilityCard.jsx',
  'src/components/risk/VolatilityConesCard.jsx',
  'src/pages/ticker-tabs/RiskTab.jsx',
]) {
  const src = read(p);
  check(`${p} : lit la phrase`, src.includes('truncatedDetail('));
  check(`${p} : rien en dur`, /[Dd]ivision d|history_truncated/.test(src), false);
}
check('relance commune', read('src/lib/queryClient.js').includes('retry: retryUnlessTruncated'));
for (const h of ['OHLCV', 'Technicals', 'Volatility', 'VolatilityCones', 'RiskMetrics']) {
  check(`useTicker${h} : pas de relance à part`, /^\s*retry:/m.test(read(`src/hooks/useTicker${h}.js`)), false);
}

console.log(failed ? `${failed} échec(s) sur ${total}` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
