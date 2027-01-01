// Macro › Pays, réserves de pétrole et de gaz (F200) — vue pure, sur les corps
// de la VRAIE route (`gen_petrole_gaz_2027_01_01.py`, back R149-5d `#1600`).
// `npm run check:petroleum-gas`
import { readFileSync } from 'node:fs';
import { gasText, monthText, oilText, petroleumGasView } from '../src/utils/petroleumGas.js';
import { NAV, PENDING_ROUTES } from '../src/navigation/manifest.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/petrole_gaz_2027_01_01.json'));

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
const viewOf = (code) => petroleumGasView(FX[code].body);

// France : 61,719 millions de barils et 7,787 milliards de m³, estimations 2021.
const fra = viewOf('FRA');
check('France prête', fra.state, 'ready');
check('France pétrole', flat(fra.oil.text), '61,72 millions de barils');
check('France gaz', flat(fra.gas.text), '7,787 milliards de m³');
check('France année écrite à côté du chiffre', [fra.oil.year, fra.gas.year], [2021, 2021]);
check('France fermeture de la source', fra.closedSince, 'février 2026');
check('France texte de la fiche gardé tel quel', fra.oil.sourceText, '61.719 million barrels (2021 est.)');
check('France photo figée', [fra.frozen, fra.asOf], [true, 2021]);
check('règle servie telle quelle', fra.rule, FX.FRA.body.data.rule);

// Arabie saoudite et États-Unis : le « trillion » anglais ne devient jamais un « billion » français.
const sau = viewOf('SAU');
check('Arabie saoudite pétrole', flat(sau.oil.text), '258,6 milliards de barils');
check('Arabie saoudite gaz en milliards de m³', flat(sau.gas.text), '9 423 milliards de m³');
check('États-Unis gaz', flat(viewOf('USA').gas.text), '13 402 milliards de m³');
check('Norvège pétrole', flat(viewOf('NOR').oil.text), '8,122 milliards de barils');

// Champ absent de la fiche : « — » et la raison servie, jamais 0.
for (const code of ['CHE', 'BEL', 'SWE', 'SGP']) {
  const v = viewOf(code);
  check(`${code} pétrole absent`, [v.oil.text, v.oil.reason, v.oil.year], ['—', 'non publié dans la fiche', null]);
  check(`${code} gaz absent`, [v.gas.text, v.gas.reason], ['—', 'non publié dans la fiche']);
}

// Hors panel : le vrai 404 devient une limite de couverture, pas une panne.
check('WLD : vrai 404 du back', FX.WLD.http_status, 404);
const wld = petroleumGasView({ outOfPanel: true, detail: FX.WLD.body.detail });
check('WLD : état indisponible', wld.state, 'unavailable');
check('WLD : phrase du serveur reprise', wld.unavailableReasonLabel.includes('WLD : pays hors du panel de 40'), true);

// Formats et états.
check('0 baril reste une valeur', [oilText(0), gasText(0)], ['0 baril', '0 m³']);
check('null jamais 0', [oilText(null), gasText(undefined), oilText(NaN)], ['—', '—', '—']);
check('mois illisible gardé tel quel', [monthText('2026-02'), monthText('bientôt'), monthText(null)], ['février 2026', 'bientôt', null]);
check('chargement', petroleumGasView(undefined, { isLoading: true }).state, 'pending');
check('panne', petroleumGasView(undefined, { isError: true }).state, 'failed');
check('corps sans réserves : vide', petroleumGasView({ source: 'cia_factbook', data: { iso3: 'FRA' } }).state, 'empty');

// Aucun verdict, aucune somme entre pays, l'année à côté du chiffre.
const files = ['src/utils/petroleumGas.js', 'src/components/macro/PetroleumGasSection.jsx'];
const JUDGE = /\b(prévision|acheter|vendre|riche|pauvre|dépendan|risque|total mondial)/i;
for (const f of files) {
  const lines = read(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l));
  check(`${f} : aucun mot de jugement hors commentaire`, lines.filter((l) => JUDGE.test(l)), []);
}
const section = read('src/components/macro/PetroleumGasSection.jsx');
check('aucune teinte de gain ou de perte', /semantic-(positive|negative)|pnlTextHex|text-(green|red)-/.test(section), false);
check('année et fermeture écrites sous chaque chiffre', section.includes('Estimation {field.year'), true);

// Câblage : le sous-onglet Pays déclare la route, elle n'attend plus.
const macro = NAV.find((t) => t.key === 'macro');
const pays = macro?.subs?.find((s) => s.key === 'pays');
check('Pays déclare la route', pays?.backRoutes.includes('GET /api/v1/macro/states/petroleum-gas/{country}'), true);
check('route absente de PENDING_ROUTES', 'GET /api/v1/macro/states/petroleum-gas/{country}' in PENDING_ROUTES, false);
check('monté dans le sous-onglet Pays', read('src/pages/MacroPage.jsx').split('<PetroleumGasSection />').length - 1, 1);

if (failed) {
  console.log(`${failed} échec(s) sur ${total} vérifications`);
  process.exit(1);
}
console.log(`${total}/${total} vérifications passent`);
