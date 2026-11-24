// F4-b (lot 3 du labo, vague 2, tâche 2) : les deux graphiques de prix sur
// lightweight-charts v5. Le mock imite l'API v5 (`chart.addSeries(Type, …)`) ;
// les quatre méthodes v4 y existent comme espions pour prouver qu'elles ne sont
// plus appelées. Bougies : vraies routes (`volume_profile_2026_11_18.json`,
// quotidien d'EOG ; `ohlcv_intraday_2026_11_22.json`, 1 h d'EOG).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { extractOHLCV } from '../src/utils/tickerData';
import { DARK_FALLBACK } from '../src/theme/useThemeColors';

// jsdom n'a pas de ResizeObserver ; PriceChart en pose un sur son conteneur.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const fixture = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf-8'));
const FX_DAILY = fixture('volume_profile_2026_11_18.json');
const FX_INTRADAY = fixture('ohlcv_intraday_2026_11_22.json');

const lw = vi.hoisted(() => {
  const state = { charts: [] };
  const V4 = ['addAreaSeries', 'addLineSeries', 'addCandlestickSeries', 'addHistogramSeries'];
  const makeSeries = (type) => ({
    type,
    setData: vi.fn(),
    applyOptions: vi.fn(),
    createPriceLine: vi.fn(() => ({ applyOptions: vi.fn() })),
    priceToCoordinate: () => 10,
  });
  const createChart = vi.fn((container, options) => {
    const handlers = new Set();
    const timeScale = {
      handlers,
      fitContent: vi.fn(),
      width: () => 600,
      subscribeVisibleLogicalRangeChange: vi.fn((h) => handlers.add(h)),
      unsubscribeVisibleLogicalRangeChange: vi.fn((h) => handlers.delete(h)),
      // Comme la v5 : `range.from` lu sans garde, une plage nulle lève.
      setVisibleLogicalRange: vi.fn((range) => {
        if (range.from > range.to) throw new Error('from après to');
      }),
    };
    const chart = {
      options,
      live: [],
      added: [],
      applyOptions: vi.fn(),
      resize: vi.fn(),
      remove: vi.fn(),
      timeScale: () => timeScale,
      addSeries: vi.fn((type, opts) => {
        const s = makeSeries(type);
        s.options = opts;
        chart.live.push(s);
        chart.added.push(type);
        return s;
      }),
      removeSeries: vi.fn((s) => {
        chart.live = chart.live.filter((x) => x !== s);
      }),
    };
    for (const name of V4) chart[name] = vi.fn(() => makeSeries(name));
    state.charts.push(chart);
    return chart;
  });
  return { state, V4, createChart };
});

vi.mock('lightweight-charts', () => ({
  createChart: lw.createChart,
  createSeriesMarkers: vi.fn(),
  LineStyle: { Solid: 0, Dotted: 1, Dashed: 2 },
  CrosshairMode: { Normal: 0, Magnet: 1 },
  AreaSeries: 'Area',
  CandlestickSeries: 'Candlestick',
  LineSeries: 'Line',
  HistogramSeries: 'Histogram',
}));

const theme = vi.hoisted(() => ({ colors: null }));
vi.mock('../src/theme/useThemeColors', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, useThemeColors: () => theme.colors };
});

