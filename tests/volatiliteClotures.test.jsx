// F27 — les indices de volatilité sont des clôtures datées (back #624, v2).
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import VolatilityTab from '../src/components/markets/volatility/VolatilityTab';
import FX from '../scripts/fixtures/markets_volatility_2026_11_27.json';

let served;
vi.mock('../src/hooks/useMarketsVolatility', () => ({
  useMarketsVolatility: () => ({ data: served, isLoading: false, isError: false }),
}));

// recharts mesure son conteneur ; jsdom n'a pas ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

afterEach(cleanup);

describe('Marchés › Volatilité, indices en clôtures', () => {
  it('écrit la séance et la clôture précédente datée, jamais « différée »', () => {
    served = FX.NOMINAL;
    const { container } = render(<VolatilityTab />);

    const row = screen.getByText('VIX', { selector: 'span' }).closest('tr');
    expect(row.textContent).toContain('28,29');
    expect(row.textContent).toContain('25/11/2026');
    expect(row.textContent).toContain('26,36le 24/11/2026');
    expect(container.textContent).toContain('clôtures quotidiennes, sept indices');
    expect(container.textContent).not.toMatch(/différée|New York/);
    expect(container.textContent).toContain('La courbe des futures est, elle, à la séance du 27/11/2026');
  });

  it('un indice muet garde sa ligne et dit pourquoi', () => {
    served = FX.VVIX_MUET;
    render(<VolatilityTab />);

    const row = screen.getByText('VVIX', { selector: 'span' }).closest('tr');
    expect(row.textContent).toContain('Indisponible : la source Cboe n’a pas répondu.');
  });
});
