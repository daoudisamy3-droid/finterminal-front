// F95 : bougies d'une semaine et d'un mois dans le graphique des cours. Corps :
// vraie route (`ohlcv_semaine_mois_2026_12_07.json`). Ce que la bibliothèque
// REÇOIT est lu ici : une bougie sans prix doit être une place vide.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'ohlcv_semaine_mois_2026_12_07.json'), 'utf-8')
);

const drawn = vi.hoisted(() => ({}));
const charts = vi.hoisted(() => []);
vi.mock('lightweight-charts', () => {
  // Comme la v5 : un panneau retiré puis redimensionné lève « Object is disposed ».
  const newChart = () => {
    const chart = { handlers: new Set(), removed: false, moved: 0, fitted: 0 };
    chart.timeScale = {
      fitContent: () => {
        chart.fitted += 1;
      },
      width: () => 600,
      subscribeVisibleLogicalRangeChange: (h) => chart.handlers.add(h),
      unsubscribeVisibleLogicalRangeChange: (h) => chart.handlers.delete(h),
      setVisibleLogicalRange: (range) => {
        chart.range = range;
        if (chart.removed) throw new Error('Object is disposed');
        chart.moved += 1;
      },
    };
    charts.push(chart);
    return chart;
  };
  const api = (chart) => ({
      applyOptions: () => {},
      resize: () => {},
      remove: () => {
        chart.removed = true;
      },
      timeScale: () => chart.timeScale,
      addSeries: (type) => ({
        setData: (d) => {
          drawn[type] = d;
        },
        applyOptions: () => {},
        createPriceLine: () => ({ applyOptions: () => {} }),
        priceToCoordinate: () => 10,
      }),
      removeSeries: () => {},
  });
  return {
    createChart: () => api(newChart()),
    LineStyle: { Solid: 0, Dotted: 1, Dashed: 2 },
    CrosshairMode: { Normal: 0, Magnet: 1 },
    AreaSeries: 'Area',
    CandlestickSeries: 'Candlestick',
    LineSeries: 'Line',
    HistogramSeries: 'Histogram',
  };
});

const hook = vi.hoisted(() => ({ calls: [], answer: null }));
vi.mock('../src/hooks/useTickerOHLCV', () => {
  const rows = [];
  return {
    useTickerOHLCV: () => ({ data: rows, isLoading: false, isError: false }),
    useTickerOHLCVEnvelope: () => ({ data: undefined }),
    useTickerOHLCVIntraday: (...args) => {
      hook.calls.push(args);
      return hook.answer;
    },
  };
});
vi.mock('../src/hooks/useTickerTechnicals', () => ({
  useTickerTechnicals: () => ({ data: undefined, isLoading: false, isError: false }),
}));

import PricesChart from '../src/components/prices/PricesChart';

const ok = (key) => ({ data: FX[key].body, isLoading: false, isError: false });
const Address = () => <output data-testid="adresse">{useLocation().search}</output>;
const open = (symbol, bougie) =>
  render(
    <MemoryRouter initialEntries={[`/actions/${symbol}/cours?bougie=${bougie}`]}>
      <PricesChart symbol={symbol} />
      <Address />
    </MemoryRouter>
  );

beforeEach(() => {
  hook.calls = [];
  charts.length = 0;
  hook.answer = ok('6525.T_1week');
  Object.keys(drawn).forEach((k) => delete drawn[k]);
});

