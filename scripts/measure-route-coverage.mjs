/**
 * F0 — couverture EXACTE des routes du back par le front.
 *
 * Remplace la mesure du 2026-11-15, faite par recherche de chaîne. Ici rien
 * n'est cherché comme du texte : chaque fichier de `src/` est PARSÉ
 * (`@babel/parser`, celui que Vite charge déjà par `@vitejs/plugin-react`) et
 * l'on suit l'arbre syntaxique.
 *
 *   1. Côté back, la liste des routes est un gel LU SUR L'APPLICATION
 *      (`app.main.app.routes`), produit par
 *      `scripts/phase0/gen_routes_back_2026_11_20.py` lancé dans le back.
 *   2. Côté front, `src/lib/api.js` est le seul fichier qui connaît une URL
 *      (vérifié : aucun autre fichier de `src/` n'appelle `apiClient`, `axios`
 *      ni `fetch`, et le script le revérifie). Pour chaque fonction exportée,
 *      on résout le premier argument de `apiClient.<méthode>(…)` : chaîne,
 *      gabarit dont `${TICKER_FAMILIES.X}` est remplacé par sa valeur, et tout
 *      autre `${…}` par un segment variable. `fetchTickerData(symbol, family)`
 *      laisse `family` ouverte : elle est résolue à CHAQUE appel.
 *   3. Une route est « appelée » quand une fonction de `api.js` qui la
 *      construit est NOMMÉE dans un autre fichier de `src/` (appel ou passage
 *      en `queryFn`). Une page « l'atteint » quand ce fichier est dans la
 *      fermeture des imports de son composant (page mère comprise pour les
 *      onglets de la fiche). Atteindre n'est pas tirer au premier affichage :
 *      un sous-onglet monté à la demande compte comme atteint.
 *   4. Rapprochement segment par segment, méthode comprise : un segment
 *      variable du front ne s'apparie qu'à un paramètre `{…}` du back.
 *
 *     node scripts/measure-route-coverage.mjs \
 *       --routes docs/phase0/routes-back-2026-11-20.json \
 *       --out docs/phase0/couverture-routes-2026-11-20.json
 *
 * Code de sortie : 0 mesure rendue ; 1 si une URL du front n'apparie aucune
 * route du back, si une famille n'est pas résolue, ou si une URL est
 * construite hors de `api.js` — trois cas où le chiffre serait faux.
 */

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const API = join(SRC, 'lib', 'api.js');
const MAIN = join(SRC, 'main.jsx');

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
}
const ROUTES_PATH = resolve(ROOT, arg('--routes', 'docs/phase0/routes-back-2026-11-20.json'));
const OUT_PATH = arg('--out', null);

const rel = (p) => relative(ROOT, p).split(sep).join('/');
const parseFile = (file) =>
  parse(readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx'] });

// Parcours générique de l'arbre ; `visit(node, ancestors)`.
function walk(node, visit, ancestors = []) {
  if (!node || typeof node.type !== 'string') return;
  visit(node, ancestors);
  const next = [...ancestors, node];
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'start' || key === 'end' || key === 'extra') continue;
    const v = node[key];
    if (Array.isArray(v)) v.forEach((c) => walk(c, visit, next));
    else if (v && typeof v.type === 'string') walk(v, visit, next);
  }
}

function listSources(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listSources(p));
    else if (/\.(js|jsx|mjs)$/.test(name)) out.push(p);
  }
  return out;
}

function resolveImport(fromFile, spec) {
  // Un fichier de données (`.json`, F2-e : les clés de séries figées) n'appelle
  // aucune route : il n'entre pas dans la fermeture des imports.
  if (!spec.startsWith('.') || spec.endsWith('.json')) return null;
  const base = resolve(dirname(fromFile), spec);
  for (const cand of [base, `${base}.js`, `${base}.jsx`, join(base, 'index.js'), join(base, 'index.jsx')]) {
    if (existsSync(cand) && statSync(cand).isFile()) return cand;
  }
  return null;
}

const failures = [];
const files = listSources(SRC);
const asts = new Map(files.map((f) => [f, parseFile(f)]));

