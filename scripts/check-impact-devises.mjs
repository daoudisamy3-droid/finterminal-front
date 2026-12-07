/**
 * Marchés › Devises, « Impact sur votre portefeuille » : une ligne en dollars
 * non valorisée n'est jamais comptée pour 0 (F104) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/ligne_non_valorisee_2026_12_07.json` (celle de F103),
 * produite par la VRAIE route `/portfolio/summary` du back (D137) sur des
 * opérations d'EXEMPLE (`gen_ligne_non_valorisee_2026_12_07.py`).
 *
 *     node scripts/check-impact-devises.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { forexImpactView, missingText } from '../src/utils/forexImpact.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ligne_non_valorisee_2026_12_07.json'), 'utf-8'));
const SRC = readFileSync(join(HERE, '..', 'src', 'components', 'markets', 'forex', 'PortfolioForexImpact.jsx'), 'utf-8');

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

const body = (k) => FX[k].summary.body;
const nvda = (k) => body(k).open_positions.find((p) => p.ticker === 'NVDA');
const view = (k) => forexImpactView(body(k));
const values = (v) => [v.usd.value, v.fxEffect.value, v.simulation.value];
const missing = (v) => [v.usd.missing, v.fxEffect.missing, v.simulation.missing];

console.log('La fixture sort de la vraie route');
check('six réponses à 200', Object.keys(FX).filter((k) => FX[k]?.summary).map((k) => FX[k].summary._http_status), Array(6).fill(200));
check('NVDA seule ligne en dollars', view('valued').tickers, ['NVDA']);

console.log('\nToutes valorisées : rien ne change');
const valued = view('valued');
check('les trois chiffres de la ligne', values(valued).slice(0, 2), [nvda('valued').current_value_native, nvda('valued').fx_effect_eur]);
check('la simulation part de la valeur en euros', valued.simulation.value, nvda('valued').current_value_eur * (1 / 1.05 - 1));
check('aucune ligne écartée', missing(valued), [[], [], []]);
check('aucune phrase', valued.notes, []);

console.log('\nUne ligne non valorisée : « — », jamais 0');
for (const k of ['split_plan', 'price', 'held_split_plan', 'before_v17']) {
  const v = view(k);
  check(`${k} : aucun chiffre`, values(v), [null, null, null]);
  check(`${k} : NVDA écartée des trois`, missing(v), [['NVDA'], ['NVDA'], ['NVDA']]);
  check(`${k} : NVDA reste nommée`, v.tickers, ['NVDA']);
}
const fx = view('fx');
check('fx : la valeur en dollars est servie, elle compte', values(fx), [nvda('fx').current_value_native, null, null]);
check('fx : écartée de l’effet devise et de la simulation seulement', missing(fx), [[], ['NVDA'], ['NVDA']]);

console.log('\nLes phrases de F103');
check('cours non reçu', view('price').notes, ['NVDA n’est pas valorisée : son cours n’a pas été reçu.']);
check('taux de change non reçu', view('fx').notes, ['NVDA n’est pas valorisée : le taux de change qui la convertit en euros n’a pas été reçu.']);
check('divisions non lues', view('split_plan').notes.length, 1);
check('serveur d’avant v17 : nommée, aucune cause prêtée', view('before_v17').notes, ['NVDA n’est pas comptée : sa valeur n’est pas servie.']);
check('« Hors » nomme les lignes', missingText(['NVDA', 'TTAN']), 'Hors NVDA, TTAN');
check('« Hors » vide : rien', missingText([]), null);

console.log('\nUn total partiel reste un total partiel');
const mixed = forexImpactView({ open_positions: [nvda('valued'), { ...nvda('price'), ticker: 'EXB' }] });
check('dérivé : la ligne valorisée compte seule', values(mixed).slice(0, 2), [nvda('valued').current_value_native, nvda('valued').fx_effect_eur]);
check('dérivé : l’autre est nommée', missing(mixed), [['EXB'], ['EXB'], ['EXB']]);
check('un zéro mesuré est une valeur', forexImpactView({ open_positions: [{ ticker: 'Z', currency: 'USD', current_value_native: 0, current_value_eur: 0, fx_effect_eur: 0 }] }).usd, { value: 0, missing: [] });
check('aucune ligne en dollars : pas de bloc', forexImpactView({ open_positions: [{ ...nvda('valued'), currency: 'EUR' }] }), null);
check('réponse absente : pas de bloc', forexImpactView(undefined), null);

console.log('\nLe composant ne remet pas de zéro');
check('aucun « || 0 » ni « ?? 0 »', /\|\|\s*0\b|\?\?\s*0\b/.test(SRC), false);
check('il lit la vue', SRC.includes('forexImpactView'), true);
check('chargement et panne dits', [SRC.includes('LoadingSkeleton'), SRC.includes('DataUnavailable')], [true, true]);

console.log(`\n${failures === 0 ? 'OK' : 'ÉCHEC'} — ${checks - failures}/${checks} vérifications passent`);
process.exit(failures === 0 ? 0 : 1);
