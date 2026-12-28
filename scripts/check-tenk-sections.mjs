// Sections du 10-K (R47-2) — vue pure, sur la sortie de la vraie route.
// `npm run check:tenk-sections`
import { readFileSync } from 'node:fs';
import { tenkSectionsView } from '../src/utils/tenkSections.js';
import { CAUSE_LABELS, CHANGE_REASONS, UNREADABLE } from '../src/components/filings/tenkSectionsLabels.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FX = JSON.parse(read('scripts/fixtures/tenk_sections_2026_11_28.json'));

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
const flat = (s) => (s === null ? null : s.replace(/\s/g, ' '));

const eog = tenkSectionsView(FX.EOG);
check('EOG contenu', eog.state, 'content');
check('EOG ordre servi', eog.sections.map((s) => s.item), FX.EOG.data.sections.map((s) => s.item));
check('EOG ordre', eog.sections.map((s) => s.item), ['1', '1A', '1C', '7', '7A']);
const by = (v, item) => v.sections.find((s) => s.item === item);
check('EOG 7 gagne', flat(by(eog, '7').change.value), 'La section a gagné 9,3 % en volume');
check('EOG 1A perd', flat(by(eog, '1A').change.value), 'La section a perdu 4,1 % en volume');
check('EOG 1A longueur', flat(by(eog, '1A').latest.value), '67 666 caractères');
check('EOG 7A refusé, cause', by(eog, '7A').latest, { value: null, reason: CAUSE_LABELS.under_1000_chars });
check('EOG 7A écart nommé', by(eog, '7A').change, { value: null, reason: CHANGE_REASONS.latest_refused });
check('EOG lien du dernier', eog.latest.url, FX.EOG.data.latest.document_url);
check('EOG pas de note d’ancienneté', eog.checked.staleDays, null);

const navn = tenkSectionsView(FX.NAVN);
check('NAVN un seul 10-K', [navn.previous, navn.noPrevious], [null, CHANGE_REASONS.no_previous_10k]);
check('NAVN résumé refusé', by(navn, '1A').latest, { value: null, reason: CAUSE_LABELS.summary_only });
check('NAVN précédent nommé', by(navn, '7').previous, { value: null, reason: CHANGE_REASONS.no_previous_10k });

const rio = tenkSectionsView(FX.RIO);
check('RIO aucun 10-K', [rio.state, rio.reason], ['nofiling', FX.RIO.data.detail]);
const crwd = tenkSectionsView(FX.CRWD);
check('CRWD hors du jeu', [crwd.state, crwd.reason], ['absent', FX.CRWD.detail]);
check('base injoignable', tenkSectionsView(FX.store_unreachable).state, 'absent');
check(
  'code d’absence inconnu gardé',
  tenkSectionsView({ data: null, unavailable_reason: 'autre_chose' }).reason.includes('autre_chose'),
  true
);

const unread = tenkSectionsView(FX.EOG_unreadable);
check('non lu : rapport marqué', unread.latest.unread, true);
check('non lu : longueur', by(unread, '1').latest, { value: null, reason: UNREADABLE });
check('non lu : écart', by(unread, '1').change, { value: null, reason: CHANGE_REASONS.latest_unread });
check('non lu : le précédent reste', by(unread, '1').previous.value !== null, true);

const refused = tenkSectionsView({ unavailable: true, detail: FX['AIXA.DE'].detail, symbol: 'AIXA.DE' });
check('AIXA.DE refus avant erreur', [refused.state, refused.detail], ['refused', FX['AIXA.DE'].detail]);
check('panne', tenkSectionsView(undefined, { isError: true }).state, 'failed');
check('chargement', tenkSectionsView(undefined, { isLoading: true }).state, 'pending');
check('corps illisible', tenkSectionsView({}).state, 'malformed');

// Aucune longueur ni écart sans raison quand la valeur manque, sur toute la fixture.
const cells = Object.entries(FX)
  .filter(([k]) => !k.startsWith('_'))
  .flatMap(([, body]) => tenkSectionsView(body).sections ?? [])
  .flatMap((s) => [s.latest, s.previous, s.change]);
check('cellules lues', cells.length > 0, true);
check('jamais un vide sans raison', cells.filter((c) => c.value === null && !c.reason).length, 0);

// Un volume, jamais un contenu ni un jugement ; aucune couleur directionnelle.
const SRC = [
  'src/utils/tenkSections.js',
  'src/components/filings/tenkSectionsLabels.js',
  'src/components/filings/TenkSectionsCard.jsx',
]
  .map(read)
  .join('\n')
  .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
for (const re of [/nouveaux? risques?/i, /nouvelles?\b/i, /alerte/i, /inquiét/i, /semantic-/, /TrendingUp|TrendingDown/, /#[0-9a-f]{6}/i]) {
  check(`absent : ${re}`, re.test(SRC), false);
}
// Z2-9 : la vue LIT `change_chars` (servi) pour ne pas dire « identique » sur un
// écart arrondi à 0,0 ; elle ne le recalcule pas. Le motif d'origine refusait
// jusqu'à sa lecture — réécrit pour ne refuser que l'arithmétique sur les longueurs.
check('aucun écart recalculé', /latest_chars\s*-|previous_chars\s*-|change_chars\s*[-+*/=]/.test(SRC), false);

// Z2-9 : le back arrondit `change_pct` à 0,1 : 0.0 avec des caractères d'écart n'est pas « identique ».
const withZero = (chars) => {
  const body = JSON.parse(JSON.stringify(FX.EOG));
  const s = body.data.sections.find((x) => x.item === '7');
  s.change_pct = 0;
  s.change_chars = chars;
  return by(tenkSectionsView(body), '7').change;
};
check('écart nul : identique', withZero(0).value, 'Volume identique');
check('0,0 % avec 12 caractères d’écart : pas identique', flat(withZero(12).value), 'Section modifiée : +12 caractères, moins de 0,05 % du volume');
check('0,0 % avec une baisse', flat(withZero(-7).value), 'Section modifiée : −7 caractères, moins de 0,05 % du volume');
check('écart en caractères non servi : jamais « identique »', flat(withZero(null).value), 'Écart inférieur à 0,05 % du volume (écart en caractères non servi)');

console.log(failed ? `${failed}/${total} vérifications en échec` : `OK — ${total}/${total} vérifications passent`);
process.exit(failed ? 1 : 0);