// --- 1. api.js : TICKER_FAMILIES, puis les URL de chaque fonction exportée ---
const apiAst = asts.get(API);
const families = {};
walk(apiAst, (n) => {
  if (n.type === 'VariableDeclarator' && n.id.name === 'TICKER_FAMILIES') {
    for (const p of n.init.properties) families[p.key.name] = p.value.value;
  }
});

const HTTP = new Set(['get', 'post', 'put', 'delete', 'patch']);
const FAMILY = '\u0000family';

function renderUrl(node, params) {
  if (node.type === 'StringLiteral') return node.value;
  if (node.type !== 'TemplateLiteral') return null;
  let s = '';
  node.quasis.forEach((q, i) => {
    s += q.value.cooked;
    const e = node.expressions[i];
    if (!e) return;
    if (e.type === 'MemberExpression' && e.object.name === 'TICKER_FAMILIES') {
      s += families[e.property.name];
    } else if (e.type === 'Identifier' && e.name === 'family' && params.includes('family')) {
      s += FAMILY;
    } else {
      s += '{}';
    }
  });
  return s;
}

const apiFns = {}; // nom -> [{method, url}]
const apiInternalCalls = {}; // nom -> [noms d'autres fonctions de api.js]
for (const stmt of apiAst.program.body) {
  if (stmt.type !== 'ExportNamedDeclaration' || !stmt.declaration) continue;
  const d = stmt.declaration;
  let name;
  let fn;
  if (d.type === 'FunctionDeclaration') {
    name = d.id.name;
    fn = d;
  } else if (d.type === 'VariableDeclaration') {
    const v = d.declarations[0];
    if (v.init && /Function/.test(v.init.type)) {
      name = v.id.name;
      fn = v.init;
    }
  }
  if (!fn) continue;
  const params = fn.params.map((p) => (p.type === 'Identifier' ? p.name : p.left?.name)).filter(Boolean);
  apiFns[name] = [];
  apiInternalCalls[name] = [];
  walk(fn.body, (n) => {
    if (n.type !== 'CallExpression') return;
    const c = n.callee;
    if (c.type === 'MemberExpression' && c.object.name === 'apiClient' && HTTP.has(c.property.name)) {
      const url = renderUrl(n.arguments[0], params);
      if (url === null) failures.push(`api.js:${n.loc.start.line} URL non résolue dans ${name}`);
      else apiFns[name].push({ method: c.property.name.toUpperCase(), url, line: n.loc.start.line });
    } else if (c.type === 'Identifier') {
      apiInternalCalls[name].push(c.name);
    }
  });
}
// Une fonction de api.js qui en appelle une autre hérite de ses URL.
for (const [name, callees] of Object.entries(apiInternalCalls)) {
  for (const callee of callees) {
    if (apiFns[callee] && callee !== name) apiFns[name].push(...apiFns[callee]);
  }
}

// --- 2. Garde : aucune URL construite hors de api.js ------------------------
for (const [file, ast] of asts) {
  if (file === API) continue;
  walk(ast, (n) => {
    if (n.type === 'CallExpression') {
      const c = n.callee;
      const isFetch = c.type === 'Identifier' && c.name === 'fetch';
      const isClient = c.type === 'MemberExpression' && ['apiClient', 'axios'].includes(c.object.name);
      if (isFetch || isClient) failures.push(`${rel(file)}:${n.loc.start.line} appel réseau hors de api.js`);
    }
    if (n.type === 'ImportDeclaration' && n.source.value === 'axios') {
      failures.push(`${rel(file)}:${n.loc.start.line} import d'axios hors de api.js`);
    }
  });
}

