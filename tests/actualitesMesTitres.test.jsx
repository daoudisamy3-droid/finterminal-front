// F2-i (tâche 10 du lot 2 du labo) : Actualités › Mes titres et Dépôts.
// Aucun appel réseau : les hooks du portefeuille et de la liste de suivi sont
// remplacés, et les options de requête par titre gardent leur clé et leur
// `select` réels, mais leur `queryFn` est un espion piloté par le test
// (promesses tenues à la main). Les corps servis sortent des fixtures des
// vraies routes (`ticker_news_2026_11_17.json`, `filing_alerts_2026_09_18.json`).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const state = vi.hoisted(() => ({
  summary: { isLoading: true },
  watchlist: { isLoading: true },
  newsCalls: [],
  newsPending: new Map(),
  active: 0,
  maxActive: 0,
  alertsCalls: [],
  alertsBySymbol: {},
}));

vi.mock('../src/hooks/usePortfolioSummary', () => ({ usePortfolioSummary: () => state.summary }));
vi.mock('../src/hooks/useWatchlist', () => ({ useWatchlist: () => state.watchlist }));

vi.mock('../src/hooks/useTickerNewsFull', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    tickerNewsFullQuery: (symbol) => ({
      ...real.tickerNewsFullQuery(symbol),
      retry: false,
      queryFn: () => {
        state.newsCalls.push(symbol);
        state.active += 1;
        state.maxActive = Math.max(state.maxActive, state.active);
        return new Promise((resolve, reject) => state.newsPending.set(symbol, { resolve, reject }));
      },
    }),
  };
});

vi.mock('../src/hooks/useTickerFilingAlerts', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    tickerFilingAlertsQuery: (symbol, params) => ({
      ...real.tickerFilingAlertsQuery(symbol, params),
      retry: false,
      queryFn: async () => {
        state.alertsCalls.push(symbol);
        const r = state.alertsBySymbol[symbol];
        if (r instanceof Error) throw r;
        return r;
      },
    }),
  };
});

import MyTickersNews from '../src/components/news/MyTickersNews.jsx';
import MyTickersFilings from '../src/components/news/MyTickersFilings.jsx';

const fixture = (name) => JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf-8'));
const alertsFixture = fixture('filing_alerts_2026_09_18.json');
const NEWS = fixture('ticker_news_2026_11_17.json');

const positions = (...syms) => ({ data: { open_positions: syms.map((ticker) => ({ ticker })) }, isLoading: false });
const watch = (...syms) => ({ data: { rows: syms.map((symbol) => ({ symbol })) }, isLoading: false });
// Le corps servi pour AIXA.DE par la vraie route : 20 articles à plat.
const served = () => NEWS['AIXA.DE'].body;

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function renderPage(Page, client = newClient()) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Page />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

async function settle(symbol, how = 'resolve', value) {
  await waitFor(() => expect(state.newsPending.has(symbol)).toBe(true));
  const p = state.newsPending.get(symbol);
  await act(async () => {
    state.active -= 1;
    if (how === 'resolve') p.resolve(value ?? served());
    else p.reject(value ?? new Error('Request failed with status code 503'));
  });
}

const group = (testId, symbol) => screen.getAllByTestId(testId).find((g) => g.getAttribute('data-symbol') === symbol);

beforeEach(() => {
  state.summary = { isLoading: true };
  state.watchlist = { isLoading: true };
  state.newsCalls = [];
  state.newsPending = new Map();
  state.alertsCalls = [];
  state.alertsBySymbol = {};
  state.active = 0;
  state.maxActive = 0;
  vi.restoreAllMocks();
});

