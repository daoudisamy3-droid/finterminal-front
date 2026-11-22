/**
 * Vérification (F3-b, lot 3 du labo, tâche 2) : aucune couleur en dur dans
 * src/**\/*.{js,jsx} hors liste blanche. Les graphiques lisent le thème par
 * `useThemeColors()` (couleurs résolues, pour recharts, SVG et
 * lightweight-charts) ; un style HTML peut aussi écrire `var(--ft-…)`.
 *
 *     node scripts/check-theme-colors.mjs
 *
 * Méthode : les commentaires (blocs et lignes) sont RETIRÉS avant le balayage,
 * donc un commentaire peut citer un hex sans faire échouer le contrôle ; seuls
 * les littéraux de code comptent. Motifs : `#` suivi de 6 ou 8 chiffres
 * hexadécimaux, et `rgb()` / `rgba()` à valeurs numériques (`color-mix(…
 * var(--ft-…) …)` et les canaux en variable passent).
 *
 * Deux listes, chacune avec sa raison écrite :
 *
 * - ALLOWED : des couleurs qui ne sont PAS des couleurs de thème (palettes
 *   catégorielles, teinte de donnée portée par une vue). Contrairement au
 *   labo, qui blanchissait un fichier entier, la liste porte les COULEURS
 *   admises : un axe ou une grille en dur ajouté dans un fichier blanchi fait
 *   donc échouer. Une couleur listée qui n'est plus dans le fichier fait
 *   échouer aussi (entrée périmée).
 * - PENDING : un fichier qui doit suivre le thème mais dont la ligne de file
 *   n'est pas encore livrée. Le motif nomme sa ligne (`F3-b2`) ; un fichier en
 *   attente qui n'a plus de couleur en dur fait échouer (il faut l'en retirer).
 *
 * Hors périmètre du balayage : `src/theme/tokens.css` (la palette elle-même)
 * et `src/index.css` (dégradé de l'écran d'accueil), qui ne sont ni .js ni
 * .jsx.
 *
 * Sortie par CODE DE RETOUR.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, '..', 'src');

// Les valeurs du bloc sombre de tokens.css : le repli du hook en est la copie.
const TOKENS = readFileSync(join(SRC, 'theme', 'tokens.css'), 'utf8');
const DARK_BLOCK = TOKENS.slice(
  TOKENS.indexOf('{', TOKENS.indexOf(':root, :root[data-theme="dark"]')),
  TOKENS.indexOf('}', TOKENS.indexOf(':root, :root[data-theme="dark"]'))
);
const DARK_VALUES = [...DARK_BLOCK.matchAll(/--ft-[\w-]+:\s*([^;]+);/g)].map((m) => m[1].trim());

const ALLOWED = {
  'theme/useThemeColors.js': {
    reason: 'repli DARK_FALLBACK du hook (jsdom, aucune feuille chargée) : copie exacte du bloc sombre de tokens.css',
    colors: null, // lu dans tokens.css : chaque littéral doit être une valeur du bloc sombre
  },
  'utils/sector.js': {
    reason:
      'palette CATÉGORIELLE GICS (une teinte par secteur, lisible sur les deux fonds) et teinte neutre de la part non classée, portées par la vue comme DONNÉE et épinglées par check:sector',
    colors: [
      '#FA8000', '#C2410C', '#FFB800', '#7BC62D', '#14B8A6', '#00B8D9',
      '#2D7FF9', '#6366F1', '#8B5CF6', '#C026D3', '#F062C0',
      '#2D3548', '#5A6478',
    ],
  },
  'utils/watchlistChart.js': {
    reason:
      'palette CATÉGORIELLE des dix séries comparées et teinte sourde de l’indice de référence, portées par la vue comme DONNÉE et épinglées par check:watchlist-chart',
    colors: [
      '#2D7FF9', '#00D395', '#FF3B5C', '#8B5CF6', '#FA8000',
      '#FFB800', '#00B8D9', '#F062C0', '#7BC62D', '#C2410C', '#8B95A7',
    ],
  },
  'components/analysts/EstimateRevisionsChart.jsx': {
    reason:
      'palette CATÉGORIELLE des révisions, validée par le script dataviz (ordre fixe) ; axes, grille et contour du point suivent le thème',
    colors: ['#2D7FF9', '#E07000', '#8B5CF6', '#1FA89A'],
  },
  'utils/technicalIndicators.js': {
    reason:
      'histogramme MACD d’une fonction que plus aucun écran n’appelle (le panneau lit /technicals depuis R32-2, seul calculatePeriodPerformance est importé) : ces deux teintes ne s’affichent nulle part',
    colors: ['#00D395', '#FF3B5C'],
  },
  'components/markets/palette.js': {
    reason:
      'F3-b2 : seules restent l’échelle de la carte de chaleur (HEATMAP, cases pleines lisibles sur les deux fonds, chacune avec son texte) et la paire divergente de F14 (DIVERGING, épinglée par check:markets-sector-performance) ; texte, cartes et ambre lisent useThemeColors()',
    colors: [
      '#16A34A', '#4ADE80', '#86EFAC', '#DC2626', '#F87171', '#FCA5A5',
      '#E6E9EF', '#052E16', '#14532D', '#450A0A', '#7F1D1D',
      '#383835', '#3987e5', '#e66767',
    ],
  },
};

// Vide depuis F3-b2 : plus aucun fichier n'attend sa ligne de file.
const PENDING = {};

let failures = 0;
let checks = 0;
function check(label, actual, expected) {
  checks += 1;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) console.log(`  ok  ${label}`);
  else {
    failures += 1;
    console.log(`  FAIL ${label}\n       attendu ${e}\n       obtenu  ${a}`);
  }
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.(js|jsx)$/.test(name) ? [p] : [];
  });
}
const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:"'`\\])\/\/.*$/gm, '$1');
const COLOR = /#[0-9A-Fa-f]{8}\b|#[0-9A-Fa-f]{6}\b|\brgba?\(\s*\d[^)]*\)/g;
const colorsIn = (path) => stripComments(readFileSync(path, 'utf8')).match(COLOR) ?? [];
const norm = (c) => c.replace(/\s+/g, '').toUpperCase();

console.log('0. Le contrôle attrape bien ce qu’il cherche');
check('un hex de code est vu', stripComments("const a = '#5A6478';").match(COLOR), ['#5A6478']);
check('un rgba numérique est vu', stripComments("x = 'rgba(250,250,250,0.06)'").match(COLOR), ['rgba(250,250,250,0.06)']);
check('un hex de commentaire est ignoré', stripComments('// fond #131820\n/* #1F2937 */ x').match(COLOR), null);
check('un voile en var() passe', stripComments('`color-mix(in srgb, var(--ft-text-primary) 4%, transparent)`').match(COLOR), null);
check('le bloc sombre de tokens.css est lu', DARK_VALUES.includes('#0A0D12') && DARK_VALUES.length >= 20, true);

