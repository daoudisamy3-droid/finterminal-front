/**
 * Élan 3 mois contre 12 mois (F50), sur les corps des VRAIES routes du back
 * (`gen_macro_momentum_2026_12_01.py`).
 */
import { readFileSync } from 'node:fs';

import { momentumView, monthText } from '../src/utils/macroMomentum.js';
import { groupView } from '../src/utils/macroExtended.js';
import { MOMENTUM_REASONS } from '../src/components/macro/momentumLabels.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf-8');
const FX = JSON.parse(read('./fixtures/macro_momentum_2026_12_01.json'));

let failures = 0;
let total = 0;
function check(label, actual, expected) {
  total += 1;
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    failures += 1;
    console.log(`✗ ${label}\n    attendu ${JSON.stringify(expected)}\n    obtenu  ${JSON.stringify(actual)}`);
  }
}

const cycle = FX.cycle.data.cycle.indicators;
const view = momentumView(cycle.industrial_production);
check('production : écart des niveaux', view.gapText, '+0,80 %');
check('production : rythme 3 mois', view.pace3Text, '+0,01 %');
check('production : rythme 12 mois', view.pace12Text, '+0,14 %');
check('production : fenêtre datée', view.windowText, 'Fenêtre : oct. 2025 – oct. 2026');
check('production : aucune note', view.note, null);
check('production : calculé', view.reasonText, null);

const payems = momentumView(cycle.nonfarm_payrolls);
check('emploi : écart', payems.gapText, '+0,23 %');
check('emploi : rythmes', [payems.pace3Text, payems.pace12Text], ['+0,09 %', '+0,05 %']);

const retail = momentumView(FX.retail.data.retail_sales);
check('ventes : écart', retail.gapText, '+2,84 %');
check('ventes : rythmes', [retail.pace3Text, retail.pace12Text], ['+0,83 %', '+0,55 %']);
check('ventes : note servie verbatim', retail.note, FX.retail.data.retail_sales.momentum_3m_vs_12m.note);

const holed = momentumView(FX.month_missing.data.cycle.indicators.nonfarm_payrolls);
check('mois manquant : phrase', holed.reasonText, MOMENTUM_REASONS.month_missing_in_window);
check('mois manquant : aucun zéro', [holed.gapText, holed.pace3Text, holed.pace12Text], ['—', '—', '—']);

check(
  'code inconnu gardé',
  momentumView({ momentum_3m_vs_12m: { unavailable_reason: 'xyz' } }).reasonText,
  'Élan non calculé (xyz)',
);
check('clé absente : rien', momentumView(cycle.job_openings), null);
check('entrée absente : rien', momentumView(undefined), null);
check('mois illisible', monthText('n/a'), null);

const tiles = groupView(FX.cycle, 'cycle').indicators.filter((i) => i.momentum);
check('deux tuiles du cycle portent l’élan', tiles.map((i) => i.key).sort(), ['industrial_production', 'nonfarm_payrolls']);

const code = ['../src/components/macro/MomentumBlock.jsx', '../src/utils/macroMomentum.js', '../src/components/macro/momentumLabels.js']
  .map(read)
  .join('\n');
check('aucune couleur de gain ou de perte', /pnlTextHex|greenMid|redMid|semantic-|#[0-9a-f]{6}/i.test(code), false);
check('aucun mot de jugement', /accélér|ralenti|favorable|inquiét|\bsolide\b|\bfaible\b/i.test(code), false);
check('aucune moyenne recalculée', /reduce\(|level_avg_3m|level_avg_12m/.test(code), false);

if (failures) {
  console.log(`${failures} échec(s) sur ${total}`);
  process.exit(1);
}
console.log(`OK — ${total}/${total} vérifications passent`);
