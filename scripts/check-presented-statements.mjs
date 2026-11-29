/**
 * Vérification de R34-2 — les états tels que l'émetteur les présente.
 *
 * Le composant n'est qu'un rendu au-dessus de `src/utils/presentedStatements.js`.
 *
 * ## ENTRÉE — SORTIE DE LA VRAIE ROUTE
 *
 *   presented_statements_2026_11_29.json — produit par
 *   `scripts/fixtures/gen_presented_statements_2026_11_29.py`, lancé depuis le
 *   back (`main` après #698) : jeu écrit par le vrai job depuis la SEC dans une
 *   base SQLite en mémoire, corps de la vraie route.
 *
 *     EOG    cinq 10-K : chiffre d'affaires de contrats en somme calculée (D78),
 *            « Capitalized » en déduction.
 *     RIO    20-F : retraitements publiés, capital en somme calculée.
 *     CRWD   charge d'intérêts recodée.
 *     VOXR   40-F : des changements de signe (`sign_flip`).
 *     AAPL   cotée à la SEC, hors du jeu. AIXA.DE : 404 `out_of_coverage`.
 *     NVO    20-F en couronnes danoises (F43).
 *     SIMULÉS : EOG_stale (30 jours plus tard), store_unreachable, EOG_avant_d78
 *     (EOG sans la clé `computed`), EOG_avant_d79 (sans la clé `units`).
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  absenceLine,
  amountText,
  extractPresentedStatements,
  headerLine,
  staleLine,
  statementView,
} from '../src/utils/presentedStatements.js';
import { STATEMENTS } from '../src/components/fundamentals/presentedStatementsLabels.js';
import { NAV } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (...parts) => readFileSync(join(HERE, '..', ...parts), 'utf-8');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const norm = (v) => JSON.stringify(v)?.replace(/[  ]/g, ' ');
  const ok = norm(actual) === norm(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const FIX = JSON.parse(read('scripts', 'fixtures', 'presented_statements_2026_11_29.json'));
const asFetched = (e) =>
  e._http_status === 404 && e.error === 'out_of_coverage'
    ? { unavailable: true, detail: e.detail, symbol: e.symbol }
    : e;
const view = (key) => extractPresentedStatements(asFetched(FIX[key]));
const line = (key, statement, concept) =>
  statementView(view(key), statement).rows.find((r) => r.concept === concept);

console.log('\nmontants');
check('un grand montant en entier', amountText(19669000000), '19 669 000 000');
check('un bénéfice par action', amountText(9.17), '9,17');
check('quatre décimales si servies', amountText(0.0012), '0,0012');
check('un zéro servi', amountText(0), '0');
check('un zéro négatif', amountText(-0), '0');
check('une absence', amountText(null), '—');

console.log('\nEOG : somme calculée, déduction, en-tête');
const eog = view('EOG');
check('servi', eog.available, true);
check('en-tête', headerLine(eog), 'Dernier 10-K déposé le 24/02/2026 · vérifié à la SEC le 29/11/2026');
check('pas périmé', staleLine(eog), null);
const income = statementView(eog, 'IncomeStatement');
check('cinq exercices, le plus récent à gauche', income.columns.map((c) => c.end), [
  '31/12/2025', '31/12/2024', '31/12/2023', '31/12/2022', '31/12/2021',
]);
const revenue = line('EOG', 'IncomeStatement', 'us-gaap_RevenueFromContractWithCustomerIncludingAssessedTax');
check('valeur du dépôt récent', revenue.cells[4].text, '19 669 000 000');
check('une somme calculée n’est jamais « retraitée »', revenue.cells.filter((c) => c.restated).length, 0);
check('les cinq exercices sont marqués', revenue.cells.map((c) => c.computed), [true, true, true, true, true]);
check('aucun changement de signe', revenue.signFlipDates, []);
const computedCells = (key) => STATEMENTS.flatMap((s) =>
  statementView(view(key), s.key).rows.flatMap((r) => (r.cells ?? []).filter((c) => c.computed))).length;
const servedComputed = (key) => STATEMENTS.reduce(
  (n, s) => n + FIX[key].data.statements[s.key].rows.reduce((m, r) => m + (r.computed ?? []).length, 0), 0);
console.log('\nsommes calculées (D78)');
check('EOG : chaque cellule servie est marquée', computedCells('EOG'), servedComputed('EOG'));
check('EOG : il y en a', servedComputed('EOG'), 10);
check('RIO : chaque cellule servie est marquée', computedCells('RIO'), servedComputed('RIO'));
check('RIO : il y en a', servedComputed('RIO'), 5);
check('VOXR : aucune', computedCells('VOXR'), 0);
check('jeu sans le champ : aucune marque', computedCells('EOG_avant_d78'), 0);
const exploration = line('RIO', 'IncomeStatement', 'ifrs-full_ExpenseArisingFromExplorationForAndEvaluationOfMineralResources');
check('RIO : premier chiffre publié', exploration.cells[4].restated.first, '726 000 000');
check('un seul exercice retraité', exploration.cells.filter((c) => c.restated).length, 1);
const capitalized = line('EOG', 'IncomeStatement', 'us-gaap_InterestCostsCapitalizedAdjustment');
check('en déduction', capitalized.deducted, true);
check('jamais retournée', capitalized.cells[0].text, '86 000 000');
check('structure XBRL écartée', income.rows.some((r) => /\[(Abstract|Table|Axis|Domain|Line Items|Member)\]/.test(r.label)), false);
check('rubriques de l’émetteur gardées', income.rows.some((r) => r.heading && r.label === 'Operating Expenses'), true);
check('toutes les lignes chiffrées sont là',
  STATEMENTS.map((s) => statementView(eog, s.key).rows.filter((r) => !r.heading).length),
  STATEMENTS.map((s) => FIX.EOG.data.statements[s.key].rows.filter((r) => !r.abstract).length));

console.log('\nVOXR : le signe, jamais un retraitement (D77)');
const sbc = line('VOXR', 'IncomeStatement', 'ifrs-full_KeyManagementPersonnelCompensationSharebasedPayment');
check('exercices nommés', sbc.signFlipDates, ['31/12/2024', '31/12/2022']);
check('aucune cellule retraitée', sbc.cells.filter((c) => c.restated).length, 0);
check('valeur telle que servie', sbc.cells[2].text, '-1 662 741');
const everyFlip = STATEMENTS.flatMap((s) =>
  FIX.VOXR.data.statements[s.key].rows.flatMap((r) => (r.restated ?? []).filter((e) => e.sign_flip)));
const flipDates = STATEMENTS.flatMap((s) =>
  statementView(view('VOXR'), s.key).rows.flatMap((r) => r.signFlipDates ?? []));
check('chaque changement de signe est dit', flipDates.length, everyFlip.length);

console.log('\nCRWD : ligne recodée');
const recoded = statementView(view('CRWD'), 'IncomeStatement').rows.filter((r) => r.recodedAs?.length);
check('quatre lignes recodées', recoded.length, 4);

console.log('\nabsences');
check('périmé', staleLine(view('EOG_stale')),
  'Comptes pas revérifiés depuis 30 jours (seuil : 10 jours) : un dépôt plus récent peut manquer.');
check('hors du jeu : phrase du serveur', absenceLine(view('AAPL')), FIX.AAPL.detail);
check('base injoignable', absenceLine(view('store_unreachable')).includes('injoignable'), true);
check('motif inconnu gardé', absenceLine({ reason: 'x_y', detail: null }), 'Motif servi : x_y');
check('hors SEC : refus', view('AIXA.DE').unavailable, true);
check('raison du serveur', view('AIXA.DE').refusal.reason, FIX['AIXA.DE'].detail);

console.log('\nunités (D79, F43)');
const ligneDevise = (key, statement) => statementView(view(key), statement).currencyLine;
check('EOG : des dollars, nommés', ligneDevise('EOG', 'IncomeStatement'),
  'Montants en USD (dollar des États-Unis), sauf mention sur la ligne.');
check('NVO : des couronnes, sur les trois états',
  STATEMENTS.map((s) => ligneDevise('NVO', s.key)),
  STATEMENTS.map(() => 'Montants en DKK (couronne danoise), sauf mention sur la ligne.'));
check('jeu sans le champ : jamais « dollars »',
  STATEMENTS.map((s) => ligneDevise('EOG_avant_d79', s.key)),
  STATEMENTS.map(() => 'Devise non précisée.'));
const mentions = (key) => STATEMENTS.flatMap((s) =>
  statementView(view(key), s.key).rows.flatMap((r) => (r.unitNote ? [r.unitNote] : [])));
check('jeu sans le champ : aucune mention de ligne', mentions('EOG_avant_d79'), []);
check('EOG : par action et nombre d’actions', [...new Set(mentions('EOG'))].sort(),
  ['en USD par action', 'nombre d’actions']);
check('NVO : par action en couronnes', [...new Set(mentions('NVO'))], ['en DKK par action']);
// Une ligne par unité hors devise du tableau, comptée sur le corps servi.
const horsDevise = (key, code) => STATEMENTS.reduce((n, s) => n + FIX[key].data.statements[s.key].rows
  .filter((r) => !r.abstract && (r.values ?? []).some((v, i) => v !== null && r.units[i] !== code)).length, 0);
for (const [key, code] of [['EOG', 'USD'], ['RIO', 'USD'], ['CRWD', 'USD'], ['VOXR', 'USD'], ['NVO', 'DKK']]) {
  check(`${key} : chaque ligne d’une autre unité est dite`, mentions(key).length, horsDevise(key, code));
}
// SIMULÉ en mémoire : aucun émetteur du panel ne change d'unité d'une colonne à
// l'autre (Phase 0 D79, U4) ; la règle est prouvée sur un corps modifié.
const mixte = JSON.parse(JSON.stringify(FIX.NVO));
mixte.data.statements.IncomeStatement.rows.find((r) => r.concept === 'ifrs-full_Revenue').units[1] = 'EUR';
const vueMixte = statementView(extractPresentedStatements(mixte), 'IncomeStatement');
check('deux devises : dites en tête', vueMixte.currencyLine,
  'Plusieurs devises dans ce tableau (DKK, EUR) : écrites sur chaque ligne.');
check('deux unités sur une ligne : écrites par cellule',
  vueMixte.rows.find((r) => r.concept === 'ifrs-full_Revenue').cells.slice(0, 2).map((c) => c.unit),
  ['en DKK', 'en EUR']);

console.log('\nécran');
const financiers = NAV.find((t) => t.key === 'actions').tickerSubs.find((s) => s.key === 'financiers');
check('la vue « Tels que publiés » est au manifeste',
  financiers.views.find((v) => v.key === 'publies')?.label, 'Tels que publiés');
check('la route est déclarée',
  financiers.backRoutes.includes('GET /api/v1/ticker/{symbol}/presented-statements'), true);
const component = read('src', 'components', 'fundamentals', 'PresentedStatementsSection.jsx');
check('aucune couleur de gain ou de perte', /semantic-(positive|negative)/.test(component), false);
check('aucune devise ajoutée', /currencySymbol|formatCurrency|'\$'|€/.test(component), false);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
process.exit(failures ? 1 : 0);
