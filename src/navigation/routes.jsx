// Table de routes DÉDUITE du manifeste (F1-c, porté de la tâche 5 du labo).
//
// L'arborescence n'est écrite qu'une fois, dans `manifest.js`. Ici ne vit que
// la règle qui en fait des routes : chaque adresse du manifeste monte les
// `screens` de sa place, pris dans le registre des écrans de `main.jsx` (où
// chaque écran reste chargé à la demande, F16). Le registre est passé en
// paramètre : ce module n'importe aucune page, et les tests le rejouent avec
// des écrans factices.
//
// Ce que la règle décide :
//   - une vue monte SON écran (`view.screen`) et lui passe sa clé (`view`,
//     F1-e), l'écran n'en rendant que le panneau ; un sous-onglet sans vue monte
//     tous les siens, l'un sous l'autre (Synthèse = Vue d'ensemble puis Halal) ;
//   - un écran à sous-onglets reçoit le sien (`panel`) : `/marches/secteurs`
//     ouvre Marchés sur Secteurs. Depuis F1-f, Marchés et Screener n'ont plus
//     de barre à eux, le Portefeuille non plus depuis F1-f-2, et Macro,
//     Actualités, Fonds et Outils montent leur seul sous-onglet depuis F1-f-3 :
//     la coquille porte la seule barre, et un clic change l'adresse.
//     D'un sous-onglet à l'autre, un écran identique n'est PAS remonté ;
//   - un onglet nu mène à son premier sous-onglet, un sous-onglet nu à sa
//     première vue, une fiche nue à sa Synthèse ;
//   - toute autre adresse passe par `legacyToNew` (les 23 adresses
//     d'aujourd'hui) et sinon affiche « Page introuvable », jamais une page blanche.
//
// Un écran nommé au manifeste et absent du registre fait ÉCHOUER la
// construction : une place ne retombe jamais en silence sur l'écran d'une autre.

import { Fragment, lazy } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { NAV, defaultPath } from './manifest.js';
import { legacyToNew } from './legacyRedirects.js';

// À la demande, comme tout écran (F16) : importé tel quel, il tirait la barre
// du haut et sa recherche dans le fichier d'entrée.
const NotFound = lazy(() => import('../components/layout/NotFound.jsx'));

// L'écran de mise en page d'une fiche (en-tête, barre d'onglets, `Outlet`).
export const TICKER_LAYOUT = '/ticker/:symbol';

/** Chemins (au registre) des écrans qu'une place monte, dans l'ordre. */
export function mountedScreens(sub, view) {
  if (view) return [view.screen];
  return [...new Set((sub.screens ?? []).map((s) => s.path))];
}

function placeElement(screens, sub, view, address) {
  const paths = mountedScreens(sub, view);
  if (paths.length === 0) throw new Error(`${address} : aucun écran à monter`);
  const missing = paths.filter((p) => !screens[p]);
  if (missing.length) throw new Error(`${address} : écran absent du registre : ${missing.join(', ')}`);
  return (
    // La clé est la liste des écrans montés, PAS l'adresse (F1-f) : passer de
    // /screener/us à /screener/monde garde la même instance de la page, qui
    // lit sa vue dans `panel` à chaque rendu — les filtres saisis survivent.
    // Avant, la clé était l'adresse et remontait la page à chaque sous-onglet,
    // parce que les pages copiaient `panel` dans un `useState`.
    <Fragment key={paths.join('+')}>
      {paths.map((p) => {
        const Screen = screens[p];
        const panel = sub.screens.find((s) => s.path === p && s.panel)?.panel;
        // F1-e : une vue passe sa clé, l'écran n'en monte que le panneau (et ses
        // seules requêtes) — Détention › Initiés n'appelle plus que /insiders.
        const extra = { ...(panel ? { panel } : {}), ...(view ? { view: view.key } : {}) };
        return <Screen key={p} {...extra} />;
      })}
    </Fragment>
  );
}

const redirect = (to) => ({ index: true, element: <Navigate to={to} replace /> });

function subRoute(screens, sub, base) {
  const address = `${base}/${sub.key}`;
  if (!sub.views?.length) return { path: sub.key, element: placeElement(screens, sub, null, address) };
  return {
    path: sub.key,
    children: [
      redirect(sub.views[0].key),
      ...sub.views.map((view) => ({
        path: view.key,
        element: placeElement(screens, sub, view, `${address}/${view.key}`),
      })),
    ],
  };
}

// `/actions/RIO` : fiche nue -> sa Synthèse, en gardant le symbole tel quel.
function TickerDefault({ tabKey }) {
  const { symbol } = useParams();
  return <Navigate to={defaultPath(tabKey, symbol)} replace />;
}

function tabRoute(screens, tab) {
  if (!tab.ticker) {
    return {
      path: tab.path,
      children: [redirect(defaultPath(tab.key)), ...tab.subs.map((sub) => subRoute(screens, sub, tab.path))],
    };
  }
  const Layout = screens[TICKER_LAYOUT];
  if (!Layout) throw new Error(`écran absent du registre : ${TICKER_LAYOUT}`);
  const home = tab.subs[0];
  return {
    path: tab.path,
    children: [
      // `/actions` : l'accueil de l'onglet, sans redirection (defaultPath le vise).
      { index: true, element: placeElement(screens, home, null, tab.path) },
      ...tab.subs.map((sub) => subRoute(screens, sub, tab.path)),
      {
        path: ':symbol',
        element: <Layout />,
        children: [
          { index: true, element: <TickerDefault tabKey={tab.key} /> },
          ...tab.tickerSubs.map((sub) => subRoute(screens, sub, `${tab.path}/:symbol`)),
        ],
      },
    ],
  };
}

// Ancienne adresse -> nouvelle, en gardant la requête et l'ancre que
// `legacyToNew` laisse tomber (`/portfolio#nouvelle` ouvre toujours le
// formulaire, sous Transactions depuis F1-f-2). Sinon : « Page introuvable ».
export function LegacyOrNotFound() {
  const { pathname, search, hash } = useLocation();
  const target = legacyToNew(pathname, hash);
  if (target) return <Navigate to={`${target}${search}${hash}`} replace />;
  return <NotFound />;
}

/**
 * Table de routes de l'application, pour `useRoutes`. `Shell` (F1-d) est la
 * coquille terminal : une route de mise en page sans chemin qui englobe TOUTES
 * les adresses, « Page introuvable » comprise, et rend chacune dans son
 * `<Outlet/>`. Sans `Shell` (les tests de la table), les routes sont à plat.
 */
export function buildRoutes(screens, Shell = null) {
  const routes = [
    { path: '/', element: <LegacyOrNotFound /> },
    ...NAV.map((tab) => tabRoute(screens, tab)),
    { path: '*', element: <LegacyOrNotFound /> },
  ];
  return Shell ? [{ element: <Shell />, children: routes }] : routes;
}
