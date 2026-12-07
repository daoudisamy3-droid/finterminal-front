/**
 * F102 : un ratio absent parce que l'historique est amputé autour d'une division
 * d'actions (`price_history_truncated`, back D136) le dit, distinct de la panne ;
 * les pairs sortis des médianes sont nommés. `npm run check:ratios-division`.
 * Corps des VRAIES routes : `gen_ratios_division_2026_12_07.py`. Le rendu est
 * dans `tests/ratiosDivision.test.jsx`.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as Q from '../src/components/quality/labels.js';
import * as V from '../src/components/valuation/labels.js';
import { piotroskiView, qualityView, yearDetail } from '../src/utils/quality.js';
import { relativeValuationView, shareholderReturnsView, valuationBandsView } from '../src/utils/valuation.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const F = JSON.parse(read('scripts/fixtures/ratios_division_2026_12_07.json'));

let total = 0;
let failed = 0;
function check(label, actual, expected = true) {
  total += 1;
  if (JSON.stringify(actual) === JSON.stringify(expected)) return;
  failed += 1;
  console.error(`ECHEC ${label}\n  attendu ${JSON.stringify(expected)}\n  obtenu  ${JSON.stringify(actual)}`);
}

const CUT = 'price_history_truncated';
const DOWN = 'price_source_unavailable';

// --- Cinq tables, deux causes, jamais la même phrase.
for (const [name, label] of [
  ['valorisation', V.valuationReasonLabel],
  ['case de l’émetteur', V.ownMultipleReasonLabel],
  ['cours des bandes', V.marketDataReasonLabel],
  ['score de qualité', Q.qualityReasonLabel],
  ['cours de la qualité', Q.marketDataReasonLabel],
]) {
  check(`${name} : division dite`, /division d’actions/.test(label(CUT)));
  check(`${name} : passager dit`, /passager/i.test(label(CUT)));
  check(`${name} : la panne a sa phrase`, typeof label(DOWN), 'string');
  check(`${name} : la panne ne parle pas de division`, /division/.test(label(DOWN)), false);
  check(`${name} : code inconnu, rien`, label('xyz'), null);
}

// --- Les vues, sur les corps servis.
for (const [key, view] of [
  ['bandes', valuationBandsView], ['bandes_veille', valuationBandsView], ['panne_bandes', valuationBandsView],
  ['rendement', shareholderReturnsView], ['panne_rendement', shareholderReturnsView],
]) {
  const v = view(F[key].body);
  const code = key.startsWith('panne') ? DOWN : CUT;
  check(`${key} : raison de la base de prix`, v.priceBasis.reason, V.valuationReasonLabel(code));
}
check(
  'bandes : chaque multiple porte la raison, aucun chiffre',
  valuationBandsView(F.bandes.body).bands.map((b) => [b.currentText, b.reason]),
  Array(4).fill(['—', V.valuationReasonLabel(CUT)])
);
for (const [key, code] of [['qualite', CUT], ['panne_qualite', DOWN]]) {
  const v = qualityView(F[key].body);
  check(`${key} : cours`, v.marketData.reason, Q.marketDataReasonLabel(code));
  const issuance = yearDetail(v).piotroski.criteria.find((c) => c.key === 'no_share_issuance');
  check(`${key} : le critère d’émission dit pourquoi le plan manque`, issuance.reason.endsWith(Q.qualityReasonLabel(code)));
}
const seul = piotroskiView(F.qualite.body.data.years[0]).criteria.find((c) => c.key === 'no_share_issuance');
check('critère sans raison de marché : phrase d’avant', seul.reason, Q.QUALITY_REASONS.split_plan_unavailable);

// --- Les pairs sortis des médianes, dans l'ordre servi.
const excluded = (k) => relativeValuationView(F[k].body).peers.notComparable;
check('SMTC : SITM nommé', excluded('pairs_un_ampute'), [{ symbol: 'SITM', reason: V.ownMultipleReasonLabel(CUT) }]);
check(
  'MPWR : ordre et effectif servis',
  excluded('pairs_durables').map((p) => p.symbol),
  Object.keys(F.pairs_durables.body.data.peers.peers_not_comparable)
);
check('MPWR : chacun a une raison', excluded('pairs_durables').every((p) => p.reason && !/_/.test(p.reason)));
const derive = (map) => {
  const body = structuredClone(F.pairs_un_ampute.body);
  body.data.peers.peers_not_comparable = map;
  return relativeValuationView(body).peers.notComparable;
};
check('clé absente : rien', derive(undefined), []);
check(
  'raisons différentes : chacune avec ses multiples',
  derive({ ZZ: { pe: 'non_positive_earnings', pfcf: 'missing_inputs', pb: 'missing_inputs', ev_ebitda: 'missing_inputs' } }),
  [{ symbol: 'ZZ', reason: 'P/E : résultat net nul ou négatif ; P/FCF, P/B, EV/EBITDA : poste comptable non publié ou non lu' }]
);
check('raison inconnue : pair nommé, code jamais affiché', derive({ ZZ: { pe: 'xyz' } }), [
  { symbol: 'ZZ', reason: 'raison non précisée' },
]);

// --- Aucun composant n'écrit la division en dur.
for (const p of [
  'src/components/valuation/RelativeValuationBlocks.jsx',
  'src/components/valuation/ShareholderReturnsBlock.jsx',
  'src/components/quality/QualityBlocks.jsx',
]) {
  check(`${p} : rien en dur`, /[Dd]ivision d|price_history_truncated/.test(read(p)), false);
}

console.log(failed ? `${failed} échec(s) sur ${total}` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
