/**
 * Vérification (F157) : un modificateur d'opacité Tailwind (`border-border/50`,
 * `divide-border/40`, `bg-bg-card/60`…) n'est écrit que sur un jeton qui le
 * supporte. Un jeton déclaré en `var(--ft-x)` nu ne le supporte pas : Tailwind ne
 * sait pas fabriquer la couleur, la règle n'émet rien, et le trait prend celle du
 * navigateur (noir ou couleur du texte, donc blanc en thème sombre). Relevé le
 * 2026-12-20 : 33 endroits dans 25 fichiers, sans aucune erreur ni test rouge.
 *
 *     node scripts/check-opacite-jetons.mjs
 *
 * Méthode : les jetons de couleur sont lus dans `tailwind.config.js` ; ceux dont
 * la valeur contient `<alpha-value>` acceptent un modificateur, les autres non.
 * Chaque fichier de src/ est balayé (commentaires retirés) ; tout
 * `<préfixe>-<jeton>/<n>` ou `/[...]` sur un jeton refusé fait échouer. Le
 * contrôle se prouve d'abord sur des chaînes écrites exprès, pour qu'un balayage
 * qui ne trouverait rien ne passe pas pour une réussite.
 *
 * Sortie par CODE DE RETOUR.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const SRC = join(ROOT, 'src');

const config = (await import(pathToFileURL(join(ROOT, 'tailwind.config.js')).href)).default;
const COLORS = config.theme.extend.colors;

// Jetons plats : { nom de classe : valeur }. `DEFAULT` prend le nom du groupe.
const TOKENS = {};
for (const [group, value] of Object.entries(COLORS)) {
  if (typeof value === 'string') {
    TOKENS[group] = value;
    continue;
  }
  for (const [key, v] of Object.entries(value)) {
    TOKENS[key === 'DEFAULT' ? group : `${group}-${key}`] = v;
  }
}
const names = Object.keys(TOKENS).sort((a, b) => b.length - a.length);
const REFUSED = names.filter((n) => !TOKENS[n].includes('<alpha-value>'));

const PREFIXES = 'border|divide|bg|text|ring|ring-offset|from|via|to|fill|stroke|outline|placeholder|decoration|accent|caret|shadow';
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const FOUND = new RegExp(
  `(?<![\\w-])(?:${PREFIXES})-(${names.map(escape).join('|')})\\/(?:\\d+|\\[[^\\]\\s]+\\])(?![\\w-])`,
  'g'
);

const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const offenders = (code) =>
  [...stripComments(code).matchAll(FOUND)].filter((m) => REFUSED.includes(m[1])).map((m) => m[0]);

let total = 0;
let failed = 0;
const check = (ok, label) => {
  total += 1;
  if (!ok) {
    failed += 1;
    console.error(`ÉCHEC — ${label}`);
  }
};

// 1. Le contrôle sait distinguer (preuve sur chaînes écrites exprès).
check(offenders('className="border-border/50"').length === 0, 'border-border/50 passe une fois le jeton compatible');
check(
  offenders('className="bg-bg-card/60"').join() === 'bg-bg-card/60',
  'bg-bg-card/60 (jeton en var() nu) est refusé'
);
check(
  offenders('className="divide-text-secondary/40 text-text-tertiary/[0.5]"').length === 2,
  'les deux formes /40 et /[0.5] sont vues'
);
check(offenders('// border-bg-card/50 dans un commentaire').length === 0, 'un commentaire ne compte pas');
check(offenders('className="text-xs border-border"').length === 0, 'une classe sans modificateur passe');
check(offenders('className="text-semantic-warning/40"').length === 0, 'un jeton à <alpha-value> accepte /40');

// 2. Les jetons des traits sont compatibles, ceux des fonds de carte ne le sont pas.
check(TOKENS.border.includes('<alpha-value>'), 'border accepte un modificateur');
check(TOKENS['border-hover'].includes('<alpha-value>'), 'border-hover accepte un modificateur');
check(REFUSED.includes('bg-card'), 'bg-card reste un jeton refusé (aucun modificateur dans src/)');

// 3. src/ entier.
const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(jsx?|tsx?)$/.test(entry)) files.push(p);
  }
};
walk(SRC);
check(files.length > 100, `src/ est balayé (${files.length} fichiers)`);

for (const f of files) {
  const bad = offenders(readFileSync(f, 'utf8'));
  check(bad.length === 0, `${relative(ROOT, f).split(sep).join('/')} : ${[...new Set(bad)].join(', ')} — jeton sans <alpha-value>`);
}

if (failed) {
  console.error(`\n${failed} échec(s) sur ${total} vérifications.`);
  process.exit(1);
}
console.log(`OK — ${total}/${total} vérifications passent (${files.length} fichiers de src/ balayés)`);
