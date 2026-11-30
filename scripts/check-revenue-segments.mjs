/**
 * Vérification de R35-2 — le chiffre d'affaires par segment et par zone.
 *
 * Le composant n'est qu'un rendu au-dessus de `src/utils/revenueSegments.js`.
 *
 * ## ENTRÉE — SORTIE DE LA VRAIE ROUTE
 *
 *   revenue_segments_2026_11_30.json — produit par
 *   `scripts/fixtures/gen_revenue_segments_2026_11_30.py`, lancé depuis le back
 *   (`main` après #756) : jeu écrit par le vrai job depuis la SEC dans une base
 *   SQLite en mémoire, corps de la vraie route.
 *
 *     TMDX   des zones croisées avec un segment ; six lignes à trois
 *            dimensions hors de la liste courte.
 *     MPWR   huit zones, une dimension.
 *     NVO    20-F en couronnes, 168 faits à trois dimensions.
 *     VOXR   dépôt lu, aucun découpage. AAPL : hors du jeu. AIXA.DE : 404.
 *     SIMULÉS : TMDX_stale (30 jours plus tard), store_unreachable.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  absenceLine,
  axisLabel,
  extractRevenueSegments,
  groupsView,
  headerLine,
  notListedLine,
  staleLine,
} from '../src/utils/revenueSegments.js';
import { NAV, PENDING_ROUTES } from '../src/navigation/manifest.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (...parts) => readFileSync(join(HERE, '..', ...parts), 'utf-8');

let failures = 0;
let checks = 0;

function check(label, actual, expected) {
  checks += 1;
  // `Intl` sépare les milliers par des espaces insécables (U+00A0, U+202F).
  const norm = (v) => JSON.stringify(v)?.replace(/[  ]/g, ' ');
  const ok = norm(actual) === norm(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : ' FAIL '} ${label}${
      ok ? '' : `\n         attendu ${JSON.stringify(expected)}\n         obtenu  ${JSON.stringify(actual)}`
    }`
  );
}

const FIX = JSON.parse(read('scripts', 'fixtures', 'revenue_segments_2026_11_30.json'));
const asFetched = (e) =>
  e._http_status === 404 && e.error === 'out_of_coverage'
    ? { unavailable: true, detail: e.detail, symbol: e.symbol }
    : e;
const view = (key) => extractRevenueSegments(asFetched(FIX[key]));
const groups = (key) => groupsView(view(key));

console.log('\nrangement');
check('TMDX : zone croisée avec un segment, puis le segment seul',
  groups('TMDX').map((g) => g.title), ['Par segment et zone', 'Par segment']);
check('TMDX : les montants sont ceux servis',
  groups('TMDX')[0].rows.map((r) => r.amount), ['584,70 M $', '16,70 M $']);
check('TMDX : le segment seul reprend le total des deux zones, sans être additionné ici',
  groups('TMDX')[1].rows.map((r) => r.amount), ['601,40 M $']);
check('TMDX : montant entier au survol', groups('TMDX')[0].rows[0].exact, '584 697 000 USD');
check('TMDX : colonnes dans l’ordre segment, zone',
  groups('TMDX')[0].rows[0].members.map((m) => m.member),
  ['tmdx:OcsTransplantRevenueMember', 'country:US']);
check('MPWR : huit zones, ordre du dépôt',
  groups('MPWR')[0].rows.map((r) => r.members[0].label).slice(0, 3),
  ['CHINA', 'TAIWAN', 'KOREA, REPUBLIC OF']);
check('MPWR : Chine', groups('MPWR')[0].rows[0].amount, '1,54 Md $');
check('MPWR : un seul tableau de huit lignes',
  groups('MPWR').map((g) => [g.title, g.rows.length]), [['Par zone', 8]]);
for (const key of ['TMDX', 'TMDX_all', 'MPWR', 'NVO', 'NVO_all', 'TMDX_2024']) {
  const served = FIX[key].data.fiscal_year.facts.length;
  check(`${key} : aucune ligne perdue ni ajoutée`,
    groups(key).reduce((n, g) => n + g.rows.length, 0), served);
}
check('NVO : montants en couronnes, jamais en dollars',
  [...new Set(groups('NVO').flatMap((g) => g.rows.map((r) => r.amount.split(' ').pop())))], ['DKK']);
check('un axe propre à la société garde son code',
  axisLabel('ifrs-full:SegmentConsolidationItemsAxis', view('NVO').axes),
  'axe propre à la société (SegmentConsolidationItems)');
check('un axe hors tableau garde son nom technique', axisLabel('x:AutreAxis', {}), 'AutreAxis');

console.log('\nexercices et lignes non affichées');
check('TMDX : trois exercices, le dernier affiché',
  [view('TMDX').years, view('TMDX').year.end], [['2025-12-31', '2024-12-31', '2023-12-31'], '2025-12-31']);
check('exercice antérieur demandé', view('TMDX_2024').year.end, '2024-12-31');
check('en-tête', headerLine(view('TMDX')),
  'Exercice clos le 31/12/2025 · 10-K déposé le 24/02/2026 · vérifié à la SEC le 30/11/2026');
check('TMDX : six lignes comptées, pas affichées', notListedLine(view('TMDX')),
  '6 lignes croisant plus de 2 critères ne sont pas affichées.');
check('tout demandé : plus rien de côté', notListedLine(view('TMDX_all')), null);
check('à jour : aucune phrase', staleLine(view('TMDX')), null);
check('périmé : dit', staleLine(view('TMDX_stale')),
  'Chiffres pas revérifiés depuis 30 jours (seuil : 10 jours) : un dépôt plus récent peut manquer.');

console.log('\nabsences');
check('dépôt lu sans découpage : un zéro lu', [view('VOXR').covered, view('VOXR').year, groups('VOXR')], [false, null, []]);
check('hors du jeu : la phrase du serveur', absenceLine(view('AAPL')), FIX.AAPL.detail);
check('base injoignable : dite, pas une absence', absenceLine(view('store_unreachable')),
  'La base des chiffres enregistrés est injoignable pour le moment : ce n’est pas une absence, réessaie plus tard.');
check('hors SEC : refus', view('AIXA.DE').unavailable, true);
check('motif inconnu : son code', absenceLine({ reason: 'autre' }), 'Motif servi : autre');

console.log('\nécran');
const financiers = NAV.find((t) => t.key === 'actions').tickerSubs.find((s) => s.key === 'financiers');
check('la vue est au manifeste',
  financiers.views.find((v) => v.key === 'segments')?.label, 'Segments et zones');
check('la route est déclarée et quitte l’attente',
  [
    financiers.backRoutes.includes('GET /api/v1/ticker/{symbol}/revenue-segments'),
    'GET /api/v1/ticker/{symbol}/revenue-segments' in PENDING_ROUTES,
  ],
  [true, false]);
const component = read('src', 'components', 'fundamentals', 'RevenueSegmentsSection.jsx');
const logic = read('src', 'utils', 'revenueSegments.js');
check('aucune couleur de gain ou de perte', /semantic-(positive|negative)/.test(component), false);
check('aucune somme', /\.reduce\(/.test(component + logic), false);
check('aucun tri des lignes', /facts\.sort|rows\.sort/.test(component + logic), false);

console.log(`\n${checks - failures}/${checks} vérifications passent`);
process.exit(failures ? 1 : 0);