describe('Actualités › Mes titres', () => {
  it('portefeuille et liste de suivi vides : état vide explicite, aucun appel', async () => {
    state.summary = positions();
    state.watchlist = watch();
    renderPage(MyTickersNews);
    expect(await screen.findByText('Aucune position ni liste de suivi')).toBeInTheDocument();
    expect(state.newsCalls).toEqual([]);
  });

  it('les deux lectures en panne : la liste des titres est dite inconnue, aucun appel', async () => {
    state.summary = { isLoading: false, isError: true };
    state.watchlist = { isLoading: false, isError: true };
    renderPage(MyTickersNews);
    expect(await screen.findByText(/la liste des titres est inconnue/)).toBeInTheDocument();
    expect(state.newsCalls).toEqual([]);
  });

  it('un titre détenu ET suivi est compté une fois, marqué position', async () => {
    state.summary = positions('EOG', 'RIO');
    state.watchlist = watch('RIO', 'TMDX');
    renderPage(MyTickersNews);
    const groups = await screen.findAllByTestId('ticker-news-group');
    expect(groups.map((g) => g.getAttribute('data-symbol'))).toEqual(['EOG', 'RIO', 'TMDX']);
    expect(groups[1]).toHaveTextContent('Position');
    expect(groups[2]).toHaveTextContent('Liste de suivi');
    expect(screen.getByTestId('tickers-counter')).toHaveTextContent('0 titre sur 3 chargé');
  });

  it('10 titres : 4 requêtes au plus au départ, la 5e part quand une finit', async () => {
    const syms = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'W1', 'W2', 'W3', 'W4'];
    state.summary = positions(...syms.slice(0, 6));
    state.watchlist = watch(...syms.slice(6));
    renderPage(MyTickersNews);
    await waitFor(() => expect(state.newsCalls).toHaveLength(4));
    expect(state.newsCalls).toEqual(['A1', 'A2', 'A3', 'A4']);
    await new Promise((r) => setTimeout(r, 30));
    expect(state.newsCalls).toHaveLength(4);

    await settle('A2');
    await waitFor(() => expect(state.newsCalls).toHaveLength(5));
    expect(state.newsCalls[4]).toBe('A5');
    expect(screen.getByTestId('tickers-counter')).toHaveTextContent('1 titre sur 10 chargé');

    // Le titre arrivé montre ses articles sans attendre les autres : 5 sur 20.
    const a2 = group('ticker-news-group', 'A2');
    expect(within(a2).getAllByRole('listitem')).toHaveLength(5);
    expect(a2).toHaveTextContent('15 autres articles dans la fiche.');
    expect(
      within(a2).getAllByRole('link').some((l) => l.getAttribute('href') === '/actions/A2/evenements/actualites')
    ).toBe(true);
    expect(state.maxActive).toBe(4);
  });

  it('un titre en erreur n’empêche pas les autres de s’afficher', async () => {
    state.summary = positions('EOG', 'RIO');
    state.watchlist = watch('TMDX');
    renderPage(MyTickersNews);
    await settle('EOG', 'reject');
    await settle('RIO');
    await settle('TMDX');
    await waitFor(() => expect(screen.getByTestId('tickers-counter')).toHaveTextContent('3 titres sur 3 chargés'));
    const [eog, rio, tmdx] = screen.getAllByTestId('ticker-news-group');
    expect(within(eog).getByText(/n’ont pas pu être chargées/)).toBeInTheDocument();
    expect(within(eog).queryAllByRole('listitem')).toHaveLength(0);
    expect(within(rio).getAllByRole('listitem')).toHaveLength(5);
    expect(within(tmdx).getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByTestId('tickers-counter')).toHaveTextContent('1 en erreur');
  });

  it('les corps servis sans article disent leur raison, jamais « aucune actualité »', async () => {
    state.summary = positions('EOG', 'MC.PA');
    state.watchlist = watch();
    renderPage(MyTickersNews);
    await settle('EOG', 'resolve', NEWS.EOG.body);
    await settle('MC.PA', 'resolve', NEWS['MC.PA'].body);
    await waitFor(() => expect(screen.getByTestId('tickers-counter')).toHaveTextContent('2 titres sur 2 chargés'));
    expect(group('ticker-news-group', 'EOG')).toHaveTextContent('Ni Finnhub ni FMP');
    expect(group('ticker-news-group', 'MC.PA')).toHaveTextContent('Une lecture vide n’est pas une absence d’articles');
    expect(screen.getByTestId('tickers-counter')).not.toHaveTextContent('en erreur');
  });

  it('un corps illisible est affiché en échec ET compté en erreur', async () => {
    state.summary = positions('EOG');
    state.watchlist = watch();
    renderPage(MyTickersNews);
    await settle('EOG', 'resolve', { source: 'finnhub', data: null });
    await waitFor(() => expect(screen.getByTestId('tickers-counter')).toHaveTextContent('1 titre sur 1 chargé · 1 en erreur'));
    expect(group('ticker-news-group', 'EOG')).toHaveTextContent('Réponse illisible');
  });
});

describe('Actualités › Mes titres : le cache ne casse pas le quota', () => {
  it('des titres frais en cache qui se périment pendant le chargement ne bloquent pas la file', async () => {
    let clock = 1_800_000_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => clock);
    const client = newClient();
    const cached = ['B1', 'B2', 'B3', 'B4'];
    cached.forEach((s) => client.setQueryData(['ticker', s, 'news', 'full'], served()));
    clock += 1000; // la page s'ouvre APRÈS la mise en cache
    const fresh = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'];
    state.summary = positions(...cached, ...fresh);
    state.watchlist = watch();
    renderPage(MyTickersNews, client);

    await waitFor(() => expect(state.newsCalls).toHaveLength(4));
    expect(state.newsCalls).toEqual(['A1', 'A2', 'A3', 'A4']);

    clock += 11 * 60 * 1000; // au-delà des 10 min du fil : B1–B4 sont périmés
    for (const s of fresh) await settle(s);

    expect(state.newsCalls).toEqual(fresh);
    expect(state.maxActive).toBeLessThanOrEqual(4);
    await waitFor(() => expect(screen.getByTestId('tickers-counter')).toHaveTextContent('10 titres sur 10 chargés'));
  });

  it('des erreurs en cache AVANT l’ouverture sont relues dans le quota de 4', async () => {
    let clock = 1_800_000_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => clock);
    const client = newClient();
    const failed = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'];
    for (const s of failed) {
      await client.prefetchQuery({
        queryKey: ['ticker', s, 'news', 'full'],
        queryFn: () => Promise.reject(new Error('503')),
        retry: false,
      });
    }
    expect(client.getQueryState(['ticker', 'E1', 'news', 'full']).status).toBe('error');
    clock += 1000;
    state.summary = positions(...failed);
    state.watchlist = watch('W1', 'W2', 'W3', 'W4');
    renderPage(MyTickersNews, client);

    await waitFor(() => expect(state.newsCalls).toHaveLength(4));
    await new Promise((r) => setTimeout(r, 30));
    expect(state.newsCalls).toEqual(['E1', 'E2', 'E3', 'E4']);
    expect(state.maxActive).toBe(4);

    await settle('E1');
    await waitFor(() => expect(state.newsCalls).toHaveLength(5));
    expect(state.newsCalls[4]).toBe('E5');
    expect(state.maxActive).toBe(4);
  });
});