describe('F95 — bougies d’une semaine et d’un mois', () => {
  it('demande 10 ans de semaines, 20 ans de mois, et l’écrit dans l’adresse', () => {
    open('6525.T', 'semaine');
    expect(hook.calls.at(-1)).toEqual(['6525.T', '1week', '10y']);
    hook.answer = ok('6525.T_1month');
    fireEvent.click(screen.getByRole('button', { name: 'Mois' }));
    expect(hook.calls.at(-1)).toEqual(['6525.T', '1month', '20y']);
    expect(screen.getByTestId('adresse').textContent).toBe('?bougie=mois');
  });

  it('grise la semaine en cours, la dit, et liste les prix repris des séances', () => {
    open('6525.T', 'semaine');
    expect(drawn.Candlestick.at(-1)).toMatchObject({ time: '2026-12-07', close: 5024 });
    expect(drawn.Candlestick.at(-1).color).toBeTruthy();
    expect(drawn.Candlestick.at(-2).color).toBeUndefined();
    expect(screen.getByText(/Semaine du 07\/12\/2026 en cours/)).toBeTruthy();
    expect(screen.getByText('04/05/2026 : ouverture, plus bas')).toBeTruthy();
  });

  it('change de fenêtre sans nouvelle profondeur demandée', () => {
    open('6525.T', 'semaine');
    const all = drawn.Candlestick.length;
    const volume = charts[1].fitted;
    fireEvent.click(screen.getByRole('button', { name: '1A' }));
    // Le volume se recadre aussi : sinon il impose son ancien zoom aux bougies.
    expect(charts[1].fitted).toBe(volume + 1);
    expect(drawn.Candlestick.length).toBeLessThan(all);
    expect(hook.calls.at(-1)).toEqual(['6525.T', '1week', '10y']);
  });

  it('une bougie sans prix est une place vide, en bougies comme en ligne', () => {
    hook.answer = ok('6525.T_1week_sans_prix');
    open('6525.T', 'semaine');
    expect(drawn.Candlestick.at(-1)).toEqual({ time: '2026-12-07' });
    expect(drawn.Histogram.at(-1).value).toBeGreaterThan(0);
    expect(charts[0].range).toEqual({ from: -0.5, to: 4.5 });
    expect(screen.getByText('07/12/2026 : ouverture, plus haut, plus bas, clôture')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ligne' }));
    expect(drawn.Line.at(-1)).toEqual({ time: '2026-12-07' });
  });

  it('clôture servie sans ouverture : vide en bougies, tracée en ligne', () => {
    hook.answer = ok('7203.T_1month');
    open('7203.T', 'mois');
    expect(drawn.Candlestick[0]).toEqual({ time: '2007-01-01' });
    fireEvent.click(screen.getByRole('button', { name: 'Ligne' }));
    expect(drawn.Line[0].value).toBe(FX['7203.T_1month'].body.data[0].Close);
  });

  it('paire de change : la phrase de SA granularité', () => {
    hook.answer = ok('EURUSD=X_1month');
    open('EURUSD=X', 'mois');
    expect(screen.getByTestId('fx-closes').textContent).toContain('n’est pas le cours de fin de mois');
  });

  it('masque moyennes, RSI et MACD', () => {
    open('6525.T', 'semaine');
    expect(screen.queryByRole('button', { name: 'RSI' })).toBeNull();
    expect(screen.getByText(/masqués sur les bougies d’une semaine/)).toBeTruthy();
  });

  it('le RSI retiré en quittant le jour n’est plus déplacé avec les autres', () => {
    open('6525.T', '1j');
    fireEvent.click(screen.getByRole('button', { name: 'RSI' }));
    fireEvent.click(screen.getByRole('button', { name: 'MACD' }));
    fireEvent.click(screen.getByRole('button', { name: 'Semaine' }));
    expect(charts.filter((c) => c.removed)).toHaveLength(2);
    const [main, volume] = charts;
    const before = volume.moved;
    main.handlers.forEach((h) => h({ from: 0, to: 10 }));
    expect(volume.moved).toBe(before + 1);
  });

  it('chargement : aucune phrase d’absence', () => {
    hook.answer = { data: undefined, isLoading: true, isError: false };
    open('6525.T', 'semaine');
    expect(screen.queryByText(/Aucune source/)).toBeNull();
    expect(drawn.Candlestick).toBeUndefined();
  });

  it('panne et titre inconnu (404) ne disent pas la même chose', () => {
    hook.answer = { data: undefined, isLoading: false, isError: true, error: { response: { status: 503 } } };
    const { unmount } = open('6525.T', 'semaine');
    expect(screen.getByText(/n’ont pas pu être lues/)).toBeTruthy();
    unmount();
    hook.answer = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: { response: { status: FX.INCONNU_1week.http_status, data: FX.INCONNU_1week.body } },
    };
    open('ZZZZQX', 'semaine');
    expect(screen.getByText(/Aucune source n’a servi/)).toBeTruthy();
  });
});
