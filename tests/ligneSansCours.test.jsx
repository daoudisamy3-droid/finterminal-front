// F56 : Yahoo sert parfois la ligne du jour sans aucun prix. Mesuré le
// 2026-12-01 sur 6525.T (vraie route, `ohlcv_sans_cours_2026_12_01.json`) :
// volume servi, `Close` null. « Performance par période » sortait « — » partout
// et la courbe de la Synthèse se colorait en baisse.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { extractOHLCV } from '../src/utils/tickerData';
import { calculatePeriodPerformance } from '../src/utils/technicalIndicators';
import { formatCurrency } from '../src/utils/format';
import { DARK_FALLBACK } from '../src/theme/useThemeColors';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const fixture = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf-8'));
const BODY = fixture('ohlcv_sans_cours_2026_12_01.json')['6525.T'].body;
const ROWS = extractOHLCV(BODY);

const lw = vi.hoisted(() => ({ series: [] }));
vi.mock('lightweight-charts', () => ({
  createChart: () => ({
    applyOptions: vi.fn(),
    resize: vi.fn(),
    remove: vi.fn(),
    timeScale: () => ({ fitContent: vi.fn() }),
    addSeries: (type, options) => {
      const series = { options, setData: vi.fn() };
      lw.series.push(series);
      return series;
    },
    removeSeries: vi.fn(),
  }),
  LineStyle: { Solid: 0, Dashed: 2 },
  AreaSeries: 'Area',
}));
vi.mock('../src/theme/useThemeColors', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, useThemeColors: () => real.DARK_FALLBACK };
});

const hook = vi.hoisted(() => ({ rows: [] }));
vi.mock('../src/hooks/useTickerOHLCV', () => ({
  useTickerOHLCV: () => ({ data: hook.rows, isLoading: false, isError: false }),
  useTickerOHLCVEnvelope: () => ({ data: undefined }),
}));

import PerformanceTable from '../src/components/prices/PerformanceTable';
import PriceChart from '../src/components/overview/PriceChart';

beforeEach(() => {
  // Heure de la lecture : les fenêtres « 1 semaine » partent d'elle.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T18:30:00Z'));
  lw.series.length = 0;
  hook.rows = ROWS;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('F56 — la fixture porte bien le cas', () => {
  it('la dernière ligne servie n’a pas de clôture, la précédente si', () => {
    // `Close` null servi : `extractOHLCV` le rend `undefined`.
    expect(BODY.data.at(-1).Close).toBeNull();
    expect(ROWS.at(-1).close ?? null).toBeNull();
    expect(ROWS.at(-1).volume).toBeGreaterThan(0);
    expect(ROWS.at(-2).close).toBe(5232);
  });
});

describe('F56 — performance par période', () => {
  it('part de la dernière ligne avec clôture, sans rien reporter', () => {
    const perf = calculatePeriodPerformance(ROWS, 7);
    expect(perf.priceEnd).toBe(5232);
    expect(Number.isFinite(perf.change)).toBe(true);
    expect(Number.isFinite(perf.changePercent)).toBe(true);
  });

  it('le début d’une fenêtre saute aussi une ligne sans clôture', () => {
    const rows = [
      { date: '2026-11-27', close: null },
      { date: '2026-11-30', close: 10 },
      { date: '2026-12-01', close: 12 },
    ];
    expect(calculatePeriodPerformance(rows, 7).priceStart).toBe(10);
  });

  it('le tableau affiche le prix de fin et dit la date de la clôture', () => {
    render(<PerformanceTable symbol="6525.T" currency="JPY" />);
    const week = screen.getByText('1 semaine').closest('tr');
    expect(week.textContent).toContain(formatCurrency(5232, 'JPY'));
    expect(week.textContent).not.toContain('—');
    expect(
      screen.getByText(
        'Dernière clôture servie : 30/11/2026. La ligne du 01/12/2026 n’a pas de cours.'
      )
    ).toBeTruthy();
  });

  it('une série complète n’ajoute aucune mention', () => {
    hook.rows = ROWS.slice(0, -1);
    render(<PerformanceTable symbol="6525.T" currency="JPY" />);
    expect(screen.queryByText(/Dernière clôture servie/)).toBeNull();
  });
});

describe('F56 — couleur de la courbe de la Synthèse', () => {
  it('compare les deux dernières bornes AVEC clôture : en hausse sur 1 semaine', () => {
    render(<PriceChart symbol="6525.T" timeframe="1S" />);
    expect(lw.series.at(-1).options.lineColor).toBe(DARK_FALLBACK.positive);
    expect(lw.series.at(-1).setData.mock.calls[0][0].at(-1)).toEqual({
      time: '2026-11-30',
      value: 5232,
    });
  });
});
