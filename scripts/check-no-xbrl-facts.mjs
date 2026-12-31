/**
 * Vérification de F189 : un titre dont la SEC ne publie aucun fait XBRL
 * (back #1567, D309) n'est plus lu comme « introuvable ».
 *
 * Entrées : `fixtures/no_xbrl_facts_2026_12_31.json`, corps 404 relevés sur la
 * production le 2026-12-31 (`OZK` : aucun rapport annuel ; `SJT` : 10-K sans
 * XBRL ; `ZZZZQ` : symbole inconnu, 404 nu). Les relever à nouveau par les
 * outils MCP `ticker_fundamentals_long` et `ticker_quality`.
 *
 *     node scripts/check-no-xbrl-facts.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  NO_XBRL_FACTS_CODE,
  coverageRefusalFromError,
  refusalView,
} from '../src/utils/nonUsCoverage.js';
import { extractFundamentalsLong } from '../src/utils/tickerData.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURES = JSON.parse(
  readFileSync(join(HERE, 'fixtures', 'no_xbrl_facts_2026_12_31.json'), 'utf-8')
);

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

for (const key of ['OZK_fundamentals_long', 'OZK_quality', 'SJT_fundamentals_long']) {
  const entry = FIXTURES[key];
  const symbol = key.split('_')[0];
  const served = coverageRefusalFromError(entry.http_status, entry.body, symbol);
  check(`${key} : le refus devient une valeur, pas une erreur`, served?.unavailable, true);
  check(`${key} : le code servi est gardé`, served?.code, NO_XBRL_FACTS_CODE);
  check(`${key} : le detail est celui du serveur, au caractère près`, served?.detail, entry.body.detail);
  check(`${key} : le symbole est celui du serveur`, served?.symbol, symbol);
  const view = refusalView(served);
  check(`${key} : la vue porte le code`, view.code, NO_XBRL_FACTS_CODE);
  check(`${key} : la raison affichée est le detail`, view.reason, entry.body.detail);
  check(
    `${key} : le cadre ne dit ni « hors couverture » ni « introuvable »`,
    /hors (de la )?couverture|introuvable/i.test(view.frame),
    false
  );
  const long = extractFundamentalsLong(served);
  check(`${key} : Financiers rend un refus nommé`, long?.refusal?.code, NO_XBRL_FACTS_CODE);
}

// Le symbole inconnu reste une erreur : F189 ne doit pas l'avaler.
const unknown = FIXTURES.ZZZZQ_fundamentals_long;
check(
  'ZZZZQ : le 404 nu remonte comme erreur',
  coverageRefusalFromError(unknown.http_status, unknown.body, 'ZZZZQ'),
  null
);
check('un 503 remonte comme erreur', coverageRefusalFromError(503, { error: NO_XBRL_FACTS_CODE }, 'X'), null);

// `out_of_coverage` garde sa phrase et sa traduction d'avant.
const legacy = coverageRefusalFromError(404, { error: 'out_of_coverage', detail: 'x' }, 'ASML.AS');
check('out_of_coverage : toujours traduit', legacy?.unavailable, true);
check('out_of_coverage : cadre inchangé', /la ressource n’existe pas/.test(refusalView(legacy).frame), true);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
