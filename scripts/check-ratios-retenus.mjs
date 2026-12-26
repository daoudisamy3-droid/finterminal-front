/**
 * Vérification (F164, constat Z5-2) : un ratio que le back RETIRE pour devises
 * mêlées dit pourquoi, et l'en-tête ne lui prête plus une autre raison.
 *
 *     node scripts/check-ratios-retenus.mjs
 *
 * Mesuré au MCP le 2026-12-26 : NVO (cours USD, comptes DKK) et RIO.L (cours
 * GBp, comptes USD) servent huit ratios à `null`, nommés dans
 * `currency_check.withheld` ; EOG (USD/USD) n'en retire aucun. Avant ce lot,
 * les cartes de Valorisation affichaient « — » sans un mot et l'en-tête disait
 * « P/E non servi par la source pour ce titre ».
 *
 * Fixture : `fixtures/ratios_devises_retenues_2026_12_26.json` (corps du MCP).
 * Les raisons `currency_unknown` et inconnue n'existent sur aucun titre lu :
 * elles sont construites à partir du corps réel de NVO, et dites telles quelles.
 *
 * Sortie par CODE DE RETOUR.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractRatios } from '../src/utils/tickerData.js';
import {
  WITHHELD_RATIO_KEYS,
  withheldRatio,
  withheldRatioNote,
  withheldRatioTitle,
} from '../src/utils/withheldRatios.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, '..', 'src');
const fx = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ratios_devises_retenues_2026_12_26.json'), 'utf8'));

let passed = 0;
const failures = [];
function check(label, ok, detail = '') {
  if (ok) passed += 1;
  else failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
}
const FIELDS = Object.keys(WITHHELD_RATIO_KEYS);
const withCheck = (body, patch) => ({
  ...body,
  data: { ...body.data, currency_check: { ...body.data.currency_check, ...patch } },
});

// --- 1. La correspondance champ → clé servie est celle que lit `extractRatios` ---
for (const [field, key] of Object.entries(WITHHELD_RATIO_KEYS)) {
  const r = extractRatios({ source: 'yfinance', data: { [key]: 1.5 } });
  check(`extractRatios lit ${key} sous ${field}`, r?.[field] === 1.5, String(r?.[field]));
}
const nvoWithheld = fx.NVO.data.currency_check.withheld;
check('Chaque clé retirée sur NVO a son champ',
  nvoWithheld.every((k) => Object.values(WITHHELD_RATIO_KEYS).includes(k)), JSON.stringify(nvoWithheld));
check('Huit clés retirées sur NVO, huit champs', nvoWithheld.length === 8 && FIELDS.length === 8);

// --- 2. NVO : huit « — » qui disent pourquoi ------------------------------------
const nvo = extractRatios(fx.NVO);
for (const field of FIELDS) {
  check(`NVO ${field} : valeur absente`, nvo[field] === null, String(nvo[field]));
  const note = withheldRatioNote(nvo, field);
  check(`NVO ${field} : raison écrite`, note === 'non calculé : cours en USD, comptes en DKK', String(note));
}
check('NVO : PEG servi, aucune note', withheldRatioNote(nvo, 'peg') === null);
check('NVO : en-tête, la vraie raison',
  withheldRatioTitle(nvo, 'peTtm', 'P/E') ===
    'P/E non affiché : le cours est en USD et les comptes en DKK, et la source mêle les deux sans conversion.',
  String(withheldRatioTitle(nvo, 'peTtm', 'P/E')));
check('NVO : l\'en-tête ne dit plus « non servi »', !/non servi/.test(withheldRatioTitle(nvo, 'peTtm', 'P/E')));

// --- 3. RIO.L : l'unité du cours, pas sa sous-unité -----------------------------
const rio = extractRatios(fx['RIO.L']);
check('RIO.L : cours en GBP (pas GBp)',
  withheldRatioNote(rio, 'pb') === 'non calculé : cours en GBP, comptes en USD', String(withheldRatioNote(rio, 'pb')));

// --- 4. EOG : rien n'est retiré, rien n'est annoté ------------------------------
const eog = extractRatios(fx.EOG);
for (const field of FIELDS) {
  check(`EOG ${field} : servi`, typeof eog[field] === 'number', String(eog[field]));
  check(`EOG ${field} : aucune note`, withheldRatioNote(eog, field) === null);
}
check('EOG : en-tête sans phrase de retrait', withheldRatioTitle(eog, 'peTtm', 'P/E') === null);

// --- 5. Ce qui n'est PAS un retrait ---------------------------------------------
// Un null hors de `withheld` : la source ne l'a pas servi, pas de phrase ici.
const notListed = extractRatios(withCheck(fx.NVO, { withheld: ['priceToBook'] }));
check('Null hors withheld : aucune note', withheldRatioNote(notListed, 'peTtm') === null);
check('Null dans withheld : note', withheldRatioNote(notListed, 'pb') !== null);
// Une valeur servie n'est jamais annotée, même nommée retirée.
const served = extractRatios({ ...fx.NVO, data: { ...fx.NVO.data, trailingPE: 14.2 } });
check('Valeur servie nommée retirée : aucune note', withheldRatioNote(served, 'peTtm') === null);
// EV/EBITDA : la valeur passée en argument (base négative déjà tranchée) décide.
check('Valeur passée en argument prise', withheldRatio(nvo, 'evEbitda', 4.2) === null);
// Corps sans `currency_check` (voie FMP, back d'avant D13) : rien.
const fmp = extractRatios({ source: 'fmp', data: [{ peRatio: null }] });
check('Sans currency_check : aucune note', withheldRatioNote(fmp, 'peTtm') === null);
check('Ratios absents : aucune note', withheldRatioNote(null, 'peTtm') === null);

// --- 6. Les autres raisons, construites ----------------------------------------
const unknownCur = extractRatios(withCheck(fx.NVO, { reason: 'currency_unknown', financial_currency: null }));
check('currency_unknown : dite',
  withheldRatioNote(unknownCur, 'ps') === 'non calculé : devise du cours ou des comptes non servie');
const noSides = extractRatios(withCheck(fx.NVO, { quote_unit: null, quote_currency: null }));
check('Devises non servies : aucune devise inventée',
  withheldRatioNote(noSides, 'ps') === 'non calculé : cours et comptes dans deux devises');
const odd = extractRatios(withCheck(fx.NVO, { reason: 'nouvelle_raison' }));
check('Raison inconnue : son code, aucune cause inventée',
  withheldRatioNote(odd, 'ps') === 'non calculé par le serveur (nouvelle_raison)');

// --- 7. Les trois écrans lisent la raison ---------------------------------------
const strip = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const tab = strip(readFileSync(join(SRC, 'pages', 'ticker-tabs', 'ValuationTab.jsx'), 'utf8'));
for (const field of FIELDS.filter((f) => f !== 'evEbitda')) {
  check(`Valorisation : ${field} porte sa note`, tab.includes(`note: withheld('${field}')`));
}
check('Valorisation : EV/EBITDA porte sa note', tab.includes("withheld('evEbitda', evEbitda.value)"));
const header = strip(readFileSync(join(SRC, 'components', 'ticker', 'TickerHeader.jsx'), 'utf8'));
check('En-tête : la raison du retrait passe avant « non servi »',
  header.indexOf("withheldRatioTitle(ratios, 'peTtm', 'P/E')") !== -1 &&
    header.indexOf("withheldRatioTitle(ratios, 'peTtm', 'P/E')") < header.indexOf('P/E non servi par la source'));
const block = strip(readFileSync(join(SRC, 'components', 'overview', 'ValuationBlock.jsx'), 'utf8'));
check('Synthèse : P/E porte sa note', block.includes("withheldNote(ratios, 'peTtm')"));
check('Synthèse : P/B porte sa note', block.includes("withheldNote(ratios, 'pb')"));

if (failures.length) {
  console.error(`ECHEC — ${failures.length} sur ${failures.length + passed}`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`OK — ${passed}/${passed} verifications`);
