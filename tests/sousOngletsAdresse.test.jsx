// F1-f-1 (tâche 8 du labo, premier morceau) : Marchés et Screener lisent leur
// sous-onglet dans l'ADRESSE. Leur barre locale (un `useState` que l'adresse ne
// suivait pas) est retirée : la coquille porte la seule barre, et un clic y
// change l'adresse. Les panneaux sont remplacés par leur nom ; ce qui est testé,
// c'est lesquels une adresse monte, et quelles requêtes elle lance.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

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
vi.mock('../src/components/markets/movers/MoversStrip', () => pane('bande-mouvements'));
vi.mock('../src/components/markets/sessions/SessionsTab', () => pane('seances'));
vi.mock('../src/components/markets/offExchangeShortShare/OffExchangeShortShareBlock', () => pane('hors-bourse-sp500'));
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
vi.mock('../src/components/portfolio/PerformanceHeader', () => pane('entete-performance'));
vi.mock('../src/components/portfolio/PortfolioValueChart', () => pane('courbe-valeur'));
vi.mock('../src/components/portfolio/PerformanceCard', () => pane('carte-performance'));
vi.mock('../src/components/portfolio/CashCard', () => pane('liquidites'));
vi.mock('../src/components/portfolio/SectorExposureCard', () => pane('exposition-sectorielle'));
vi.mock('../src/components/portfolio/RiskSection', () => pane('risque'));
vi.mock('../src/components/portfolio/StressHistoricalSection', () => pane('stress'));
vi.mock('../src/components/portfolio/TransactionsTable', () => pane('transactions'));
vi.mock('../src/components/portfolio/TransactionForm', () => pane('formulaire'));
vi.mock('../src/components/portfolio/dca/DcaSection', () => pane('dca-versements'));
vi.mock('../src/components/portfolio/dca/DividendsCalendarCard', () => pane('dividendes-a-venir'));
vi.mock('../src/components/portfolio/UnrecordedDividends', () => pane('dividendes-non-saisis'));
vi.mock('../src/components/portfolio/CapitalGainsCard', () => pane('plus-values'));
vi.mock('../src/components/portfolio/DividendsByCountryCard', () => pane('dividendes-pays'));
vi.mock('../src/components/portfolio/TaxSheetCard', () => pane('fiche-fiscale'));
vi.mock('../src/components/portfolio/CloseCheckCard', () => pane('cours-verifies'));

// `/summary` : chargé par défaut ; un test peut le passer en chargement.
const { summary } = vi.hoisted(() => ({
  summary: { state: null, calls: 0 },
}));
vi.mock('../src/hooks/usePortfolioSummary', () => ({
  usePortfolioSummary: () => {
    summary.calls += 1;
    return summary.state;
  },
}));
const SUMMARY = {
  base_currency: 'EUR',
  fx_rate_eurusd: 1.16,
  open_positions: [
    { ticker: 'EXA', company: 'Exemple A', currency: 'USD', dividends_native: 12.5, dividend_yield_on_cost_pct: 1.25 },
    { ticker: 'EXB', company: 'Exemple B', currency: 'EUR', dividends_native: 0 },
  ],
  closed_positions: [{ ticker: 'EXC', company: 'Exemple C', currency: 'EUR', realized_pnl_eur: 40 }],
  totals: { dividends_eur: 10.78 },
};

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

// P30 : le panneau Secteurs lit son marché dans l'adresse (`?marche=`), d'où le routeur.
const wrap = (ui) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);
const panes = () => screen.queryAllByTestId('panneau').map((e) => e.textContent);
const subsOf = (key) => NAV.find((t) => t.key === key).subs;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  summary.state = { isLoading: false, isError: false, data: SUMMARY };
  summary.calls = 0;
  window.location.hash = '';
});

