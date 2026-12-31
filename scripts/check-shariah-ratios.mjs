// Fiche ticker › Synthèse, ratios des filtres charia MSCI et S&P (F191) — vue
// pure, sur les corps de la VRAIE route (`gen_shariah_ratios_2026_12_31.py`).
// `npm run check:shariah-ratios`
import { readFileSync } from 'node:fs';
import { shariahRatiosView, monthText, reasonText, thresholdText } from '../src/utils/shariahRatios.js';
import { NAV, PENDING_ROUTES } from '../src/navigation/manifest.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/shariah_ratios_2026_12_31.json'));

let total = 0;
let failed = 0;
function check(name, got, want) {
  total += 1;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failed += 1;
    console.log(`ECHEC ${name} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
  }
}
const flat = (s) => (typeof s === 'string' ? s.replace(/\s/g, ' ') : s);
const row = (rows, key) => rows.find((r) => r.key === key);

// EOG : ligne détenue, tout servi. Valeurs recoupées au MCP de production le 31/12.
const eog = shariahRatiosView(FX.EOG.body);
check('EOG contenu', eog.state, 'content');
check('EOG exercice', eog.fiscalPeriod, '31/12/2025');
check('EOG dette / actif, déjà en pour cent', flat(row(eog.msci.rows, 'total_debt').value), '16,23 %');
check('EOG dette / actif, seuils MSCI', flat(row(eog.msci.rows, 'total_debt').thresholds),
  'marge d’entrée 30 % · seuil 33,33 % · zone de sortie jusqu’à 35 %');
check('EOG dette / actif, page citée', row(eog.msci.rows, 'total_debt').page, 7);
check('EOG lecture MSCI servie telle quelle', row(eog.msci.rows, 'total_debt').reading, 'MSCI : sous la marge d’entrée, ou égal'.replace('’', "'"));
check('EOG créances + trésorerie : sans zone de sortie', flat(row(eog.msci.rows, 'receivables_and_cash').thresholds),
  'marge d’entrée 46 % · seuil 70 % · sans zone de sortie');
check('EOG dette / capitalisation 36 mois', flat(row(eog.sp.rows, 'leverage').value), '12,03 %');
check('EOG seuil S&P', flat(row(eog.sp.rows, 'leverage').thresholds), 'maximum 30 % · marge de 2 pt');
check('EOG lecture S&P', row(eog.sp.rows, 'leverage').reading, 'S&P : sous le maximum');
check('EOG fenêtre S&P', eog.sp.denominator.window, 'déc. 2023 à nov. 2026');
check('EOG 36 mois', eog.sp.denominator.months, 36);
check('EOG capitalisation moyenne', flat(eog.sp.denominator.value), '69,89 Md USD');
check('EOG part des intérêts', flat(eog.interest.value), '0,92 %');
check('EOG note sur la dette rendue telle quelle', eog.debtLineNote, FX.EOG.body.data.inputs.debt_line_note);
check('EOG lignes du bilan', eog.inputs.map((i) => flat(i.value)), ['8,41 Md USD', '3,40 Md USD', '2,68 Md USD', '51,80 Md USD']);
check('EOG quatre réserves non calculées', eog.notServed.length, 4);
check('EOG deux sources nommées', [eog.msci.source, eog.sp.source],
  ['MSCI Islamic Index Series Methodology, December 2025', 'S&P Shariah Indices Methodology, December 2026']);
check('EOG aucune raison sur une valeur servie', [...eog.msci.rows, ...eog.sp.rows].every((r) => r.reason === null), true);

// TMDX : ligne détenue, dette au-delà de la zone de sortie MSCI, sous le maximum S&P.
const tmdx = shariahRatiosView(FX.TMDX.body);
check('TMDX dette / actif', flat(row(tmdx.msci.rows, 'total_debt').value), '48,60 %');
check('TMDX lecture MSCI servie', row(tmdx.msci.rows, 'total_debt').reading, 'MSCI : au-delà de la zone de sortie');
check('TMDX dette / capitalisation', flat(row(tmdx.sp.rows, 'leverage').value), '14,84 %');
check('TMDX intérêts non servis : raison, jamais 0', [tmdx.interest.value, tmdx.interest.reason],
  ['—', 'produits d’intérêts non servis par la source']);

// NVO : ADR, comptes en DKK, capitalisation en USD — S&P vide avec SA raison.
const nvo = shariahRatiosView(FX.NVO.body);
check('NVO MSCI servi (même devise des deux côtés)', flat(row(nvo.msci.rows, 'total_debt').value), '24,12 %');
check('NVO S&P vide', row(nvo.sp.rows, 'leverage').value, '—');
check('NVO S&P : les deux devises servies nommées', row(nvo.sp.rows, 'leverage').reason,
  'comptes en DKK, capitalisation en USD : aucune conversion n’est faite');
check('NVO S&P : aucune lecture sur un vide', row(nvo.sp.rows, 'leverage').reading, null);
check('NVO pointes écartées comptées', nvo.sp.denominator.spikes.length, 5);

// CRWV : coté depuis avril 2025, pas de capitalisation 36 mois.
const crwv = shariahRatiosView(FX.CRWV.body);
check('CRWV capitalisation absente', crwv.sp.denominator.value, '—');
check('CRWV raison du dénominateur', crwv.sp.denominator.reason,
  'coté depuis moins de 36 mois : la capitalisation moyenne de 36 mois n’existe pas');
check('CRWV première clôture', crwv.sp.denominator.firstClose, 'avr. 2025');
check('CRWV mois comptés', crwv.sp.denominator.months, 20);
check('CRWV ratio S&P vide avec sa raison', row(crwv.sp.rows, 'leverage').reason,
  'coté depuis moins de 36 mois : la capitalisation moyenne de 36 mois n’existe pas');
check('CRWV MSCI servi quand même', flat(row(crwv.msci.rows, 'total_debt').value), '60,49 %');

// Pannes et formes.
check('ZZZZQ 404 servi', FX.ZZZZQ.http_status, 404);
check('symbole inconnu', shariahRatiosView(undefined, { isError: true, status: 404 }).state, 'not_found');
check('Yahoo muet 503 servi', FX.YAHOO_MUET.http_status, 503);
check('Yahoo muet = panne', shariahRatiosView(undefined, { isError: true, status: 503 }).state, 'failed');
check('chargement', shariahRatiosView(undefined, { isLoading: true }).state, 'loading');
check('corps sans les deux blocs : illisible', shariahRatiosView({ data: { msci: {} } }).state, 'malformed');

// Une ligne de bilan absente : construit sur le corps réel d'EOG (aucun titre du panel n'en manque).
const sansDette = structuredClone(FX.EOG.body);
sansDette.data.msci.ratios.total_debt = { ...sansDette.data.msci.ratios.total_debt, value_pct: null, reason: 'input_not_served', reading: null };
sansDette.data.msci.missing_inputs = ['Total Debt'];
const sd = shariahRatiosView(sansDette);
check('ligne absente : « — » et sa raison', [row(sd.msci.rows, 'total_debt').value, row(sd.msci.rows, 'total_debt').reason],
  ['—', 'ligne du bilan non servie par la source']);
check('ligne absente nommée', sd.msci.missing, ['Total Debt']);

// Codes inconnus : dits comme tels, jamais avalés.
check('raison inconnue', reasonText('raison_future'), 'raison servie, non traduite ici : raison_future');
const lectureInconnue = structuredClone(FX.EOG.body);
lectureInconnue.data.msci.ratios.cash_and_interest_bearing_securities.reading = 'lecture_future';
check('lecture inconnue : son code', row(shariahRatiosView(lectureInconnue).msci.rows, 'cash_and_interest_bearing_securities').reading, 'lecture_future');
check('mois', [monthText('2026-11'), monthText(null)], ['nov. 2026', '—']);
check('seuil', [thresholdText(30), thresholdText(33.33)], ['30 %', '33,33 %']);

// Aucun verdict : ni dans les libellés, ni dans la vue, ni dans le rendu.
const files = ['src/utils/shariahRatios.js', 'src/components/halal/shariahRatiosLabels.js', 'src/components/halal/ShariahRatiosCard.jsx'];
const VERDICT = /\b(conforme|halal|haram|licite|illicite|valid[ée]|recal[ée]|exclu|passe|[ée]choue)\b/i;
for (const f of files) {
  // Hors commentaires et chemins d'import (le dossier s'appelle `halal`).
  const lines = read(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l) && !/\bfrom '/.test(l));
  check(`${f} : aucun mot de verdict hors commentaire`, lines.filter((l) => VERDICT.test(l.replace(/non-conformit[ée]|non conforme/gi, ''))), []);
}
check('aucune teinte de gain ou de perte', /semantic-(positive|negative)|text-(green|red)-/.test(read('src/components/halal/ShariahRatiosCard.jsx')), false);
check('aucune multiplication du pour cent', /value_pct\s*\*|\*\s*100/.test(read('src/utils/shariahRatios.js')), false);

// Câblage : la Synthèse lit la route, elle n'attend plus.
const synth = NAV.find((t) => t.key === 'actions')?.tickerSubs?.find((s) => s.key === 'synthese');
check('Synthèse déclare la route', synth?.backRoutes.includes('GET /api/v1/ticker/{symbol}/shariah-ratios'), true);
check('route sortie de PENDING_ROUTES', 'GET /api/v1/ticker/{symbol}/shariah-ratios' in PENDING_ROUTES, false);
const overview = read('src/pages/ticker-tabs/OverviewTab.jsx');
const at = (s) => overview.indexOf(s);
check('montée une fois, sous la carte halal et avant la fiche synthèse',
  [overview.split('<ShariahRatiosCard').length - 1, at('<HalalStatusCard') < at('<ShariahRatiosCard'), at('<ShariahRatiosCard') < at('<TearSheetCard')],
  [1, true, true]);

if (failed) {
  console.log(`${failed} échec(s) sur ${total} vérifications`);
  process.exit(1);
}
console.log(`${total}/${total} vérifications passent`);
