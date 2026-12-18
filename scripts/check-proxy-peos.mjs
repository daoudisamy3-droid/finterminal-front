/**
 * Années à deux dirigeants dans « Rémunération vs performance » (F132, suite de
 * D171) : le back rend les deux totaux à `null` et porte `peos`. L'écran doit
 * nommer chaque dirigeant avec ses deux montants, sans rien additionner.
 *
 * Entrée : `scripts/fixtures/governance_dirigeants_2026_12_14.json`, sorti de la
 * VRAIE route du back (`gen_governance_dirigeants_2026_12_14.py`). Les cas
 * absents du panel (contradiction, code inconnu, personne non balisée) sont
 * DÉRIVÉS d'un corps réel par une seule modification nommée.
 *
 *     node scripts/check-proxy-peos.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { personName, peoYearsView } from '../src/utils/proxyPeos.js';
import { extractGovernance } from '../src/utils/tickerData.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'governance_dirigeants_2026_12_14.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const view = (body) => peoYearsView(extractGovernance(body).payVsPerformance);

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}

check('la provenance nomme la vraie route et #1106',
  ['vraie route', '#1106'].every((s) => FX._provenance.includes(s)), true);

const podd = view(FX.PODD);
check('PODD : les deux années à deux dirigeants, dans l’ordre servi', podd.map((y) => y.year), ['2022', '2025']);
check('PODD : motif servi', podd.map((y) => y.reason), ['several_peos', 'several_peos']);
check('PODD 2025 : chaque dirigeant et ses deux montants, le versé négatif gardé', podd[1].people, [
  { key: 'podd:AshleyMcEvoyMember', name: 'Ashley McEvoy', granted: 18858968, paid: 25206415 },
  { key: 'podd:JamesHollingsheadMember', name: 'James Hollingshead', granted: 13224270, paid: -32119390 },
]);
check('PODD 2022 : noms', podd[0].people.map((p) => p.name), ['James Hollingshead', 'Shacey Petrovic']);
check('TMDX : un seul dirigeant partout, aucune vue', view(FX.TMDX), []);

const pvp = (body) => extractGovernance(body).payVsPerformance;
check('PODD : le titre ne porte plus le nom d’un seul', pvp(FX.PODD).peoName, null);
check('TMDX : le nom servi reste', pvp(FX.TMDX).peoName, 'Waleed H. Hassanein, M.D.');

check('nom : préfixe et « Member » retirés', personName('podd:ShaceyPetrovicMember'), 'Shacey Petrovic');
check('nom : « Mc » reste collé', personName('x:AshleyMcEvoyMember'), 'Ashley McEvoy');
check('nom non balisé : null', personName(null), null);
check('nom : balise vide après nettoyage → la balise telle quelle', personName('x:Member'), 'x:Member');

// F146 : GPOR balise le nom avec les mots de sa colonne. Corps de la vraie route
// (`gen_governance_nom_patron_2026_12_18.py`, main du back après #1232).
const NP = JSON.parse(readFileSync(join(HERE, 'fixtures', 'governance_nom_patron_2026_12_18.json'), 'utf-8'));
check('la provenance du gel F146 nomme la vraie route et #1232',
  ['vraie route', '#1232'].every((s) => NP._provenance.includes(s)), true);
const gpor = view(NP.GPOR);
check('GPOR : les deux années à deux patrons', gpor.map((y) => y.year), ['2021', '2023']);
check('GPOR 2021 : « Cutt » et « Wood », sans les mots de la colonne', gpor[0].people.map((p) => p.name), ['Cutt', 'Wood']);
check('GPOR 2023 : « Reinhart » sans le rôle PEO32', gpor[1].people.map((p) => p.name), ['Cutt', 'Reinhart']);
check('GPOR : la balise servie reste la clé', gpor[1].people.map((p) => p.key),
  ['gpor:SummaryCompensationTableTotalForPEO1CuttMember', 'gpor:SummaryCompensationTableTotalForPEO32ReinhartMember']);
check('GPOR : aucun nom ne garde un mot de colonne ni un chiffre',
  gpor.flatMap((y) => y.people).some((p) => /Summary|Compensation|Table|Total|PEO|\d/.test(p.name)), false);
check('EOG 2021 : deux patrons, noms inchangés (civilité gardée)', view(NP.EOG)[0].people.map((p) => p.name), ['Mr.Thomas', 'Mr.Yacob']);
check('civilité gardée', personName('eog:Mr.YacobMember'), 'Mr.Yacob');
check('un membre qui n’est qu’un rôle garde son texte', personName('enov:Peo2Member'), 'Peo2');
check('un membre dont tout part en mots de colonne garde sa balise', personName('x:PEO1Member'), 'PEO1');
check('une initiale n’est pas mangée', personName('x:JohnDEvansMember'), 'John DEvans');

const ambigu = clone(FX.TMDX);
Object.assign(ambigu.data.pay_vs_performance.years[0], {
  peo_total_comp: null, peo_actually_paid_comp: null, peo_unavailable_reason: 'ambiguous_peo', peos: null,
});
check('contradiction : l’année est listée, aucun dirigeant', view(ambigu), [{ year: '2021', reason: 'ambiguous_peo', people: [], combined: null }]);

const sansMontant = clone(FX.PODD);
sansMontant.data.pay_vs_performance.years[4].peos[0].peo_actually_paid_comp = null;
check('montant absent : null, jamais 0', view(sansMontant)[1].people[0].paid, null);

const ancien = clone(FX.PODD);
for (const y of ancien.data.pay_vs_performance.years) {
  delete y.peos;
  delete y.peo_unavailable_reason;
}
check('corps d’avant #1106 : aucune vue', view(ancien), []);
check('données nulles : aucune vue', peoYearsView(null), []);

const code = ['src/utils/proxyPeos.js', 'src/components/governance/PeoYearsBlock.jsx']
  .map(read).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
check('rien n’est additionné ni recompté', /reduce\(|\+=/.test(code), false);
check('aucun repli d’un montant sur 0', /(\?\?|\|\|)\s*0\b/.test(code), false);
check('bloc rendu sous le graphique', /<PeoYearsBlock years=\{peoYearsView\(payVsPerformance\)\} \/>/.test(read('src/components/governance/PayVsPerformanceChart.jsx')), true);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
