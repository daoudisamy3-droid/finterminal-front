// Volume vendu à découvert en séance (F115) — vue pure, sur la sortie de la
// vraie route. `npm run check:short-volume`
import { readFileSync } from 'node:fs';
import { shortVolumeView } from '../src/utils/shortVolume.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/short_volume_2026_12_12.json'));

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

const body = FX.EOG.body;
const eog = shortVolumeView(body);
check('EOG contenu', eog.state, 'content');
check('EOG 30 séances, ordre servi', eog.sessions.map((s) => s.key), body.data.series.map((p) => p.date));
// Recoupée au MCP de production le 2026-12-12 (ticker_short_volume EOG).
check(
  'EOG dernière séance',
  [eog.latest.date, flat(eog.latest.short), flat(eog.latest.total), flat(eog.latest.ratio)],
  ['11/12/2026', '791 604', '1 484 435', '53,33 %']
);
check('EOG jour férié listé', eog.gaps.includes('26/11/2026'), true);
check('âge servi', eog.ageDays, body.data.coverage.data_age_days);
check('phrases du back telles quelles', eog.notes, [body.data.notes.no_verdict, body.data.notes.publication]);
check('RIO contenu', shortVolumeView(FX.RIO.body).state, 'content');
check('titre inconnu : vide, pas zéro', shortVolumeView(FX.ZZQXW.body).state, 'empty');
check('FINRA muet', shortVolumeView(FX.EOG_FINRA_MUET.body).state, 'silent');
const refused = shortVolumeView({ unavailable: true, detail: FX['AIXA.DE'].body.detail, symbol: 'AIXA.DE' });
check('AIXA.DE refus', [refused.state, refused.detail], ['refused', FX['AIXA.DE'].body.detail]);
check('panne', shortVolumeView(undefined, { isError: true }).state, 'failed');
check('chargement', shortVolumeView(undefined, { isLoading: true }).state, 'pending');
check('corps sans séries', shortVolumeView({ data: {} }).state, 'malformed');
check(
  'part absente : tiret, jamais 0 %',
  shortVolumeView({ data: { series: [{ date: '2026-12-11' }], latest: { date: '2026-12-11' } } }).latest.ratio,
  '—'
);

// Un volume déclaré n'est ni un pari ni une preuve : aucun mot de jugement, aucune couleur de gain.
const files = [
  'src/utils/shortVolume.js',
  'src/components/smart-money/shortVolumeLabels.js',
  'src/components/smart-money/ShortVolumeCard.jsx',
];
const WORDS = /\b(alerte|abusif|suspect|élevée?|faible|inquiétant|signal|acheter|vendre|squeeze|pression|baissier|haussier|risque)\b/i;
for (const f of files) {
  const code = read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  check(`${f} sans mot de jugement`, code.match(WORDS)?.[0] ?? null, null);
  check(`${f} sans couleur de gain`, /semantic-(positive|negative)|#[0-9a-fA-F]{6}/.test(code), false);
}

const pkg = JSON.parse(read('package.json'));
check('check:short-volume déclaré', pkg.scripts['check:short-volume'], 'node scripts/check-short-volume.mjs');
check('la vue monte le bloc', read('src/pages/ticker-tabs/SmartMoneyTab.jsx').includes('<ShortVolumeCard symbol={symbol} />'), true);

console.log(failed ? `${failed}/${total} vérifications en échec` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
