/**
 * Vérification de la recherche de dépôts bornée par formulaire, rubrique et
 * dates (R19-2), sur `/ticker/{s}/filings/search` après le back `#512`.
 *
 * Entrée : `scripts/fixtures/filings_search_filtree_2026_11_23.json`, sorti de la
 * VRAIE route du back (application montée dans le processus, vrai
 * `EDGARService`, plein texte `efts.sec.gov` réel) — `gen_filings_search_filtree_2026_11_23.py`.
 * Seule la liste `hits.hits` des cas lourds est coupée (clé `_hits_trimmed_to`) ;
 * `total` et `filter` restent ceux de la route. Aucun payload écrit à la main :
 * les cas absents sont DÉRIVÉS d'un corps réel par une modification nommée.
 *
 *     node scripts/check-filings-filtree.mjs   code de sortie 0 si tout passe, 1 sinon
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { searchView, searchTotalLabel } from '../src/utils/filings.js';
import {
  INCOMPLETE_REASONS,
  boundedTotalLabel,
  buildSearch,
  emptyText,
  filterView,
  readLine,
  searchKey,
  serverPageLine,
  splitItems,
} from '../src/utils/filingsFiltre.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(HERE, '..', rel), 'utf-8');
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'filings_search_filtree_2026_11_23.json'), 'utf-8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
// `fetchTickerData` traduit le 404 `out_of_coverage` en valeur : même règle ici.
const fetched = (e) =>
  e._http_status === 404 && e.error === 'out_of_coverage'
    ? { unavailable: true, detail: e.detail ?? null, symbol: e.symbol }
    : e;
const view = (name) => searchView(fetched(FX[name]));

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`}`);
}
const section = (t) => console.log(`\n=== ${t}`);

// =============================================================================
section('Les fixtures sont celles qu’on croit');

check('onze cas et la provenance', Object.keys(FX).filter((k) => !k.startsWith('_')), [
  'EOG_8K_item_502', 'MSTR_8K_item_502', 'MSTR_8K_items_502_202', 'MSTR_8K_sans_item',
  'CRWD_10K_10Q', 'CRWD_8K_item_999', 'JPM_424B2_item_502', 'EOG_phrase_seule',
  'EOG_item_sans_fenetre', 'EOG_sans_borne_ni_phrase', 'AIXA.DE_8K',
]);
check('la provenance dit « vraie route »', /vraie route/.test(FX._provenance), true);
check('les comptes de R19-0 §5 : EOG 5 sur 41, MSTR 7 sur 191',
  [FX.EOG_8K_item_502.data.hits.total.value, FX.EOG_8K_item_502.data.filter.scanned,
    FX.MSTR_8K_item_502.data.hits.total.value, FX.MSTR_8K_item_502.data.filter.scanned],
  [5, 41, 7, 191]);
check('le back refuse sans fenêtre (422) et sans borne (422), avec son étiquette',
  [FX.EOG_item_sans_fenetre.detail.error, FX.EOG_sans_borne_ni_phrase.detail.error],
  ['items_need_date_range', 'missing_query']);

// =============================================================================
section('La rubrique : le tri est fait par le back, l’écran dit ce qui a été lu');

const eog = view('EOG_8K_item_502');
check('EOG 5.02 : cinq dépôts, tous portent 5.02',
  [eog.state, eog.rows.length, eog.rows.every((r) => r.items.includes('5.02'))], ['ready', 5, true]);
check('EOG 5.02 : le tri est celui du back, 41 dépôts lus en une page',
  [eog.filter.byUs, eog.filter.scanned, eog.filter.pagesRead, eog.filter.complete], [true, 41, 1, true]);
check('EOG 5.02 : la période est lue en entier, dit avec les nombres servis',
  readLine(eog.filter), 'Période lue en entier — 41 dépôts lus sur 41, 1 page de la SEC.');
check('EOG 5.02 : décompte', boundedTotalLabel(eog), '5 dépôts sur la période');
const m = view('MSTR_8K_item_502');
check('MSTR 5.02 : deux pages lues, 7 sur 191', [m.rows.length, m.filter.pagesRead, m.filter.scanned], [7, 2, 191]);
check('MSTR 5.02 : phrase de lecture', readLine(m.filter), 'Période lue en entier — 191 dépôts lus sur 191, 2 pages de la SEC.');
const m2 = view('MSTR_8K_items_502_202');
check('MSTR 5.02 ou 2.02 : « au moins un des deux »',
  [m2.total, m2.rows.length, FX.MSTR_8K_items_502_202._hits_returned_by_route,
    m2.rows.every((r) => r.items.includes('5.02') || r.items.includes('2.02')), m2.filter.items],
  [21, 8, 21, true, ['2.02', '5.02']]);
check('les rubriques du dépôt s’affichent telles que servies',
  m2.rows[0].items, ['2.02', '5.02', '7.01', '9.01']);

section('Zéro résultat : une absence, ou une lecture courte');

const vide = view('CRWD_8K_item_999');
check('CRWD 9.99 : lecture complète, aucun dépôt', [vide.state, vide.filter.complete], ['empty', true]);
const e1 = emptyText(vide.filter, { items: ['9.99'], form: '8-K' });
check('CRWD 9.99 : « aucun dépôt de formulaire 8-K portant la rubrique 9.99 sur la période »',
  e1.title, 'Aucun dépôt de formulaire 8-K portant la rubrique 9.99 sur la période');
const jpm = view('JPM_424B2_item_502');
check('JPM 424B2 + 5.02 : lecture INCOMPLÈTE (500 lus sur plus de 10 000)',
  [jpm.state, jpm.filter.complete, jpm.filter.scanned, jpm.filter.sourceTotal, jpm.filter.sourceTotalIsFloor],
  ['empty', false, 500, 10000, true]);
check('JPM : la raison servie est traduite', jpm.filter.reasonLabel, INCOMPLETE_REASONS.source_count_not_exact);
const e2 = emptyText(jpm.filter, { items: ['5.02'], form: '424B2' });
check('JPM : ne dit PAS « aucun dépôt », dit « dans ce qui a été lu »',
  [e2.title, /Ce n’est pas une absence/.test(e2.description)],
  ['Aucun dépôt trouvé dans ce qui a été lu', true]);
check('JPM : la phrase de lecture nomme 500 sur plus de 10 000',
  /500 dépôts lus sur plus de 10\s000/.test(readLine(jpm.filter)), true);
const jpmSome = clone(FX.JPM_424B2_item_502);
jpmSome.data.hits.hits = clone(FX.MSTR_8K_item_502.data.hits.hits).slice(0, 2);
jpmSome.data.hits.total = { value: 2, relation: 'gte' };
const js = searchView(jpmSome);
check('incomplète avec résultats : « trouvés dans ce qui a été lu », jamais un total garanti',
  boundedTotalLabel(js), '2 dépôts trouvés dans ce qui a été lu');
const unknownReason = clone(FX.JPM_424B2_item_502);
unknownReason.data.filter.incomplete_reason = 'raison_future';
const ur = searchView(unknownReason);
check('raison inconnue : aucun libellé inventé, la lecture reste dite incomplète',
  [ur.filter.reasonLabel, /^Lecture incomplète/.test(readLine(ur.filter)), /raison_future/.test(readLine(ur.filter))],
  [null, true, false]);

// =============================================================================
section('Sans rubrique : une page brute de la SEC, par 100');

const b = view('MSTR_8K_sans_item');
check('MSTR 8-K sur trois ans : 191 au total, une page de 100 déclarée',
  [b.total, b.filter.byUs, b.filter.pageSize, b.filter.offset, b.filter.complete], [191, false, 100, 0, null]);
check('page brute : aucune « complétude » inventée, aucune phrase de lecture', readLine(b.filter), null);
check('page brute : décompte sur la période, ordre sans pertinence',
  boundedTotalLabel(b), '191 dépôts sur la période');
check('page brute : « Résultats 1 à N sur 191 » avec N = les rendus',
  serverPageLine(b.filter, b.total, b.returned), `Résultats 1 à ${b.returned} sur 191`);
const crwd = view('CRWD_10K_10Q');
check('CRWD 10-K et 10-Q : 12 dépôts, tous du bon formulaire',
  [crwd.total, crwd.rows.every((r) => r.form === '10-K' || r.form === '10-Q')], [12, true]);
check('un dépôt sans rubrique : liste vide, pas de « Rubriques »', crwd.rows[0].items, []);

section('La recherche à phrase seule ne change pas');

const ph = view('EOG_phrase_seule');
check('phrase seule : aucun bloc filter, l’ancien libellé', [ph.filter, /classés|trouvé/.test(searchTotalLabel(ph))], [null, true]);
check('phrase seule : 421 documents, jamais « bornée »', ph.total, 421);

section('Hors couverture et refus');

const hc = view('AIXA.DE_8K');
check('titre non US : unavailable, phrase du back relayée telle quelle',
  [hc.state, hc.detail], ['unavailable', FX['AIXA.DE_8K'].detail]);

// =============================================================================
section('Le formulaire dit la règle du back avant d’envoyer');

check('rien du tout : on n’envoie pas', buildSearch({}).ok, false);
check('phrase seule : part comme avant, sans borne',
  buildSearch({ q: ' dividend ' }), { ok: true, params: { q: 'dividend' }, bounded: false });
check('formulaire seul : part, bornée, sans phrase',
  buildSearch({ form: '8-K' }), { ok: true, params: { forms: '8-K' }, bounded: true });
check('rubrique sans dates : refusée AVANT l’envoi, avec la raison de la SEC',
  [buildSearch({ form: '8-K', item: '5.02' }).ok, /la SEC ne sait pas filtrer par rubrique/.test(buildSearch({ item: '5.02' }).reason)],
  [false, true]);
check('une seule date : refusée', buildSearch({ form: '8-K', start: '2025-01-01' }).reason, 'Donne les deux dates, ou aucune.');
check('début après la fin : refusée',
  buildSearch({ start: '2026-01-02', end: '2026-01-01' }).reason, 'La date de début est après la date de fin.');
check('jour impossible (30 février) : refusé',
  buildSearch({ start: '2026-02-30', end: '2026-03-01' }).reason, 'Les dates doivent être des jours valides.');
check('rubrique illisible : refusée', /Rubrique illisible : 502/.test(buildSearch({ item: '502', start: '2025-01-01', end: '2025-12-31' }).reason), true);
check('rubriques multiples : jointes par une virgule, doublons gardés tels que tapés',
  buildSearch({ form: '8-K', item: '5.02, 2.02', start: '2023-11-23', end: '2026-11-23' }).params,
  { forms: '8-K', items: '5.02,2.02', start: '2023-11-23', end: '2026-11-23' });
check('la fenêtre de la fixture est acceptée par la même règle',
  buildSearch({ form: '8-K', item: '5.02', start: FX.EOG_8K_item_502._params.start, end: FX.EOG_8K_item_502._params.end }).params,
  { forms: '8-K', items: '5.02', start: '2023-11-23', end: '2026-11-23' });
check('le formulaire envoie exactement ce que la fixture a demandé à la vraie route',
  buildSearch({ form: '8-K', item: '5.02', start: '2023-11-23', end: '2026-11-23' }).params,
  FX.EOG_8K_item_502._params);
check('décalage : envoyé seulement s’il est positif',
  [buildSearch({ form: '8-K', offset: 0 }).params.offset, buildSearch({ form: '8-K', offset: 100 }).params.offset], [undefined, 100]);
check('splitItems', splitItems(' 5.02 , ,2.02'), ['5.02', '2.02']);
check('clé de cache indépendante de l’ordre des clés',
  searchKey({ b: 2, a: 1 }) === searchKey({ a: 1, b: 2 }), true);
check('clé de cache : l’offset change la clé', searchKey({ forms: '8-K' }) !== searchKey({ forms: '8-K', offset: 100 }), true);
check('filterView(null) = null', [filterView(null), filterView(undefined)], [null, null]);

// =============================================================================
section('Le texte : français, sans verdict, sans « rien à signaler »');

const SRC = ['src/utils/filingsFiltre.js', 'src/components/filings/SecFilingsPane.jsx'].map(read).join('\n');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const code = strip(SRC);
for (const word of ['rien à signaler', 'aucun incident', 'positif', 'négatif', 'haussier', 'baissier', 'alerte rouge']) {
  check(`le mot « ${word} » n’est dans aucune chaîne affichée`, new RegExp(word, 'i').test(code), false);
}
check('aucune couleur directionnelle (positive/négative) dans la recherche',
  /semantic-(positive|negative)/.test(code), false);
check('les raisons d’incomplétude sont des phrases, pas des identifiants',
  Object.values(INCOMPLETE_REASONS).every((t) => !/_/.test(t)), true);
check('le composant lit `filter` par les fonctions pures, jamais « complete ? » seul',
  /fv\.complete === false/.test(code), true);

console.log(`\n${checks - failures}/${checks} vérifications passées`);
process.exit(failures === 0 ? 0 : 1);