describe('Actualités › Dépôts', () => {
  it('aucune position : état vide explicite, aucun appel', async () => {
    state.summary = positions();
    state.watchlist = watch('AAPL');
    renderPage(MyTickersFilings);
    expect(await screen.findByText('Aucune position')).toBeInTheDocument();
    expect(state.alertsCalls).toEqual([]);
  });

  it('positions seulement ; un titre hors couverture se range dans la liste finale', async () => {
    state.summary = positions('AAPL', 'AIXA.DE');
    state.watchlist = watch('MO');
    const refusal = alertsFixture['AIXA.DE'].body;
    state.alertsBySymbol = {
      AAPL: alertsFixture.AAPL,
      'AIXA.DE': { unavailable: true, detail: refusal.detail, symbol: refusal.symbol },
    };
    renderPage(MyTickersFilings);
    const outList = await screen.findByTestId('filings-out-of-coverage');
    expect(outList).toHaveTextContent(`AIXA.DE — ${refusal.detail}`);
    expect(state.alertsCalls).not.toContain('MO');

    const groups = await screen.findAllByTestId('ticker-filings-group');
    expect(groups.map((g) => g.getAttribute('data-symbol'))).toEqual(['AAPL']);
    await waitFor(() => expect(within(groups[0]).getAllByRole('listitem').length).toBeGreaterThan(0));
    expect(within(groups[0]).getAllByRole('listitem').length).toBeLessThanOrEqual(4);
    expect(within(groups[0]).getByRole('link', { name: /AAPL/ })).toHaveAttribute('href', '/actions/AAPL/evenements/alertes');
    expect(screen.getByTestId('tickers-counter')).toHaveTextContent('2 titres sur 2 chargés');
  });

  it('fenêtre vide : la phrase du back est rendue telle quelle', async () => {
    state.summary = positions('RIO');
    state.alertsBySymbol = { RIO: alertsFixture.RIO };
    renderPage(MyTickersFilings);
    expect(await screen.findByText('Aucun dépôt repéré dans la fenêtre.')).toBeInTheDocument();
    expect(screen.getByText(alertsFixture.RIO.data.disclaimer)).toBeInTheDocument();
  });

  it('un titre en erreur n’empêche pas les autres', async () => {
    state.summary = positions('AAPL', 'MO');
    state.alertsBySymbol = { AAPL: new Error('503'), MO: alertsFixture.MO };
    renderPage(MyTickersFilings);
    const groups = await screen.findAllByTestId('ticker-filings-group');
    await waitFor(() => expect(within(groups[0]).getByText(/n’ont pas pu être chargés/)).toBeInTheDocument());
    await waitFor(() => expect(within(groups[1]).getAllByRole('listitem')).toHaveLength(4));
  });

  it('une réponse illisible (state error) est affichée en échec ET comptée en erreur', async () => {
    state.summary = positions('AAPL', 'MO');
    state.alertsBySymbol = { AAPL: { source: 'edgar', data: null }, MO: alertsFixture.MO };
    renderPage(MyTickersFilings);
    const groups = await screen.findAllByTestId('ticker-filings-group');
    await waitFor(() => expect(within(groups[0]).getByText(/n’ont pas pu être chargés/)).toBeInTheDocument());
    await waitFor(() => expect(within(groups[1]).getAllByRole('listitem')).toHaveLength(4));
    expect(screen.getByTestId('tickers-counter')).toHaveTextContent('2 titres sur 2 chargés · 1 en erreur');
  });

  it('un 404 de symbole inconnu rend la phrase du back, hors liste des refus de couverture', async () => {
    state.summary = positions('AIXA', 'MO');
    const unknown = Object.assign(new Error('404'), {
      response: { status: 404, data: { detail: 'Ticker AIXA introuvable' } },
    });
    state.alertsBySymbol = { AIXA: unknown, MO: alertsFixture.MO };
    renderPage(MyTickersFilings);
    const groups = await screen.findAllByTestId('ticker-filings-group');
    await waitFor(() => expect(within(groups[0]).getByText(/HTTP 404/)).toBeInTheDocument());
    expect(within(groups[0]).getByText(/Le back répond : « Ticker AIXA introuvable »/)).toBeInTheDocument();
    expect(screen.queryByText(/Titres que cette route ne couvre pas/)).toBeNull();
  });
});
