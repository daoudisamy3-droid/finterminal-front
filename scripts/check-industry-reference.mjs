/**
 * Bloc « Repères du secteur et du pays » de Valorisation › Intrinsèque (F139),
 * sur `/ticker/{s}/industry-reference` (back #1196).
 *
 * Entrée : `scripts/fixtures/industry_reference_2026_12_17.json`, sortie de la
 * VRAIE route (`gen_industry_reference_2026_12_17.py`). Les cas absents (pays
 * non publié, raison inconnue, corps illisible) sont DÉRIVÉS d'un corps réel
 * par une seule modification nommée.
 *
 *     node scripts/check-industry-reference.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { industryReferenceView, reasonOf } from '../src/utils/industryReference.js';
import { INDUSTRY_REASONS } from '../src/components/valuation/industryReferenceLabels.js';
import { FORBIDDEN_VALUATION_WORDS } from '../src/components/valuation/labels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'industry_reference_2026_12_17.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (k) => industryReferenceView(FX[k]);

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}

const CASES = ['EOG', 'NVO', 'RIO', 'JPM', 'SCHW', 'ASML', 'AIXA.DE', 'SATS', 'ZZZZ'];
check('neuf cas, tous en 200', CASES.map((k) => FX[k]?._http_status), CASES.map(() => 200));

// EOG recoupé au MCP en PRODUCTION le 2026-12-17.
const e = view('EOG');
check('EOG : contenu', e.state, 'content');
check('EOG : secteur et effectif', [e.industry.name, e.industry.firms, e.industry.region], ['Oil/Gas (Production and Exploration)', 142, 'us']);
check('EOG = production : coût du capital, fonds propres, marge nette', [e.industry.costOfCapital, e.industry.costOfEquity, e.industry.margins.net.value], [0.062476, 0.071675, 0.146304]);
check('EOG = production : prime du pays et notation', [e.country.name, e.country.totalPremium, e.country.rating], ['United States', 0.0442, 'Aa1']);
check('EOG : les deux classeurs du secteur, avec auteur, millésime et lien', e.industry.sources.map((s) => [s.file, s.asOf, !!s.url, s.author]), [
  ['wacc.xls', '2026-01-05', true, 'Aswath Damodaran (NYU Stern)'],
  ['margin.xls', '2026-01-05', true, 'Aswath Damodaran (NYU Stern)'],
]);
check('EOG : source du pays', [e.country.source.file, e.country.source.asOf], ['ctrypremJuly26.xlsx', '2026-07-01']);

check('NVO : tableau Europe, rapproché par le nom', [view('NVO').industry.region, view('NVO').matchedByName, view('NVO').country.name], ['europe', true, 'Denmark']);
const j = view('JPM').industry.margins;
check('banque : marges brute et opérationnelle sans objet, dites', [j.gross.value, j.gross.reason.text, j.operating.value, j.net.value !== null], [null, INDUSTRY_REASONS.not_meaningful_for_this_industry, null, true]);
check('courtier : marge brute servie, opérationnelle sans objet', [view('SCHW').industry.margins.gross.value !== null, view('SCHW').industry.margins.operating.value], [true, null]);
check('symbole passé à une autre société : refus nommé', [view('SATS').state, view('SATS').reason.code], ['refused', 'symbol_holder_changed_since_author_list']);
check('titre hors liste : refus nommé', [view('ZZZZ').state, view('ZZZZ').reason.text], ['refused', INDUSTRY_REASONS.symbol_not_in_author_list]);

// Dérivés d'un corps réel.
const noCountry = clone(FX.EOG);
Object.assign(noCountry.data.country, { total_equity_risk_premium: null, unavailable_reason: 'country_not_published' });
const nc = industryReferenceView(noCountry).country;
check('pays non publié : null et raison', [nc.totalPremium, nc.reason.text], [null, INDUSTRY_REASONS.country_not_published]);
check('raison inconnue : le code, pas une phrase inventée', reasonOf('autre'), { code: 'autre', text: null });
check('corps illisible', [industryReferenceView({}).state, industryReferenceView({ data: {} }).state], ['malformed', 'malformed']);

// Libellés et câblage.
const labels = read('src/components/valuation/industryReferenceLabels.js').toLowerCase();
check('aucun mot de verdict', FORBIDDEN_VALUATION_WORDS.filter((w) => labels.includes(w.toLowerCase())), []);
const tab = read('src/pages/ticker-tabs/ValuationTab.jsx');
check('la section est montée au défilement, après les modèles de fonds propres', tab.indexOf('valuation-industry-reference') > tab.indexOf('valuation-equity-models'), true);
check('le manifeste déclare la route', read('src/navigation/manifest.js').includes('${T}/industry-reference'), true);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures ? 1 : 0);
