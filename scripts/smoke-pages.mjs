/**
 * Test « vrai navigateur » : ouvre chaque page du terminal dans Chromium et
 * échoue si l'une d'elles plante.
 *
 * Les `check:*` testent la logique en fonctions pures, et `npm run build` la
 * syntaxe. Aucun des deux ne voit un écran blanc : un composant qui lève au
 * rendu, une importation qui manque à l'exécution, une route qui ne monte rien.
 * Ce script le voit.
 *
 * Ce qui est un ÉCHEC :
 *   - une exception JavaScript non rattrapée dans la page (`pageerror`) ;
 *   - une page dont la racine React ne monte rien (écran blanc : moins de 10 éléments) ;
 *   - une page qui ne charge pas du tout.
 * Ce qui N'EST PAS un échec : une requête vers le back qui échoue. En CI il n'y a
 * pas de back joignable (ni la clé, ni l'origine CORS) : chaque page doit alors
 * afficher son état d'erreur, et c'est justement ce qu'on vérifie qu'elle fait
 * sans planter.
 *
 * Usage :
 *   npm run smoke                                   # build déjà fait, sert dist/ lui-même
 *   node scripts/smoke-pages.mjs --base https://… --captures dossier [--pages /,/macro]
 *
 * `--base` vise un front déjà servi (la production, après une fusion) ;
 * `--captures` enregistre une capture pleine page par page visitée.
 * Code de sortie : 0 si tout passe, 1 sinon. Lire le CODE, pas le texte.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { NAV, defaultPath } from '../src/navigation/manifest.js';
import { legacyToNew } from '../src/navigation/legacyRedirects.js';

// F1-c : les adresses viennent du MANIFESTE (chaque onglet nu, chaque
// sous-onglet, chaque vue ; la fiche sur AAPL), plus les anciennes adresses,
// qui doivent rediriger sans planter. `check:lazy-routes` vérifie que chaque
// écran du registre de main.jsx y a son ancienne adresse.
const SYMBOLE = 'AAPL';
export function manifestAddresses() {
  const out = [];
  for (const tab of NAV) {
    out.push(tab.path);
    const groups = [[tab.path, tab.subs]];
    if (tab.ticker) groups.push([`${tab.path}/${SYMBOLE}`, tab.tickerSubs]);
    for (const [base, subs] of groups) {
      for (const sub of subs) {
        if (sub.views?.length) for (const v of sub.views) out.push(`${base}/${sub.key}/${v.key}`);
        else out.push(`${base}/${sub.key}`);
      }
    }
  }
  return out;
}
const ONGLETS = ['overview', 'prices', 'risk', 'fundamentals', 'quality', 'valuation',
  'smart-money', 'governance', 'halal', 'analysts', 'calendar', 'news'];
const ANCIENNES = ['/', '/portfolio', '/markets', '/screener', '/macro', '/monde', '/news', '/fonds', '/exclusions', '/outils',
  `/ticker/${SYMBOLE}`, ...ONGLETS.map((o) => `/ticker/${SYMBOLE}/${o}`)];
const INCONNUE = '/adresse-inexistante';
// F2-h : la granularité des bougies vit dans la requête (`?bougie=`), pas dans
// le manifeste ; ces deux adresses font rendre la branche intraday du graphique.
const AVEC_REQUETE = ['1h', '4h', 'semaine', 'mois'].map((b) => `/actions/${SYMBOLE}/cours?bougie=${b}`);
export const PAGES = [...new Set([...manifestAddresses(), ...ANCIENNES, ...AVEC_REQUETE, INCONNUE])];

// Où une adresse doit aboutir après redirection (préfixe du chemin final).
function attendu(adresse) {
  if (adresse === INCONNUE) return null;
  const chemin = adresse.split('?')[0];
  const ancienne = legacyToNew(chemin);
  if (ancienne) return ancienne;
  const tab = NAV.find((t) => t.path === chemin);
  return tab ? defaultPath(tab.key) : chemin;
}

function arg(nom) {
  const i = process.argv.indexOf(`--${nom}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function attendre(url, delaiMs) {
  const fin = Date.now() + delaiMs;
  while (Date.now() < fin) {
    try { if ((await fetch(url)).ok) return; } catch { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`le serveur ${url} n'a pas répondu en ${delaiMs / 1000} s`);
}

async function main() {
  let base = arg('base');
  const captures = arg('captures');
  const pages = arg('pages') ? arg('pages').split(',') : PAGES;
  let serveur;
  if (!base) {
    base = 'http://localhost:4173';
    serveur = spawn('npx vite preview --port 4173 --strictPort', { shell: true, stdio: 'ignore' });
    await attendre(base, 60_000);
  }
  if (captures) mkdirSync(captures, { recursive: true });

  const navigateur = await chromium.launch();
  const echecs = [];
  // F1-c : quatre onglets de navigateur à la fois, la liste ayant passé de 22 à
  // plus de 80 adresses. Chacun a sa page, donc ses erreurs à lui.
  const file = [...pages];
  async function ouvrier() {
    for (let chemin = file.shift(); chemin !== undefined; chemin = file.shift()) {
      const page = await navigateur.newPage({ viewport: { width: 1440, height: 900 } });
      const erreurs = [];
      page.on('pageerror', (e) => erreurs.push(e.message));
      try {
        await page.goto(base + chemin, { waitUntil: 'domcontentloaded', timeout: 45_000 });
        await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
        await page.waitForTimeout(1500);
        // Une page sans back peut n'afficher presque aucun texte (l'accueil, le cadre de /monde) :
        // l'écran blanc se reconnaît à une racine React sans éléments, pas à un texte court.
        const elements = await page.locator('#root *').count();
        if (elements < 10) erreurs.push(`écran blanc (racine : ${elements} éléments)`);
        // F1-c : la redirection a mené à sa place, et l'inconnue le dit.
        const fin = decodeURIComponent(new URL(page.url()).pathname);
        const vise = attendu(chemin);
        if (vise && !fin.startsWith(vise)) erreurs.push(`aboutit à ${fin} au lieu de ${vise}`);
        if (!vise && (await page.getByText('Page introuvable').count()) === 0) erreurs.push('adresse inconnue sans « Page introuvable »');
        if (captures) {
          // `?` et `=` (F2-h) sont interdits dans un nom de fichier Windows.
          const nom = chemin.replace(/^\//, '').replace(/[/?=&]/g, '_') || 'accueil';
          await page.screenshot({ path: join(captures, `${nom}.png`), fullPage: true });
        }
      } catch (e) {
        erreurs.push(`chargement impossible : ${e.message.split('\n')[0]}`);
      }
      console.log(`${erreurs.length ? 'ÉCHEC' : 'ok   '} ${chemin}${erreurs.length ? ' — ' + erreurs.join(' | ') : ''}`);
      if (erreurs.length) echecs.push(chemin);
      await page.close();
    }
  }
  try {
    await Promise.all([ouvrier(), ouvrier(), ouvrier(), ouvrier()]);
  } finally {
    await navigateur.close();
    if (serveur) serveur.kill();
  }
  console.log(`\n${pages.length - echecs.length}/${pages.length} pages sans plantage`);
  process.exit(echecs.length ? 1 : 0);
}

// Lancé directement : le smoke. Importé (`check:lazy-routes`) : la liste seule.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
