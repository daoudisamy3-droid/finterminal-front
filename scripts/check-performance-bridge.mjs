// F44 — le pont de performance (`bridge` de `/portfolio/performance`).
// Lancé par `npm run check:performance-bridge`.
import { readFileSync } from 'node:fs';
import { performanceBridgeView } from '../src/utils/performanceBridge.js';
import {
  BRIDGE_REASONS,
  BRIDGE_STEPS,
} from '../src/components/portfolio/performanceBridgeLabels.js';

let total = 0;
let failed = 0;
function check(label, ok) {
  total += 1;
  if (!ok) {
    failed += 1;
    console.error(`ÉCHEC : ${label}`);
  }
}
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const FX = JSON.parse(read('./fixtures/portfolio_bridge_2026_11_30.json'));

const raw = FX.content.body.bridge;
const view = performanceBridgeView(raw);

check('corps réel : contenu', view.state === 'content');
check('quatre étapes dans l’ordre servi', view.steps.map((s) => s.key).join() === raw.order.join());
check('chaque étape servie a son libellé', raw.order.every((k) => BRIDGE_STEPS[k]));
check(
  'chaque état servi est lu par une étape',
  Object.keys(raw.states_twr_pct).join() === raw.order.map((k) => BRIDGE_STEPS[k].state).join(),
);
check('le départ n’est pas une marche', view.steps[0].stepText === null);
check('le départ n’a pas de bornes', view.steps[0].rangeText === null);
check('les trois marches ont leurs bornes', view.steps.slice(1).every((s) => s.rangeText));
check(
  'le dernier TWR est le TWR servi',
  Math.abs(raw.states_twr_pct.net_of_fees - FX.content.body.twr.cumulative_pct) < 1e-6,
);
check('frais en euros, servis', view.feesText.includes('€'));
check('ordres avec frais servis', view.ordersWithFees === raw.orders_with_fees && view.orders === raw.orders);
check('lignes dans l’ordre servi', view.lines.map((l) => l.ticker).join() === Object.keys(raw.fx_by_line_pp).join());
check('un change nul reste « 0,00 pt »', view.lines.find((l) => l.ticker === 'AIXA.DE').text === '0,00 pt');
check('le lien de Carino est nommé', view.linkIsCarino === true);
check('fixing BCE à côté, avec son écart', view.ecb.unavailable === null && view.ecb.gapText === '-0,32 pt');
// F45 : `note` cite un nom de champ, elle ne va pas à l'écran.
check('la note du back n’entre pas dans la vue', !('note' in view));

const noEcb = performanceBridgeView(FX.ecb_unavailable.body.bridge);
check('BCE muette : pont gardé', noEcb.state === 'content' && noEcb.steps.length === 4);
check('BCE muette : raison traduite', noEcb.ecb.unavailable.label === BRIDGE_REASONS.ecb_rates_unavailable);
check('BCE muette : colonne BCE à « — »', noEcb.lines.every((l) => l.ecbText === '—'));

const refused = performanceBridgeView(FX.bridge_refused.body.bridge);
check('pont refusé : état et raison', refused.state === 'unavailable' && Boolean(refused.reason.label));
check('portefeuille vide : refus du bloc, code gardé', (() => {
  const v = performanceBridgeView(FX.empty.body.bridge);
  return v.state === 'unavailable' && v.reason.code === 'no_transaction' && v.reason.label === null;
})());
check('clé absente : rien', performanceBridgeView(undefined) === null);
check(
  'étape inconnue : aucun pont amputé',
  performanceBridgeView({ ...raw, order: ['price_local_gross', 'taxes'] }).state === 'unreadable',
);
check(
  'marche absente : « — », jamais 0',
  performanceBridgeView({ ...raw, steps_pp: {} }).steps[1].stepText === '—',
);

const sources = [
  '../src/utils/performanceBridge.js',
  '../src/components/portfolio/performanceBridgeLabels.js',
  '../src/components/portfolio/PerformanceBridgeBlock.jsx',
].map(read);
const code = sources.join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
check('aucune couleur de sens', !/semantic-|#[0-9a-fA-F]{6}\b|TrendBadge|Trending/.test(code));
check('aucun tri', !/\.sort\(/.test(code));
check('aucune somme ni écart calculé', !/reduce\(|_pp\)?\s*[-+]\s*[a-z]/i.test(code));
for (const word of ['bon', 'mauvais', 'excellent', 'décevant', 'acheter', 'vendre', 'surperformance', 'sous-performance']) {
  check(`mot de jugement absent : ${word}`, !new RegExp(`(?<![\\p{L}])${word}(?![\\p{L}])`, 'iu').test(code));
}

console.log(`${total - failed}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
