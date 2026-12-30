/**
 * P30 Japon — les sociétés d'un secteur lues par pages (`companies_limit`,
 * `companies_offset`, back #1473).
 *
 * Aucun corps japonais n'existe encore (première capture le 30/12 à 18:15
 * UTC) : la forme de `companies_page` est lue sur la VRAIE route, détail
 * Industrie de la France servi par la production le 30/12/2026, entier puis en
 * deux pages de 50 (`markets_sector_performance_japon_2026_12_30.json`). Le
 * Japon lit par pages de 100 ; ce fichier ramène la taille à 50 pour rejouer
 * ces deux pages réelles telles quelles. Les deux pages recollées redonnent la
 * liste entière, symbole pour symbole.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CountrySectorDetail from '../src/components/markets/sectorPerformance/CountrySectorDetail';
import { fetchMarketsSectorDetail } from '../src/lib/api';
import { mergeSectorDetailPages } from '../src/hooks/useMarketsSectorDetailPages';
import { SECTOR_MARKETS } from '../src/components/markets/sectorPerformance/sectorMarketLabels';
import FX from '../scripts/fixtures/markets_sector_performance_japon_2026_12_30.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsSectorDetail: vi.fn(),
}));
vi.mock('../src/components/markets/sectorPerformance/sectorMarketLabels', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    SECTOR_MARKETS: real.SECTOR_MARKETS.map((m) => (m.api === 'jp' ? { ...m, companiesPageSize: 50 } : m)),
  };
});

const [P0, P1] = FX.fr_industrials.pages_of_50;
const FULL = FX.fr_industrials.full;

function open(market = 'jp') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CountrySectorDetail sectorKey="industrials" market={market} horizon="day" onClose={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const rows = async () => {
  const table = await screen.findByRole('table', { name: 'Sociétés du secteur' });
  return within(table).getAllByRole('row').slice(1);
};

beforeEach(() => {
  fetchMarketsSectorDetail.mockImplementation(async (key, market, page) => {
    if (!page) return FULL;
    if (page.offset === 0 && page.limit === 50) return P0;
    if (page.offset === 50 && page.limit === 50) return P1;
    throw new Error(`page inattendue ${JSON.stringify(page)}`);
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 Japon — sociétés par pages', () => {
  it('le Japon lit par pages de 100 ; les trois autres pays restent en une requête entière', async () => {
    const real = await vi.importActual('../src/components/markets/sectorPerformance/sectorMarketLabels');
    expect(real.SECTOR_MARKETS.find((m) => m.api === 'jp').companiesPageSize).toBe(100);
    for (const api of ['fr', 'de', 'uk']) expect(real.SECTOR_MARKETS.find((m) => m.api === api).companiesPageSize).toBeUndefined();
    expect(SECTOR_MARKETS.find((m) => m.api === 'jp').companiesPageSize).toBe(50);
  });

  it('la première page part seule, dit « 50 chargées sur 96 », et la suivante s’ajoute au clic', async () => {
    open();
    expect(await rows()).toHaveLength(50);
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['industrials', 'jp', { offset: 0, limit: 50 }]]);
    expect(document.body.textContent).toMatch(/50 chargées sur 96 dans le secteur/);
    fireEvent.click(screen.getByRole('button', { name: 'Afficher les 46 suivantes' }));
    await screen.findByText('Sociétés (96)', { exact: false });
    const all = await rows();
    expect(all).toHaveLength(96);
    expect(fetchMarketsSectorDetail.mock.calls[1]).toEqual(['industrials', 'jp', { offset: 50, limit: 50 }]);
    // Liste entière : plus de compteur partiel, plus de bouton.
    expect(document.body.textContent).not.toMatch(/chargées sur/);
    expect(screen.queryByRole('button', { name: /suivantes/ })).toBeNull();
    // Ordre servi : celui de la liste entière, ligne pour ligne.
    const symbols = all.map((r) => r.querySelector('td').textContent);
    expect(symbols).toEqual(FULL.data.companies.map((c) => c.symbol));
  });

  it('une industrie choisie sur une liste partielle dit que le filtre ne porte que sur les chargées', async () => {
    open();
    await rows();
    const industry = P0.data.industries[0];
    fireEvent.click(screen.getByRole('button', { name: industry.industry }));
    expect(document.body.textContent).toContain('Filtre appliqué aux sociétés chargées seulement');
    expect(document.body.textContent).toContain(`l’industrie en compte ${industry.companies_count}`);
  });

  it('les pages recollées redonnent le corps entier, poids du secteur entier compris', () => {
    const merged = mergeSectorDetailPages([P0, P1]);
    expect(merged.data.companies).toEqual(FULL.data.companies);
    expect(merged.data.companies_page).toMatchObject({ offset: 0, returned: 96, total: 96 });
    expect(mergeSectorDetailPages([])).toBeNull();
    expect(mergeSectorDetailPages([FX.jp.detail_industrials])).toBe(FX.jp.detail_industrials);
  });

  it('la France garde sa requête entière, sans paramètre de page', async () => {
    open('fr');
    expect(await rows()).toHaveLength(96);
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['industrials', 'fr']]);
    expect(document.body.textContent).not.toMatch(/chargées sur/);
  });
});