// --- 3. Sites d'usage : fonctions de api.js nommées ailleurs ---------------
const uses = []; // {file, line, fn, method, url}
for (const [file, ast] of asts) {
  if (file === API) continue;
  const local = {}; // nom local -> nom exporté
  for (const stmt of ast.program.body) {
    if (stmt.type !== 'ImportDeclaration') continue;
    if (resolveImport(file, stmt.source.value) !== API) continue;
    for (const s of stmt.specifiers) {
      if (s.type === 'ImportSpecifier') local[s.local.name] = s.imported.name;
      // `import * as api` ou un défaut échapperaient au relevé : refusés.
      else failures.push(`${rel(file)}:${stmt.loc.start.line} import de api.js non nominatif`);
    }
  }
  if (!Object.keys(local).length) continue;
  walk(ast, (n, anc) => {
    if (n.type !== 'Identifier' || !local[n.name]) return;
    const parent = anc[anc.length - 1];
    if (parent?.type === 'ImportSpecifier') return;
    const fn = local[n.name];
    if (!apiFns[fn]) return; // TICKER_FAMILIES, apiClient…
    const call = parent?.type === 'CallExpression' && parent.callee === n ? parent : null;
    for (const u of apiFns[fn]) {
      let url = u.url;
      if (url.includes(FAMILY)) {
        const famArg = call?.arguments[1];
        let fam = null;
        if (famArg?.type === 'StringLiteral') fam = famArg.value;
        else if (famArg?.type === 'MemberExpression' && famArg.object.name === 'TICKER_FAMILIES') {
          fam = families[famArg.property.name];
        }
        if (fam == null) {
          failures.push(`${rel(file)}:${n.loc.start.line} famille non résolue pour ${fn}`);
          continue;
        }
        url = url.replace(FAMILY, fam);
      }
      uses.push({ file, line: n.loc.start.line, fn, method: u.method, url, owner: topLevelOwner(anc) });
    }
  });
}

// --- 4. Pages : routes de main.jsx et fermeture PAR SYMBOLE -----------------
// Mesuré au premier passage : une fermeture par FICHIER attribuait à toutes
// les pages les huit routes des secteurs, parce que la barre du haut importe
// `useSymbolSearch` d'un module qui exporte d'autres hooks. On suit donc les
// déclarations de premier niveau réellement nommées, pas les fichiers.
const modules = new Map(); // fichier -> {decls, imports, exports, reexportAll}
for (const [file, ast] of asts) {
  const decls = new Map(); // nom local -> nœud
  const imports = new Map(); // nom local -> {file, name}
  const exports = new Map(); // nom exporté -> {local} | {file, name}
  const reexportAll = [];
  const addDecl = (d) => {
    if (!d) return;
    if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') decls.set(d.id.name, d);
    if (d.type === 'VariableDeclaration') for (const v of d.declarations) if (v.id.type === 'Identifier') decls.set(v.id.name, v);
  };
  for (const stmt of ast.program.body) {
    if (stmt.type === 'ImportDeclaration') {
      const target = resolveImport(file, stmt.source.value);
      if (!target) continue;
      for (const s of stmt.specifiers) {
        const name = s.type === 'ImportDefaultSpecifier' ? 'default' : s.type === 'ImportNamespaceSpecifier' ? '*' : s.imported.name;
        imports.set(s.local.name, { file: target, name });
      }
    } else if (stmt.type === 'ExportNamedDeclaration') {
      if (stmt.declaration) {
        addDecl(stmt.declaration);
        const d = stmt.declaration;
        const names = d.type === 'VariableDeclaration' ? d.declarations.map((v) => v.id.name) : [d.id.name];
        for (const n of names) exports.set(n, { local: n });
      }
      const target = stmt.source ? resolveImport(file, stmt.source.value) : null;
      for (const s of stmt.specifiers ?? []) {
        exports.set(s.exported.name, target ? { file: target, name: s.local.name } : { local: s.local.name });
      }
    } else if (stmt.type === 'ExportAllDeclaration') {
      const target = resolveImport(file, stmt.source.value);
      if (target) reexportAll.push(target);
    } else if (stmt.type === 'ExportDefaultDeclaration') {
      const d = stmt.declaration;
      if (d.type === 'Identifier') exports.set('default', { local: d.name });
      else if (d.id) {
        addDecl(d);
        exports.set('default', { local: d.id.name });
      } else {
        decls.set('default', d);
        exports.set('default', { local: 'default' });
      }
    } else {
      addDecl(stmt);
    }
  }
  modules.set(file, { decls, imports, exports, reexportAll });
}

