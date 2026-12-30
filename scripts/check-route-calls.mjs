// Second volet de la couverture des routes (F2-k, porté de la tâche 12 du lot 2
// du labo) : une route DÉCLARÉE au manifeste (`NAV`, `SHELL`, `TICKER_HEADER`)
// est-elle vraiment APPELÉE ?
//
//     node scripts/check-route-calls.mjs
//
// `check:route-coverage` suit les imports de chaque écran jusqu'aux URL de
// `lib/api.js` ; il prouve qu'une page ATTEINT une route, par le graphe des
// imports. Un import resté après qu'on a retiré l'appel suffit à le tromper.
// Ce script ferme ce trou, en trois temps :
//
//   1. il lit `src/lib/api.js` et en tire, pour chaque `apiClient.<verbe>(…)`,
//      la route « MÉTHODE /chemin » (`${…}` lu comme un paramètre) et le nom de
//      la fonction exportée qui l'émet ;
//   2. une route `/ticker/{symbol}/<famille>` se résout par la constante de
//      `TICKER_FAMILIES` dont la valeur est `<famille>` (le générique
//      `fetchTickerData(symbol, family)` n'a pas de chemin fixe) ;
//   3. le nom trouvé (fonction ou `TICKER_FAMILIES.<CLÉ>`) doit apparaître,
//      hors commentaire et hors ligne d'import, dans au moins un fichier de
//      `src/hooks/`, `src/components/` ou `src/pages/`.
//
// Une route sans fonction, ou dont la fonction n'est appelée nulle part, fait
// échouer — sauf si elle figure dans `EXCEPTIONS` avec son motif écrit.
// Limite assumée : la recherche est textuelle (le nom est présent dans un
// consommateur), elle ne prouve pas que le code qui l'appelle est atteignable.
// `tests/route-calls.test.js` le rejoue sur une copie mutée de `src/`.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { NAV, SHELL, TICKER_HEADER } from '../src/navigation/manifest.js';

// route → motif. Une exception sans motif, ou sur une route non déclarée, fait
// échouer. Aucune aujourd'hui : `/cost-of-capital`, que le labo exceptait ici,
// est une EXCLUSION du manifeste (non déclarée), donc jamais vérifiée.
const EXCEPTIONS = {};

// ROUTE_CALLS_SRC : dossier src alternatif, pour l'auto-test sur une copie mutée.
const root = process.env.ROUTE_CALLS_SRC
  ? process.env.ROUTE_CALLS_SRC.replace(/[\\/]?$/, '/')
  : fileURLToPath(new URL('../src/', import.meta.url));
const apiSrc = readFileSync(join(root, 'lib/api.js'), 'utf8');

const norm = (route) => route.replace(/\{[^}]*\}/g, '{}');

