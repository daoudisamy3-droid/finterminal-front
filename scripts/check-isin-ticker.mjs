/**
 * F49 — le ticker d'un ISIN à la saisie. Rejoue `utils/isinTicker.js` sur les
 * réponses de la vraie route (`gen_isin_ticker_2026_11_30.py`).
 */
import { readFileSync } from 'node:fs';
import { isinQuery, isinView, named, nextTicker } from '../src/utils/isinTicker.js';

const FIX = JSON.parse(readFileSync('scripts/fixtures/isin_ticker_2026_11_30.json', 'utf8'));
const { cases } = FIX;

let total = 0;
let failed = 0;
function check(label, got, want) {
  total += 1;
  if (JSON.stringify(got) === JSON.stringify(want)) return;
  failed += 1;
  console.error(`ECHEC ${label} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
}

// Quand lire
check('vide', isinQuery(''), null);
check('absent', isinQuery(undefined), null);
check('11 caractères', isinQuery('DE000A0WMPJ'), null);
check('12 caractères, espaces et minuscules', isinQuery(' de000a0wmpj6 '), 'DE000A0WMPJ6');
check('trop long : la route juge', isinQuery('DE000A0WMPJ66'), 'DE000A0WMPJ66');

// Ce qui a été servi
const entered = isinView(cases.entered.body);
const several = isinView(cases.several.body);
const never = isinView(cases.never.body);
const adr = isinView(cases.adr.body);
check('rien à lire', isinView(undefined), null);
check('saisi', [entered.state, entered.ticker], ['entered', 'AIXA.DE']);
check('deux tickers', [several.state, several.entered], ['several', ['EO5.F', 'EOG']]);
check('deux tickers : nommés', named(several.entered), '« EO5.F » et « EOG »');
check('jamais saisi', [never.state, never.entered], ['never', []]);
check('jamais saisi : propositions', never.proposals.length, cases.never.body.proposals.length);
check('aucune proposition cochée par le serveur',
  [...never.proposals, ...adr.proposals].filter((p) => p.chosen !== false).length, 0);
check('ADR : que des cotations allemandes', adr.proposals.every((p) => p.symbol.startsWith('RIOA.')), true);
check('phrase ADR servie', adr.note, cases.adr.body.proposals_note);
check('univers vide', isinView(cases.empty.body).proposals, []);
check('clé fausse', isinView({ invalid: true, detail: cases.bad_key.body.detail }),
  { state: 'invalid', detail: cases.bad_key.body.detail });
check('clé fausse : 422', cases.bad_key.status, 422);
check('raison inconnue gardée',
  isinView({ ...cases.never.body, ticker_unavailable_reason: 'x' }).reason, 'x');

// La case Titre
check('case vide : remplie', nextTicker('', null, entered), { ticker: 'AIXA.DE', auto: 'AIXA.DE' });
check('frappe : jamais écrasée', nextTicker('AIXA', null, entered), { ticker: 'AIXA', auto: null });
check('ISIN changé : le ticker posé part', nextTicker('AIXA.DE', 'AIXA.DE', never), { ticker: '', auto: null });
check('ISIN en lecture : le ticker posé part', nextTicker('AIXA.DE', 'AIXA.DE', null), { ticker: '', auto: null });
check('posé puis corrigé à la main : gardé', nextTicker('AIXA', 'AIXA.DE', never), { ticker: 'AIXA', auto: null });
check('jamais saisi : rien de rempli', nextTicker('', null, never), { ticker: '', auto: null });
check('deux tickers : rien de rempli', nextTicker('', null, several), { ticker: '', auto: null });

// Ce que l'écran ne fait pas
const source = ['src/utils/isinTicker.js', 'src/components/portfolio/IsinTickerHint.jsx']
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n');
check('aucune proposition choisie d’office', /proposals\[0\]|checked|defaultValue/.test(source), false);
check('aucune couleur en dur', /#[0-9a-fA-F]{6}\b/.test(source), false);

console.log(`${total - failed}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