// Le nom de premier niveau qui contient un site d'usage.
function topLevelOwner(ancestors) {
  for (const a of ancestors) {
    if (a.type === 'FunctionDeclaration' || a.type === 'ClassDeclaration') return a.id?.name ?? 'default';
    if (a.type === 'VariableDeclarator' && a.id.type === 'Identifier') return a.id.name;
    if (a.type === 'ExportDefaultDeclaration') return a.declaration.id?.name ?? 'default';
  }
  return null;
}

function resolveExport(file, name, depth = 0) {
  const m = modules.get(file);
  if (!m || depth > 20) return null;
  const e = m.exports.get(name);
  if (e?.local) return { file, local: e.local };
  if (e?.file) return resolveExport(e.file, e.name, depth + 1);
  for (const t of m.reexportAll) {
    const r = resolveExport(t, name, depth + 1);
    if (r) return r;
  }
  return null;
}

function referencedNames(node) {
  const names = new Set();
  walk(node, (n) => {
    if (n.type === 'Identifier') names.add(n.name);
    if (n.type === 'JSXIdentifier') names.add(n.name);
  });
  return names;
}

const unresolvedRefs = new Set();
function reachSymbols(file, local) {
  const seen = new Set();
  const stack = [[file, local]];
  while (stack.length) {
    const [f, l] = stack.pop();
    const k = `${f}#${l}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const m = modules.get(f);
    const node = m?.decls.get(l);
    if (!node) continue;
    for (const r of referencedNames(node)) {
      if (r !== l && m.decls.has(r)) stack.push([f, r]);
      const imp = m.imports.get(r);
      if (!imp) continue;
      if (imp.name === '*') {
        // espace de noms : tout le module est réputé atteint
        for (const d of modules.get(imp.file)?.decls.keys() ?? []) stack.push([imp.file, d]);
        continue;
      }
      const res = resolveExport(imp.file, imp.name);
      if (res) stack.push([res.file, res.local]);
      else unresolvedRefs.add(`${rel(f)} -> ${rel(imp.file)}#${imp.name}`);
    }
  }
  return seen;
}

