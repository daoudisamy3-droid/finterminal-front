/**
 * Barre d'état — fraîcheur des jeux reconstruits par le back (F2-j, tâche 11
 * du lot 2 du labo) — sur le payload RÉEL.
 *
 * Fixture : `fixtures/health_freshness_2026_12_01.json`, produite par la VRAIE
 * route `GET /api/v1/health` (sans `?deep`) montée avec le vrai routeur, son
 * bloc `freshness` lu sur une base SQLite d'EXEMPLE (un univers fictif à 200
 * puis à 3 jours, les autres tables vides ; puis un versement fictif de 83
 * jours), puis sans base — `gen_health_freshness_2026_12_01.py`. 19 jeux, les
 * mêmes 19 clés que le `/health` de production lu au MCP le même jour.
 *
 *     node scripts/check-health-freshness.mjs
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  FRESHNESS_INTRO,
  FRESHNESS_LABELS,
  freshnessBadge,
  freshnessLine,
  summarizeFreshness,
} from '../src/utils/healthFreshness.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(readFileSync(join(HERE, 'fixtures', 'health_freshness_2026_12_01.json'), 'utf-8'));
const read = (p) => readFileSync(join(HERE, '..', p), 'utf-8');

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

const STALE = FX.stale_universe.body;
const FRESH = FX.fresh_universe.body;
const DOWN = FX.db_unreachable.body;

console.log('— Les jeux servis ont tous un libellé (relus sur le /health du jour, pas sur la liste du labo)');
for (const body of [STALE, FRESH, DOWN]) check('statut ok', body.status, 'ok');
check('19 jeux servis', Object.keys(STALE.freshness).length, 19);
check('chaque clé servie a son libellé', Object.keys(STALE.freshness).filter((k) => !FRESHNESS_LABELS[k]), []);
check('aucun libellé pour une clé non servie', Object.keys(FRESHNESS_LABELS).filter((k) => !(k in STALE.freshness)), []);

console.log('— Univers périmé, autres tables vides');
const s = summarizeFreshness(STALE);
check('total = jeux servis', s.total, 19);
check('un périmé', s.stale, 1);
check('aucun frais', s.fresh, 0);
check('18 d’âge inconnu (no_rows ≠ frais)', s.unknown, 18);
check('ordre servi gardé', s.items.map((i) => i.key), Object.keys(STALE.freshness));
const u = s.items.find((i) => i.key === 'universe');
check('âge servi au jour près', u.ageDays, STALE.freshness.universe.age_days);
check('seuil servi', u.maxAgeDays, STALE.freshness.universe.max_age_days);
check('stale servi', u.stale, true);
check('prochain passage servi', u.nextRunAt, STALE.freshness.universe.schedule.next_run_at);
check('ligne de l’univers', freshnessLine(u), `Univers d'actions : 200 j / ${STALE.freshness.universe.max_age_days} j max — périmé`);
const t = s.items.find((i) => i.key === 'thirteenf_breadth');
check('table vide : stale null, jamais false', t.stale, null);
check('table vide : âge null, jamais 0', t.ageDays, null);
check('ligne d’une table vide', freshnessLine(t), `Largeur 13F : âge inconnu (aucune ligne) / ${STALE.freshness.thirteenf_breadth.max_age_days} j max`);
const b = freshnessBadge(s, STALE.timestamp);
check('mention : 1 PÉRIMÉ', b.text, 'JEUX 1 PÉRIMÉ');
check('mention en alerte', b.alert, true);
check('infobulle : commence par l’avertissement', b.title.split('\n')[0], FRESHNESS_INTRO);
check('infobulle : une ligne par jeu', b.title.split('\n').filter((l) => / j max/.test(l)).length, 19);
check('infobulle : les inconnus sont dits', b.title.includes('18 jeux d’âge inconnu, comptés ni frais ni périmés'), true);
check('infobulle : relevé en heure de Paris', /relevé le \d\d\/\d\d \d\d:\d\d \(Paris\)$/.test(b.title), true);

console.log('— Univers frais');
const f = summarizeFreshness(FRESH);
check('un frais, aucun périmé', [f.fresh, f.stale, f.unknown], [1, 0, 18]);
check('mention : frais / total (les inconnus ne sont pas frais)', freshnessBadge(f, FRESH.timestamp).text, 'JEUX 1/19');
check('pas d’alerte', freshnessBadge(f, FRESH.timestamp).alert, false);
check('ligne fraîche sans « périmé »', freshnessLine(f.items[0]), `Univers d'actions : 3 j / ${FRESH.freshness.universe.max_age_days} j max`);

console.log('— Base injoignable');
const d = summarizeFreshness(DOWN);
check('19 inconnus', [d.total, d.fresh, d.stale, d.unknown], [19, 0, 0, 19]);
check('raison servie traduite', freshnessLine(d.items[0]), `Univers d'actions : âge inconnu (base injoignable) / ${DOWN.freshness.universe.max_age_days} j max`);
check('mention : 0/19, jamais 19/19', freshnessBadge(d, DOWN.timestamp).text, 'JEUX 0/19');

console.log('— La saisie à la main n’est pas un jeu reconstruit');
const e = summarizeFreshness(FX.old_entry.body);
const entry = e.items.find((i) => i.key === 'transactions_entry');
check('âge de la dernière opération', [entry.ageDays, entry.stale], [83, true]);
check(
  'ligne de la saisie',
  freshnessLine(entry),
  `Dernière opération saisie (à la main, aucun passage prévu) : 83 j / ${FX.old_entry.body.freshness.transactions_entry.max_age_days} j max — périmé`,
);
check('servie comme suivie à la main', FX.old_entry.body.freshness.transactions_entry.schedule.mode, 'manual');
check('l’introduction l’excepte', FRESHNESS_INTRO.includes('sauf « Dernière opération saisie »'), true);

console.log('— Cas construits depuis la fixture');
const allFresh = { ...FRESH, freshness: Object.fromEntries(Object.entries(FRESH.freshness).map(([k, e]) => [k, { ...e, age_days: 1, stale: false, unavailable_reason: null }])) };
check('tous frais : JEUX 19/19', freshnessBadge(summarizeFreshness(allFresh), FRESH.timestamp).text, 'JEUX 19/19');
check('tous frais : aucune ligne d’inconnus', freshnessBadge(summarizeFreshness(allFresh), FRESH.timestamp).title.includes('inconnu'), false);
const twoStale = { ...STALE, freshness: { ...STALE.freshness, universe_b3_listed: { ...STALE.freshness.universe_b3_listed, age_days: 50, stale: true, unavailable_reason: null } } };
check('deux périmés : pluriel', freshnessBadge(summarizeFreshness(twoStale), STALE.timestamp).text, 'JEUX 2 PÉRIMÉS');
const unknownKey = { freshness: { nouveau_jeu: { age_days: 2, max_age_days: 5, stale: false } } };
check('clé inconnue : libellé dit, jamais la clé seule', summarizeFreshness(unknownKey).items[0].label, 'jeu sans libellé (nouveau_jeu)');
const oddReason = { freshness: { universe: { age_days: null, max_age_days: 100, stale: null, unavailable_reason: 'raison_neuve' } } };
check('raison inconnue : code relayé tel quel', freshnessLine(summarizeFreshness(oddReason).items[0]), "Univers d'actions : âge inconnu (raison_neuve) / 100 j max");
const noMax = { freshness: { universe: { age_days: 4, stale: false } } };
check('seuil absent : dit, jamais inventé', freshnessLine(summarizeFreshness(noMax).items[0]), "Univers d'actions : 4 j / seuil non servi");
check('stale chaîne → inconnu', summarizeFreshness({ freshness: { universe: { stale: 'true' } } }).unknown, 1);
check('âge chaîne → null', summarizeFreshness({ freshness: { universe: { age_days: '3' } } }).items[0].ageDays, null);
check('{} → null', summarizeFreshness({}), null);
check('freshness vide → null', summarizeFreshness({ freshness: {} }), null);
check('freshness tableau → null', summarizeFreshness({ freshness: [] }), null);
check('undefined → null', summarizeFreshness(undefined), null);
check('sans résumé : JEUX —', freshnessBadge(null).text, 'JEUX —');
check('horodatage illisible relayé tel quel', freshnessBadge(f, 'hier').title.endsWith('relevé hier'), true);
check('sans horodatage : aucune date inventée', freshnessBadge(f, undefined).title.includes('relevé'), false);

console.log('— La barre d’état n’ajoute aucune requête');
const bar = read('src/components/shell/StatusBar.jsx');
check('FreshnessLight lit useHealth', /function FreshnessLight[\s\S]*useHealth\(\)/.test(bar), true);
check('aucun fetch ni useQuery dans la barre', /useQuery|fetch[A-Z]/.test(bar), false);
check('pas de rouge pour un jeu périmé', /semantic-negative/.test(bar), false);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
process.exit(failures ? 1 : 0);
