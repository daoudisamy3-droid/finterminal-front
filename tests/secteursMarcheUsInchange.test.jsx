/**
 * P30 étape 1 — la vue US des secteurs est INCHANGÉE par le sélecteur de marché.
 *
 * Les instantanés de ce fichier ont été écrits sur le code d'AVANT le lot
 * (origin/main f9468bd), puis relus après : la carte et le détail d'un secteur,
 * sur la fixture de la vraie route US (`markets_sector_performance_2026_11_20.json`,
 * `sector_detail_2026_12_13.json`), rendent le même HTML, octet pour octet. La
 * requête US part sans paramètre de marché, comme avant.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SectorPerformanceMap from '../src/components/markets/sectorPerformance/SectorPerformanceMap';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import detail from '../scripts/fixtures/sector_detail_2026_12_13.json';
import performance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsSectorPerformance: vi.fn(),
  fetchMarketsSectorDetail: vi.fn(),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

function open(address) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <SectorPerformanceMap />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  fetchMarketsSectorPerformance.mockResolvedValue(performance.REEL);
  fetchMarketsSectorDetail.mockImplementation(async (symbol) => detail[symbol]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 — vue US inchangée', () => {
  it('la carte US rend le même HTML qu’avant le lot', async () => {
    const { container } = open('/marches/secteurs');
    await screen.findByRole('button', { name: /XLK/ });
    expect(container.innerHTML).toMatchSnapshot();
  });

  it('le détail d’un secteur US rend le même HTML qu’avant le lot', async () => {
    const { container } = open('/marches/secteurs?secteur=XLK');
    await screen.findByText(/Pire baisse/);
    expect(container.innerHTML).toMatchSnapshot();
  });

  it('les requêtes US partent sans paramètre de marché', async () => {
    open('/marches/secteurs?secteur=XLK');
    await screen.findByText(/Pire baisse/);
    for (const call of fetchMarketsSectorPerformance.mock.calls) {
      expect(call.filter((a) => typeof a === 'string')).toEqual([]);
    }
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['XLK']]);
  });
});
