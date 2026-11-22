/**
 * Portefeuille › Transactions — import Excel (F2-g) — sur les réponses RÉELLES.
 *
 * Fixture : `fixtures/portfolio_import_2026_11_22.json`, produite par la VRAIE
 * route `POST /api/v1/portfolio/import` appelée en multipart, sur une base
 * SQLite d'EXEMPLE en mémoire (jamais la production : la route peut vider
 * `transactions`), classeurs construits par openpyxl, taux d'une ligne USD lu
 * par le vrai `FXService` — `gen_portfolio_import_2026_11_22.py`. Neuf cas :
 * succès, succès partiel, en-têtes d'un autre courtier, feuille vide, feuille
 * absente, déjà rempli, remplacement, remplacement annulé (et la base relue
 * après), aucun fichier.
 *
 *     node scripts/check-import.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  readImportResult,
  replaceWarning,
  replacedFileName,
  IMPORT_SHEET,
  IMPORT_ACCEPT,
} from '../src/utils/transactionImport.js';
import { NAV } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'portfolio_import_2026_11_22.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');
const r = (k) => readImportResult(FX[k]._http_status, FX[k].body);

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

console.log('— Succès');
check('success : 200', FX.success._http_status, 200);
check('success → success', r('success').kind, 'success');
check('success : 3 importées', r('success').imported, 3);
check('success : rien d’écrasé', [r('success').replaced, r('success').replacedCount], [[], 0]);
check('partial → success (2 lignes entrées)', [r('partial').kind, r('partial').imported], ['success', 2]);
check('partial : erreur servie verbatim', r('partial').errors, ["Ligne 2: sens inconnu 'Transfert'"]);
check('partial : une ligne illisible', r('partial').unreadableRows, 1);

console.log('— Un 200 à 0 ligne n’est jamais un succès');
check('unreadable : 200', FX.unreadable._http_status, 200);
check('unreadable → failed', r('unreadable').kind, 'failed');
check('unreadable : trois erreurs servies', r('unreadable').errors.length, 3);
check('no_sheet → failed', r('no_sheet').kind, 'failed');
check('no_sheet : erreur nomme la feuille', /Feuille 'Transactions' introuvable/.test(r('no_sheet').errors[0]), true);
check('empty_sheet : 200, 0, aucune erreur', [FX.empty_sheet._http_status, FX.empty_sheet.body.imported, FX.empty_sheet.body.errors], [200, 0, []]);
check('empty_sheet → empty (pas success)', r('empty_sheet').kind, 'empty');

console.log('— Déjà rempli : rien écrit, remplacement proposé');
check('already_filled → already_filled', r('already_filled').kind, 'already_filled');
check('already_filled : nombre servi (skipped)', r('already_filled').existing, 2);
check('already_filled : warning verbatim', r('already_filled').warning, FX.already_filled.body.warning);
check('bandeau sur le nombre servi', replaceWarning(2), 'Cette action efface les 2 transactions existantes.');
check('bandeau au singulier', replaceWarning(1), 'Cette action efface la transaction existante.');
check('bandeau sans nombre : pas de chiffre inventé', replaceWarning(null), 'Cette action efface toutes les transactions existantes.');

console.log('— Remplacement');
check('replaced → success', r('replaced').kind, 'success');
check('replaced : deux lignes écrasées rendues', r('replaced').replaced.map((t) => t.ticker), ['RIO', 'TMDX']);
check('replaced : replaced_count servi', r('replaced').replacedCount, 2);
check('nom du fichier rendu', replacedFileName('2026-11-22'), 'transactions-ecrasees-2026-11-22.json');

console.log('— Remplacement annulé : la table est intacte');
check('aborted : 400', FX.aborted._http_status, 400);
check('aborted → aborted', r('aborted').kind, 'aborted');
check('aborted : detail verbatim', r('aborted').detail, FX.aborted.body.detail);
check('aborted : detail dit l’intégrité', /La table n'a pas été modifiée\./.test(r('aborted').detail), true);
check('aborted : existing et illisibles servis', [r('aborted').existing, r('aborted').unreadableRows], [2, 3]);
check('base relue après : les deux lignes sont là', FX.after_aborted.body.map((t) => t.ticker), ['RIO', 'TMDX']);

console.log('— Refus et corps illisibles');
check('no_file : 422', FX.no_file._http_status, 422);
check('no_file → refused, msg de FastAPI', [r('no_file').kind, r('no_file').errors], ['refused', ['Field required']]);
check('corps absent → malformed', readImportResult(200, undefined).kind, 'malformed');
check('200 sans imported → malformed', readImportResult(200, {}).kind, 'malformed');
check('400 autre que import_aborted → malformed', readImportResult(400, { error: 'x' }).kind, 'malformed');
check('500 → malformed', readImportResult(500, { imported: 3 }).kind, 'malformed');

console.log('— Câblage');
const transactions = NAV.find((t) => t.key === 'portefeuille').subs.find((s) => s.key === 'transactions');
check('Transactions déclare POST /import', transactions.backRoutes.includes('POST /api/v1/portfolio/import'), true);
check('feuille lue', IMPORT_SHEET, 'Transactions');
check('fichiers acceptés', IMPORT_ACCEPT, '.xlsx,.xls');
const api = read('src/lib/api.js');
const fn = api.slice(api.indexOf('export async function importTransactions'));
const body = fn.slice(0, fn.indexOf('\n}\n'));
check('multipart déclaré (sinon axios convertit le FormData en JSON)', /'Content-Type': 'multipart\/form-data'/.test(body), true);
check('replace passé en paramètre de requête', /params: \{ replace \}/.test(body), true);
check('replace à false par défaut', /replace = false/.test(body), true);
const comp = read('src/components/portfolio/TransactionImport.jsx');
check('premier envoi sans remplacement', /onClick=\{\(\) => send\(false\)\}/.test(comp), true);
check('remplacement seulement par « Confirmer le remplacement »', (comp.match(/send\(true\)/g) || []).length, 1);
const code = comp.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
check('jamais confirm() ni alert()', /\b(window\.)?(confirm|alert)\(/.test(code), false);
const page = read('src/pages/PortfolioPage.jsx');
const panel = page.slice(page.indexOf('function TransactionsPanel'));
check('import monté dans Transactions', /<TransactionImport \/>/.test(panel.slice(0, panel.indexOf('\n}\n'))), true);

console.log(failures === 0 ? `\nTOUT PASSE — ${checks} vérifications` : `\n${failures} échec(s) sur ${checks}`);
process.exit(failures === 0 ? 0 : 1);
