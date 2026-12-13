/**
 * F128 — un secteur en détail au clic sur la carte des performances.
 * Fixtures des vraies routes : `gen_sector_detail_2026_12_13.py` et
 * `gen_markets_sector_performance_2026_11_20.py`.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SectorPerformanceMap from '../src/components/markets/sectorPerformance/SectorPerformanceMap';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import { sectorDetailView } from '../src/utils/sectorDetail';
import detail from '../scripts/fixtures/sector_detail_2026_12_13.json';
import performance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsSectorPerformance: vi.fn(),
  fetchMarketsSectorDetail: vi.fn(),
}));

// jsdom n'a pas de ResizeObserver ; recharts en pose un sur son conteneur.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

function Address() {
  return <output data-testid="adresse">{useLocation().search}</output>;
}

function open(address = '/marches/secteurs') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <SectorPerformanceMap />
        <Address />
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

describe('F128 — la vue, sur la réponse de la vraie route', () => {
  it('XLK : les chiffres sont ceux servis, en pour cent, sans recalcul', () => {
    const view = sectorDetailView(detail.XLK);
    expect(view.state).toBe('ready');
    expect(view.firstSession).toBe('22/12/1998');
    expect(view.drawdown.max).toBe('-82,05 %');
    expect(view.level.line).toContain('depuis le');
    expect(view.level.line).toContain('source Yahoo Finance · une valeur par mois');
    expect(view.drawdown.line).toContain('une valeur par semaine');
    expect(view.months).toHaveLength(12);
    expect(view.seasonalityNote).toBe(detail.XLK.data.seasonality.note);
    expect(view.rolling.map((r) => r.reasonLabel)).toEqual([null, null, null, null]);
  });

  it('XLC : dix ans d’historique n’existent pas encore, l’écran le dit', () => {
    const ten = sectorDetailView(detail.XLC).rolling[3];
    expect(ten.reasonLabel).toBe('Historique trop court');
    expect(ten.latest.value).toBe('—');
  });

  it('sans série : la raison, jamais un zéro', () => {
    for (const body of [detail.SOURCE_MUETTE, detail.SANS_YFINANCE]) {
      const view = sectorDetailView(body);
      expect(view.state).toBe('none');
      expect(view.reasonLabel).toBeTruthy();
    }
  });
});

describe('F128 — la carte', () => {
  it('rien n’est lu avant le clic ; un clic ouvre le détail et écrit l’adresse', async () => {
    open();
    const tile = await screen.findByRole('button', { name: /XLK/ });
    expect(fetchMarketsSectorDetail).not.toHaveBeenCalled();
    fireEvent.click(tile);
    expect(await screen.findByText(/Pire baisse/)).toBeTruthy();
    expect(fetchMarketsSectorDetail).toHaveBeenCalledTimes(1);
    expect(fetchMarketsSectorDetail).toHaveBeenCalledWith('XLK');
    expect(screen.getByTestId('adresse').textContent).toBe('?secteur=XLK');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByText(/Pire baisse/)).toBeNull();
    expect(screen.getByTestId('adresse').textContent).toBe('');
  });

  it('un lien rouvre le secteur ; un fonds inconnu ne part pas au back', async () => {
    open('/marches/secteurs?secteur=XLC');
    expect(await screen.findByText('Historique trop court')).toBeTruthy();
    cleanup();
    fetchMarketsSectorDetail.mockClear();
    open('/marches/secteurs?secteur=SPY');
    await screen.findByRole('button', { name: /XLK/ });
    expect(fetchMarketsSectorDetail).not.toHaveBeenCalled();
  });
});