describe('Marchés : l’adresse choisit le panneau, la page n’a plus de barre', () => {
  // F2-b : l'Aperçu monte les indices puis la bande des mouvements du jour.
  const expected = {
    apercu: ['indices', 'bande-mouvements'],
    // F182 : sous les indices, la part hors bourse vendue à découvert du S&P 500
    // (montée au défilement) ; l'Aperçu ne la monte pas.
    indices: ['indices', 'hors-bourse-sp500'],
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
    expect(panes()).toEqual(['indices', 'hors-bourse-sp500']);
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

// F1-f-2 : l'ancien sous-onglet local « Portefeuille » (toute la page d'un
// bloc) se découpe en cinq, et chaque adresse ne monte que SON panneau — donc
// que ses requêtes : Risque n'attend plus /summary, Performance non plus.
// F52 : un neuvième, Fiscalité.
describe('Portefeuille : neuf sous-onglets dans l’adresse, un panneau chacun', () => {
  const expected = {
    // F51 : les non saisis sous « Dividendes perçus », en Synthèse et en DCA.
    // F176 : les cours vérifiés, sous les positions et hors de la garde de /summary.
    synthese: ['entete-performance', 'courbe-valeur', 'liquidites', 'dividendes-non-saisis', 'exposition-sectorielle', 'cours-verifies'],
    performance: ['carte-performance', 'benchmark'],
    risque: ['risque', 'stress'],
    transactions: ['transactions'],
    // F2-c : l'objectif et les versements, puis le calendrier (les perçus
    // viennent de /summary, rendus en vrai ci-dessous).
    dca: ['dca-versements', 'dividendes-non-saisis', 'dividendes-a-venir'],
    watchlist: ['watchlist'],
    'fiche-ordre': ['fiche-ordre'],
    taille: ['taille'],
    fiscalite: ['plus-values', 'dividendes-pays', 'fiche-fiscale'],
  };
  // Les panneaux qui lisent /summary ; les autres ne l'appellent pas du tout.
  const readsSummary = ['synthese', 'transactions', 'dca'];

  it('chaque sous-onglet du manifeste a son panneau, et rien que lui', () => {
    const panels = subsOf('portefeuille').map((s) => s.screens[0].panel);
    expect(panels).toEqual(Object.keys(expected));
    expect(subsOf('portefeuille').every((s) => s.screens.length === 1)).toBe(true);
    for (const panel of panels) {
      summary.calls = 0;
      render(wrap(<PortfolioPage panel={panel} />));
      expect(panes(), panel).toEqual(expected[panel]);
      expect(summary.calls > 0, `${panel} lit /summary`).toBe(readsSummary.includes(panel));
      cleanup();
    }
  });

  it('aucune barre locale : la coquille porte la seule', () => {
    render(wrap(<PortfolioPage panel="synthese" />));
    expect(screen.queryByRole('button', { name: /Benchmark/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Watchlist/ })).toBeNull();
  });

  it('Synthèse : les totaux et les positions ouvertes, sans saisie ni risque', () => {
    render(wrap(<PortfolioPage panel="synthese" />));
    expect(screen.getByText('Positions ouvertes')).toBeTruthy();
    expect(screen.queryByText('Ajouter une transaction')).toBeNull();
    expect(screen.queryByText('Positions clôturées (P&L réalisé)')).toBeNull();
  });

  it('Transactions : la saisie, le registre et les positions clôturées', () => {
    render(wrap(<PortfolioPage panel="transactions" />));
    expect(screen.getByText('Ajouter une transaction')).toBeTruthy();
    expect(screen.getByText('Positions clôturées (P&L réalisé)')).toBeTruthy();
    expect(screen.getByText('EXC')).toBeTruthy();
  });

  it('Transactions : l’ancre #nouvelle ouvre le formulaire', () => {
    window.location.hash = '#nouvelle';
    render(wrap(<PortfolioPage panel="transactions" />));
    expect(panes()).toEqual(['formulaire', 'transactions']);
  });

  it('Transactions : une panne de /summary n’emporte ni la saisie ni le registre', () => {
    summary.state = { isLoading: false, isError: true, data: undefined };
    render(wrap(<PortfolioPage panel="transactions" />));
    expect(screen.getByText('Ajouter une transaction')).toBeTruthy();
    expect(panes()).toEqual(['transactions']);
  });

  it('Synthèse : une panne de /summary n’emporte pas les cours vérifiés (F176)', () => {
    summary.state = { isLoading: false, isError: true, data: undefined };
    render(wrap(<PortfolioPage panel="synthese" />));
    expect(panes()).toEqual(['cours-verifies']);
  });

  it('DCA : les dividendes perçus, au total et par ligne qui en a perçu', () => {
    render(wrap(<PortfolioPage panel="dca" />));
    // F168-2 : le libellé dit son périmètre (les lignes vendues n'y sont pas).
    expect(screen.getByText('Dividendes perçus (lignes détenues)')).toBeTruthy();
    expect(screen.getByText('EXA')).toBeTruthy();
    // EXB n'a rien perçu : même règle que la colonne Dividendes, pas de ligne à 0.
    expect(screen.queryByText('EXB')).toBeNull();
  });

  it('une adresse inconnue ouvre la Synthèse', () => {
    render(wrap(<PortfolioPage panel="inconnu" />));
    expect(panes()).toEqual(expected.synthese);
  });

  it('le panneau suit l’adresse sans remonter la page', () => {
    const { rerender } = render(wrap(<PortfolioPage panel="watchlist" />));
    expect(panes()).toEqual(['watchlist']);
    rerender(wrap(<PortfolioPage panel="fiche-ordre" />));
    expect(panes()).toEqual(['fiche-ordre']);
    rerender(wrap(<PortfolioPage panel="risque" />));
    expect(panes()).toEqual(['risque', 'stress']);
  });
});
