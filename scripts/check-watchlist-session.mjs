/**
 * L'état de séance de la watchlist (R21-2) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/watchlist_metrics_session_2026_11_16.json`, produite par
 * le vrai `build_row` / `build_payload` du back sur des relevés de cotation
 * réels (`gen_watchlist_metrics_session_2026_11_16.py`). Rien n'est écrit à la
 * main. Le corps de production a été relu au MCP le 2026-11-16 : EOG-type
 * `POST`, 6525.T `PREPRE`, mêmes formes.
 *
 * F96 : l'état s'écrit avec la table du Portefeuille (`utils/marketState.js`),
 * traduction littérale des six codes ; un code inconnu reste écrit tel quel.
 *
 * Règles vérifiées : aucun résumé en « ouvert / fermé », heure
 * tranchée dans l'ISO sans conversion, jamais 1970, raisons d'absence
 * distinctes, aucune couleur ni tri, quatre états.
 *
 *     node scripts/check-watchlist-session.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  PAID_COLUMNS,
  mergeMetrics,
  metricsBySymbol,
  metricsNotice,
  metricsRow,
  metricsView,
  sessionInstantDisplay,
} from '../src/utils/watchlistMetrics.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'watchlist_metrics_session_2026_11_16.json'), 'utf-8')
);
const FILES = ['src/utils/watchlistMetrics.js', 'src/components/portfolio/WatchlistSection.jsx'].map(
  (p) => readFileSync(join(HERE, '..', p), 'utf-8')
);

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

const by = metricsBySymbol(FX.NOMINAL);
const eog = by.EOG.marketState;

console.log('État traduit littéralement (F96), code gardé, et instant');
check('EOG : POST écrit « après-bourse »', eog.display, 'après-bourse');
check('EOG : le code servi reste la valeur', eog.value, 'POST');
check('EOG : disponible', eog.available, true);
check('EOG : instant tranché dans l’ISO, en UTC', eog.at.display, '16/11 à 20:59 UTC');
check('AIXA.DE : POSTPOST écrit « hors séance »', by['AIXA.DE'].marketState.display, 'hors séance');
check('les six codes ont leur libellé, celui du Portefeuille',
  ['PREPRE', 'PRE', 'REGULAR', 'POST', 'POSTPOST', 'CLOSED'].map((s) => metricsRow({ symbol: 'X', market_state: s }).marketState.display),
  ['avant pré-ouverture', 'pré-ouverture', 'en séance', 'après-bourse', 'hors séance', 'place fermée']);
const inconnu = metricsRow({ symbol: 'X', market_state: 'HALTED' }).marketState;
check('code inconnu : écrit tel quel, jamais vide', [inconnu.display, inconnu.available], ['HALTED', true]);
check('AIXA.DE : 16:35 UTC, aucune conversion', by['AIXA.DE'].marketState.at.display, '16/11 à 16:35 UTC');
check('TTAN : état servi malgré une volatilité absente', by.TTAN.marketState.display, 'après-bourse');
check('TTAN : la volatilité reste nulle avec sa raison', by.TTAN.volatility.reason, 'insufficient_history');

console.log('\nAbsences nommées');
const sbbp = by.SBBP.marketState;
check('SBBP : la source répond sans le champ, tiret', sbbp.display, '—');
check('SBBP : raison not_published', sbbp.reason, 'not_published');
check('SBBP : la phrase dit la raison', sbbp.why, 'indisponible : la source ne publie pas cette valeur');
const muet = metricsBySymbol(FX.EOG_MUET).EOG.marketState;
check('relevé muet : source_unavailable', muet.reason, 'source_unavailable');
check('relevé muet : distinct de not_published', muet.why === sbbp.why, false);

console.log('\nL’instant n’est jamais fabriqué');
for (const bad of [null, undefined, 0, -1, true, '', '1970-01-01', 'pas une date', '2026-11-16T20:59:59+02:00', 1763326799]) {
  check(`instant illisible ${JSON.stringify(bad)} → null`, sessionInstantDisplay(bad), null);
}
check('instant en Z accepté', sessionInstantDisplay('2026-11-16T06:30:00Z'), '16/11 à 06:30 UTC');
const noInstant = metricsRow({
  symbol: 'X', market_state: 'POST', market_state_unavailable_reason: null,
  market_state_at: null, market_state_at_unavailable_reason: 'source_unavailable',
});
check('état sans instant : l’état reste affiché', noInstant.marketState.display, 'après-bourse');
check('état sans instant : l’instant dit sa raison', noInstant.marketState.at.why, 'Heure indisponible : la source n’a pas répondu');
const nonString = metricsRow({ symbol: 'X', market_state: 42, market_state_unavailable_reason: 'not_published' });
check('un état qui n’est pas une chaîne est une absence', nonString.marketState.available, false);

console.log('\nQuatre états de la colonne');
const rows = [{ symbol: 'EOG' }, { symbol: 'ZZZ' }];
const pending = mergeMetrics(rows, {}, { loaded: false });
check('en chargement : pending', pending[0].marketState.state, 'pending');
const loaded = mergeMetrics(rows, by, { loaded: true });
check('servi : ready', loaded[0].marketState.state, 'ready');
check('ligne absente de la réponse : source_unavailable, pas pending', loaded[1].marketState.reason, 'source_unavailable');
const failed = metricsView(null, { isError: true });
check('échec de la requête : état failed, aucune cellule', failed.state, 'failed');
check('pas de note sans payload', metricsNotice(failed), null);

console.log('\nAucun verdict, aucun tri');
const col = PAID_COLUMNS.find((c) => c.key === 'marketState');
check('colonne « État de séance »', col.label, 'État de séance');
check('non triable', col.sortKey ?? null, null);
const notice = metricsNotice({ state: 'ready' });
check('la note dit « jamais résumé en ouvert ou fermé »', notice.includes('jamais résumé en « ouvert » ou « fermé »'), true);
check('la note dit que l’état est traduit littéralement depuis la source', notice.includes('traduit littéralement'), true);
check('la note ne cite plus les codes anglais', /POSTPOST|PREPRE/.test(notice), false);
// Les mots de verdict n'apparaissent ni dans les chaînes servies à l'écran ni
// dans le code, commentaires retirés.
const code = FILES.map((s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('\n');
const sessionBlock = code.slice(code.indexOf('sessionCell'));
check('aucune couleur sémantique sur la cellule de séance', /marketState[^]{0,400}semantic-(positive|negative)/.test(sessionBlock), false);
check('aucun mot « Ouvert » ni « Fermé » en libellé de cellule', /['"`](Ouvert|Fermé|Ouverte|Fermée)['"`]/.test(code), false);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