console.log('\n1. Liste blanche (couleur par couleur)');
check('la liste blanche compte 6 fichiers', Object.keys(ALLOWED).length, 6);
for (const [file, { reason, colors }] of Object.entries(ALLOWED)) {
  const path = join(SRC, ...file.split('/'));
  check(`${file} existe`, existsSync(path), true);
  check(`${file} porte une raison écrite`, reason.length > 20, true);
  if (!existsSync(path)) continue;
  const found = [...new Set(colorsIn(path).map(norm))];
  const allowed = new Set((colors ?? DARK_VALUES).map(norm));
  check(`${file} : aucune couleur hors de sa liste`, found.filter((c) => !allowed.has(c)), []);
  if (colors) {
    check(`${file} : chaque couleur listée y est encore (entrée non périmée)`, colors.map(norm).filter((c) => !found.includes(c)), []);
  }
}

console.log('\n2. En attente de leur ligne de file');
for (const [file, reason] of Object.entries(PENDING)) {
  const path = join(SRC, ...file.split('/'));
  check(`${file} existe`, existsSync(path), true);
  check(`${file} nomme sa ligne de file`, /\bF\d+(-[a-z]\d*)?\b/.test(reason), true);
  check(`${file} a encore des couleurs en dur (sinon le retirer d’ici)`, existsSync(path) && colorsIn(path).length > 0, true);
}

console.log('\n3. Aucune couleur en dur ailleurs');
const offenders = {};
let scanned = 0;
for (const file of walk(SRC)) {
  const rel = relative(SRC, file).split(sep).join('/');
  if (ALLOWED[rel] || PENDING[rel]) continue;
  scanned += 1;
  const found = colorsIn(file);
  if (found.length > 0) offenders[rel] = found;
}
check(`aucun des ${scanned} autres fichiers ne porte une couleur en dur`, offenders, {});

// F3-b2 : l'ancienne palette FIGÉE des marchés n'existe plus. Un fichier qui la
// relirait (ou la recréerait sous ce nom) resterait sombre en thème clair sans
// porter un seul hex : le balayage ci-dessus ne le verrait pas.
console.log('\n4. La palette des marchés se lit au thème');
const staticPalette = walk(SRC)
  .filter((f) => /\bSEMANTIC_COLORS\b/.test(stripComments(readFileSync(f, 'utf8'))))
  .map((f) => relative(SRC, f).split(sep).join('/'));
check('aucun fichier ne lit SEMANTIC_COLORS', staticPalette, []);
const marketCallers = walk(SRC).filter((f) => /\b(pnlTextHex|heatmapColors)\(/.test(stripComments(readFileSync(f, 'utf8'))));
const badCalls = marketCallers.flatMap((f) =>
  [...stripComments(readFileSync(f, 'utf8')).matchAll(/\b(pnlTextHex|heatmapColors)\(\s*([^,)\s]+)/g)]
    .filter((m) => !/^(C|MC|palette)$/.test(m[2]) && !/function$/.test(m[0]))
    .map((m) => `${relative(SRC, f).split(sep).join('/')} : ${m[0]}`)
);
check('pnlTextHex et heatmapColors reçoivent la palette du thème en premier', badCalls.filter((s) => !s.includes('markets/palette.js')), []);

console.log(`\n${failures === 0 ? 'TOUT PASSE' : `${failures} ÉCHEC(S)`} — ${checks} vérifications\n`);
process.exit(failures === 0 ? 0 : 1);
