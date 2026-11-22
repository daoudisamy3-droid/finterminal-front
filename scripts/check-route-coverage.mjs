// Contrôle de couverture des routes du back par le manifeste (F1-b, porté de la
// tâche 4 du labo).
//
// Le labo comparait un gel du back aux `backRoutes` DÉCLARÉES, et le disait :
// « le contrôle prouve qu'une route est déclarée, pas que le composant
// l'appelle ». Ici, la déclaration est en plus confrontée au code : le contrôle
// relance la mesure de F0 (`measure-route-coverage.mjs`, qui parse `src/` et
// suit chaque hook jusqu'à sa page) et compare, page par page.
//
// Sort en 1 si :
//   - la mesure elle-même échoue (une URL du front n'apparie aucune route du
//     gel : le back a une route que le gel ignore, régénérer le gel) ;
//   - une route du manifeste n'existe pas au back ;
//   - une route déclarée par un sous-onglet n'est atteinte par AUCUN des écrans
//     qu'il monte (une déclaration qui ment) ; idem pour la coquille et
//     l'en-tête de fiche, qui doivent être atteints par CHAQUE écran qu'ils couvrent ;
//   - un écran du registre de `main.jsx` (SCREENS, F1-c) n'a ni place au
//     manifeste ni motif de suppression ;
//   - un écran nommé au manifeste n'existe pas au registre ;
//   - une vue nomme un écran (`screen`) que son sous-onglet ne déclare pas ;
//   - un sous-onglet local nommé (`panel`) n'existe pas dans sa page ;
//   - l'adresse d'aujourd'hui d'un écran (sa clé au registre) ne mène pas, par
//     redirection, à un emplacement du manifeste qui monte CET écran — depuis
//     F1-c c'est ce que le routeur fait réellement, puisqu'il monte les écrans
//     de chaque place (`navigation/routes.jsx`) ;
//   - un écran supprimé est encore au registre, ou son adresse ne redirige pas ;
//   - une exclusion n'a pas de motif, vise une route absente du back, ou une
//     route aussi déclarée affichée ; ou les comptes ne bouclent pas ;
//   - une route en attente (`PENDING_ROUTES`, F2-k) n'a pas de motif, ne nomme
//     pas sa ligne de file (R…-… ou F…), vise une route absente du back, est
//     aussi exclue, ou est DÉJÀ affichée (le lot qui la branche la retire).
// Une route atteinte par un écran mais déclarée par aucun de ses sous-onglets
// est « non placée » : listée, tolérée ; `--strict` la fait échouer, comme la
// moindre orpheline (ni affichée, ni exclue, ni en attente). Depuis F2-k,
// `npm run check:route-coverage` passe `--strict`, donc la CI aussi.
//
// Limite : la mesure est par PAGE. Entre deux sous-onglets montés sur la même
// page (Portefeuille, Macro), la répartition n'est pas vérifiée.
//
// Le gel du back se régénère dans finterminal-back (racine) :
//   .venv/Scripts/python <front>/scripts/phase0/gen_routes_back_2026_11_20.py \
//     <front>/scripts/fixtures/back_routes_2026_11_21.json

import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  NAV,
  SHELL,
  TICKER_HEADER,
  REMOVED_SCREENS,
  EXCLUDED_ROUTES,
  PENDING_ROUTES,
  resolveLocation,
  defaultPath,
} from '../src/navigation/manifest.js';
import { legacyToNew } from '../src/navigation/legacyRedirects.js';

const strict = process.argv.includes('--strict');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE = 'scripts/fixtures/back_routes_2026_11_21.json';

// Où vit la liste des panneaux d'une page d'aujourd'hui (F1-f : la barre
// `SubTabNav` de Marchés est retirée, ses clés vivent dans `PANELS`).
const PANEL_SOURCES = {
  '/portfolio': 'src/pages/PortfolioPage.jsx',
  '/markets': 'src/pages/MarketsPage.jsx',
  '/screener': 'src/pages/ScreenerPage.jsx',
  // F1-f-3 : Macro, Actualités, Fonds et Outils lisent aussi leur sous-onglet
  // dans l'adresse.
  '/macro': 'src/pages/MacroPage.jsx',
  '/news': 'src/pages/NewsPage.jsx',
  '/fonds': 'src/pages/FundPage.jsx',
  '/outils': 'src/pages/ToolsPage.jsx',
};

const errors = [];
const has = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
const SAMPLE_SYMBOL = 'RIO';

// --- 1. Le gel du back ------------------------------------------------------
const fixture = JSON.parse(readFileSync(join(ROOT, FIXTURE), 'utf8'));
const back = fixture.routes.map((r) => `${r.method} ${r.path}`);
const backSet = new Set(back);

