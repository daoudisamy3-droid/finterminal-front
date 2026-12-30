import { Suspense, useState } from 'react';
import { describe, it, expect } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, matchRoutes, useLocation, useNavigate, useRoutes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NAV } from '../src/navigation/manifest.js';
import { legacyToNew } from '../src/navigation/legacyRedirects.js';
import { buildRoutes, mountedScreens, TICKER_LAYOUT } from '../src/navigation/routes.jsx';

// Registre factice : un écran par adresse d'aujourd'hui, qui s'affiche par son
// nom et son sous-onglet local. Les vraies pages ne sont pas chargées ici.
const KEYS = [
  '/', '/portfolio', '/markets', '/screener', '/macro', '/news', '/fonds', '/exclusions', '/outils',
  ...['overview', 'prices', 'risk', 'fundamentals', 'quality', 'valuation', 'smart-money', 'governance',
    'halal', 'analysts', 'calendar', 'news'].map((t) => `${TICKER_LAYOUT}/${t}`),
];
const fake = (name) => function Fake({ panel, view }) {
  return <p data-testid="ecran" data-vue={view ?? ''}>{panel ? `${name}#${panel}` : name}</p>;
};
const SCREENS = Object.fromEntries(KEYS.map((k) => [k, fake(k)]));
SCREENS[TICKER_LAYOUT] = function Layout() {
  return <div data-testid="fiche"><Outlet /></div>;
};
const routes = buildRoutes(SCREENS);

function Where() {
  const { pathname, search, hash } = useLocation();
  return <output data-testid="adresse">{`${pathname}${search}${hash}`}</output>;
}
function App() {
  return <>{useRoutes(routes)}<Where /></>;
}
// Table à plat, sans la coquille (F1-d : elle se teste dans shell.test.jsx).
// « Page introuvable » se charge à la demande : un `Suspense`, comme dans main.jsx.
const at = (path) => render(
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}>
      <Suspense fallback={<p>attente</p>}><App /></Suspense>
    </MemoryRouter>
  </QueryClientProvider>
);
const shown = () => screen.queryAllByTestId('ecran').map((e) => e.textContent);
const address = () => screen.getByTestId('adresse').textContent;

// Toutes les adresses du manifeste, la fiche sur RIO.
const addresses = [];
for (const tab of NAV) {
  const groups = [[tab.path, tab.subs]];
  if (tab.ticker) groups.push([`${tab.path}/RIO`, tab.tickerSubs]);
  for (const [base, subs] of groups) {
    for (const sub of subs) {
      if (sub.views?.length) for (const v of sub.views) addresses.push([`${base}/${sub.key}/${v.key}`, sub, v]);
      else addresses.push([`${base}/${sub.key}`, sub, null]);
    }
  }
}

