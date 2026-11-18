/**
 * Profil de volume (F15) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/volume_profile_2026_11_18.json`, produite par la vraie
 * route `GET /api/v1/ticker/{s}/ohlcv?period=2y` du back (branche `1day`, celle
 * que le front lit), application entière montée dans le processus avec le vrai
 * `YFinanceService` (`gen_volume_profile_2026_11_18.py`). Rien n'est écrit à la
 * main ; les cas dérivés partent d'une ligne réelle avec UNE modification
 * nommée chacun.
 *
 *     node scripts/check-volume-profile.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractOHLCV } from '../src/utils/tickerData.js';
import {
  PROFILE_BINS,
  PROFILE_MAX_WIDTH,
  adjustmentText,
  dayText,
  partialDay,
  pocText,
  profileBars,
  profileNotes,
  sessionDay,
  volumeProfile,
} from '../src/utils/volumeProfile.js';
import { PROFILE_LABELS } from '../src/components/prices/volumeProfileLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'volume_profile_2026_11_18.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const CHART = read('src/components/prices/PricesChart.jsx');
const HOOK = read('src/hooks/useTickerOHLCV.js');
const UTIL = read('src/utils/volumeProfile.js');
const LABELS = read('src/components/prices/volumeProfileLabels.js');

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
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const sumBins = (v) => v.bins.reduce((s, b) => s + b.volume, 0);

const body = (s) => FX[s].body;
const rows = (s) => extractOHLCV(body(s));
const profileOf = (s) => volumeProfile(rows(s), { partial: partialDay(body(s)) });

console.log('Fixture : vraie route, trois places, un symbole inconnu');
check('provenance : vraie route nommée', FX._provenance.includes('vraie route /api/v1/ticker/{s}/ohlcv'), true);
check('EOG, AIXA.DE, RIO.L en 200, inconnu en 404', ['EOG', 'AIXA.DE', 'RIO.L', 'INCONNU'].map((s) => FX[s].http_status), [200, 200, 200, 404]);
check('source servie : yfinance sur les trois', ['EOG', 'AIXA.DE', 'RIO.L'].map((s) => body(s).source), ['yfinance', 'yfinance', 'yfinance']);
check('lignes servies (2 ans)', ['EOG', 'AIXA.DE', 'RIO.L'].map((s) => rows(s).length), [501, 507, 506]);

// Relus au MCP de production le 2026-11-18 (`ticker_ohlcv`) : identiques.
const at = (s, day) => rows(s).find((r) => sessionDay(r.date) === day);
check('production : EOG au 17/11/2026, 2 926 800 titres', at('EOG', '2026-11-17').volume, 2926800);
check('production : AIXA.DE au 23/06/2026, volume 0 sur 55,42 → 57,86', [at('AIXA.DE', '2026-06-23').volume, at('AIXA.DE', '2026-06-23').low.toFixed(2), at('AIXA.DE', '2026-06-23').high.toFixed(2)], [0, '55.42', '57.86']);

console.log('EOG (New York, aucune séance en cours à la lecture)');
const eog = profileOf('EOG');
check('séance en cours non servie → rien d’écarté', [partialDay(body('EOG')), eog.excluded.partial], [null, null]);
check('état ok, 501 séances, 24 tranches', [eog.state, eog.sessions, eog.bins.length], ['ok', 501, PROFILE_BINS]);
check('le volume réparti égale le volume des séances (conservation)', near(sumBins(eog), eog.totalVolume), true);
check('total = somme des volumes servis', eog.totalVolume, rows('EOG').reduce((s, r) => s + r.volume, 0));
check('bornes : plus bas et plus haut de la fenêtre', [eog.bins[0].low, eog.bins[23].high], [Math.min(...rows('EOG').map((r) => r.low)), Math.max(...rows('EOG').map((r) => r.high))]);
check('tranches contiguës', eog.bins.every((b, i) => i === 0 || b.low === eog.bins[i - 1].high), true);
check('tranche au plus fort volume = le maximum', eog.maxVolume, Math.max(...eog.bins.map((b) => b.volume)));
check('dates de la fenêtre tranchées dans l’ISO', [eog.firstDay, eog.lastDay], ['2024-11-18', '2026-11-17']);
check('aucun zéro, aucune exclusion', [eog.zeroVolumeTraded, eog.excluded.noVolume, eog.excluded.noRange], [[], [], []]);
const eog30 = volumeProfile(rows('EOG').slice(-30), { partial: null });
check('fenêtre coupée : 30 séances, conservation tenue', [eog30.sessions, near(sumBins(eog30), eog30.totalVolume)], [30, true]);

console.log('AIXA.DE (Francfort, en séance à la lecture ; un volume à 0)');
const aixa = profileOf('AIXA.DE');
check('séance en cours servie par le back', partialDay(body('AIXA.DE')), '2026-11-18');
check('séance en cours écartée, comptée à part', [aixa.excluded.partial, aixa.sessions, aixa.lastDay], ['2026-11-18', 506, '2026-11-17']);
check('volume 0 sur une séance qui a coté : nommé', aixa.zeroVolumeTraded, ['2026-06-23']);
const z = rows('AIXA.DE').find((r) => sessionDay(r.date) === '2026-06-23');
check('cette séance a bien bougé (témoin servi)', [z.volume, z.high > z.low], [0, true]);
const aixaNotes = profileNotes(aixa, body('AIXA.DE'), '1A');
check('phrase de la séance en cours', aixaNotes.includes('Séance du 18/11/2026 en cours, écartée : son volume bouge encore.'), true);
check('phrase du zéro, date écrite', aixaNotes.some((n) => n.startsWith('Volume servi à 0 alors que le cours a bougé : 23/06/2026.')), true);
check('conservation sans la séance en cours', near(sumBins(aixa), aixa.totalVolume), true);

console.log('RIO.L (pence, règle reconstruite sur les sous-unités)');
const rio = profileOf('RIO.L');
check('séance en cours écartée', rio.excluded.partial, '2026-11-18');
check('règle servie : ajustée des dividendes', adjustmentText(body('RIO.L')), PROFILE_LABELS.adjustmentDividends);
check('règle de sous-unité servie, couverte par la même phrase', body('RIO.L').adjustment_rule.minor_unit_rule, 'rebuilt_from_close_and_dividends');

console.log('Phrases : la méthode avant les chiffres');
const eogNotes = profileNotes(eog, body('EOG'), '1A');
check('première phrase = la méthode (estimation)', eogNotes[0], PROFILE_LABELS.method);
check('fenêtre nommée, zoom dit', eogNotes[1], 'Fenêtre 1A : 501 séances, du 18/11/2024 au 17/11/2026. Zoomer le graphique ne recalcule pas le profil.');
check('troisième = règle d’ajustement', eogNotes[2], PROFILE_LABELS.adjustmentDividends);
check('EOG : trois phrases, rien de plus', eogNotes.length, 3);
check('tranche au plus fort volume : bornes et volume estimé', /^Tranche au plus fort volume : \d+,\d{2} – \d+,\d{2} \(≈ .+ titres, estimés\)\.$/.test(pocText(eog)), true);

console.log('Inconnu (404 nu) et fenêtre vide');
const empty = volumeProfile([], { partial: null });
check('aucune séance → état vide, une phrase', [empty.state, profileNotes(empty, null, '1M')], ['empty', [PROFILE_LABELS.empty]]);
check('vide : pas de tranche au plus fort volume', pocText(empty), null);
check('vide : aucune barre', profileBars(empty, (p) => p, 800), []);

console.log('Cas dérivés d’une ligne réelle d’EOG, une modification chacun');
const base = rows('EOG').slice(-5);
const withNull = base.map((r, i) => (i === 1 ? { ...r, volume: null } : r));
const vNull = volumeProfile(withNull, { partial: null });
check('volume null → écarté et compté, jamais zéro', [vNull.excluded.noVolume, vNull.sessions], [[sessionDay(base[1].date)], 4]);
check('phrase du volume absent', profileNotes(vNull, body('EOG'), '1M').includes('1 séance(s) sans volume servi, écartée(s).'), true);
const withNoHigh = base.map((r, i) => (i === 2 ? { ...r, high: null } : r));
const vHigh = volumeProfile(withNoHigh, { partial: null });
check('plus haut absent → écarté et compté', [vHigh.excluded.noRange.length, vHigh.sessions], [1, 4]);
const flat = base.map((r, i) => (i === 0 ? { ...r, high: r.low } : r));
const vFlat = volumeProfile(flat, { partial: null });
check('séance sans amplitude : tout son volume à un prix, conservation tenue', near(sumBins(vFlat), vFlat.totalVolume), true);
const allFlat = base.map((r) => ({ ...r, high: 150, low: 150 }));
const vOne = volumeProfile(allFlat, { partial: null });
check('un seul prix sur la fenêtre → une tranche', [vOne.bins.length, vOne.bins[0].volume], [1, vOne.totalVolume]);

console.log('Calcul à la main');
const hand = volumeProfile(
  [
    { date: '2026-01-02', high: 12, low: 10, volume: 100 },
    { date: '2026-01-05', high: 11, low: 11, volume: 50 },
  ],
  { partial: null, bins: 2 }
);
check('[10;12] × 100 et 11 × 50 sur deux tranches → 50 et 100', hand.bins.map((b) => b.volume), [50, 100]);
check('tranche au plus fort volume = [11;12]', [hand.poc.low, hand.poc.high], [11, 12]);
const tie = volumeProfile([{ date: '2026-01-02', high: 12, low: 10, volume: 100 }], { partial: null, bins: 2 });
check('égalité → la tranche la plus basse (règle fixe)', tie.poc.low, 10);

console.log('Géométrie des barres');
const linear = (p) => 400 - p; // prix 150 → y 250
const bars = profileBars(eog, linear, 800);
check('une barre par tranche', bars.length, PROFILE_BINS);
check('la plus chargée prend le quart du tracé', bars.find((b) => b.isPoc).width, PROFILE_MAX_WIDTH * 800);
check('aucune barre plus large', bars.every((b) => b.width <= PROFILE_MAX_WIDTH * 800 + 1e-9), true);
check('une tranche hors échelle (coordonnée nulle) n’est pas dessinée', profileBars(eog, (p) => (p > 150 ? null : 400 - p), 800).length < PROFILE_BINS, true);
check('largeur de tracé nulle → aucune barre', profileBars(eog, linear, 0), []);

console.log('Enveloppe : blocs absents ou inconnus');
check('sans `partial_candles` → rien d’écarté', partialDay({ data: [] }), null);
check('sans `adjustment_rule` → la base est dite inconnue', adjustmentText({ data: [] }), PROFILE_LABELS.adjustmentAbsent);
check('règle inconnue → son code', adjustmentText({ adjustment_rule: { default: 'xyz_rule' } }), `${PROFILE_LABELS.adjustmentUnknown} xyz_rule.`);
check('jour tranché, jamais converti', [sessionDay('2026-11-18T00:00:00+01:00'), dayText('2026-06-23')], ['2026-11-18', '23/06/2026']);

console.log('Code');
check('le graphique lit le profil et son enveloppe', [CHART.includes('volumeProfile('), CHART.includes('useTickerOHLCVEnvelope(symbol)')], [true, true]);
check('aucune requête de plus : même clé que les bougies', (HOOK.match(/queryKey: \['ticker', symbol, 'ohlcv'\]/g) || []).length, 2);
check('barres non cliquables (le graphique reste manipulable)', CHART.includes('pointer-events-none'), true);
const served = [LABELS, UTIL].join('\n').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
const JUDGE = ['achat', 'vente', 'acheter', 'vendre', 'support', 'résistance', 'haussier', 'baissier', 'signal', 'recommand', 'zone de valeur', 'attractif'];
check('aucun mot de jugement dans ce qui atteint l’écran', JUDGE.filter((w) => new RegExp(`(^|[^\\p{L}])${w}`, 'iu').test(served)), []);
check('témoin : « résistance » est bien attrapé', new RegExp('(^|[^\\p{L}])résistance', 'iu').test('une résistance'), true);
check('témoin négatif : « préventes » ne l’est pas pour « vente »', new RegExp('(^|[^\\p{L}])vente', 'iu').test('préventes'), false);
check('aucune couleur de gain ou de perte dans le profil', /semantic-(positive|negative)|COLORS\.(positive|negative)/.test(UTIL + LABELS), false);

console.log(failures === 0 ? `TOUT PASSE — ${checks} vérifications` : `${failures} ÉCHEC(S) sur ${checks}`);
process.exit(failures === 0 ? 0 : 1);
