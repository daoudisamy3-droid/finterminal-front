// F57 : la ligne « 1 jour » comparait la dernière ligne à elle-même (0,00 % sur
// RIO, mesuré en production le 2026-12-01) ou sortait « — » (6525.T). Elle va
// de la clôture précédente à la dernière, les deux dates lisibles.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { extractOHLCV } from '../src/utils/tickerData';
import { calculatePeriodPerformance } from '../src/utils/technicalIndicators';
import { formatCurrency } from '../src/utils/format';

const fixture = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf-8'));
const RIO = fixture('ohlcv_un_jour_2026_12_01.json').RIO.body;
const TOKYO = fixture('ohlcv_sans_cours_2026_12_01.json')['6525.T'].body;

const hook = vi.hoisted(() => ({ body: null }));
vi.mock('../src/hooks/useTickerOHLCV', async () => {
  const { extractOHLCV: extract } = await import('../src/utils/tickerData');
  return {
    useTickerOHLCV: () => ({ data: extract(hook.body), isLoading: false, isError: false }),
    useTickerOHLCVEnvelope: () => ({ data: hook.body }),
  };
});

import PerformanceTable from '../src/components/prices/PerformanceTable';

const line = (label) => screen.getByText(label).closest('tr').textContent;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T19:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('F57 — « 1 jour »', () => {
  it('part de la clôture précédente, pas de la dernière ligne elle-même', () => {
    const rows = extractOHLCV(RIO);
    const perf = calculatePeriodPerformance(rows, 1);
    expect(perf.priceStart).toBe(rows.at(-2).close);
    expect(perf.priceEnd).toBe(rows.at(-1).close);
    expect(perf.change).not.toBe(0);
  });

  it('dit ses deux dates, et que la séance du jour est en cours', () => {
    hook.body = RIO;
    render(<PerformanceTable symbol="RIO" currency="USD" />);
    expect(line('1 jour')).toContain('30/11/2026 → 01/12/2026 (séance en cours)');
    expect(line('1 jour')).toContain(formatCurrency(RIO.data.at(-2).Close, 'USD'));
  });

  it('saute la ligne sans cours : 27/11 → 30/11 sur 6525.T', () => {
    hook.body = TOKYO;
    render(<PerformanceTable symbol="6525.T" currency="JPY" />);
    expect(line('1 jour')).toContain('27/11/2026 → 30/11/2026');
    expect(line('1 jour')).not.toContain('en cours');
    expect(line('1 jour')).toContain(formatCurrency(5143, 'JPY'));
    expect(line('1 jour')).toContain(formatCurrency(5232, 'JPY'));
  });

  it('laisse les autres périodes partir du début de leur fenêtre', () => {
    const rows = extractOHLCV(RIO);
    const first = rows.find((r) => new Date(r.date) >= new Date('2026-11-24T19:00:00Z'));
    expect(calculatePeriodPerformance(rows, 7).priceStart).toBe(first.close);
    hook.body = RIO;
    render(<PerformanceTable symbol="RIO" currency="USD" />);
    expect(line('1 semaine')).not.toContain('→');
  });

  it('une seule clôture : aucune valeur ni date', () => {
    hook.body = { ...TOKYO, data: TOKYO.data.slice(-2) };
    render(<PerformanceTable symbol="6525.T" currency="JPY" />);
    expect(line('1 jour')).toContain('—');
    expect(line('1 jour')).not.toContain('→');
  });
});
