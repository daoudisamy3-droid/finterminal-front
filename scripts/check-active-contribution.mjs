// F46 — la contribution à l'écart avec l'indice (`active_contribution` de
// `/portfolio/performance`). Lancé par `npm run check:active-contribution`.
import { readFileSync } from 'node:fs';
import { activeContributionView } from '../src/utils/activeContribution.js';
import { CONTRIBUTION_REASONS } from '../src/components/portfolio/activeContributionLabels.js';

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
const FX = JSON.parse(read('./fixtures/portfolio_contribution_2026_11_30.json'));

const raw = FX.content.body.active_contribution;
const view = activeContributionView(raw);

check('corps réel : contenu', view.state === 'content');
check('lignes dans l’ordre servi', view.lines.map((l) => l.ticker).join() === raw.lines.map((l) => l.ticker).join());
check(
  'l’écart servi est celui des deux TWR servis',
  Math.abs(raw.active_gap_pp - (raw.portfolio_twr_pct - raw.benchmark_twr_pct)) < 1e-6,
);
check('l’écart est en points, signé', view.gapText === '+47,73 pt');
check('chaque ligne a sa différence entre les deux méthodes', view.lines.every((l) => l.linkGapText !== '—'));
check('la pire ligne est celle que le back nomme', view.worst.ticker === raw.worst_link_gap.ticker);
check('le regroupement par ISIN est repris', view.merged.length === 1 && view.merged[0].tickers === 'AIXA.DE + AIXA.F');
check('la ligne sans ISIN est nommée', view.withoutIsin.join() === 'JNJ');
check('la note du back n’entre pas dans la vue', !('note' in view));
check('aucun total dans la vue', !('sums' in view));

const refused = activeContributionView(FX.refused.body.active_contribution);
check(
  'bloc refusé : raison traduite',
  refused.state === 'unavailable' && refused.reason.label === CONTRIBUTION_REASONS.contribution_does_not_close,
);
check('portefeuille vide : code gardé', (() => {
  const v = activeContributionView(FX.empty.body.active_contribution);
  return v.state === 'unavailable' && v.reason.code === 'no_transaction' && v.reason.label === null;
})());
check('clé absente : rien', activeContributionView(undefined) === null);
check('méthode inconnue : aucun tableau', activeContributionView({ ...raw, link: 'autre' }).state === 'unreadable');
check(
  'valeur absente : « — », jamais 0',
  activeContributionView({ ...raw, lines: [{ ...raw.lines[0], active_carino_pp: null }] }).lines[0].activeText === '—',
);

const sources = [
  '../src/utils/activeContribution.js',
  '../src/components/portfolio/activeContributionLabels.js',
  '../src/components/portfolio/ActiveContributionBlock.jsx',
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
