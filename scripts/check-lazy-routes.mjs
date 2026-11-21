/**
 * F16 : chaque écran se charge à la demande. Ce que ce contrôle refuse :
 *   - un import STATIQUE d'une page dans main.jsx (il remet l'écran dans le
 *     fichier d'entrée, et le build ne s'en plaint pas : il avertit déjà d'un
 *     fichier trop gros) ;
 *   - un écran du registre (`SCREENS`, F1-c) qui ne soit pas déclaré par
 *     `lazy(() => import(...))` ;
 *   - un import statique de page dans la table de routes (`navigation/routes.jsx`) ;
 *   - une adresse du manifeste, ou l'ancienne adresse d'un écran, absente de
 *     `PAGES` dans scripts/smoke-pages.mjs ;
 *   - un état d'attente ou d'échec de chargement qui ne soit pas en français.
 * Code de sortie : 0 si tout passe, 1 sinon.
 */
import { readFileSync } from 'node:fs';
import { PAGES, manifestAddresses } from './smoke-pages.mjs';

const main = readFileSync('src/main.jsx', 'utf8');
const table = readFileSync('src/navigation/routes.jsx', 'utf8');
const attente = readFileSync('src/components/layout/RouteFallback.jsx', 'utf8');
const garde = readFileSync('src/components/layout/RouteErrorBoundary.jsx', 'utf8');
const fiche = readFileSync('src/pages/TickerPage.jsx', 'utf8');

let ok = 0;
let ko = 0;
function verifie(condition, libelle) {
  if (condition) { ok += 1; } else { ko += 1; console.log(`ÉCHEC ${libelle}`); }
}

// Les imports de pages : tous dynamiques.
const statiques = [...main.matchAll(/^import\s+[^;]*from\s+'\.\/pages\/[^']+';/gm)];
verifie(statiques.length === 0, `import statique d'une page dans main.jsx : ${statiques.map((m) => m[0]).join(' | ')}`);

const lazies = [...main.matchAll(/^const\s+(\w+)\s*=\s*lazy\(\(\)\s*=>\s*import\('\.\/pages\/([^']+)'\)\);$/gm)];
const noms = lazies.map((m) => m[1]);
verifie(noms.length === new Set(noms).size, 'un composant lazy est déclaré deux fois');
// 22 depuis F1-c : Monde est retirée (10 pages + 12 onglets).
verifie(noms.length >= 22, `au moins 22 écrans en lazy (10 pages + 12 onglets), trouvés : ${noms.length}`);

// Chaque écran du registre vient d'un lazy, et chaque lazy est au registre.
const bloc = main.match(/const SCREENS = \{([\s\S]*?)\n\};/);
verifie(bloc != null, 'main.jsx : registre SCREENS introuvable');
const registre = bloc ? [...bloc[1].matchAll(/^\s*'([^']+)':\s*(\w+),$/gm)].map((m) => ({ adresse: m[1], nom: m[2] })) : [];
const montes = registre.map((e) => e.nom);
for (const n of new Set(montes)) verifie(noms.includes(n), `le registre monte ${n}, qui n'est pas déclaré par lazy`);
for (const n of noms) verifie(montes.includes(n), `${n} est déclaré par lazy mais n'est pas au registre`);
// F1-d : la coquille terminal est passée à la table et englobe chaque adresse.
verifie(/const routes = buildRoutes\(SCREENS, AppShell\);/.test(main) && /useRoutes\(routes\)/.test(main), 'main.jsx : les routes ne sont pas déduites du registre');
verifie(/^import AppShell from '\.\/components\/shell\/AppShell';$/m.test(main), 'main.jsx : la coquille n\'est pas importée');
// L'attente d'un écran reste dans la zone de contenu de la coquille.
verifie(/<Suspense\s+fallback=\{<RouteFallback \/>\}>\s*<Outlet \/>/.test(readFileSync('src/components/shell/AppShell.jsx', 'utf8')), 'AppShell : l\'écran n\'est pas dans un Suspense à lui');

// La table de routes ne charge aucune page elle-même : elle reçoit le registre.
verifie(!/from '\.\.\/pages\//.test(table), 'routes.jsx : import statique d\'une page');

// Une attente englobe les routes, une autre l'onglet de fiche, et une garde l'échec de chargement.
verifie(/<Suspense\s+fallback=\{<RouteFallback plein \/>\}>/.test(main), 'main.jsx : pas de Suspense autour des routes');
verifie(/<RouteErrorBoundary>/.test(main), 'main.jsx : pas de garde contre un fichier qui n\'arrive pas');
verifie(/<Suspense\s+fallback=\{<RouteFallback \/>\}>\s*<Outlet \/>/.test(fiche), 'TickerPage : les onglets ne sont pas dans un Suspense à eux');

// Chaque adresse du manifeste est visitée par le smoke, et l'ancienne adresse
// de chaque écran aussi (elle doit rediriger sans planter).
for (const c of manifestAddresses()) verifie(PAGES.includes(c), `l'adresse ${c} n'est pas dans PAGES du smoke`);
for (const { adresse } of registre) {
  const c = adresse.replace(':symbol', 'AAPL');
  verifie(PAGES.includes(c), `l'ancienne adresse ${c} n'est pas dans PAGES du smoke`);
}

// Libellés en français, jamais d'identifiant technique.
verifie(attente.includes('Chargement de la page'), 'RouteFallback : libellé d\'attente absent');
verifie(garde.includes('Recharger la page') && garde.includes('pas pu être chargée'), 'RouteErrorBoundary : libellés absents');
verifie(!/\bLoading\b|\bReload\b|Something went wrong|Try again/.test(attente + garde), 'un libellé anglais dans les états de chargement');

console.log(`${ko === 0 ? 'OK' : 'ÉCHEC'} — ${ok}/${ok + ko} vérifications passent`);
process.exit(ko === 0 ? 0 : 1);
