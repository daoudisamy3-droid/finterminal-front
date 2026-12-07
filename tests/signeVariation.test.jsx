// F58 : la colonne « Variation » de « Performance par période » écrivait
// « +$ 3,33 » pour une hausse et « $ -4,82 » pour une baisse. Une seule
// convention : le signe avant le symbole.
import { describe, it, expect, vi, onTestFinished } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { extractOHLCV } from '../src/utils/tickerData';
import { calculatePeriodPerformance } from '../src/utils/technicalIndicators';
import { formatSignedCurrency } from '../src/utils/format';

const fixture = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf-8'));
const RIO = fixture('ohlcv_un_jour_2026_12_01.json').RIO.body;

const hook = vi.hoisted(() => ({ body: null }));
vi.mock('../src/hooks/useTickerOHLCV', async () => {
  const { extractOHLCV: extract } = await import('../src/utils/tickerData');
  return {
    useTickerOHLCV: () => ({ data: extract(hook.body), isLoading: false, isError: false }),
    useTickerOHLCVEnvelope: () => ({ data: hook.body }),
  };
});

import PerformanceTable from '../src/components/prices/PerformanceTable';

const variation = (label) => screen.getByText(label).closest('tr').querySelectorAll('td')[3].textContent;

describe('F58 — signe de la colonne Variation', () => {
  it('le signe précède le symbole, hausse comme baisse', () => {
    expect(formatSignedCurrency(3.33, 'USD')).toBe('+$ 3,33');
    expect(formatSignedCurrency(-4.82, 'USD')).toBe('-$ 4,82');
    expect(formatSignedCurrency(-4.82, 'EUR')).toBe('-4,82 €');
  });

  it('une devise suffixée garde le signe devant le nombre', () => {
    expect(formatSignedCurrency(3.33, 'CHF')).toBe('+3,33 CHF');
    expect(formatSignedCurrency(-4.82, 'CHF')).toBe('-4,82 CHF');
  });

  it('un écart nul ou arrondi à zéro n’a pas de signe ; une valeur absente reste « — »', () => {
    expect(formatSignedCurrency(0, 'USD')).toBe('$ 0,00');
    expect(formatSignedCurrency(-0.001, 'USD')).toBe('$ 0,00');
    expect(formatSignedCurrency(null, 'USD')).toBe('—');
    expect(formatSignedCurrency(undefined, 'USD')).toBe('—');
  });

  it('le yen s’écrit sans décimale, signe compris', () => {
    expect(formatSignedCurrency(89, 'JPY')).toMatch(/^\+/);
    expect(formatSignedCurrency(-89, 'JPY')).toMatch(/^-/);
    expect(formatSignedCurrency(-0.4, 'JPY')).not.toMatch(/^-/);
  });

  it('sur RIO (fixture de la vraie route) : aucune ligne n’écrit « $ -… » ni « $ +… »', () => {
    // Les périodes se comptent depuis l'heure courante : le 07/12, la semaine
    // ne gardait plus que la dernière ligne de cette fixture du 01/12, écart
    // nul et sans signe (CI rouge de front#244). L'heure est donc celle de la
    // lecture, en séance de New York ; seul `Date` est figé.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T18:00:00Z'));
    onTestFinished(() => vi.useRealTimers());
    hook.body = RIO;
    render(<PerformanceTable symbol="RIO" currency="USD" />);
    const rows = extractOHLCV(RIO);
    const signs = new Set();
    for (const [label, days] of [['1 jour', 1], ['1 semaine', 7], ['1 mois', 30], ['3 mois', 90], ['6 mois', 180], ['1 an', 365]]) {
      const perf = calculatePeriodPerformance(rows, days);
      if (!perf) continue;
      const text = variation(label);
      expect(text).not.toMatch(/\$ [-+]/);
      expect(text).toMatch(/^[-+]\$ /);
      expect(text.startsWith(perf.change > 0 ? '+' : '-')).toBe(true);
      signs.add(perf.change > 0);
    }
    // Le jeu doit montrer les deux signes, sinon le test ne prouve rien.
    expect(signs.size).toBe(2);
  });
});
