/**
 * Vérification de la comparaison des blocs 13D/G au dépôt précédent (R16-2),
 * sur `block_changes` de `/ownership-filings` (back #298).
 *
 * Entrée : `scripts/fixtures/ownership_changes_2026_11_16.json`, produit par le
 * VRAI `build_payload` du back sur les lignes servies par la production le
 * 2026-11-16 — `gen_ownership_changes_2026_11_16.py`. Aucun payload écrit à la
 * main ; les cas absents sont des dérivés nommés dans `_provenance`.
 *
 *     node scripts/check-block-changes.mjs   code 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { extractOwnershipFilings } from '../src/utils/tickerData.js';
import { changeView, signed } from '../src/utils/blockChanges.js';
import {
  CHANGE_STATUS_TEXT,
  CHANGE_STATUS_UNKNOWN,
  CHANGE_WINDOW_FULL_NOTE,
  FORBIDDEN_CHANGE_WORDS,
} from '../src/components/smart-money/blockChangesLabels.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ownership_changes_2026_11_16.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const SRC = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');

let failures = 0;
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);
const ext = (body) => extractOwnershipFilings(body);
const row = (v, accession) => changeView(v.blockChanges, accession);

section('Les fixtures sont celles qu’on croit');
check('cinq cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')).length, 5);
check('la provenance nomme les dérivés',
  ['CVI_NEUF', 'TTAN_SANS_CIK', 'TTAN_AMBIGU', 'TTAN_AVANT_298'].every((s) => FX._provenance.includes(s)), true);
check('block_changes à côté de blocks, pas dedans', ['block_changes' in FX.TTAN.data, 'block_changes' in FX.TTAN.data.blocks[0]], [true, false]);

section('Le serveur d’avant #298 : comparaison non servie, jamais « aucun changement »');
const avant = ext(FX.TTAN_AVANT_298);
check('blockChanges null', avant.blockChanges, null);
check('la ligne dit « non servie »', row(avant, '0001398344-26-014366'), { state: 'not_served', text: 'Comparaison non servie' });

section('CVI — le pourcentage bouge sans qu’une action change');
const cvi = ext(FX.CVI_NEUF);
const c = row(cvi, '0001193125-26-451979');
check('0 action et −6,7 points, ensemble', [c.state, c.deltaShares, c.deltaPercentPoints], ['compared', 0, -6.7]);
check('contre le dépôt du 2026-11-03', c.previousFiledDate, '2026-11-03');
check('affichage : zéro nu, moins typographique', [signed(c.deltaShares, 0), signed(c.deltaPercentPoints, 1)], ['0', '−6,7']);
check('hausse réelle du 2025-04-15 : +1 018 304 actions, +1,1 point', (() => {
  const r = row(cvi, '0001104659-25-035216');
  return [r.deltaShares, r.deltaPercentPoints, signed(r.deltaPercentPoints, 1)];
})(), [1018304, 1.1, '+1,1']);
check('dépôt ancien sans chiffres : phrase, jamais un écart contre zéro',
  row(cvi, '0001104659-25-002604').text, CHANGE_STATUS_TEXT.row_unreadable);
check('blocs rangés sous 20 : fenêtre non coupée', cvi.blockChanges.windowFull, false);

section('TTAN — fenêtre coupée à 20');
const ttan = ext(FX.TTAN);
check('fenêtre coupée dite', ttan.blockChanges.windowFull, true);
const k = row(ttan, '0001398344-26-014366');
check('Kayne Anderson : −1 117 679 actions, −1,4 point', [k.state, k.deltaShares, k.deltaPercentPoints], ['compared', -1117679, -1.4]);
const np = row(ttan, '0000315066-26-002152');
check('aucun précédent + fenêtre coupée : la phrase nomme la coupe',
  np.text, `${CHANGE_STATUS_TEXT.no_previous_in_window} (${CHANGE_WINDOW_FULL_NOTE})`);
const ru = row(ttan, '0000102909-26-002221');
check('ligne sans chiffres : phrase propre', [ru.state, ru.text], ['named_absence', CHANGE_STATUS_TEXT.row_unreadable]);
check('sept comparées sur vingt', ttan.blocks.filter((b) => row(ttan, b.accessionNumber).state === 'compared').length, 7);
check('aucune ligne servie sans vue', ttan.blocks.every((b) => ['compared', 'named_absence'].includes(row(ttan, b.accessionNumber).state)), true);

section('Cas dérivés');
check('sans CIK : jamais rapproché par le nom', row(ext(FX.TTAN_SANS_CIK), '0001398344-26-014366').text, CHANGE_STATUS_TEXT.no_holder_cik);
check('précédent ambigu : phrase, pas de choix', row(ext(FX.TTAN_AMBIGU), '0001398344-26-014366').text, CHANGE_STATUS_TEXT.previous_ambiguous);

section('Valeurs inconnues et robustesse');
const inconnu = clone(FX.TTAN);
inconnu.data.block_changes.rows[1].status = 'statut_futur';
check('statut inconnu : phrase générique, rien de brut', row(ext(inconnu), '0000315066-26-002152').text, CHANGE_STATUS_UNKNOWN);
const incoherent = clone(FX.TTAN);
incoherent.data.block_changes.rows[0].delta_percent_points = null;
check('compared sans les deux écarts : jamais un écart seul', row(ext(incoherent), '0001398344-26-014366').state, 'named_absence');
const sansLigne = clone(FX.TTAN);
sansLigne.data.block_changes.rows = sansLigne.data.block_changes.rows.slice(1);
check('ligne absente de la comparaison : phrase générique', row(ext(sansLigne), '0001398344-26-014366').text, CHANGE_STATUS_UNKNOWN);
check('null et NaN : tiret', [signed(null, 0), signed(Number.NaN, 1)], ['—', '—']);
check('refus hors couverture inchangé', ext({ unavailable: true, detail: 'x' }), { unavailable: true, detail: 'x' });

section('Aucun mot de jugement, aucune couleur de gain');
const words = Object.values(CHANGE_STATUS_TEXT).concat([CHANGE_STATUS_UNKNOWN, CHANGE_WINDOW_FULL_NOTE]).join(' ').toLowerCase();
check('libellés sans mot interdit', FORBIDDEN_CHANGE_WORDS.filter((w) => words.includes(w)), []);
const table = SRC('src/components/smart-money/OwnershipBlocksTable.jsx');
check('le tableau n’emploie ni vert ni rouge sémantique', /semantic-(positive|negative)|text-(green|red)/.test(table), false);
check('les deux écarts sortent côte à côte dans le tableau', ['Δ actions', 'Δ points', 'changeView'].every((s) => table.includes(s)), true);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`}`);
process.exit(failures === 0 ? 0 : 1);
