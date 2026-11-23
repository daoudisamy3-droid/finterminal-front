// F3-f : les titres récents du rail UNIVERS. Le réseau est simulé ICI SEULEMENT
// (`vi.mock` de `lib/api`) ; la coquille est montée avec la vraie table de routes.
import { Suspense } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchHealth: vi.fn(),
  fetchPortfolioSummary: vi.fn(),
  fetchWatchlist: vi.fn(),
  fetchSymbolSearch: vi.fn(),
  fetchMarketsIndices: vi.fn(),
  fetchMarketsForex: vi.fn(),
  fetchMarketsCommodities: vi.fn(),
}));

import * as api from '../src/lib/api';
import TAPE from '../scripts/fixtures/markets_tape_2026_11_23.json';
import AppShell from '../src/components/shell/AppShell';
import { buildRoutes, TICKER_LAYOUT } from '../src/navigation/routes.jsx';
import { useUiStore } from '../src/stores/uiStore';
import { RECENTS_MAX, normalizeRecents, pushRecent } from '../src/utils/recents';

const KEYS = [
  '/', '/portfolio', '/markets', '/screener', '/macro', '/news', '/fonds', '/exclusions', '/outils',
  ...['overview', 'prices', 'risk', 'fundamentals', 'quality', 'valuation', 'smart-money', 'governance',
    'halal', 'analysts', 'calendar', 'news'].map((t) => `${TICKER_LAYOUT}/${t}`),
];
const SCREENS = Object.fromEntries(KEYS.map((k) => [k, () => <p data-testid="ecran">{k}</p>]));
SCREENS[TICKER_LAYOUT] = () => <Outlet />;
const routes = buildRoutes(SCREENS, AppShell);
const App = () => useRoutes(routes);
const at = (path) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Suspense fallback={<p>attente</p>}><App /></Suspense>
    </MemoryRouter>
  </QueryClientProvider>
);

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollIntoView ??= function scrollIntoView() {};
const wideWindow = () => {
  window.matchMedia = vi.fn(() => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
};
const recentsSection = () => screen.getByRole('heading', { name: 'RÉCENTS' }).closest('section');

beforeEach(() => {
  cleanup();
  delete window.matchMedia;
  window.localStorage.clear();
  useUiStore.setState({ recents: [] });
  vi.mocked(api.fetchHealth).mockReset().mockResolvedValue({ status: 'ok' });
  vi.mocked(api.fetchPortfolioSummary).mockReset().mockResolvedValue({ open_positions: [] });
  vi.mocked(api.fetchWatchlist).mockReset().mockResolvedValue({ items: [], total: 0, count: 0 });
  vi.mocked(api.fetchSymbolSearch).mockReset().mockResolvedValue(null);
  for (const [fn, k] of [[api.fetchMarketsIndices, 'indices'], [api.fetchMarketsForex, 'forex'], [api.fetchMarketsCommodities, 'commodities']]) {
    vi.mocked(fn).mockReset().mockResolvedValue(TAPE[k].body);
  }
});

describe('pushRecent / normalizeRecents, en fonction pure', () => {
  it('majuscules, sans doublon, plus récent en tête', () => {
    expect(pushRecent([], 'aixa.de')).toEqual(['AIXA.DE']);
    expect(pushRecent(['EOG', 'RIO'], ' rio ')).toEqual(['RIO', 'EOG']);
    expect(pushRecent(['EOG', 'RIO'], 'nvo')).toEqual(['NVO', 'EOG', 'RIO']);
  });

  it(`${RECENTS_MAX} au plus : le plus ancien sort`, () => {
    let list = [];
    for (let i = 1; i <= 10; i += 1) list = pushRecent(list, `T${i}`);
    expect(list).toHaveLength(RECENTS_MAX);
    expect(list[0]).toBe('T10');
    expect(list).not.toContain('T2');
  });

  it('un symbole vide ou non textuel ne change rien', () => {
    expect(pushRecent(['EOG'], '')).toEqual(['EOG']);
    expect(pushRecent(['EOG'], null)).toEqual(['EOG']);
    expect(pushRecent(['EOG'], 42)).toEqual(['EOG']);
  });

  it('une liste illisible du stockage est écartée, jamais devinée', () => {
    expect(normalizeRecents('EOG')).toEqual([]);
    expect(normalizeRecents(null)).toEqual([]);
    expect(normalizeRecents(['eog', 3, '', 'EOG', ' rio'])).toEqual(['EOG', 'RIO']);
  });
});

describe('la section Récents du rail', () => {
  it('vide : « Aucun titre consulté », pas de bouton', async () => {
    wideWindow();
    at('/macro/taux');
    expect(await screen.findByRole('heading', { name: 'RÉCENTS' })).toBeInTheDocument();
    expect(within(recentsSection()).getByText('Aucun titre consulté')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Effacer les récents' })).toBeNull();
  });

  it('se place entre Positions et Liste de suivi', async () => {
    wideWindow();
    at('/macro/taux');
    const titres = (await screen.findAllByRole('heading', { level: 2 })).map((h) => h.textContent);
    const i = titres.indexOf('RÉCENTS');
    expect(titres[i - 1]).toBe('POSITIONS');
    expect(titres[i + 1]).toBe('LISTE DE SUIVI');
  });

  it('une fiche ouverte entre en tête, en majuscules, et la ligne est surlignée', async () => {
    wideWindow();
    at('/actions/aixa.de/financiers/qualite');
    await waitFor(() => expect(within(recentsSection()).getByRole('link', { name: 'AIXA.DE' })).toBeInTheDocument());
    expect(within(recentsSection()).getByRole('link', { name: 'AIXA.DE' })).toHaveAttribute('aria-current', 'page');
    expect(within(recentsSection()).getByRole('link', { name: 'AIXA.DE' })).toHaveAttribute('href', '/actions/AIXA.DE/synthese');
  });

  it('les récents survivent au rechargement : ils sont écrits sous ft-ui', async () => {
    wideWindow();
    at('/actions/eog/financiers/qualite');
    await waitFor(() => expect(useUiStore.getState().recents).toEqual(['EOG']));
    expect(JSON.parse(window.localStorage.getItem('ft-ui')).state.recents).toEqual(['EOG']);
  });

  it('« Effacer les récents » vide la liste', async () => {
    wideWindow();
    useUiStore.setState({ recents: ['EOG', 'RIO'] });
    at('/macro/taux');
    const section = await waitFor(() => {
      const s = recentsSection();
      expect(within(s).getByRole('link', { name: 'EOG' })).toBeInTheDocument();
      return s;
    });
    expect(within(section).getAllByRole('link').map((l) => l.textContent)).toEqual(['EOG', 'RIO']);
    fireEvent.click(within(section).getByRole('button', { name: 'Effacer les récents' }));
    expect(within(recentsSection()).getByText('Aucun titre consulté')).toBeInTheDocument();
    expect(useUiStore.getState().recents).toEqual([]);
  });

  it('une page sans fiche ne touche pas aux récents', async () => {
    wideWindow();
    useUiStore.setState({ recents: ['EOG'] });
    at('/macro/taux');
    await screen.findByRole('heading', { name: 'RÉCENTS' });
    expect(useUiStore.getState().recents).toEqual(['EOG']);
  });
});
