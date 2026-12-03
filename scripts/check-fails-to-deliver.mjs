// Défauts de livraison (R40-2) — vue pure, sur la sortie de la vraie route.
// `npm run check:fails-to-deliver`
import { readFileSync } from 'node:fs';
import { failsView } from '../src/utils/failsToDeliver.js';
import * as L from '../src/components/smart-money/failsToDeliverLabels.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/fails_to_deliver_2026_12_03.json'));

let total = 0;
let failed = 0;
function check(name, got, want) {
  total += 1;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    failed += 1;
    console.log(`ECHEC ${name} : ${JSON.stringify(got)} au lieu de ${JSON.stringify(want)}`);
  }
}
// Les espaces de milliers et de décimales de Intl ne sont pas des espaces simples.
const flat = (s) => (s === null || s === undefined ? s : s.replace(/\s/g, ' '));
const day = (v, date) => v.allDays.find((d) => d.date === date);

const rs = failsView(FX.RS);
check('RS contenu', rs.state, 'content');
check('RS comptes servis', [rs.covered.count, rs.withLines], [248, 38]);
check('RS toutes les dates, ordre servi', rs.allDays.map((d) => d.date), FX.RS.data.days.map((d) => d.settlement_date));
check('RS dates avec une ligne', rs.lineDays.length, 38);
// Recoupés au MCP de production le 2026-12-03 (ticker_fails_to_deliver RS).
check('RS dernière date', [rs.latest.date, flat(rs.latest.quantity)], ['2026-11-13', '5']);
check('RS 03/11', [flat(day(rs, '2026-11-03').quantity), flat(day(rs, '2026-11-03').price)], ['10 606', '$ 448,08']);
check('RS 02/03', flat(day(rs, '2026-03-02').quantity), '6 702');
check('RS 17/11/2025 : zéro cité', [day(rs, '2025-11-17').quantity, day(rs, '2025-11-17').price], [L.NO_LINE, null]);
check('RS fraîche', rs.checked.staleDays, null);
check('RS un seul code', rs.cusips.length, 1);
check('lien source', rs.sourcePage, FX.RS.data.source_page);
check('notes de la SEC telles quelles', rs.notes, FX.RS.data.notes);

const stale = failsView(FX.RS_stale);
check('périmé : âge servi', stale.checked.staleDays, FX.RS_stale.data.checked_age_days);

const xom = failsView(FX.XOM);
check('XOM deux codes', xom.cusips.map((c) => c.cusip), ['30231G102', '30233Q108']);

const psqh = failsView(FX.PSQH);
const twice = day(psqh, '2026-07-13');
check('PSQH deux lignes jamais additionnées', [twice.quantity, twice.records.length], [L.TWO_CUSIPS, 2]);
check(
  'PSQH quantités côte à côte',
  twice.records.map((r) => flat(r.quantity)),
  FX.PSQH.data.days.find((d) => d.settlement_date === '2026-07-13').records.map((r) =>
    flat(new Intl.NumberFormat('fr-FR').format(r.quantity))
  )
);

const zero = failsView(FX.ZZZZQ);
check('zéro cité sur un an', [zero.state, zero.withLines, zero.lineDays.length], ['content', 0, 0]);
check('zéro cité : dernière date', zero.latest.quantity, L.NO_LINE);

const crwd = failsView(FX.CRWD);
check('CRWD hors du jeu', [crwd.state, crwd.reason], ['absent', FX.CRWD.detail]);
const down = failsView(FX.store_unreachable);
check('base injoignable', [down.state, down.reason], ['absent', L.ABSENT_REASONS.store_unreachable]);
check(
  'code d’absence inconnu gardé',
  failsView({ data: null, unavailable_reason: 'autre_chose' }).reason.includes('autre_chose'),
  true
);
const refused = failsView({ unavailable: true, detail: FX['AIXA.DE'].detail, symbol: 'AIXA.DE' });
check('AIXA.DE refus avant erreur', [refused.state, refused.detail], ['refused', FX['AIXA.DE'].detail]);
check('panne', failsView(undefined, { isError: true }).state, 'failed');
check('chargement', failsView(undefined, { isLoading: true }).state, 'pending');
check('corps sans dates', failsView({ data: {} }).state, 'malformed');

// Un solde publié n'est ni un flux ni une preuve : aucun mot de jugement, aucune couleur de gain.
const files = [
  'src/utils/failsToDeliver.js',
  'src/components/smart-money/failsToDeliverLabels.js',
  'src/components/smart-money/FailsToDeliverCard.jsx',
];
const WORDS = /\b(alerte|abusif|abusive|suspect|élevée?|faible|inquiétant|signal|acheter|vendre|squeeze|manipulation|risque)\b/i;
for (const f of files) {
  const code = read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  check(`${f} sans mot de jugement`, code.match(WORDS)?.[0] ?? null, null);
  check(`${f} sans couleur de gain`, /semantic-(positive|negative)|#[0-9a-fA-F]{6}/.test(code), false);
  check(`${f} sans somme`, /reduce\(|\.quantity \+/.test(code), false);
}

console.log(failed ? `${failed}/${total} vérifications en échec` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