const mainAst = asts.get(MAIN);
const mainImports = {};
for (const stmt of mainAst.program.body) {
  if (stmt.type === 'ImportDeclaration' && stmt.specifiers[0]?.type === 'ImportDefaultSpecifier') {
    const r = resolveImport(MAIN, stmt.source.value);
    if (r) mainImports[stmt.specifiers[0].local.name] = r;
  }
  // F16 : `const X = lazy(() => import('./pages/X'))`. Mesuré le 2026-11-21 (F1-b) :
  // sans cette branche, la mesure ne voyait plus AUCUNE page (« 0 pages a
  // composant ») depuis que toutes les routes sont chargées à la demande.
  if (stmt.type === 'VariableDeclaration') {
    for (const v of stmt.declarations) {
      const init = v.init;
      if (v.id.type !== 'Identifier' || init?.type !== 'CallExpression' || init.callee.name !== 'lazy') continue;
      const body = init.arguments[0]?.body;
      if (body?.type !== 'CallExpression' || body.callee.type !== 'Import') continue;
      const r = resolveImport(MAIN, body.arguments[0].value);
      if (r) mainImports[v.id.name] = r;
    }
  }
}
// F1-c : les adresses servies sont déduites du manifeste (`navigation/routes.jsx`),
// et main.jsx ne porte plus d'arbre `<Routes>` mais le REGISTRE des écrans,
// `const SCREENS = { '<adresse d'aujourd'hui>': Composant, … }`. Une « page »
// de cette mesure est une entrée du registre ; une entrée dont l'adresse
// prolonge une autre (`/ticker/:symbol/risk` sous `/ticker/:symbol`) hérite de
// ce que lit la mise en page, comme une route enfant héritait de son parent.
const pages = []; // {path, component, files:Set}
let routeElements = 0;
const registry = []; // [{path, comp}]
walk(mainAst, (n) => {
  if (n.type !== 'VariableDeclarator' || n.id?.name !== 'SCREENS' || n.init?.type !== 'ObjectExpression') return;
  for (const prop of n.init.properties) {
    const path = prop.key?.type === 'StringLiteral' ? prop.key.value : null;
    const comp = prop.value?.type === 'Identifier' ? prop.value.name : null;
    if (path == null || comp == null) failures.push('main.jsx : entrée de SCREENS illisible (clé chaîne, valeur composant attendues)');
    else registry.push({ path, comp });
  }
});
if (registry.length === 0) failures.push('main.jsx : registre SCREENS introuvable');
const ownFiles = new Map();
for (const { path, comp } of registry) {
  routeElements += 1;
  if (!mainImports[comp]) {
    failures.push(`main.jsx : ${comp} (SCREENS['${path}']) n'est pas importé`);
    continue;
  }
  const entry = resolveExport(mainImports[comp], 'default');
  ownFiles.set(path, reachSymbols(entry.file, entry.local));
}
// F1-d : la coquille terminal n'est importée par AUCUNE page, elle est passée à
// la table de routes (`buildRoutes(SCREENS, AppShell)`) et englobe chaque
// adresse. Ce qu'elle lit (santé, recherche, rail) est donc lu sur chaque page :
// sa fermeture s'ajoute à celle de chaque écran. Sans cette branche, la
// recherche de la barre d'adresse, lue jusque-là par la barre du haut que
// chaque page importait, serait sortie « non atteinte » partout.
let shellFiles = new Set();
let shellComponent = null;
walk(mainAst, (n) => {
  if (n.type !== 'CallExpression' || n.callee?.name !== 'buildRoutes') return;
  const arg = n.arguments[1];
  if (arg?.type === 'Identifier') shellComponent = arg.name;
});
if (shellComponent) {
  if (!mainImports[shellComponent]) failures.push(`main.jsx : la coquille ${shellComponent} n'est pas importée`);
  else {
    const entry = resolveExport(mainImports[shellComponent], 'default');
    shellFiles = reachSymbols(entry.file, entry.local);
  }
}
const isParentOf = (parent, child) => parent !== '/' && child.startsWith(`${parent}/`);
for (const { path, comp } of registry) {
  if (!ownFiles.has(path)) continue;
  const files = new Set([...ownFiles.get(path), ...shellFiles]);
  for (const [p, f] of ownFiles) if (isParentOf(p, path)) for (const x of f) files.add(x);
  pages.push({ path, component: comp, files });
}
for (const u of unresolvedRefs) failures.push(`symbole importe introuvable : ${u}`);

// --- 5. Rapprochement avec le back -----------------------------------------
const back = JSON.parse(readFileSync(ROUTES_PATH, 'utf8'));
const backRoutes = back.routes.filter((r) => r.path.startsWith('/api/'));
const segs = (p) => p.split('/').filter(Boolean);
const isParam = (s) => /^\{.+\}$/.test(s);
function matchBack(method, url) {
  const fs = segs(url);
  const found = backRoutes.filter((r) => {
    if (r.method !== method) return false;
    const bs = segs(r.path);
    if (bs.length !== fs.length) return false;
    return bs.every((b, i) => (fs[i] === '{}' ? isParam(b) : !isParam(b) ? b === fs[i] : true));
  });
  // F59 : `/series/search` répond aussi au gabarit `/series/{series_key}`. Au
  // back la route écrite en toutes lettres est déclarée avant et l'emporte :
  // seules les routes aux paramètres les moins nombreux restent.
  const params = (r) => segs(r.path).filter(isParam).length;
  const fewest = Math.min(...found.map(params));
  return found.filter((r) => params(r) === fewest);
}
const key = (r) => `${r.method} ${r.path}`;