// --- 2. La mesure de F0, relancée sur le code d'aujourd'hui -------------------
const tmp = mkdtempSync(join(tmpdir(), 'route-coverage-'));
const outPath = join(tmp, 'couverture.json');
const run = spawnSync(
  process.execPath,
  [join(ROOT, 'scripts/measure-route-coverage.mjs'), '--routes', FIXTURE, '--out', outPath],
  { encoding: 'utf8' }
);
if (run.status !== 0) {
  console.error(run.stdout);
  console.error(run.stderr);
  console.error(`ECHEC : la mesure sort en ${run.status} (gel du back : ${FIXTURE}, a regenerer si le back a une route neuve)`);
  rmSync(tmp, { recursive: true, force: true });
  process.exit(1);
}
const measure = JSON.parse(readFileSync(outPath, 'utf8'));
rmSync(tmp, { recursive: true, force: true });

const reached = new Map(); // page -> Set(route)
for (const p of measure.pages) reached.set(p.path, new Set());
for (const row of measure.routes) {
  for (const p of row.pages) reached.get(p)?.add(`${row.method} ${row.path}`);
}
const pagePaths = [...reached.keys()];

// --- 3. Ce que déclare le manifeste --------------------------------------------
const places = []; // {where, screens:[{path,panel}], backRoutes}
for (const tab of NAV) {
  for (const sub of [...tab.subs, ...(tab.tickerSubs ?? [])]) {
    const kind = (tab.tickerSubs ?? []).includes(sub) ? `${tab.key}/:symbol/${sub.key}` : `${tab.key}/${sub.key}`;
    places.push({ where: kind, screens: sub.screens ?? [], views: sub.views, backRoutes: sub.backRoutes ?? [] });
  }
}
places.push({ where: TICKER_HEADER.key, screens: TICKER_HEADER.screens, backRoutes: TICKER_HEADER.backRoutes, every: true });

const displayed = new Set([...SHELL.backRoutes]);
for (const pl of places) for (const r of pl.backRoutes) displayed.add(r);

for (const r of displayed) {
  if (!backSet.has(r)) errors.push(`route du manifeste absente du back : ${r}`);
}

// L'en-tête de fiche couvre la coquille de la fiche ET chacun de ses onglets.
const tickerPages = pagePaths.filter((p) => p.startsWith('/ticker/:symbol'));
const coveredBy = (pl) => (pl.every ? tickerPages : [...new Set(pl.screens.map((s) => s.path))]);

// 3a. Aucune déclaration ne ment.
for (const pl of places) {
  for (const s of pl.screens) {
    if (!reached.has(s.path)) errors.push(`${pl.where} : écran ${s.path} absent du registre de main.jsx`);
    if (s.panel) {
      const src = PANEL_SOURCES[s.path];
      const text = src ? readFileSync(join(ROOT, src), 'utf8') : '';
      if (!new RegExp(`(?:id|key): '${s.panel}'`).test(text)) {
        errors.push(`${pl.where} : sous-onglet local « ${s.panel} » introuvable pour ${s.path}`);
      }
    }
  }
  for (const v of pl.views ?? []) {
    if (!pl.screens.some((s) => s.path === v.screen)) {
      errors.push(`${pl.where}/${v.key} : la vue monte ${v.screen}, que son sous-onglet ne déclare pas`);
    }
  }
  if (pl.screens.length === 0 && pl.backRoutes.length > 0) {
    errors.push(`${pl.where} : routes déclarées sans écran qui les lise`);
  }
  const pages = coveredBy(pl);
  for (const r of pl.backRoutes) {
    const hit = pages.filter((p) => reached.get(p)?.has(r));
    if (pl.every ? hit.length !== pages.length : hit.length === 0) {
      errors.push(`${pl.where} : ${r} déclarée, atteinte par ${hit.length}/${pages.length} de ses écrans`);
    }
  }
}
for (const r of SHELL.backRoutes) {
  const missing = pagePaths.filter((p) => !reached.get(p).has(r));
  if (missing.length) errors.push(`coquille : ${r} non atteinte par ${missing.join(', ')}`);
}

// 3b. Chaque écran a une place, et ce qu'il lit est placé.
const placedScreens = new Set(places.flatMap((pl) => coveredBy(pl)));
const unplaced = [];
for (const page of pagePaths) {
  if (has(REMOVED_SCREENS, page)) {
    if (!String(REMOVED_SCREENS[page]).trim()) errors.push(`écran supprimé sans motif : ${page}`);
    continue;
  }
  if (!placedScreens.has(page)) {
    errors.push(`écran sans place au manifeste ni motif de suppression : ${page}`);
    continue;
  }
  const declared = new Set(SHELL.backRoutes);
  for (const pl of places) if (coveredBy(pl).includes(page)) for (const r of pl.backRoutes) declared.add(r);
  for (const r of reached.get(page)) if (!declared.has(r)) unplaced.push(`${r} (${page})`);
}
// F1-c : un écran supprimé a quitté le code ; son adresse, elle, redirige.
for (const page of Object.keys(REMOVED_SCREENS)) {
  if (reached.has(page)) errors.push(`écran supprimé encore au registre de main.jsx : ${page}`);
  const target = legacyToNew(page);
  if (!target || !resolveLocation(target)) errors.push(`écran supprimé ${page} : son adresse ne mène à aucune place`);
}

