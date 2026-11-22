/**
 * Marchés › Secteurs — carte des performances (F14) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/markets_sector_performance_2026_11_20.json`, produite par
 * la vraie route `GET /api/v1/markets/sector-performance` du back (`#401`) avec
 * les vrais `YFinanceService` et `YahooDiscoveryService` (réseau réel), cinq cas
 * dérivés d'une modification chacun et un cas sans service
 * (`gen_markets_sector_performance_2026_11_20.py`). Rien n'est écrit à la main.
 * `markets_sector_performance_prod_2026_11_20.json` : le corps de production lu
 * au MCP le même soir ; ses 44 valeurs et dates sont épinglées égales au cas REEL.
 *
 *     node scripts/check-markets-sector-performance.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  dayDisplay,
  horizonReasonLabel,
  sectorPerformanceView,
  tileTone,
} from '../src/utils/marketsSectorPerformance.js';
import {
  HORIZONS,
  RESPONSE_REASON_LABELS,
  WEIGHT_REASON_LABELS,
} from '../src/components/markets/sectorPerformance/sectorPerformanceLabels.js';
import { divergingFill, DIVERGING } from '../src/components/markets/palette.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'markets_sector_performance_2026_11_20.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'markets_sector_performance_prod_2026_11_20.json'), 'utf-8'));
const FILES = [
  'src/utils/marketsSectorPerformance.js',
  'src/components/markets/sectorPerformance/sectorPerformanceLabels.js',
  'src/components/markets/sectorPerformance/SectorPerformanceMap.jsx',
  'src/hooks/useMarketsSectorPerformance.js',
];
const SRC = FILES.map((p) => readFileSync(join(HERE, '..', p), 'utf-8'));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const ok = { isLoading: false, isError: false };
const bySym = (v) => Object.fromEntries(v.tiles.map((t) => [t.symbol, t]));
const PANEL = ['XLB', 'XLC', 'XLE', 'XLF', 'XLI', 'XLK', 'XLP', 'XLRE', 'XLU', 'XLV', 'XLY'];

console.log('Cas réel, séance');
const day = sectorPerformanceView(FX.REEL, ok, 'day');
const d = bySym(day);
check('état ready, source yfinance', [day.state, day.source], ['ready', 'yfinance']);
check('onze cases dans l’ordre servi, jamais retriées', day.tiles.map((t) => t.symbol), PANEL);
check('dernière séance complète commune 18/11/2026', day.asOf, '18/11/2026');
check('base servie : rendement, distributions réinvesties', day.basis, 'rendement, distributions réinvesties');
check('définition servie de l’horizon', day.horizonDefinition, 'séance qui précède D');
check('XLE −3,27 % depuis le 17/11/2026', [d.XLE.valueDisplay, d.XLE.refDate], ['-3,27 %', '17/11/2026']);
check('XLY +1,79 %', d.XLY.valueDisplay, '+1,79 %');
check('séance du 19/11 en cours, écartée et dite', d.XLB.excludedPartial, '19/11/2026');
check('aucune case ne redit sa date quand elle est la date commune', day.tiles.some((t) => t.dDiffers), false);
check('échelle = plus grand |écart| de la séance (XLE)', [day.scaleMaxAbs, day.scaleDisplay], [0.03267, '3,27 %']);
check('XLE au pôle bas, intensité 1', d.XLE.tone, { side: 'below', intensity: 1 });
check('XLY au-dessus de zéro, intensité 0,5489',
  [d.XLY.tone.side, Math.round(d.XLY.tone.intensity * 10000) / 10000], ['above', 0.5489]);

console.log('\nCas réel, un an : l’échelle change avec la période');
const yr = bySym(sectorPerformanceView(FX.REEL, ok, 'year'));
check('XLE +38,45 % depuis le 18/11/2025', [yr.XLE.valueDisplay, yr.XLE.refDate], ['+38,45 %', '18/11/2025']);
check('XLE au pôle haut sur un an, au pôle bas sur la séance', [yr.XLE.tone.side, yr.XLE.tone.intensity], ['above', 1]);
check('XLC négatif sur un an', [yr.XLC.valueDisplay, yr.XLC.tone.side], ['-4,40 %', 'below']);
check('quatre périodes, une requête : la vue change sans autre corps',
  HORIZONS.map((h) => sectorPerformanceView(FX.REEL, ok, h).tiles.length), [11, 11, 11, 11]);
check('période inconnue → séance', sectorPerformanceView(FX.REEL, ok, 'decennie').horizon, 'day');

console.log('\nPoids Yahoo');
check('poids servis tels quels, sans signe (XLK 30,32 %)', [d.XLK.weightDisplay, d.XLK.weightReason], ['30,32 %', null]);
check('libellé du poids servi', day.weightLabel, 'part du marché US, taxonomie Yahoo');
check('avertissement de la source rendu tel quel', day.weightDisclaimer, FX.REEL.weight_disclaimer);
const mute = sectorPerformanceView(FX.SECTEURS_MUETS, ok, 'day');
check('sept secteurs muets : aucun poids, raison nommée sur les onze',
  [mute.tiles.every((t) => t.weight === null), new Set(mute.tiles.map((t) => t.weightReason)).size, mute.tiles[0].weightReason],
  [true, 1, 'yahoo_sector_unreachable']);
check('le compte des secteurs muets est servi (7)', mute.unreachableSectors.length, 7);
check('les performances restent servies quand les poids tombent', bySym(mute).XLE.valueDisplay, '-3,27 %');

console.log('\nProduction (MCP, 2026-11-20) : mêmes chiffres, poids non servis');
const prod = sectorPerformanceView(PROD, ok, 'day');
const sameValues = PANEL.every((s) => HORIZONS.every((h) => {
  const a = FX.REEL.data.sectors.find((r) => r.symbol === s).horizons[h];
  const b = PROD.data.sectors.find((r) => r.symbol === s).horizons[h];
  return a.value === b.value && a.ref_date === b.ref_date;
}));
check('44 valeurs et dates de référence identiques au cas réel', sameValues, true);
check('production : 7 secteurs Yahoo muets, aucun poids', [prod.unreachableSectors.length, prod.tiles.every((t) => t.weight === null)], [7, true]);

console.log('\nAbsences nommées, jamais un zéro');
const etf = bySym(sectorPerformanceView(FX.ETF_MUET, ok, 'day'));
check('XLRE muet : case gardée, raison servie, aucune valeur',
  [etf.XLRE.served, etf.XLRE.rowReason, etf.XLRE.rowReasonLabel, etf.XLRE.value, etf.XLRE.tone],
  [false, 'yfinance_unreachable', 'Source injoignable à la lecture', null, null]);
check('dix fonds servis sur onze dit', [sectorPerformanceView(FX.ETF_MUET, ok).served, sectorPerformanceView(FX.ETF_MUET, ok).of], [10, 11]);
const dd = sectorPerformanceView(FX.D_DIFFERE, ok, 'day');
check('dernières séances différentes : pas de date commune, raison dite',
  [dd.asOf, dd.asOfReason], [null, 'd_differs_between_etfs']);
check('XLU dit sa propre dernière séance (17/11), les autres la leur',
  [bySym(dd).XLU.d, bySym(dd).XLU.dDiffers, bySym(dd).XLB.d], ['17/11/2026', true, '18/11/2026']);
const hc = bySym(sectorPerformanceView(FX.HORIZON_COURT, ok, 'year'));
check('XLC sur un an : null, borne et manque servis',
  [hc.XLC.value, hc.XLC.horizonReason, hc.XLC.horizonReasonLabel],
  [null, 'window_starts_after_bound', 'Série trop courte pour cet horizon : borne au 18/11/2025 (196 jours manquent avant le début de la série)']);
check('XLC sur un mois : toujours servi', bySym(sectorPerformanceView(FX.HORIZON_COURT, ok, 'month')).XLC.valueDisplay, '-4,30 %');
const none = sectorPerformanceView(FX.AUCUNE_SERIE, ok);
check('aucune série : réponse sans chiffre, raison traduite',
  [none.state, none.reason, none.reasonLabel], ['none', 'no_etf_series_served', RESPONSE_REASON_LABELS.no_etf_series_served]);
const nosvc = sectorPerformanceView(FX.SANS_YFINANCE, ok);
check('service absent : raison traduite', [nosvc.state, nosvc.reason], ['none', 'yfinance_not_configured']);
check('raison inconnue : code gardé, aucune phrase inventée',
  [sectorPerformanceView({ source: 'none', data: null, unavailable_reason: 'orage' }, ok).reasonLabel], [null]);
check('cause d’horizon inconnue : code gardé', horizonReasonLabel({ value: null, unavailable_reason: 'eclipse' }), 'eclipse');
check('cause de poids connue : trois libellés', Object.keys(WEIGHT_REASON_LABELS).length, 3);

console.log('\nTeinte et états de requête');
check('zéro mesuré : teinte neutre, pas une absence', tileTone(0, 0.03), { side: 'zero', intensity: 0 });
check('null : aucune teinte', tileTone(null, 0.03), null);
check('pôle haut = bleu de la paire, gris au milieu',
  [divergingFill('above', 1), divergingFill('below', 0)], ['rgb(57, 135, 229)', 'rgb(56, 56, 53)']);
check('paire divergente : bleu et rouge, jamais le vert de gain', [DIVERGING.above, DIVERGING.below], ['#3987e5', '#e66767']);
check('date ISO tranchée, autre forme gardée', [dayDisplay('2026-11-18'), dayDisplay('hier'), dayDisplay(null)], ['18/11/2026', 'hier', null]);
check('chargement → pending', sectorPerformanceView(undefined, { isLoading: true }).state, 'pending');
check('erreur → failed', sectorPerformanceView(undefined, { isError: true }).state, 'failed');
check('corps sans sectors → failed', sectorPerformanceView({ source: 'yfinance', data: {} }, ok).state, 'failed');

console.log('\nAucun classement, aucun verdict');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = SRC.map(stripComments).join('\n');
check('aucun tri des cases', /\.sort\(|toSorted\(/.test(code), false);
check('aucune couleur sémantique de gain ou de perte ni badge de tendance',
  /semantic-(positive|negative|warning)|TrendBadge|TrendingUp|TrendingDown|heatmapColors|pnlTextHex|green/.test(code), false);
const JUDGMENT = ['acheter', 'vendre', 'signal', 'opportunité', 'surperformance', 'sous-performance', 'meilleur', 'pire', 'gagnant', 'perdant', 'leader', 'recommandé', 'alerte', 'rotation'];
check('aucun mot de jugement (textes servis compris)',
  JUDGMENT.filter((w) => new RegExp(`(^|[^\\p{L}])${w}($|[^\\p{L}])`, 'iu').test(code + JSON.stringify(FX.REEL))), []);
check('contrôle du contrôle : le motif accentué trouve « opportunité »',
  new RegExp('(^|[^\\p{L}])opportunité($|[^\\p{L}])', 'iu').test('une opportunité ici'), true);
check('aucun repli numérique « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(code), false);
check('aucune clé brute de secteur Yahoo à l’écran (basic-materials…)', /unreachableSectors\.join/.test(code), false);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
