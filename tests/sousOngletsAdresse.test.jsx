// F1-f-1 (tâche 8 du labo, premier morceau) : Marchés et Screener lisent leur
// sous-onglet dans l'ADRESSE. Leur barre locale (un `useState` que l'adresse ne
// suivait pas) est retirée : la coquille porte la seule barre, et un clic y
// change l'adresse. Les panneaux sont remplacés par leur nom ; ce qui est testé,
// c'est lesquels une adresse monte, et quelles requêtes elle lance.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { pane } = vi.hoisted(() => ({
  pane: (name) => ({ default: () => <p data-testid="panneau">{name}</p> }),
}));

vi.mock('../src/components/markets/indices/IndicesTab', () => pane('indices'));
vi.mock('../src/components/markets/forex/ForexTab', () => pane('devises'));
vi.mock('../src/components/markets/commodities/CommoditiesTab', () => pane('matieres'));
vi.mock('../src/components/markets/ipo/IpoTab', () => pane('ipo'));
vi.mock('../src/components/markets/ipo/SplitsCalendarBlock', () => pane('splits'));
vi.mock('../src/components/markets/volatility/VolatilityTab', () => pane('volatilite'));
vi.mock('../src/components/markets/movers/MoversTab', () => pane('mouvements'));
vi.mock('../src/components/markets/sessions/SessionsTab', () => pane('seances'));
vi.mock('../src/components/discovery/SectorsPane', () => pane('secteurs'));
vi.mock('../src/components/markets/sectorPerformance/SectorPerformanceMap', () => pane('carte-secteurs'));
vi.mock('../src/components/discovery/SectorFundamentalsPane', () => pane('cadres-sec'));
vi.mock('../src/components/discovery/MarketValuationPane', () => pane('valorisation'));
vi.mock('../src/components/screener/InsiderClusterView', () => pane('inities'));
vi.mock('../src/components/screener/GlobalScreenerPanel', () => pane('monde'));
vi.mock('../src/components/portfolio/WatchlistSection', () => pane('watchlist'));
vi.mock('../src/components/portfolio/BenchmarkSection', () => pane('benchmark'));
vi.mock('../src/components/portfolio/OrderTicketSection', () => pane('fiche-ordre'));
vi.mock('../src/components/portfolio/SizingSection', () => pane('taille'));
vi.mock('../src/hooks/usePortfolioSummary', () => ({
  usePortfolioSummary: () => ({ isLoading: true, isError: false, data: undefined }),
}));

// Le réseau est remplacé par deux promesses qui ne se résolvent jamais : on
// compte les appels, on ne rend aucune donnée.
vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchScreener: vi.fn(() => new Promise(() => {})),
  fetchScreenerOptions: vi.fn(() => new Promise(() => {})),
}));

import MarketsPage from '../src/pages/MarketsPage';
import ScreenerPage from '../src/pages/ScreenerPage';
import PortfolioPage from '../src/pages/PortfolioPage';
import { NAV } from '../src/navigation/manifest.js';
import { fetchScreener, fetchScreenerOptions } from '../src/lib/api';

const wrap = (ui) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {ui}
  </QueryClientProvider>
);
const panes = () => screen.queryAllByTestId('panneau').map((e) => e.textContent);
const subsOf = (key) => NAV.find((t) => t.key === key).subs;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Marchés : l’adresse choisit le panneau, la page n’a plus de barre', () => {
  const expected = {
    indices: ['indices'],
    sectors: ['carte-secteurs', 'secteurs', 'cadres-sec'],
    valuation: ['valorisation'],
    forex: ['devises'],
    commodities: ['matieres'],
    ipo: ['ipo', 'splits'],
    volatility: ['volatilite'],
    movers: ['mouvements'],
    sessions: ['seances'],
  };

  it('chaque sous-onglet du manifeste a son panneau, et rien que lui', () => {
    const panels = subsOf('marches').map((s) => s.screens[0].panel);
    expect(panels).toEqual(Object.keys(expected));
    for (const panel of panels) {
      render(wrap(<MarketsPage panel={panel} />));
      expect(panes(), panel).toEqual(expected[panel]);
      cleanup();
    }
  });

  it('aucune barre locale : la coquille porte la seule', () => {
    render(wrap(<MarketsPage panel="sectors" />));
    expect(screen.queryByRole('button', { name: 'Indices' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Séances' })).toBeNull();
  });

  it('le panneau suit l’adresse sans remonter la page', () => {
    const { rerender } = render(wrap(<MarketsPage panel="indices" />));
    expect(panes()).toEqual(['indices']);
    rerender(wrap(<MarketsPage panel="forex" />));
    expect(panes()).toEqual(['devises']);
  });
});

describe('Screener : la vue vient de l’adresse, et elle seule lance ses requêtes', () => {
  it.each([
    ['global', ['monde']],
    ['insiders', ['inities']],
  ])('%s monte son panneau et ne lit ni /screener ni /screener/options', (panel, expected) => {
    render(wrap(<ScreenerPage panel={panel} />));
    expect(panes()).toEqual(expected);
    expect(fetchScreener).not.toHaveBeenCalled();
    expect(fetchScreenerOptions).not.toHaveBeenCalled();
  });

  it('filters lit /screener et /screener/options, sans panneau d’une autre vue', () => {
    render(wrap(<ScreenerPage panel="filters" />));
    expect(panes()).toEqual([]);
    expect(fetchScreener).toHaveBeenCalledTimes(1);
    expect(fetchScreenerOptions).toHaveBeenCalledTimes(1);
  });

  it('aucune barre locale à trois boutons', () => {
    render(wrap(<ScreenerPage panel="filters" />));
    expect(screen.queryByRole('button', { name: 'Présélection mondiale' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Filtres' })).toBeNull();
  });

  it('les trois sous-onglets du manifeste nomment les trois vues de la page', () => {
    expect(subsOf('screener').map((s) => s.screens[0].panel)).toEqual(['filters', 'global', 'insiders']);
  });
});

describe('Portefeuille : la page suit l’adresse même sans être remontée', () => {
  it('passer de Watchlist à Fiche d’ordre change le panneau', () => {
    const { rerender } = render(wrap(<PortfolioPage panel="watchlist" />));
    expect(panes()).toEqual(['watchlist']);
    rerender(wrap(<PortfolioPage panel="fiche-ordre" />));
    expect(panes()).toEqual(['fiche-ordre']);
  });
});