// 3c. Chaque adresse d'aujourd'hui mène à la place de son écran.
// Exception unique : la racine `/` devient l'accueil Recherche (spec du labo),
// son contenu (cartes de positions) étant placé ailleurs.
const sameScreen = (loc, page) => {
  const tab = NAV.find((t) => t.key === loc.tab);
  const subs = loc.symbol ? tab.tickerSubs : tab.subs;
  const subKey = loc.sub ?? resolveLocation(defaultPath(loc.tab, loc.symbol))?.sub;
  const sub = subs.find((s) => s.key === subKey);
  // Une vue ne monte que SON écran : Détention › Gouvernance, pas Smart Money.
  // (Sous-onglet nu : le routeur mène à sa première vue.)
  const viewKey = loc.view ?? sub?.views?.[0]?.key;
  const view = sub?.views?.find((v) => v.key === viewKey);
  const screens = view ? [view.screen] : (sub?.screens ?? []).map((s) => s.path);
  return page === '/ticker/:symbol' ? screens.length > 0 : screens.includes(page);
};
let redirects = 0;
for (const page of pagePaths) {
  const sample = page.replace(':symbol', SAMPLE_SYMBOL);
  const target = resolveLocation(sample) ? sample : legacyToNew(sample);
  const loc = target ? resolveLocation(target) : null;
  if (!loc) {
    errors.push(`adresse ${sample} : aucune place (redirection ${target ?? 'absente'})`);
    continue;
  }
  if (target !== sample) redirects += 1;
  if (page === '/' || has(REMOVED_SCREENS, page)) continue;
  if (!sameScreen(loc, page)) errors.push(`adresse ${sample} → ${target} : l'emplacement ne monte pas cet écran`);
}

// --- 4. Exclusions et comptes -----------------------------------------------
for (const [route, motif] of Object.entries(EXCLUDED_ROUTES)) {
  if (typeof motif !== 'string' || motif.trim() === '') errors.push(`exclusion sans motif : ${route}`);
  if (!backSet.has(route)) errors.push(`exclusion absente du back : ${route}`);
  if (displayed.has(route)) errors.push(`route à la fois affichée et exclue : ${route}`);
}

// Une ligne de file se nomme comme dans `docs/chantiers.md` du back : R36-2, F17.
const QUEUE_LINE = /\b(?:R\d+-\d+[a-z0-9-]*|F\d+[a-z0-9-]*)\b/;
for (const [route, motif] of Object.entries(PENDING_ROUTES)) {
  if (typeof motif !== 'string' || motif.trim() === '') errors.push(`route en attente sans motif : ${route}`);
  else if (!QUEUE_LINE.test(motif)) errors.push(`route en attente sans ligne de file nommee : ${route}`);
  if (!backSet.has(route)) errors.push(`route en attente absente du back : ${route}`);
  if (has(EXCLUDED_ROUTES, route)) errors.push(`route a la fois exclue et en attente : ${route}`);
  if (displayed.has(route)) errors.push(`route en attente deja affichee, la retirer de PENDING_ROUTES : ${route}`);
}

const excluded = back.filter((r) => has(EXCLUDED_ROUTES, r));
const pending = back.filter((r) => has(PENDING_ROUTES, r) && !displayed.has(r) && !has(EXCLUDED_ROUTES, r));
const shown = back.filter((r) => displayed.has(r));
const orphans = back.filter((r) => !displayed.has(r) && !has(EXCLUDED_ROUTES, r) && !has(PENDING_ROUTES, r));

console.log(`gel du back : ${back.length} routes (${fixture._provenance.back_commit.slice(0, 7)})`);
console.log(`ecrans du registre de main.jsx : ${pagePaths.length}, dont ${redirects} rediriges et ${Object.keys(REMOVED_SCREENS).length} supprime(s)`);
console.log(`affichees : ${shown.length} / exclues : ${excluded.length} / en attente : ${pending.length} / orphelines : ${orphans.length}`);
for (const r of pending) console.log(`  en attente : ${r}`);
if (orphans.length) {
  console.log('orphelines :');
  for (const r of orphans) console.log(`  ${r}`);
}
console.log(`non placees : ${unplaced.length}`);
for (const r of unplaced) console.log(`  ${r}`);

if (shown.length + excluded.length + pending.length + orphans.length !== back.length) {
  errors.push('les comptes ne bouclent pas sur le total du back');
}
if (strict && orphans.length) errors.push(`--strict : ${orphans.length} route(s) orpheline(s)`);
if (strict && unplaced.length) errors.push(`--strict : ${unplaced.length} route(s) non placee(s)`);

if (errors.length) {
  for (const e of errors) console.error(`ECHEC : ${e}`);
  process.exit(1);
}
console.log(strict ? 'OK (strict)' : 'OK (non strict : orphelines et non placees tolerees)');
