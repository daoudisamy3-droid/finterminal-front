/**
 * F206 — Marchés › Matières premières : le positionnement des fonds (CFTC)
 * du platine, du blé et du maïs, et plus le message périmé « pas dans la liste
 * des contrats lus par le terminal » (faux depuis le back R161, `#1616`).
 * Fixture des vraies routes : `gen_cftc_platine_ble_mais_2027_01_02.py`
 * (`/macro/cftc/positioning/{PL,ZW,KE,ZC}/history`).
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CommoditiesTab from '../src/components/markets/commodities/CommoditiesTab';
import {
  fetchCftcHistory,
  fetchMarketsCommodities,
  fetchMarketsCommoditiesPerformance,
  fetchPinkSheetCatalogue,
  fetchPinkSheetSeries,
  fetchPortfolioMacroContext,
  fetchTickerData,
} from '../src/lib/api';
import { CFTC_ABSENT, CFTC_CONTRACT, CFTC_SEPARATE, cftcHistoryView } from '../src/utils/commodityBadges';
import badges from '../scripts/fixtures/commodity_badges_2027_01_01.json';
import liste from '../scripts/fixtures/commodities_contrat_2026_12_06.json';
import cftc from '../scripts/fixtures/cftc_platine_ble_mais_2027_01_02.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsCommodities: vi.fn(),
  fetchMarketsCommoditiesPerformance: vi.fn(),
  fetchCftcHistory: vi.fn(),
  fetchTickerData: vi.fn(),
  fetchPortfolioMacroContext: vi.fn(),
  fetchPinkSheetCatalogue: vi.fn(),
  fetchPinkSheetSeries: vi.fn(),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

function wrap(node) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/marches/matieres']}>{node}</MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchMarketsCommodities.mockResolvedValue(liste.commodities.body);
  fetchMarketsCommoditiesPerformance.mockResolvedValue(badges.performance);
  fetchCftcHistory.mockImplementation(async (c) => cftc[`cftc_${c}`]);
  fetchTickerData.mockResolvedValue({ source: 'none', data: [] });
  fetchPortfolioMacroContext.mockRejectedValue(new Error('hors sujet'));
  fetchPinkSheetCatalogue.mockResolvedValue({ source: 'none', data: null, unavailable_reason: 'network_error' });
  fetchPinkSheetSeries.mockResolvedValue({ source: 'none', data: null, unavailable_reason: 'network_error' });
});

async function openPositioning(category, name) {
  wrap(<CommoditiesTab />);
  fireEvent.click(await screen.findByRole('button', { name: category }));
  fireEvent.click(await screen.findByRole('button', { name: `Agrandir « ${name} »` }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('tab', { name: 'Positionnement (CFTC)' }));
  return dialog;
}

describe('F206 — contrats CFTC du platine, du blé et du maïs', () => {
  it('la table des contrats porte PL, ZW, ZC et garde le blé dur à part', () => {
    expect(CFTC_CONTRACT.PLATINUM).toBe('PL');
    expect(CFTC_CONTRACT.WHEAT).toBe('ZW');
    expect(CFTC_CONTRACT.CORN).toBe('ZC');
    expect(CFTC_SEPARATE.WHEAT).toEqual(['KE']);
    expect(Object.keys(CFTC_SEPARATE.WHEAT)).not.toContain('ZW');
  });

  it('le message périmé a disparu ; seul le Brent garde sa raison (ICE Europe)', () => {
    expect(Object.keys(CFTC_ABSENT)).toEqual(['BRENT']);
    for (const text of Object.values(CFTC_ABSENT)) {
      expect(text).not.toMatch(/pas dans la liste des contrats/);
    }
  });

  it('les quatre réponses réelles se lisent : population « managed money », un rapport par ligne', () => {
    for (const k of ['PL', 'ZW', 'KE', 'ZC']) {
      const view = cftcHistoryView(cftc[`cftc_${k}`]);
      expect(view.state).toBe('ready');
      expect(view.rows.length).toBe(cftc[`cftc_${k}`].data.count);
      expect(view.category).toMatch(/managed money/);
      expect(view.rows[0].date).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    }
    expect(cftcHistoryView(cftc.cftc_KE).label).toMatch(/dur d'hiver/);
    expect(cftcHistoryView(cftc.cftc_ZW).label).toMatch(/tendre/);
  });

  it('platine : le tableau CFTC est lu sur PL', async () => {
    const dialog = await openPositioning(/^Métaux précieux/, 'Platine');
    expect(await within(dialog).findByRole('columnheader', { name: 'Variation 1 sem.' })).toBeTruthy();
    expect(fetchCftcHistory).toHaveBeenCalledWith('PL');
    expect(within(dialog).queryByText(/pas dans la liste des contrats/)).toBeNull();
    expect(within(dialog).getAllByRole('row').length).toBe(cftc.cftc_PL.data.count + 1);
  });

  it('maïs : le tableau CFTC est lu sur ZC', async () => {
    const dialog = await openPositioning(/^Céréales/, 'Maïs');
    expect(await within(dialog).findByRole('columnheader', { name: 'Variation 1 sem.' })).toBeTruthy();
    expect(fetchCftcHistory).toHaveBeenCalledWith('ZC');
    expect(fetchCftcHistory).not.toHaveBeenCalledWith('KE');
    expect(within(dialog).getAllByRole('row').length).toBe(cftc.cftc_ZC.data.count + 1);
  });

  it('blé : le blé tendre de Chicago, puis le blé dur d’hiver nommé à part, jamais additionné', async () => {
    const dialog = await openPositioning(/^Céréales/, 'Blé');
    await waitFor(() => expect(fetchCftcHistory).toHaveBeenCalledWith('KE'));
    expect(fetchCftcHistory).toHaveBeenCalledWith('ZW');
    expect(await within(dialog).findByText(cftc.cftc_ZW.data.label)).toBeTruthy();
    expect(await within(dialog).findByText(cftc.cftc_KE.data.label)).toBeTruthy();
    expect(within(dialog).getByText(/jamais additionnés/)).toBeTruthy();
    // Deux tableaux distincts : chacun ses rapports, aucune ligne fusionnée.
    await waitFor(() =>
      expect(within(dialog).getAllByRole('row').length).toBe(cftc.cftc_ZW.data.count + cftc.cftc_KE.data.count + 2)
    );
  });

  it('un contrat qui ne répond pas est dit sans casser l’autre (blé)', async () => {
    fetchCftcHistory.mockImplementation(async (c) =>
      c === 'KE' ? { source: 'none', data: null, unavailable_reason: 'cftc_unreachable' } : cftc[`cftc_${c}`]
    );
    const dialog = await openPositioning(/^Céréales/, 'Blé');
    expect(await within(dialog).findByText(/La CFTC n’a pas répondu/)).toBeTruthy();
    expect(await within(dialog).findByText(cftc.cftc_ZW.data.label)).toBeTruthy();
  });
});
