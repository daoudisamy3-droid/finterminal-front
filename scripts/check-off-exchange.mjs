/**
 * Vérification du bloc « Volumes échangés hors bourse (FINRA) » de Smart Money
 * (R41-2), sur `/ticker/{s}/off-exchange` (back #352).
 *
 * Entrées :
 *  - `scripts/fixtures/off_exchange_2026_11_17.json`, sorti de la VRAIE route
 *    du back, application montée dans le processus avec le vrai
 *    `FinraService` (anonyme) et le vrai `YFinanceService`, réseau réel ;
 *    FINRA muet SIMULÉ en retirant le service, nommé dans la provenance —
 *    `gen_off_exchange_2026_11_17.py`.
 *  - `scripts/fixtures/off_exchange_prod_2026_11_17.json`, extrait du corps
 *    d'EOG servi par la PRODUCTION, lu au MCP le même jour.
 *
 * Aucun payload n'est écrit à la main : les cas absents (raison inconnue,
 * palier inconnu, statut inconnu, Yahoo muet) sont DÉRIVÉS d'un corps réel par
 * une seule modification nommée.
 *
 *     node scripts/check-off-exchange.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { offExchangeView, dayText, shareText, sharesText } from '../src/utils/offExchange.js';
import { NAV } from '../src/navigation/manifest.js';
import {
  FORBIDDEN_OFF_EXCHANGE_WORDS,
  OFF_EXCHANGE_NO_ROWS,
  OFF_EXCHANGE_SOURCE_DOWN,
  SHARE_REASONS,
} from '../src/components/smart-money/offExchangeLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'off_exchange_2026_11_17.json'), 'utf-8'));
const PROD = JSON.parse(readFileSync(join(HERE, 'fixtures', 'off_exchange_prod_2026_11_17.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// `fetchTickerData` traduit le 404 `out_of_coverage` en valeur : même règle
// ici, pour lire la fixture comme le hook lit la route.
const fetched = ({ http_status: s, body }) =>
  s === 404 && body?.error === 'out_of_coverage'
    ? { unavailable: true, detail: body.detail ?? null, symbol: body.symbol }
    : body;
const view = (entry) => offExchangeView(fetched(entry));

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
  ['EOG', 'RIO', 'TMDX', 'CRWD', 'ZZQXW', 'AIXA.DE', 'EOG_FINRA_MUET']);
check('la provenance nomme la simulation', /SIMULE/.test(FX._provenance), true);
const eog = FX.EOG.body;
const p = PROD.EOG;
check('EOG : vraie route = PRODUCTION (source, statut, palier, dernière semaine)',
  [eog.source, eog.data.status, eog.data.tier, eog.data.latest],
  [p.source, p.status, p.tier, p.latest]);
check('EOG : vraie route = PRODUCTION (18 semaines, première au 29/06)',
  [eog.data.series.length, eog.data.series[0].week_start], [p.weeks_served, p.first_week]);
check('EOG : dernière ligne identique à la production, champ pour champ', eog.data.series.at(-1), p.last_row);
const rev = eog.data.series.find((w) => w.week_start === p.revised_row.week_start);
check('EOG : la semaine du 07/09 révisée le 22/10, comme en production',
  [rev.otc.published_on, rev.otc.updated_on], [p.revised_row.otc_published_on, p.revised_row.otc_updated_on]);

// =============================================================================
section('Le palier explique l’âge : un calendrier, pas une panne');

const e = view(FX.EOG);
check('EOG : contenu', e.state, 'content');
check('EOG : Tier 1, 17 j mesurés', [e.tier.code, e.tier.label, e.tier.lagDays], ['T1', 'NMS Tier 1', 17]);
check('EOG : dernière semaine du 26/10, publiée le 16/11', [e.latest.weekText, e.latest.publishedText, e.latest.ageDays], ['26/10/2026', '16/11/2026', 1]);
const r = view(FX.RIO);
check('RIO : Tier 2, 31 j mesurés', [r.tier.code, r.tier.lagDays], ['T2', 31]);
check('RIO : dernière semaine deux semaines plus vieille qu’EOG, publiée le même jour',
  [r.latest.weekText, r.latest.publishedText], ['12/10/2026', '16/11/2026']);
const t = view(FX.TMDX);
check('TMDX (Tier 2) : même calendrier que RIO', [t.tier.code, t.latest.weekText], ['T2', '12/10/2026']);
const tierFuture = clone(FX.EOG);
tierFuture.body.data.tier = { code: 'T9', description: 'Palier futur', measured_publication_lag_days: null };
const tf = view(tierFuture);
check('palier inconnu : description servie, délai « non mesuré » (null, jamais 0)', [tf.tier.label, tf.tier.lagDays], ['Palier futur', null]);

// =============================================================================
section('Les chiffres : servis, jamais recalculés');

const last = e.weeks.at(-1);
check('EOG 26/10 : part ATS 24,94 %, gré à gré 16,79 % (servies)', [last.atsShareText, last.otcShareText], ['24,94 %', '16,79 %']);
check('EOG 26/10 : 2,80 M actions ATS, 1,89 M gré à gré, 11,23 M au total',
  [last.atsSharesText, last.otcSharesText, last.consolidatedText], ['2,80 M', '1,89 M', '11,23 M']);
check('ordre servi gardé (semaines croissantes)', e.weeks.map((w) => w.week), eog.data.series.map((w) => w.week_start));
const reversed = clone(FX.EOG);
reversed.body.data.series.reverse();
check('ordre servi inversé → affiché inversé : rien n’est trié', view(reversed).weeks[0].week, '2026-10-26');
check('une part de 0 est une mesure : « 0,00 % », jamais « — »', shareText(0), '0,00 %');
check('une part absente : null, jamais « 0,00 % »', shareText(null), null);
check('un nombre d’actions absent : « — »', sharesText(null), '—');
check('EOG : une semaine révisée comptée', [e.revisedCount, e.weeks.find((w) => w.revised).week], [1, '2026-09-07']);
check('aucune part sans sa raison sur EOG', e.shareMissingCount, 0);

// =============================================================================
section('Le fractionnement de CRWD : part nommée, volumes gardés');

const c = view(FX.CRWD);
const cs = FX.CRWD.body.data.coverage.splits_in_window;
check('CRWD : fractionnement du 02/07 dans la fenêtre', c.splits, cs.map(dayText));
check('CRWD : les semaines d’avant sans part, avec la raison', c.weeks.filter((w) => !w.shareServed).every((w) => w.reasonCode === 'split_in_window'), true);
check('CRWD : 1 semaine d’avant le 02/07', c.shareMissingCount, FX.CRWD.body.data.series.filter((w) => w.week_start < cs[0]).length);
check('CRWD : les volumes d’avant restent affichés', c.weeks.filter((w) => !w.shareServed).every((w) => w.atsSharesText !== '—'), true);
const after = c.weeks.find((w) => w.shareServed);
check('CRWD : après le fractionnement, la part revient (~21-23 % ATS en Phase 0)',
  typeof FX.CRWD.body.data.series.find((w) => w.week_start === after.week).share_of_consolidated.ats, 'number');
check('la raison a sa phrase', c.weeks.find((w) => !w.shareServed).reasonText, SHARE_REASONS.split_in_window);
const yahooDown = clone(FX.EOG);
for (const w of yahooDown.body.data.series) {
  w.share_of_consolidated = null; w.consolidated_volume = null; w.share_unavailable_reason = 'consolidated_unavailable';
}
const yd = view(yahooDown);
check('Yahoo muet (DÉRIVÉ) : les volumes FINRA restent, la part tombe nommée',
  [yd.weeks.at(-1).atsSharesText, yd.weeks.at(-1).atsShareText, yd.weeks.at(-1).reasonText],
  ['2,80 M', null, SHARE_REASONS.consolidated_unavailable]);
const future = clone(FX.EOG);
future.body.data.series[0].share_of_consolidated = null;
future.body.data.series[0].share_unavailable_reason = 'raison_future';
const fu = view(future).weeks[0];
check('raison inconnue : code gardé, aucune phrase inventée', [fu.reasonCode, fu.reasonText], ['raison_future', null]);
check('les cinq raisons du back ont une phrase', Object.keys(SHARE_REASONS).sort(),
  ['consolidated_missing_for_week', 'consolidated_unavailable', 'exceeds_consolidated', 'split_in_window', 'splits_unavailable']);

// =============================================================================
section('Refus, FINRA muet, aucune ligne : trois états distincts');

const a = view(FX['AIXA.DE']);
check('AIXA.DE : 404 out_of_coverage → refus, phrase du serveur', [a.state, a.detail], ['refused', FX['AIXA.DE'].body.detail]);
const m = view(FX.EOG_FINRA_MUET);
check('FINRA muet : `source: none` → sa phrase, jamais « aucune ligne »', m.state, 'source_down');
check('FINRA muet : corps réel de la route', [FX.EOG_FINRA_MUET.http_status, FX.EOG_FINRA_MUET.body.source, FX.EOG_FINRA_MUET.body.data.status], [200, 'none', null]);
const z = view(FX.ZZQXW);
check('symbole que FINRA ne connaît pas : `no_rows`, pas un zéro', [z.state, FX.ZZQXW.body.data.series.length], ['no_rows', 0]);
check('no_rows : la fenêtre lue est dite', z.window != null && /\/2026$/.test(z.window.to), true);
check('les phrases no_rows et FINRA muet diffèrent', OFF_EXCHANGE_NO_ROWS !== OFF_EXCHANGE_SOURCE_DOWN, true);
check('no_rows ne parle pas de volume nul comme d’une mesure', /n’est pas un volume nul/.test(OFF_EXCHANGE_NO_ROWS), true);
const st = clone(FX.EOG);
st.body.data.status = 'statut_futur';
check('statut inconnu : code gardé', [view(st).state, view(st).statusCode], ['unknown_status', 'statut_futur']);
const bad = clone(FX.EOG);
bad.body.data.series = null;
check('`series` illisible → illisible, jamais une liste vide', view(bad).state, 'malformed');
check('rien → null (chargement)', offExchangeView(null), null);
check('dayText forme inconnue servie telle quelle', dayText('2026-10'), '2026-10');

// =============================================================================
section('L’onglet : après les positions courtes, monté au défilement');

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');
const tab = code(read('src/pages/ticker-tabs/SmartMoneyTab.jsx'));
check('section montée au défilement', tab.includes('<LazySection id="smart-money-off-exchange">'), true);
// F1-e : l'onglet empilé est découpé en vues ; l'ordre se lit dans le manifeste
// (migré, pas retiré) : la vue hors bourse suit les positions courtes et précède
// les dépôts de propriété.
const detentionViews = NAV.find((t) => t.key === 'actions').tickerSubs
  .find((s) => s.key === 'detention').views.map((v) => v.key);
check('après les positions courtes, avant les dépôts de propriété',
  detentionViews.indexOf('vente-a-decouvert') + 1 === detentionViews.indexOf('hors-bourse')
  && detentionViews.indexOf('hors-bourse') + 1 === detentionViews.indexOf('blocs'), true);
check('la vue hors bourse monte ce bloc', tab.includes("view === 'hors-bourse'"), true);
check('hook appelé avec `visible`', tab.includes('useTickerOffExchange(symbol, visible)'), true);
const card = read('src/components/smart-money/OffExchangeVolumeCard.jsx');
check('chargement d’abord', card.indexOf('isLoading') < card.indexOf("'refused'"), true);
check('le refus AVANT l’erreur', card.indexOf("'refused'") < card.indexOf('isError ||'), true);
check('le palier AVANT le tableau', card.indexOf('<Calendar') < card.indexOf('<table'), true);
const logic = code(read('src/utils/offExchange.js'));
check('aucun tri, aucune somme, aucune division dans la logique', /\.sort\(|\.reduce\(|\/ ?cons|shares ?\/|\+ ?w\./.test(logic), false);
check('aucune conversion vers le fuseau du lecteur', /toLocale(Date|Time)?String|getTimezoneOffset|new Date\(/.test(logic), false);
check('aucune borne imposée', /Math\.(min|max)|clamp/.test(logic + code(card)), false);
const api = read('src/lib/api.js');
check('famille déclarée', /OFF_EXCHANGE: 'off-exchange'/.test(api), true);
const hook = read('src/hooks/useTickerOffExchange.js');
check('staleTime 24 h, aligné sur le cache du back (86 400 s)', /staleTime: 24 \* 60 \* 60 \* 1000/.test(hook), true);

// =============================================================================
section('Aucun verdict, aucune couleur directionnelle');

const labelsSrc = read('src/components/smart-money/offExchangeLabels.js')
  .replace(/export const FORBIDDEN_OFF_EXCHANGE_WORDS = \[[\s\S]*?\];/, '');
const FILES = {
  'offExchangeLabels.js': labelsSrc,
  'offExchange.js': read('src/utils/offExchange.js'),
  'OffExchangeVolumeCard.jsx': card,
};
const wordRe = (w) => new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, 'iu');
check('témoin positif accentué', wordRe('élevé').test('un volume élevé'), true);
check('témoin négatif (frontière de mot)', wordRe('vente').test('éventuel, inventé'), false);
check('la liste contient des mots accentués', FORBIDDEN_OFF_EXCHANGE_WORDS.some((w) => /[éèûà]/.test(w)), true);
for (const [name, src] of Object.entries(FILES)) {
  const c2 = code(src);
  check(`${name} : aucun mot de jugement ni de sens des échanges`, FORBIDDEN_OFF_EXCHANGE_WORDS.filter((w) => wordRe(w).test(c2)), []);
  check(`${name} : aucune teinte de gain ou de perte`, /semantic-(positive|negative|warning)|TrendingUp|TrendingDown|TrendBadge/.test(c2), false);
  check(`${name} : aucune couleur littérale hexadécimale`, /#[0-9a-fA-F]{3,8}\b/.test(c2), false);
}
// Exception mesurée, et c'est celle du back : `not_served` dit « ni achat ni
// vente » — dans sa propre NÉGATION. On l'épingle au lieu de retirer le mot.
const served = JSON.stringify(FX.EOG.body);
check('textes servis : seuls « achat » et « vente », dans la négation', FORBIDDEN_OFF_EXCHANGE_WORDS.filter((w) => wordRe(w).test(served)), ['achat', 'vente']);
check('… et seulement dans « ni achat ni vente »', served.replace('ni achat ni vente', '').match(/achat|vente/g), null);

// =============================================================================
section('Déclaration');
const pkg = JSON.parse(read('package.json'));
check('check:off-exchange déclaré dans package.json', pkg.scripts['check:off-exchange'], 'node scripts/check-off-exchange.mjs');

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