const dailyRows = extractOHLCV(FX_DAILY.EOG.body);
vi.mock('../src/hooks/useTickerOHLCV', () => ({
  useTickerOHLCV: () => ({ data: dailyRows, isLoading: false, isError: false }),
  useTickerOHLCVEnvelope: () => ({ data: FX_DAILY.EOG.body }),
  useTickerOHLCVIntraday: (symbol, timeframe) => ({
    data: timeframe === '1hour' ? FX_INTRADAY.EOG_1hour.body : undefined,
    isLoading: false,
    isError: false,
  }),
}));
vi.mock('../src/hooks/useTickerTechnicals', () => ({
  useTickerTechnicals: () => ({ data: undefined, isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerQuote', () => ({ useTickerQuote: () => ({ data: undefined }) }));

import PriceChart from '../src/components/overview/PriceChart';
import PricesChart from '../src/components/prices/PricesChart';

const LIGHT = { ...DARK_FALLBACK, positive: '#18794E', negative: '#CE2C31', border: '#E0E1E6', textTertiary: '#8B8D98' };

const mainChart = () => lw.state.charts[0];
const v4Calls = () =>
  lw.state.charts.reduce((n, c) => n + lw.V4.reduce((m, name) => m + c[name].mock.calls.length, 0), 0);

function renderPrices(initial = '/actions/EOG/cours') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <PricesChart symbol="EOG" />
    </MemoryRouter>
  );
}

beforeEach(() => {
  lw.state.charts.length = 0;
  lw.createChart.mockClear();
  theme.colors = DARK_FALLBACK;
});

describe('Synthèse — PriceChart sur lightweight-charts v5', () => {
  it('la courbe est une AreaSeries ajoutée par addSeries, aucune méthode v4', () => {
    render(<PriceChart symbol="EOG" />);
    expect(lw.state.charts).toHaveLength(1);
    expect(mainChart().added).toEqual(['Area']);
    expect(mainChart().live).toHaveLength(1);
    expect(v4Calls()).toBe(0);
  });

  it('la mention TradingView reste demandée', () => {
    render(<PriceChart symbol="EOG" />);
    expect(mainChart().options.layout.attributionLogo).toBe(true);
  });

  it('changer le thème réapplique les couleurs sans recréer le graphique', () => {
    const { rerender } = render(<PriceChart symbol="EOG" />);
    const before = mainChart().applyOptions.mock.calls.length;
    theme.colors = LIGHT;
    rerender(<PriceChart symbol="EOG" />);
    expect(lw.createChart).toHaveBeenCalledTimes(1);
    expect(mainChart().applyOptions.mock.calls.length).toBeGreaterThan(before);
    const last = mainChart().applyOptions.mock.calls.at(-1)[0];
    expect(last.grid.horzLines.color).toBe(LIGHT.border);
    expect(mainChart().live).toHaveLength(1);
  });
});

describe('Cours — PricesChart sur lightweight-charts v5', () => {
  it('bougies, MA50 et volume par addSeries, aucune méthode v4', () => {
    renderPrices();
    // Principal + volume (MA50 active par défaut, mais /technicals absent : la
    // série est posée vide plutôt que recalculée).
    const types = lw.state.charts.flatMap((c) => c.added);
    expect(types).toContain('Candlestick');
    expect(types).toContain('Histogram');
    expect(v4Calls()).toBe(0);
  });

  it('Ligne puis Aire : une seule série principale à chaque fois', () => {
    renderPrices();
    fireEvent.click(screen.getByRole('button', { name: 'Ligne' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aire' }));
    const main = mainChart();
    expect(main.added.filter((t) => t === 'Candlestick' || t === 'Area')).toEqual(['Candlestick', 'Area']);
    expect(main.live.filter((s) => s.type === 'Area' || s.type === 'Candlestick')).toHaveLength(1);
  });

  it('passer de 1A à 1H puis revenir laisse une seule série principale, sur le même graphique', () => {
    renderPrices();
    const main = mainChart();
    const candles = () => main.live.filter((s) => s.type === 'Candlestick');
    expect(candles()).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: '1H' }));
    expect(candles()).toHaveLength(1);
    // En 1 h les moyennes quotidiennes ne sont pas posées.
    expect(main.live.filter((s) => s.type === 'Line')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: '1J' }));
    expect(candles()).toHaveLength(1);
    expect(mainChart()).toBe(main);
    expect(lw.state.charts.filter((c) => c === main)).toHaveLength(1);
  });

  it('changer le thème recolore chaque panneau sans en recréer aucun', () => {
    const { rerender } = renderPrices();
    const created = lw.createChart.mock.calls.length;
    theme.colors = LIGHT;
    act(() => {
      rerender(
        <MemoryRouter initialEntries={['/actions/EOG/cours']}>
          <PricesChart symbol="EOG" />
        </MemoryRouter>
      );
    });
    expect(lw.createChart.mock.calls.length).toBe(created);
    for (const c of lw.state.charts) {
      const last = c.applyOptions.mock.calls.filter(([o]) => o.grid).at(-1)?.[0];
      expect(last.grid.vertLines.color).toBe(LIGHT.border);
    }
    expect(mainChart().live.filter((s) => s.type === 'Candlestick')).toHaveLength(1);
  });

  it('un panneau vidé annonce une plage nulle : les autres ne la reçoivent pas', () => {
    renderPrices();
    // La synchronisation se pose quand la granularité change (c'est le chemin
    // qui plantait dans Chromium) : bougies et volume, deux panneaux.
    fireEvent.click(screen.getByRole('button', { name: '1H' }));
    const subscribed = lw.state.charts.filter((c) => c.timeScale().handlers.size > 0);
    expect(subscribed.length).toBeGreaterThanOrEqual(2);
    for (const c of subscribed) {
      for (const h of c.timeScale().handlers) expect(() => h(null)).not.toThrow();
    }
    // Une vraie plage, elle, est bien recopiée sur l'autre panneau.
    const [a, b] = subscribed;
    const before = b.timeScale().setVisibleLogicalRange.mock.calls.length;
    for (const h of a.timeScale().handlers) h({ from: 10, to: 60 });
    expect(b.timeScale().setVisibleLogicalRange.mock.calls.length).toBeGreaterThan(before);
  });

  it('la mention TradingView reste demandée sur chaque panneau', () => {
    renderPrices();
    for (const c of lw.state.charts) expect(c.options.layout.attributionLogo).toBe(true);
  });
});
