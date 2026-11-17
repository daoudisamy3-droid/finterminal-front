/**
 * Vérification du bloc « Amplitude moyenne par heure de séance » de l'onglet
 * Risque (R48-2), sur `/ticker/{s}/intraday-volatility` (back #361).
 *
 * Entrée : `scripts/fixtures/intraday_volatility_2026_11_17.json`, sorti de la
 * VRAIE route du back, application montée dans le processus avec le vrai
 * `YFinanceService`, réseau réel ; la panne de source (503) et la série vide
 * (404 `out_of_coverage`) sont SIMULÉES en remplaçant `get_history`, et nommées
 * dans la provenance — `gen_intraday_volatility_2026_11_17.py`.
 *
 * Aucun payload n'est écrit à la main : les cas absents (forme future, case
 * retirée) sont DÉRIVÉS d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-intraday-volatility.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { intradayView, amplitudeText, dayText } from '../src/utils/intradayVolatility.js';
import { FORBIDDEN_INTRADAY_WORDS } from '../src/components/risk/intradayVolatilityLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'intraday_volatility_2026_11_17.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// `fetchTickerData` traduit le 404 `out_of_coverage` en valeur : même règle ici.
const fetched = ({ http_status: s, body }) =>
  s === 404 && body?.error === 'out_of_coverage'
    ? { unavailable: true, detail: body.detail ?? null, symbol: body.symbol }
    : body;
const view = (entry) => intradayView(fetched(entry));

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

check('sept cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')),
  ['EOG', 'RIO.L', 'AIXA.DE', '6525.T', 'ZZQXW', 'EOG_SOURCE_MUETTE', 'EOG_SANS_CASE']);
check('la provenance nomme les deux simulations', /SIMULE.*SIMULE/.test(FX._provenance), true);
check('EOG : 200, source yfinance, famille et forme v1',
  [FX.EOG.http_status, FX.EOG.body.source, FX.EOG.body.family, FX.EOG.body.data.shape_version],
  [200, 'yfinance', 'intraday_volatility', 'v1']);
check('ZZQXW : 404 NU (titre inconnu), sans `error`', [FX.ZZQXW.http_status, FX.ZZQXW.body.error ?? null], [404, null]);
check('panne simulée : 503', FX.EOG_SOURCE_MUETTE.http_status, 503);
check('série vide simulée : 404 out_of_coverage', [FX.EOG_SANS_CASE.http_status, FX.EOG_SANS_CASE.body.error], [404, 'out_of_coverage']);

// =============================================================================
section('Les cases : servies, jamais recalculées, dans l’ordre servi');

const e = view(FX.EOG);
check('EOG : contenu', e.state, 'content');
check('EOG : sept cases de 09:30 à 15:30, heure de la place telle que servie',
  e.buckets.map((b) => b.start), ['09:30', '10:30', '11:30', '12:30', '13:30', '14:30', '15:30']);
check('EOG : amplitudes servies, virgule française',
  e.buckets.map((b) => b.amplitudeText),
  ['0,82 %', '0,45 %', '0,36 %', '0,26 %', '0,27 %', '0,27 %', '0,24 %']);
check('EOG : 106 observations à l’ouverture, 104 à 12:30', [e.buckets[0].nText, e.buckets[3].nText], ['106', '104']);
check('EOG : ouverture et dernière case nommées',
  [e.openingBucket, e.sessionLastBucket, e.buckets[0].isOpening, e.buckets.at(-1).isSessionLast, e.buckets[1].isOpening],
  ['09:30', '15:30', true, true, false]);
check('EOG : la dernière case n’est pas renormalisée (0,24 % servi tel quel)', e.buckets.at(-1).amplitudeText, '0,24 %');
check('la note de la dernière case est la phrase servie',
  e.sessionLastNote, FX.EOG.body.data.session_last_bucket_note);
const rev = clone(FX.EOG);
rev.body.data.buckets.reverse();
check('ordre servi inversé → affiché inversé : rien n’est trié', view(rev).buckets[0].start, '15:30');
const r = view(FX['RIO.L']);
check('RIO.L : ouverture à 08:00 (Londres), neuf cases jusqu’à 16:00',
  [r.openingBucket, r.buckets.length, r.sessionLastBucket], ['08:00', 9, '16:00']);
check('RIO.L : ouverture 1,44 %', r.buckets[0].amplitudeText, '1,44 %');
const a = view(FX['AIXA.DE']);
check('AIXA.DE : ouverture 09:00, dernière case 17:00', [a.openingBucket, a.sessionLastBucket], ['09:00', '17:00']);
check('AIXA.DE : la case de 15:00 (ouverture de New York) est plus agitée que 14:00 — servi, non commenté',
  [a.buckets[6].amplitudeText, a.buckets[5].amplitudeText], ['0,98 %', '0,65 %']);
const t = view(FX['6525.T']);
check('6525.T : 09:00 à 15:00, 99 observations à la dernière case', [t.buckets.length, t.buckets.at(-1).nText], [7, '99']);
check('une amplitude de 0 est une mesure : « 0,00 % »', amplitudeText(0), '0,00 %');
check('une amplitude absente : « — », jamais « 0,00 % »', amplitudeText(null), '—');
check('une amplitude > 3 % n’est pas bornée', amplitudeText(5.4321), '5,43 %');
check('dayText forme inconnue servie telle quelle', dayText('2026-10'), '2026-10');
check('fenêtre : 106 séances du 18/06 au 17/11/2026', [e.window.sessions, e.window.from, e.window.to], [106, '18/06/2026', '17/11/2026']);

// =============================================================================
section('Le saut, les écarts, les cases retirées : nommés');

check('EOG : le saut entre séances est à part (1,01 % sur 105)', [e.gap.amplitudeText, e.gap.n], ['1,01 %', 105]);
check('le saut n’est dans aucune case', e.buckets.some((b) => b.amplitudeText === e.gap.amplitudeText), false);
check('EOG : barre en cours écartée, comptée', e.excluded.inProgress, 1);
check('EOG : première séance coupée par la fenêtre, nommée',
  [e.excluded.firstSession.dayText, e.excluded.firstSession.firstBucket, e.excluded.firstSession.bars], ['17/06/2026', '12:30', 4]);
check('RIO.L : rien d’écarté', [r.excluded.inProgress, r.excluded.firstSession, r.excluded.withoutReturn], [0, null, 0]);
check('aucune case retirée sur le panel', [e, r, a, t].map((v) => v.dropped.length), [0, 0, 0, 0]);
const dr = clone(FX.EOG);
dr.body.data.buckets_dropped = [{ start: '16:30', n: 12, reason: 'below_min_observations' }];
const drv = view(dr);
check('case retirée (DÉRIVÉ) : nommée avec son compte', drv.dropped, [{ start: '16:30', n: 12, reason: 'below_min_observations' }]);
check('le minimum est servi, pas écrit dans le front', [drv.minObservations, FX.EOG.body.data.min_observations], [40, 40]);
const nogap = clone(FX.EOG);
nogap.body.data.overnight_gap = { n: 0, mean_abs_return_pct: null, note: 'x' };
check('saut absent (DÉRIVÉ) : « — », jamais 0', view(nogap).gap.amplitudeText, '—');
check('amplitude absente d’une case : « — » (DÉRIVÉ)', (() => {
  const x = clone(FX.EOG); x.body.data.buckets[0].mean_abs_return_pct = null;
  return view(x).buckets[0].amplitudeText;
})(), '—');

// =============================================================================
section('Refus, titre inconnu, panne, forme inconnue : états distincts');

const z = view(FX.EOG_SANS_CASE);
check('aucune case : refus, phrase du serveur', [z.state, z.detail], ['refused', FX.EOG_SANS_CASE.body.detail]);
check('titre inconnu : 404 nu, jamais traduit en valeur (reste une erreur)', fetched(FX.ZZQXW) === FX.ZZQXW.body, true);
check('panne 503 : jamais traduite en valeur (reste une erreur)', fetched(FX.EOG_SOURCE_MUETTE) === FX.EOG_SOURCE_MUETTE.body, true);
const sh = clone(FX.EOG);
sh.body.data.shape_version = 'v2';
check('forme future : code gardé, rien affiché', [view(sh).state, view(sh).shape], ['unknown_shape', 'v2']);
const st = clone(FX.EOG);
st.body.data.statistic = 'rms';
check('autre statistique : refusée, jamais lue comme une moyenne de |r|', [view(st).state, view(st).statistic], ['unknown_statistic', 'rms']);
const bad = clone(FX.EOG);
bad.body.data.buckets = null;
check('`buckets` illisible → illisible, jamais une liste vide', view(bad).state, 'malformed');
check('rien → null (chargement)', intradayView(null), null);

// =============================================================================
section('Le code : ordre des états, aucun calcul, aucune borne');

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const tab = code(read('src/pages/ticker-tabs/RiskTab.jsx'));
check('section montée au défilement', tab.includes('<LazySection id="risk-intraday-volatility">'), true);
check('après le cône, avant la volatilité implicite',
  tab.indexOf('<VolatilityConesCard') < tab.indexOf('risk-intraday-volatility')
  && tab.indexOf('risk-intraday-volatility') < tab.indexOf('<ImpliedVolatilityCard'), true);
const card = read('src/components/risk/IntradayVolatilityCard.jsx');
check('chargement d’abord', card.indexOf('isLoading') < card.indexOf("'refused'"), true);
check('le refus AVANT l’erreur', card.indexOf("'refused'") < card.indexOf('isError ||'), true);
const logic = code(read('src/utils/intradayVolatility.js'));
check('aucun tri, aucune somme, aucune moyenne dans la logique', /\.sort\(|\.reduce\(|\/ ?b\.n|Math\.(abs|log|sqrt)/.test(logic), false);
check('aucune conversion vers le fuseau du lecteur', /toLocale(Date|Time)?String|getTimezoneOffset|new Date\(|Intl\.DateTimeFormat/.test(logic + code(card)), false);
check('aucune borne imposée, aucune jauge', /Math\.(min|max)|clamp|width:/.test(logic + code(card)), false);
check('aucune moyenne signée lue (aucun champ de sens)', /signed|mean_return|direction/.test(logic + code(card)), false);
const api = read('src/lib/api.js');
check('famille déclarée', /INTRADAY_VOLATILITY: 'intraday-volatility'/.test(api), true);
const hook = read('src/hooks/useTickerIntradayVolatility.js');
check('staleTime 1 h', /staleTime: 60 \* 60 \* 1000/.test(hook), true);

// =============================================================================
section('Aucun verdict, aucune heure désignée, aucune couleur directionnelle');

const labelsSrc = read('src/components/risk/intradayVolatilityLabels.js')
  .replace(/export const FORBIDDEN_INTRADAY_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'intradayVolatilityLabels.js': labelsSrc,
  'intradayVolatility.js': read('src/utils/intradayVolatility.js'),
  'IntradayVolatilityCard.jsx': card,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('idéal').test('une heure idéal'), true);
check('témoin négatif (frontière de mot)', wordRe('vente').test('éventuel, inventé'), false);
check('la liste contient des mots accentués', FORBIDDEN_INTRADAY_WORDS.some((w) => /[éèûà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const c2 = code(src);
  check(`${name} : aucun mot de jugement ni de sens`, FORBIDDEN_INTRADAY_WORDS.filter((w) => wordRe(w).test(c2)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(c2), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(c2), false);
}
const servedAll = JSON.stringify(Object.fromEntries(Object.entries(FX).filter(([k]) => k !== '_provenance')));
check('textes servis : aucun mot de la liste (hors « sens » de la négation)',
  FORBIDDEN_INTRADAY_WORDS.filter((w) => wordRe(w).test(servedAll)), []);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:intraday-volatility déclaré dans package.json', pkg.scripts['check:intraday-volatility'], 'node scripts/check-intraday-volatility.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
