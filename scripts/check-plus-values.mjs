/**
 * Les plus-values au format 2074 (F52) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/plus_values_2026_12_01.json`, produite par la VRAIE route
 * `GET /api/v1/portfolio/capital-gains` du back avec le vrai change BCE sur des
 * opérations d'EXEMPLE (`gen_plus_values_2026_12_01.py`).
 *
 *     node scripts/check-plus-values.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { capitalGainsView } from '../src/utils/capitalGains.js';
import { COLUMNS_2074 } from '../src/components/portfolio/capitalGainsLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'plus_values_2026_12_01.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');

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
const view = (k) => capitalGainsView(FX[k].body);
const flat = (s) => s.replace(/\s/g, ' ');

console.log('La fixture sort de la vraie route');
check('cinq réponses à 200', ['lines', 'unavailable', 'ecb_mute', 'splits_mute', 'empty'].map((k) => FX[k]._http_status), [200, 200, 200, 200, 200]);

console.log('\nLes lignes du formulaire, dans l’ordre');
check('512 à 524', COLUMNS_2074.map((c) => c.label.slice(0, 3)), ['512', '514', '515', '516', '517', '518', '520', '521', '522', '523', '524']);
const v = view('lines');
check('une ligne par vente, ordre servi', v.lines.map((r) => `${r.ticker} ${r.l512}`), ['MSFT 04/05/2026', 'MSFT 06/08/2026', 'KO 01/09/2026']);
check('toutes les colonnes remplies', v.lines.every((r) => COLUMNS_2074.every((c) => r[c.key] && r[c.key] !== '—')), true);
check('gain signé, perte telle quelle', [flat(v.lines[0].l524), flat(v.lines[1].l524)], ['+24,30 €', '-0,84 €']);
check('quantités sans zéros de remplissage', [v.lines[0].l515, v.lines[1].l515], ['1', '0,001']);

console.log('\nAucun champ machine');
const texts = (k) => JSON.stringify(view(k));
check('points de ligne en français', [v.lines[1].caveats[0].startsWith('À vérifier : les frais'), v.lines[2].caveats[0].startsWith('À vérifier : achat et vente'), view('splits_mute').lines[0].caveats[0].includes('divisions')], [true, true, true]);
check('trois points généraux avec leur source', v.toVerify.map((i) => i.source), ['Notice de la 2074 (2026), page 11', 'BOFiP, plus-values, § 170 et § 20', 'Notice de la 2074 (2026), page 4']);
check('ni code ni champ ni fichier à l’écran', ['lines', 'unavailable', 'ecb_mute', 'splits_mute'].some((k) => /\.md\b|realized_pnl|_unavailable|exceeds|no_isin/.test(texts(k).replace(/"key":"[^"]*",?/g, ''))), false);

console.log('\nUne ligne incalculable le dit, sans zéro');
const u = view('unavailable').lines;
check('raisons en clair', u.map((r) => r.unavailable.startsWith('Non calculé : vente')), [true, true]);
check('résultat absent, jamais 0', u.map((r) => r.l524), ['—', '—']);
check('BCE muette', view('ecb_mute').lines[0].unavailable.includes('BCE'), true);
check('code inconnu : toujours une raison', capitalGainsView({ lines: [{ unavailable_reason: 'nouveau_code', to_verify: ['autre'] }], to_verify: [] }).lines.map((r) => [r.unavailable, r.caveats]), [['Non calculé', ['Un point à vérifier sur cette ligne']]]);

console.log('\nLes autres états');
check('aucune vente', view('empty').lines.length, 0);
check('chargement, erreur, corps illisible',
  [capitalGainsView(undefined, { isLoading: true }).state, capitalGainsView(undefined, { isError: true }).state, capitalGainsView({}).state],
  ['loading', 'failed', 'malformed']);

console.log('\nLecture seule, aucun total, aucun impôt');
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
const code = [
  'src/utils/capitalGains.js',
  'src/components/portfolio/CapitalGainsCard.jsx',
  'src/hooks/useCapitalGains.js',
].map((p) => strip(read(p))).join('\n');
check('aucune somme, aucun tri', /\.reduce\(|\.sort\(|\+=\s*r\./.test(code), false);
check('aucune écriture', /useMutation|\.post\(|\.put\(|createTransaction/i.test(code), false);
check('aucune couleur sémantique', /semantic-|TrendBadge/.test(code), false);
// F53 : le sous-onglet monte deux blocs, la garde suit le panneau commun.
const page = read('src/pages/PortfolioPage.jsx');
check('la page le monte', page.includes("{ id: 'fiscalite', Panel: FiscalitePanel }") && page.includes('<CapitalGainsCard />'), true);

// F99 : depuis D132, le réalisé de la Synthèse n'est plus au change du jour.
console.log('\nLa phrase sur le P&L réalisé dit les deux changes (F99)');
const card = flat(strip(read('src/components/portfolio/CapitalGainsCard.jsx'))).replace(/ +/g, ' ');
check('plus de « change du jour de la lecture »', card.includes('change du jour de la lecture'), false);
check('ici : le change BCE de chaque opération', card.includes('chaque opération est convertie au change BCE de son jour'), true);
check('là-bas : le change enregistré avec l’opération', card.includes('au change enregistré avec l’opération'), true);
check('la déclaration suit la 2074', card.includes('La déclaration suit la 2074'), true);
check('toujours sous la note servie', card.includes('view.hasRealizedPnlNote &&'), true);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