const declared = new Map(); // clé back -> [fonctions api.js]
for (const [fn, list] of Object.entries(apiFns)) {
  for (const u of list) {
    if (u.url.includes(FAMILY)) continue; // résolu à l'usage
    const m = matchBack(u.method, u.url);
    if (!m.length) failures.push(`api.js:${u.line} ${u.method} ${u.url} n'apparie aucune route du back`);
    for (const r of m) declared.set(key(r), [...(declared.get(key(r)) ?? []), fn]);
  }
}
const called = new Map(); // clé back -> {sites, pages:Set}
for (const u of uses) {
  const m = matchBack(u.method, u.url);
  if (!m.length) failures.push(`${rel(u.file)}:${u.line} ${u.method} ${u.url} n'apparie aucune route du back`);
  if (m.length > 1) failures.push(`${rel(u.file)}:${u.line} ${u.url} apparie ${m.length} routes`);
  for (const r of m) {
    const k = key(r);
    if (!declared.has(k)) declared.set(k, [u.fn]);
    const entry = called.get(k) ?? { sites: [], pages: new Set() };
    entry.sites.push(`${rel(u.file)}:${u.line}`);
    if (u.owner == null) failures.push(`${rel(u.file)}:${u.line} usage hors de toute declaration`);
    for (const p of pages) if (p.files.has(`${u.file}#${u.owner}`)) entry.pages.add(p.path);
    called.set(k, entry);
  }
}

const rows = backRoutes.map((r) => {
  const k = key(r);
  const c = called.get(k);
  let status;
  if (c && c.pages.size) status = 'reached_by_page';
  else if (c) status = 'called_not_reached';
  else if (declared.has(k)) status = 'declared_not_called';
  else status = 'absent';
  return {
    method: r.method,
    path: r.path,
    status,
    api_functions: [...new Set(declared.get(k) ?? [])],
    pages: c ? [...c.pages].sort() : [],
    call_sites: c ? [...new Set(c.sites)].sort() : [],
  };
});
const count = (s) => rows.filter((r) => r.status === s).length;
const usedFamilies = new Set(
  uses.filter((u) => u.url.startsWith('/api/v1/ticker/')).map((u) => u.url.split('/').slice(5).join('/'))
);
const result = {
  _provenance: {
    script: 'scripts/measure-route-coverage.mjs',
    back_routes_file: rel(ROUTES_PATH),
    back_commit: back._provenance.back_commit,
    front_files_parsed: files.length,
  },
  back: {
    api_routes: backRoutes.length,
    api_paths: new Set(backRoutes.map((r) => r.path)).size,
    mcp_tools: back.mcp_tool_count,
    non_api_routes: back.routes.filter((r) => !r.path.startsWith('/api/')).map(key),
  },
  front: {
    route_elements: routeElements,
    pages_with_component: pages.length,
    shell_component: shellComponent,
    api_functions: Object.keys(apiFns).length,
    api_functions_unused: Object.keys(apiFns).filter((f) => apiFns[f].length && !uses.some((u) => u.fn === f)).sort(),
    ticker_families_declared: Object.keys(families).length,
    ticker_families_unused: Object.values(families).filter((f) => !usedFamilies.has(f)).sort(),
  },
  counts: {
    reached_by_page: count('reached_by_page'),
    called_not_reached: count('called_not_reached'),
    declared_not_called: count('declared_not_called'),
    absent: count('absent'),
  },
  failures,
  routes: rows,
  pages: pages.map((p) => ({
    path: p.path,
    component: p.component,
    routes: rows.filter((r) => r.pages.includes(p.path)).length,
  })),
};

if (OUT_PATH) writeFileSync(resolve(ROOT, OUT_PATH), `${JSON.stringify(result, null, 2)}\n`);
console.log(`back: ${result.back.api_routes} routes API (${result.back.api_paths} chemins), ${result.back.mcp_tools} outils MCP`);
console.log(`front: ${files.length} fichiers, ${routeElements} ecrans au registre,${pages.length} pages a composant`);
console.log(`atteintes par une page ${result.counts.reached_by_page} | appelees hors page ${result.counts.called_not_reached} | declarees non appelees ${result.counts.declared_not_called} | absentes ${result.counts.absent}`);
for (const f of failures) console.log(`ECHEC ${f}`);
process.exit(failures.length ? 1 : 0);
