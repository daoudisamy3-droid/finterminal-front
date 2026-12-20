/**
 * Vérification de R2-3 — le témoin trimestriel 10-Q à côté des trimestres Yahoo.
 *
 * Les composants ne sont qu'un rendu au-dessus de `src/utils/quarters10q.js`.
 *
 * ## ENTRÉE — SORTIE DES VRAIES ROUTES
 *
 *   fundamentals_quarters_2026_11_23.json — produit par
 *   `scripts/fixtures/gen_fundamentals_quarters_2026_11_23.py`, lancé depuis
 *   le back (`main` après #495) : application montée dans le processus, vrais
 *   `EDGARService` (contact SEC du poste) et `YFinanceService`. Par symbole, le
 *   corps de `/fundamentals/quarters` et celui de `/fundamentals?period=quarter`.
 *
 *     EOG    T2 2026 déposé au 10-Q (8 620 M$), case vide chez Yahoo ; flux
 *            d'exploitation seulement par cumuls après le T1.
 *     XOM    deux entités fusionnées, 6 trimestres communs sur 6 concordants ;
 *            aucun résultat d'exploitation déposé sous ses tags.
 *     MSFT   exercice clos en juin : le « quatrième trimestre » est juin.
 *     JPM    banque : chiffre d'affaires sous `RevenuesNetOfInterestExpense`.
 *     BKTI   CIK 2186, le triplet 2023 saisi en milliers : trois refus.
 *     RIO    20-F, `ifrs-full` : `available: false`.
 *     RIO.L  cotation non US : 404 `out_of_coverage`.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  checkLine,
  conceptRows,
  depthLine,
  extractQuarters10q,
  longQuarterLine,
  provenanceView,
  unavailableLine,
  yahooQuarterIndex,
  isoDayLabel,
} from '../src/utils/quarters10q.js';
import {
  QUARTER_CONCEPTS,
  REASON_LABELS,
} from '../src/components/fundamentals/quarters10qLabels.js';
import { NAV } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (...parts) => readFileSync(join(HERE, '..', ...parts), 'utf-8');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const norm = (v) => JSON.stringify(v)?.replace(/[  ]/g, ' ');
  const ok = norm(actual) === norm(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const FIX = JSON.parse(read('scripts', 'fixtures', 'fundamentals_quarters_2026_11_23.json'));

// Même traduction que `fetchTickerData` : SEUL un 404 `out_of_coverage` est
// une valeur ; tout autre statut lève.
const asFetched = (entry) => {
  if (entry.http_status === 404 && entry.body?.error === 'out_of_coverage') {
    return { unavailable: true, detail: entry.body.detail ?? null, symbol: entry.body.symbol };
  }
  if (entry.http_status !== 200) throw new Error(`statut ${entry.http_status} inattendu`);
  return entry.body;
};

const V = {};
const Y = {};
for (const [symbol, entry] of Object.entries(FIX)) {
  if (symbol.startsWith('_')) continue;
  V[symbol] = extractQuarters10q(asFetched(entry.quarters));
  Y[symbol] = yahooQuarterIndex(asFetched(entry.yahoo));
}
const rowsOf = (s, c) => conceptRows(V[s], Y[s], c);
const rowAt = (s, c, end) => rowsOf(s, c).find((r) => r.end === end);

console.log('\n— Les sept cas de la fixture');
check('symboles de la fixture', Object.keys(V), ['EOG', 'XOM', 'MSFT', 'JPM', 'RIO', 'RIO.L', 'BKTI']);
check('le CIK 2186 est BKTI, lu dans son index submissions', FIX._scale_cik, { cik: '2186', tickers: ['BKTI'] });
for (const s of ['EOG', 'XOM', 'MSFT', 'JPM', 'BKTI']) {
  check(`${s} : servi et lisible`, [V[s].unavailable, V[s].available], [false, true]);
  check(`${s} : les cinq postes appariés, dans l'ordre`, Object.keys(V[s].concepts), QUARTER_CONCEPTS.map((c) => c.key));
  check(`${s} : trimestres Yahoo lus (yfinance)`, Y[s].served, true);
}

console.log('\n— EOG : le trimestre que Yahoo n\'a pas');
const eogQ2 = rowAt('EOG', 'revenues', '2026-06-30');
check('EOG T2 2026 : 10-Q servi', eogQ2.tenqDisplay, '8,62 Md $');
check('EOG T2 2026 : case vide chez Yahoo, jamais 0', [eogQ2.yahooDisplay, eogQ2.yahooNote], [null, 'case vide chez Yahoo pour ce trimestre']);
const eogQ3 = rowAt('EOG', 'revenues', '2026-09-30');
check('EOG T3 2026 : deux colonnes, deux postes (autres revenus compris au 10-Q)', [eogQ3.tenqDisplay, eogQ3.yahooDisplay], ['8,55 Md $', '8,18 Md $']);
check('EOG T3 2026 : tag, formulaire, dépôt', [eogQ3.tag, eogQ3.filedLine, eogQ3.accn], ['Revenues', '10-Q déposé le 05/11/2026', '0000821189-26-000227']);
check('EOG T3 2026 : recoupement servi, daté', eogQ3.checkLine, 'recoupé par le neuf-mois au 30/09/2026');
const eogQ4 = rowAt('EOG', 'revenues', '2025-12-31');
check('EOG 2025-12-31 : quatrième trimestre, raison et pas de chiffre', [eogQ4.tenqDisplay, eogQ4.reasonLabel, eogQ4.checkLine], [null, REASON_LABELS.fourth_quarter_not_computed, null]);
check('EOG 2025-12-31 : Yahoo le sert, la colonne le montre tel quel', eogQ4.yahooDisplay, '5,65 Md $');
check('EOG 2024-09-30 : hors de la fenêtre Yahoo', rowAt('EOG', 'revenues', '2024-09-30').yahooNote, 'hors des trimestres servis par Yahoo');
check('EOG : ordre servi, jamais retrié', rowsOf('EOG', 'revenues').map((r) => r.end), V.EOG.concepts.revenues.quarters.map((p) => p.end));
check('EOG : 12 fins sur 74', depthLine(V.EOG, 'revenues'), '12 fins de trimestre les plus récentes, sur 74 connues à la SEC.');
const eogOcf = rowsOf('EOG', 'operating_cash_flow');
check('EOG flux : T2 et T3 2026 par cumuls, non servis',
  eogOcf.slice(0, 2).map((r) => [r.tenqDisplay, r.reasonLabel, r.checkLine]),
  [[null, REASON_LABELS.derived_ytd_not_validated, null], [null, REASON_LABELS.derived_ytd_not_validated, null]]);
check('EOG flux : le T1 2026 seul est déposé seul', rowAt('EOG', 'operating_cash_flow', '2026-03-31').tenqDisplay, '2,97 Md $');
check('EOG flux : T1 2026 sans neuf-mois de même début', rowAt('EOG', 'operating_cash_flow', '2026-03-31').checkLine, 'aucun neuf-mois de même début pour le recouper');
check('EOG : une entité, aucune phrase de fusion, aucun CIK par ligne',
  [provenanceView(V.EOG).merged, provenanceView(V.EOG).mergeLine, rowsOf('EOG', 'revenues').some((r) => r.cik)],
  [false, null, false]);
check('EOG : entité nommée', provenanceView(V.EOG).entityLine, 'Déposé à la SEC par EOG RESOURCES, INC. (CIK 0000821189).');

console.log('\n— XOM : deux entités fusionnées');
const px = provenanceView(V.XOM);
check('XOM : fusion dite', px.merged, true);
check('XOM : les deux entités et le recoupement servi',
  px.mergeLine,
  "Deux entités SEC pour ce ticker, fusionnées : ExxonMobil Holdings Corporation (CIK 0002115436) et Exxon Mobil Corporation (CIK 0000034088). L'entité de la table garde chaque trimestre qu'elle dépose, l'autre comble l'historique ; chaque ligne dit son CIK. Sur les trimestres déposés par les deux, 6 sur 6 concordent.");
check('XOM : chaque ligne porte son CIK',
  rowsOf('XOM', 'revenues').slice(0, 3).map((r) => r.cik),
  ['0002115436', '0002115436', '0000034088']);
check('XOM : aucun résultat d\'exploitation sous ses tags', [rowsOf('XOM', 'operating_income').length, depthLine(V.XOM, 'operating_income')], [0, 'Aucun trimestre déposé sous les tags de ce poste.']);

console.log('\n— MSFT, JPM');
check('MSFT : le trimestre sans 10-Q est juin (exercice clos en juin)', rowAt('MSFT', 'revenues', '2026-06-30').reasonLabel, REASON_LABELS.fourth_quarter_not_computed);
check('MSFT : juin 2026 chez Yahoo, montré à côté', rowAt('MSFT', 'revenues', '2026-06-30').yahooDisplay, '90,01 Md $');
check('JPM : le tag de la banque est visible', rowAt('JPM', 'revenues', '2026-06-30').tag, 'RevenuesNetOfInterestExpense');
check('JPM T2 2026 : deux colonnes, rien de calculé entre elles',
  [rowAt('JPM', 'revenues', '2026-06-30').tenqDisplay, rowAt('JPM', 'revenues', '2026-06-30').yahooDisplay],
  ['57,35 Md $', '52,85 Md $']);

console.log('\n— BKTI : le triplet saisi en milliers');
const scale = rowsOf('BKTI', 'revenues').filter((r) => r.reasonLabel === REASON_LABELS.scale_refused);
check('BKTI : trois trimestres 2023 refusés', scale.map((r) => r.end), ['2023-09-30', '2023-06-30', '2023-03-31']);
check('BKTI : jamais de chiffre à leur place', scale.map((r) => r.tenqDisplay), [null, null, null]);
check('BKTI : valeur déposée montrée telle quelle, jamais divisée',
  scale.map((r) => r.filedValueLine),
  ['Valeur déposée : 20 069 000 USD', 'Valeur déposée : 18 996 000 USD', 'Valeur déposée : 18 721 USD']);
check('BKTI : le recoupement dit les deux montants servis',
  scale[0].checkLine,
  'triplet à une échelle de mille au 30/09/2023 : neuf mois 57,79 M $, trois trimestres 39,08 M $');
check('BKTI : 16 fins demandées et servies', rowsOf('BKTI', 'revenues').length, 16);

// F159 : `quarters_semaines_2026_12_20.json`, vraies routes du back après
// #1294 (`gen_quarters_semaines_2026_12_20.py`). Yahoo n'y sert plus « Total
// Revenue » ce jour-là : les colonnes se lisent sur le résultat net.
console.log('\n— F159 : trimestres de 16 semaines, et colonnes Yahoo datées d\'une fin de mois');
const SEM = JSON.parse(read('scripts', 'fixtures', 'quarters_semaines_2026_12_20.json'));
const W = {};
const YW = {};
for (const s of ['KR', 'PEP', 'AAPL', 'EOG']) {
  W[s] = extractQuarters10q(asFetched(SEM[s].quarters));
  YW[s] = yahooQuarterIndex(asFetched(SEM[s].yahoo));
}
const semRows = (s, c) => conceptRows(W[s], YW[s], c);
const semAt = (s, c, end) => semRows(s, c).find((r) => r.end === end);
const colonne = (r) => [r.tenqDisplay, r.yahooDisplay, r.yahooDateLabel];
check('KR T1 : 46,12 Md $, dit « 16 semaines »',
  [semAt('KR', 'revenues', '2026-05-23').tenqDisplay, semAt('KR', 'revenues', '2026-05-23').durationLabel],
  ['46,12 Md $', '16 semaines']);
check('KR : seuls les trimestres longs portent une durée',
  semRows('KR', 'net_income').filter((r) => r.durationLabel).map((r) => r.end),
  W.KR.concepts.net_income.quarters.filter((p) => p.long_quarter).map((p) => p.end));
check('KR T1 : la colonne Yahoo du 30/04 est en face, sa date est dite',
  colonne(semAt('KR', 'net_income', '2026-05-23')), ['903,00 M $', '903,00 M $', '30/04/2026']);
check('KR T3 : pas encore chez Yahoo, jamais la colonne du trimestre précédent',
  [semAt('KR', 'net_income', '2026-11-07').yahooDisplay, semAt('KR', 'net_income', '2026-11-07').yahooNote],
  [null, 'hors des trimestres servis par Yahoo']);
check('PEP : le 5 septembre est au 30 septembre chez Yahoo',
  semAt('PEP', 'net_income', '2026-09-05').yahooDateLabel, '30/09/2026');
check('PEP : mêmes montants des deux côtés',
  semAt('PEP', 'net_income', '2026-09-05').yahooDisplay, semAt('PEP', 'net_income', '2026-09-05').tenqDisplay);
check('AAPL : le 27 décembre est au 31 décembre, la colonne n\'est plus vide',
  semAt('AAPL', 'net_income', '2025-12-27').yahooDateLabel, '31/12/2025');
check('EOG : aucune date décalée, aucune durée',
  QUARTER_CONCEPTS.flatMap((c) => semRows('EOG', c.key)).filter((r) => r.yahooDateLabel || r.durationLabel).length, 0);
for (const s of ['KR', 'PEP', 'AAPL', 'EOG']) {
  for (const c of QUARTER_CONCEPTS) {
    const dates = semRows(s, c.key).filter((r) => r.yahooDisplay !== null).map((r) => r.yahooDateLabel ?? r.endLabel);
    check(`${s} ${c.key} : jamais deux trimestres sur la même colonne Yahoo`, new Set(dates).size, dates.length);
  }
}
check('KR : la phrase dit de ne pas comparer', longQuarterLine(W.KR),
  'Les trimestres marqués « 16 semaines » durent plus longtemps que les autres trimestres de cette société : leurs montants ne se comparent pas à ceux d\'un trimestre de 12 semaines.');
check('PEP, AAPL, EOG : pas de phrase', ['PEP', 'AAPL', 'EOG'].map((s) => longQuarterLine(W[s])), [null, null, null]);
check('back d\'avant #1294 : ni durée, ni phrase',
  [longQuarterLine(V.EOG), rowsOf('EOG', 'revenues').some((r) => r.durationLabel)], [null, false]);
// Synthétique : deux fins à moins de 70 jours se disputent une colonne.
const dispute = conceptRows(
  { concepts: { net_income: { unit: 'USD', quarters: [{ end: '2026-05-20', value: 2 }, { end: '2026-04-28', value: 1 }] } } },
  yahooQuarterIndex({ source: 'yfinance', data: { income: { 'Net Income': { '2026-04-30 00:00:00': 1 } } } }),
  'net_income'
);
check('deux fins proches : la colonne va à la plus proche, l\'autre reste vide',
  dispute.map((r) => r.yahooDisplay), [null, '1,00 $']);

console.log('\n— RIO, RIO.L : les deux refus');
check('RIO : servi, non lisible', [V.RIO.unavailable, V.RIO.available], [false, false]);
check('RIO : la phrase dit la taxonomie déposée',
  unavailableLine(V.RIO),
  "Cet émetteur ne dépose pas ses comptes en us-gaap et en dollars : aucun 10-Q n'est lisible ici (un émetteur étranger dépose des 20-F et des 6-K). Déposé : taxonomie ifrs-full, devise USD.");
check('RIO.L : refus de couverture, raison du serveur verbatim',
  [V['RIO.L'].unavailable, V['RIO.L'].refusal.detail],
  [true, FIX['RIO.L'].quarters.body.detail]);
check('lisible : aucune phrase de refus', unavailableLine(V.EOG), null);

console.log('\n— Codes inconnus : leur code, jamais le libellé du chemin heureux');
check('raison inconnue', conceptRows({ concepts: { revenues: { unit: 'USD', quarters: [{ end: '2026-09-30', value: null, reason: 'nouvelle_raison' }] } } }, null, 'revenues')[0].reasonLabel, 'Raison servie : nouvelle_raison.');
check('recoupement inconnu', checkLine({ status: 'autre', nine_months_end: '2026-09-30', nine_months_value: 1, quarters_sum: 1 }, 'USD'), 'recoupement : autre au 30/09/2026 : neuf mois 1,00 $, trois trimestres 1,00 $');
check('Yahoo absent : pas de colonne inventée', yahooQuarterIndex(null), { served: false, reason: 'not_served' });
check('date sans fuseau', isoDayLabel('2026-06-30 00:00:00'), '30/06/2026');

console.log('\n— Manifeste');
const fin = NAV.find((t) => t.key === 'actions').tickerSubs.find((s) => s.key === 'financiers');
const view = fin.views.find((v) => v.key === 'trimestres');
check('vue « Trimestres 10-Q » sous Financiers, montée par l\'écran Fondamentaux', [view?.label, view?.screen], ['Trimestres 10-Q', '/ticker/:symbol/fundamentals']);
check('route déclarée', fin.backRoutes.includes('GET /api/v1/ticker/{symbol}/fundamentals/quarters'), true);

console.log('\n— Ni somme, ni écart, ni verdict');
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');
const FILES = [
  'src/utils/quarters10q.js',
  'src/components/fundamentals/quarters10qLabels.js',
  'src/components/fundamentals/Quarters10qSection.jsx',
];
for (const f of FILES) {
  const code = strip(read(f));
  check(`${f} : aucune somme (reduce)`, /\.reduce\(/.test(code), false);
  check(`${f} : aucun écart calculé`, /value\s*-\s*|-\s*yahoo|ecart|écart/i.test(code), false);
  check(`${f} : aucune couleur de jugement`, /semantic-(positive|negative)|#[0-9a-fA-F]{3,6}\b/.test(code), false);
  check(`${f} : aucun mot de verdict`, /\b(bon|mauvais|alerte|anomalie|erreur de la source|fiable|suspect)\b/i.test(code), false);
}

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