describe('table déduite du manifeste', () => {
  it('chaque adresse du manifeste a sa route, jamais la route « * »', () => {
    // 1 accueil Recherche + 25 places de fiche + 35 sous-onglets des huit autres
    // onglets. F2-a : Valorisation 1 → 5 vues, Risque 1 → 2, Analystes 1 → 3.
    // F2-b : + Marchés › Aperçu (une place de plus, aucune retirée).
    // F2-e : + Macro › Séries (une place de plus, aucune retirée).
    // F2-i : + Actualités › Mes titres et › Dépôts (deux places de plus, aucune retirée).
    // R2-3 : + Financiers › Trimestres 10-Q (une place de plus, aucune retirée).
    // R34-2 : + Financiers › Tels que publiés (une place de plus, aucune retirée).
    // R35-2 : + Financiers › Segments et zones (une place de plus, aucune retirée).
    // F52 : + Portefeuille › Fiscalité (une place de plus, aucune retirée).
    // F114 : + Outils › Signaux publiés (une place de plus, aucune retirée).
    // F118 : + Actualités › Note du matin (une place de plus, aucune retirée).
    // F120 : + Actualités › Agenda (une place de plus, aucune retirée).
    // F129 : + Événements › Réactions (une place de plus, aucune retirée).
    // R131 : + Macro › Pays (une place de plus, aucune retirée).
    // F188 : + Financiers › À une date (une place de plus, aucune retirée).
    expect(addresses.length).toBe(75);
    for (const [path] of addresses) {
      const m = matchRoutes(routes, path);
      expect(m, path).not.toBeNull();
      expect(m.at(-1).route.path, path).not.toBe('*');
    }
  });

  it.each(addresses.map(([p, sub, view]) => [p, sub, view]))('%s monte les écrans de sa place', (path, sub, view) => {
    at(path);
    const expected = mountedScreens(sub, view).map((p) => {
      const panel = sub.screens.find((s) => s.path === p && s.panel)?.panel;
      return panel ? `${p}#${panel}` : p;
    });
    expect(shown()).toEqual(expected);
    expect(address()).toBe(path);
    // F1-e : une vue passe SA clé à son écran, qui ne monte que ce panneau ;
    // un sous-onglet sans vue n'en passe aucune.
    const vues = screen.queryAllByTestId('ecran').map((e) => e.dataset.vue);
    expect(vues).toEqual(expected.map(() => view?.key ?? ''));
  });

  it('les cinq vues Smart Money de Détention donnent cinq clés distinctes au même écran', () => {
    const detention = NAV[0].tickerSubs.find((s) => s.key === 'detention');
    const keys = detention.views.filter((v) => v.screen === `${TICKER_LAYOUT}/smart-money`).map((v) => v.key);
    expect(keys).toEqual(['inities', 'institutions', 'vente-a-decouvert', 'hors-bourse', 'blocs']);
    for (const k of keys) {
      at(`/actions/RIO/detention/${k}`);
      expect(screen.getByTestId('ecran').dataset.vue).toBe(k);
      document.body.innerHTML = '';
    }
  });

  it('la Synthèse d’une fiche monte la Vue d’ensemble puis Halal', () => {
    at('/actions/RIO/synthese');
    expect(shown()).toEqual([`${TICKER_LAYOUT}/overview`, `${TICKER_LAYOUT}/halal`]);
    expect(screen.getByTestId('fiche')).toBeTruthy();
  });

  it('Détention › Gouvernance monte la gouvernance, pas Smart Money', () => {
    at('/actions/RIO/detention/gouvernance');
    expect(shown()).toEqual([`${TICKER_LAYOUT}/governance`]);
  });

  it('un sous-onglet local passe à la page : Marchés › Secteurs', () => {
    at('/marches/secteurs');
    expect(shown()).toEqual(['/markets#sectors']);
  });

  it('changer de sous-onglet sur le même écran ne le remonte pas : les filtres du Screener survivent', () => {
    // F1-f : la page lit sa vue dans l'adresse ; ce qu'elle a saisi (un
    // `useState`) doit survivre à /screener/us -> /screener/monde -> /screener/us.
    let mounts = 0;
    const Stateful = ({ panel }) => {
      const [n] = useState(() => ++mounts);
      return <p data-testid="ecran">{`instance ${n} #${panel}`}</p>;
    };
    const table = buildRoutes({ ...SCREENS, '/screener': Stateful });
    function Nav() {
      const go = useNavigate();
      return ['/screener/monde', '/screener/us', '/marches/devises'].map((to) => (
        <button key={to} type="button" onClick={() => go(to)}>{to}</button>
      ));
    }
    function Table() {
      return <>{useRoutes(table)}<Nav /></>;
    }
    render(
      <MemoryRouter initialEntries={['/screener/us']}>
        <Suspense fallback={null}><Table /></Suspense>
      </MemoryRouter>
    );
    expect(shown()).toEqual(['instance 1 #filters']);
    act(() => screen.getByText('/screener/monde').click());
    expect(shown()).toEqual(['instance 1 #global']);
    act(() => screen.getByText('/screener/us').click());
    expect(shown()).toEqual(['instance 1 #filters']);
    act(() => screen.getByText('/marches/devises').click());
    expect(shown()).toEqual(['/markets#forex']);
  });

  it('un écran absent du registre fait échouer la construction', () => {
    const { ['/macro']: _omis, ...incomplet } = SCREENS;
    expect(() => buildRoutes(incomplet)).toThrow(/\/macro/);
  });
});

describe('adresses nues', () => {
  it.each([
    // F2-b : l'Aperçu (indices puis mouvements du jour) est le premier sous-onglet.
    ['/marches', '/marches/apercu'],
    ['/fonds', '/fonds/livre'],
    ['/screener', '/screener/us'],
    ['/actions/RIO', '/actions/RIO/synthese'],
    ['/actions/RIO/financiers', '/actions/RIO/financiers/etats'],
    ['/actions/aixa.de/detention', '/actions/aixa.de/detention/inities'],
  ])('%s → %s', (from, to) => {
    at(from);
    expect(address()).toBe(to);
  });

  it('/actions est l’accueil Recherche, sans redirection', () => {
    at('/actions');
    expect(address()).toBe('/actions');
    expect(shown()).toEqual(['/']);
  });
});

describe('anciennes adresses', () => {
  it.each([
    '/', '/portfolio', '/markets', '/news', '/monde', '/ticker/RIO',
    ...['overview', 'prices', 'risk', 'fundamentals', 'quality', 'valuation', 'smart-money', 'governance',
      'halal', 'analysts', 'calendar', 'news'].map((t) => `/ticker/RIO/${t}`),
  ])('%s mène à legacyToNew', (old) => {
    at(old);
    expect(address()).toBe(legacyToNew(old));
  });

  it.each(['overview', 'prices', 'risk', 'fundamentals', 'quality', 'valuation', 'smart-money', 'governance',
    'halal', 'analysts', 'calendar', 'news'])('l’ancien onglet %s monte CET écran à sa nouvelle place', (t) => {
    at(`/ticker/RIO/${t}`);
    expect(shown()).toContain(`${TICKER_LAYOUT}/${t}`);
  });

  // F1-f-2 : le formulaire #nouvelle vit sous Transactions, son ancre y mène.
  it.each([
    ['/portfolio?x=1#nouvelle', '/portefeuille/transactions?x=1#nouvelle'],
    ['/portfolio?x=1#haut', '/portefeuille/synthese?x=1#haut'],
  ])('la requête et l’ancre suivent la redirection : %s', (from, to) => {
    at(from);
    expect(address()).toBe(to);
  });

  it('`matchRoutes` laisse une ancienne adresse à la route « * »', () => {
    expect(matchRoutes(routes, '/ticker/RIO/valuation').at(-1).route.path).toBe('*');
  });
});

describe('adresse inconnue', () => {
  it.each(['/actions/RIO/inexistant/xx', '/inexistant', '/marches/indices/x'])('%s : Page introuvable', async (p) => {
    at(p);
    expect(await screen.findByText('Page introuvable', {}, { timeout: 5000 })).toBeTruthy();
    expect(shown()).toEqual([]);
  });
});
