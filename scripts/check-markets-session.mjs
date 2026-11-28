/**
 * F28 — pages Marchés : la séance de chaque cours et la variation absente.
 *
 * Fixture : `fixtures/markets_session_2026_11_28.json`, sortie des vraies
 * routes du back (`gen_markets_session_2026_11_28.py`).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { changeReason, missingChanges, sessionDay, sessionLabel } from '../src/utils/marketSession.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(readFileSync(join(HERE, 'fixtures', 'markets_session_2026_11_28.json'), 'utf-8'));

let n = 0;
let failed = 0;
const ok = (cond, label) => {
  n += 1;
  if (!cond) {
    failed += 1;
    console.log(`ECHEC ${label}`);
  }
};

// --- chaque entrée servie porte une date qui se lit
for (const key of ['indices', 'forex', 'commodities']) {
  const entries = Object.entries(F[key].body.data);
  ok(F[key].http_status === 200 && entries.length > 0, `${key} servi`);
  for (const [name, e] of entries) {
    ok(sessionLabel(e.price_date) === `Séance du ${e.price_date.slice(8, 10)}/${e.price_date.slice(5, 7)}`, `${key} ${name} daté`);
    ok(changeReason(e) === null, `${key} ${name} : variation servie, aucune raison`);
  }
}

// --- les variations retirées sont nommées, avec leur raison française
const PHRASES = {
  previous_close_unavailable: 'clôture précédente non servie par la source',
  official_quote_unavailable: 'cotation officielle non servie par la source',
};
let withheld = 0;
for (const key of ['indices', 'forex', 'commodities']) {
  for (const [name, e] of Object.entries(F[`${key}_sans_variation`].body.data)) {
    if (e.percent_change !== null) continue;
    withheld += 1;
    ok(e.change === null, `${key} ${name} : écart nul aussi`);
    ok(changeReason(e) === PHRASES[e.change_unavailable_reason], `${key} ${name} : raison traduite`);
  }
}
ok(withheld === Object.keys(F._withheld).length, 'chaque symbole amputé sort sans variation');

const idx = F.indices_sans_variation.body.data;
const groups = missingChanges(Object.entries(idx).map(([label, entry]) => ({ label, entry })));
ok(groups.length === 2, 'deux raisons, deux groupes');
ok(groups.some((g) => g.labels.includes('DAX')) && groups.some((g) => g.labels.includes('VIX')), 'DAX et VIX nommés');
ok(missingChanges(Object.entries(F.indices.body.data).map(([label, entry]) => ({ label, entry }))).length === 0, 'rien à dire quand tout est servi');

// --- la carte des liens porte les mêmes champs
const macro = F.macro_sans_variation.body.positions_with_index.flatMap((p) => [p.index_ref, ...p.commodities]).filter(Boolean);
ok(macro.every((e) => e.price_date), 'liens : chaque cours daté');
ok(macro.some((e) => changeReason(e) !== null), 'liens : une variation absente');

// --- absences : jamais un jour ni une raison inventés
ok(sessionLabel(undefined) === 'Séance non datée' && sessionDay(null) === 'non datée', 'date absente');
ok(changeReason({ percent_change: null }) === 'aucun motif servi', 'raison absente');
ok(changeReason({ percent_change: null, change_unavailable_reason: 'xyz' }) === 'xyz', 'code inconnu gardé');
ok(changeReason({ percent_change: 0 }) === null, 'un zéro est une valeur');

// --- le code : pas de flèche calculée sur une variation absente
const hero = readFileSync(join(HERE, '..', 'src', 'components', 'markets', 'forex', 'EurUsdHero.jsx'), 'utf-8');
ok(hero.includes('reason ? null : pair.percent_change >= 0'), 'EUR/USD : la flèche exige une variation');

console.log(failed ? `${failed}/${n} vérifications en échec` : `OK — ${n}/${n} vérifications passent`);
process.exit(failed ? 1 : 0);