// 1. Routes émises par api.js, par fonction exportée.
const byRoute = new Map(); // « MÉTHODE /chemin » normalisé → noms de fonctions
const chunks = apiSrc.split(/^(?=export (?:async )?function )/m);
const chunkOf = new Map(); // nom de fonction → texte
for (const chunk of chunks) {
  const name = chunk.match(/^export (?:async )?function (\w+)/)?.[1];
  if (!name) continue;
  chunkOf.set(name, chunk);
  for (const m of chunk.matchAll(/apiClient\.(get|post|put|delete)\(\s*([`'])([^`']*)\2/g)) {
    const path = m[3].replace(/\$\{[^}]*\}/g, '{}');
    // Générique `fetchTickerData`, traité par famille. Restreint à `/ticker/` depuis
    // F186 : la courbe zone euro a deux paramètres de suite (`/curve/{variant}/{key}/detail`).
    if (path.includes('/ticker/{}/{}')) continue;
    const key = norm(`${m[1].toUpperCase()} ${path}`);
    if (!byRoute.has(key)) byRoute.set(key, new Set());
    byRoute.get(key).add(name);
  }
}

// Constantes de familles : valeur → clé.
const families = new Map();
const famBlock = apiSrc.match(/export const TICKER_FAMILIES = \{([\s\S]*?)\n\};/)?.[1] ?? '';
for (const m of famBlock.matchAll(/^\s*(\w+):\s*'([^']+)'/gm)) families.set(m[2], m[1]);

// 3. Fichiers consommateurs.
function walk(dir) {
  const out = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(jsx?|mjs)$/.test(f)) out.push(p);
  }
  return out;
}
// Un commentaire ou une ligne d'import n'est pas un appel : on les retire du
// texte des consommateurs (les chaînes sont conservées telles quelles).
const STRIP = /('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
const IMPORTS = /^[ \t]*(?:import\s[\s\S]*?\sfrom\s*['"][^'"]+['"]|import\s*['"][^'"]+['"]|export\s*\{[^}]*\}\s*from\s*['"][^'"]+['"]);?/gm;
export const code = (text) => text.replace(STRIP, (m, str) => str ?? '').replace(IMPORTS, '');
const consumers = ['hooks', 'components', 'pages']
  .flatMap((d) => walk(join(root, d)))
  .map((p) => code(readFileSync(p, 'utf8')));
const used = (re) => consumers.some((src) => re.test(src));
const usedName = (n) => used(new RegExp('(?<![\\w$])' + n + '(?![\\w$])'));

// Routes déclarées.
const declared = new Set([...SHELL.backRoutes, ...TICKER_HEADER.backRoutes]);
for (const tab of NAV) {
  for (const sub of [...tab.subs, ...(tab.tickerSubs ?? [])]) (sub.backRoutes ?? []).forEach((r) => declared.add(r));
}

const errors = [];
let verified = 0;
let excepted = 0;

for (const [route, motif] of Object.entries(EXCEPTIONS)) {
  if (typeof motif !== 'string' || motif.trim() === '') errors.push(`exception sans motif : ${route}`);
  if (!declared.has(route)) errors.push(`exception inutile, route non déclarée : ${route}`);
}

for (const route of [...declared].sort()) {
  if (Object.prototype.hasOwnProperty.call(EXCEPTIONS, route)) {
    excepted += 1;
    continue;
  }
  const [method, path] = route.split(' ');
  const fam = path.match(/^\/api\/v1\/ticker\/\{symbol\}\/(.+)$/)?.[1];
  if (fam && method === 'GET') {
    const key = families.get(fam);
    // Trois façons d'appeler une famille : la constante, une fonction dédiée de
    // api.js qui l'emploie, ou le littéral passé à `fetchTickerData(symbol, '<famille>')`
    // (la forme des hooks, qui ne passent pas toujours par la constante).
    const escaped = fam.replace(/[/-]/g, '\\$&');
    const quote = /(?:'|"|`)/.source;
    const literal = new RegExp(/fetchTickerData\(\s*[^,()]+,\s*/.source + quote + escaped + quote);
    const dedicated = key ? [...chunkOf].filter(([, t]) => t.includes(`TICKER_FAMILIES.${key}`)).map(([n]) => n) : [];
    // Une fonction dédiée qui écrit le chemin en toutes lettres (sans la constante).
    const direct = [...(byRoute.get(norm(route)) ?? [])];
    if (used(literal) || (key && usedName('TICKER_FAMILIES\\.' + key)) || [...dedicated, ...direct].some(usedName)) {
      verified += 1;
      continue;
    }
    errors.push(`famille jamais appelée : ${route} (${fam})`);
    continue;
  }
  const names = [...(byRoute.get(norm(route)) ?? [])];
  if (names.length === 0) {
    errors.push(`aucune fonction de lib/api.js ne porte la route : ${route}`);
    continue;
  }
  if (names.some(usedName)) verified += 1;
  else errors.push(`fonction jamais appelée : ${route} (${names.join(', ')})`);
}

console.log(`routes vérifiées : ${verified} / exceptions : ${excepted}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`ECHEC : ${e}`);
  process.exit(1);
}
console.log('OK');
