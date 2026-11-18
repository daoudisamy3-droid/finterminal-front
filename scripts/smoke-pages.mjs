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
import { chromium } from 'playwright';

const ONGLETS = ['overview', 'prices', 'risk', 'fundamentals', 'quality', 'valuation',
  'smart-money', 'governance', 'halal', 'analysts', 'calendar', 'news'];
const PAGES = ['/', '/portfolio', '/markets', '/screener', '/macro', '/monde', '/news', '/fonds', '/exclusions', '/outils',
  ...ONGLETS.map((o) => `/ticker/AAPL/${o}`)];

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
  try {
    for (const chemin of pages) {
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
        if (captures) {
          const nom = chemin.replace(/^\//, '').replace(/\//g, '_') || 'accueil';
          await page.screenshot({ path: join(captures, `${nom}.png`), fullPage: true });
        }
      } catch (e) {
        erreurs.push(`chargement impossible : ${e.message.split('\n')[0]}`);
      }
      console.log(`${erreurs.length ? 'ÉCHEC' : 'ok   '} ${chemin}${erreurs.length ? ' — ' + erreurs.join(' | ') : ''}`);
      if (erreurs.length) echecs.push(chemin);
      await page.close();
    }
  } finally {
    await navigateur.close();
    if (serveur) serveur.kill();
  }
  console.log(`\n${pages.length - echecs.length}/${pages.length} pages sans plantage`);
  process.exit(echecs.length ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
