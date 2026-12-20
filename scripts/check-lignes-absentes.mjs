/**
 * Vérification de F160 — une ligne que Yahoo ne sert plus le dit.
 *
 * ## ENTRÉE — SORTIE DES VRAIES ROUTES
 *
 *   lignes_absentes_2026_12_20.json — produit par
 *   `scripts/fixtures/gen_lignes_absentes_2026_12_20.py`, lancé depuis le back
 *   (`main` après #1299, D236-3) : application montée dans le processus, vrais
 *   `YFinanceService` et `EDGARService`. EOG et AIXA.DE (détenues),
 *   `/fundamentals` en annuel et en trimestriel ; EOG `/fundamentals/quarters`.
 *   Les six lignes surveillées y sont nommées dans `absent_lines.income`.
 *
 * Trois anciennes fixtures, d'un back d'avant D236-3 (clé `absent_lines`
 * absente), servent de témoin : rien n'y change.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeFundamentals } from '../src/utils/tickerData.js';
import { conceptRows, extractQuarters10q, yahooQuarterIndex } from '../src/utils/quarters10q.js';
import { absentLineNote, ABSENT_CELL_NOTE } from '../src/components/fundamentals/absentLinesLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (...parts) => readFileSync(join(HERE, '..', ...parts), 'utf-8');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  const norm = (v) => JSON.stringify(v)?.replace(/[  ]/g, ' ');
  const ok = norm(actual) === norm(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const FIX = JSON.parse(read('scripts', 'fixtures', 'lignes_absentes_2026_12_20.json'));
const body = (entry) => {
  if (entry.http_status !== 200) throw new Error(`statut ${entry.http_status} inattendu`);
  return entry.body;
};
const row = (norm, label) => norm.income.find((r) => r.label === label);

console.log('\n— La fixture : ce que le back nomme');
for (const s of ['EOG', 'AIXA.DE']) {
  for (const p of ['annual', 'quarter']) {
    check(`${s} ${p} : servi par Yahoo, six lignes nommées`,
      [FIX[s][p].body.source, FIX[s][p].body.absent_lines?.income],
      ['yfinance', ['Total Revenue', 'EBITDA', 'Basic EPS', 'Diluted EPS', 'Basic Average Shares', 'Diluted Average Shares']]);
  }
}

console.log('\n— Les trois états : la ligne reste, vide, avec sa phrase');
const LIGNES = [
  ["Chiffre d'affaires", 'Total Revenue'],
  ['EBITDA', 'EBITDA'],
  ['EPS basic', 'Basic EPS'],
  ['EPS dilué', 'Diluted EPS'],
];
for (const s of ['EOG', 'AIXA.DE']) {
  for (const p of ['annual', 'quarter']) {
    const n = normalizeFundamentals(body(FIX[s][p]));
    for (const [label, line] of LIGNES) {
      const r = row(n, label);
      check(`${s} ${p} : « ${label} » affichée, aucune valeur, phrase de Yahoo`,
        [Boolean(r), r && Object.keys(r.values).length, r?.absentNote], [true, 0, absentLineNote(line)]);
    }
    check(`${s} ${p} : les années restent celles des autres lignes`, n.years.length > 0, true);
    check(`${s} ${p} : le résultat net reste servi`, Object.keys(row(n, 'Résultat net').values).length > 0, true);
    check(`${s} ${p} : aucune ligne servie ne porte la phrase`,
      n.income.filter((r) => Object.keys(r.values).length > 0 && r.absentNote).length, 0);
  }
}
const eog = normalizeFundamentals(body(FIX.EOG.annual));
check('EOG : jamais le revenu d\'exploitation sous le nom du chiffre d\'affaires (22,58 Md$ servis en 2025)',
  Object.values(row(eog, "Chiffre d'affaires").values), []);
check('EOG : jamais l\'EBITDA normalisé sous le nom de l\'EBITDA (11,92 Md$ servis en 2025)',
  Object.values(row(eog, 'EBITDA').values), []);
check('phrase du chiffre d\'affaires : dit pourquoi le revenu d\'exploitation ne la remplace pas',
  absentLineNote('Total Revenue').includes("revenu d'exploitation"), true);
check('phrase de l\'EBITDA : nomme l\'EBITDA normalisé', absentLineNote('EBITDA').includes('EBITDA normalisé'), true);
check('phrase du BPA : la phrase commune seule',
  absentLineNote('Diluted EPS'),
  "Yahoo ne sert pas cette ligne pour ce titre : elle est vide sur toutes les périodes de sa réponse. Rien n'est mis à sa place.");

console.log('\n— absent_lines null, ou back d\'avant D236-3 : rien d\'ajouté');
const sansBloc = structuredClone(body(FIX.EOG.annual));
sansBloc.absent_lines = null;
sansBloc.absent_lines_unavailable_reason = 'source_is_not_yahoo';
const n0 = normalizeFundamentals(sansBloc);
check('absent_lines null : aucune ligne vide affichée',
  n0.income.filter((r) => Object.keys(r.values).length === 0).length, 0);
check('absent_lines null : aucune phrase', n0.income.some((r) => r.absentNote), false);
const ancien = JSON.parse(read('scripts', 'fixtures', 'quarters_semaines_2026_12_20.json'));
check('back d\'avant #1299 : clé absente, aucune phrase',
  normalizeFundamentals(ancien.EOG.yahoo.body).income.some((r) => r.absentNote), false);
// Une ligne nommée MAIS servie (désaccord de deux réponses) : la valeur gagne.
const servie = structuredClone(body(FIX.EOG.annual));
servie.data.income['Total Revenue'] = { '2025-12-31 00:00:00': 1 };
check('ligne nommée mais servie : la valeur, sans phrase',
  [row(normalizeFundamentals(servie), "Chiffre d'affaires").values, row(normalizeFundamentals(servie), "Chiffre d'affaires").absentNote],
  [{ 2025: 1 }, undefined]);

console.log('\n— Trimestres 10-Q : la colonne Yahoo du chiffre d\'affaires');
const q = extractQuarters10q(body(FIX.EOG.quarters));
const y = yahooQuarterIndex(body(FIX.EOG.quarter));
const rev = conceptRows(q, y, 'revenues');
check('EOG : 12 trimestres 10-Q servis', rev.length, 12);
check('EOG : la colonne Yahoo vide dit que Yahoo ne sert pas la ligne, jamais une valeur',
  [...new Set(rev.map((r) => [r.yahooDisplay, r.yahooNote].join('|')))], [`|${ABSENT_CELL_NOTE}`]);
check('EOG : la phrase du poste', y.byConcept.revenues.absentNote, absentLineNote('Total Revenue'));
check('EOG : le résultat net garde sa colonne Yahoo',
  conceptRows(q, y, 'net_income').some((r) => r.yahooDisplay !== null), true);
check('EOG : aucune phrase sur un poste servi',
  ['net_income', 'operating_income', 'pretax_income', 'operating_cash_flow'].map((k) => y.byConcept[k].absentNote), [null, null, null, null]);
const yAncien = yahooQuarterIndex(ancien.EOG.yahoo.body);
check('back d\'avant #1299 : la phrase d\'avant, aucune phrase de poste',
  [conceptRows(extractQuarters10q(ancien.EOG.quarters.body), yAncien, 'revenues')[0].yahooNote, yAncien.byConcept.revenues.absentNote],
  ['ligne non servie par Yahoo', null]);

console.log('\n— Graphique CA et marges : jamais une barre à zéro');
const chart = read('src', 'components', 'fundamentals', 'RevenueMarginsChart.jsx');
check('RevenueMarginsChart : aucun `|| 0` sur le chiffre d\'affaires', /revenue\s*\|\|\s*0/.test(chart), false);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications`);
process.exit(failures === 0 ? 0 : 1);
