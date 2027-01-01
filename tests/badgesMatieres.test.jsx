/**
 * Badges de Marchés › Matières premières : badges de catégorie (quatre
 * horizons servis), badge agrandissable GÉNÉRIQUE (`ExpandableCard` +
 * `ExpandedModal`), sous-onglets d'une matière.
 * Fixture des vraies routes : `gen_commodity_badges_2027_01_01.py`
 * (`/markets/commodities-performance`, `/macro/cftc/positioning/{c}/history`).
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CommoditiesTab from '../src/components/markets/commodities/CommoditiesTab';
import ExpandableCard from '../src/components/expandable/ExpandableCard';
import {
  fetchCftcHistory,
  fetchMarketsCommodities,
  fetchMarketsCommoditiesPerformance,
  fetchPinkSheetCatalogue,
  fetchPinkSheetSeries,
  fetchPortfolioMacroContext,
  fetchTickerData,
} from '../src/lib/api';
import {
  CFTC_ABSENT,
  cftcHistoryView,
  commoditiesPerformanceView,
  httpDateDisplay,
  intradayWindow,
} from '../src/utils/commodityBadges';
import { formatPercent } from '../src/utils/format';
import badges from '../scripts/fixtures/commodity_badges_2027_01_01.json';
import liste from '../scripts/fixtures/commodities_contrat_2026_12_06.json';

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
  fetchCftcHistory.mockImplementation(async (c) => badges[`cftc_${c}`]);
  fetchTickerData.mockResolvedValue({ source: 'none', data: [] });
  fetchPortfolioMacroContext.mockRejectedValue(new Error('hors sujet'));
  // Ce fichier teste les contrats cotés ; les séries mensuelles ont le leur
  // (badgesPinkSheet.test.jsx). Ici la Banque mondiale est muette.
  fetchPinkSheetCatalogue.mockResolvedValue({ source: 'none', data: null, unavailable_reason: 'network_error' });
  fetchPinkSheetSeries.mockResolvedValue({ source: 'none', data: null, unavailable_reason: 'network_error' });
});

describe('lectures pures', () => {
  it('les quatre catégories et les neuf lignes, valeurs servies au format FR', () => {
    const view = commoditiesPerformanceView(badges.performance);
    expect(view.state).toBe('ready');
    expect(view.categories.map((c) => c.key)).toEqual(['precious', 'energy', 'industrial', 'agriculture']);
    expect(view.categories.flatMap((c) => c.members).length).toBe(9);
    const served = badges.performance.data.categories[0].members[0];
    const gold = view.categories[0].members[0];
    expect(gold.key).toBe('GOLD');
    served.horizons.year.value === null
      ? expect(gold.cells[3].text).toBe('—')
      : expect(gold.cells[3].text).toBe(formatPercent(served.horizons.year.value));
    expect(gold.cells[3].text).not.toMatch(/\d\.\d/);
  });

  it('une réponse muette est dite, pas vide', () => {
    const view = commoditiesPerformanceView(badges.performance_none);
    expect(view.state).toBe('unavailable');
    expect(view.reasonLabel).toMatch(/pas configuré/);
  });

  it('historique CFTC : une ligne par rapport, du plus récent au plus ancien', () => {
    const view = cftcHistoryView(badges.cftc_GC);
    expect(view.state).toBe('ready');
    expect(view.rows.length).toBe(badges.cftc_GC.data.count);
    expect(view.rows[0].date).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
    expect(view.category).toMatch(/managed money/);
    const oldest = view.rows[view.rows.length - 1];
    expect(oldest.change).toBe('—');
    expect(oldest.changeReason).toMatch(/rapport précédent absent/);
    expect(cftcHistoryView(badges.cftc_none).state).toBe('unavailable');
  });

  it('en-tête HTTP en date FR, illisible = null', () => {
    expect(httpDateDisplay('Wed, 30 Dec 2026 20:30:07 GMT')).toBe('30/12/2026');
    expect(httpDateDisplay('pas une date')).toBeNull();
    expect(httpDateDisplay(null)).toBeNull();
  });

  it('fenêtres horaires : la dernière date servie, puis sept jours', () => {
    const pts = [
      { t: '2026-12-20T10:00:00-05:00', value: 1 },
      { t: '2026-12-29T10:00:00-05:00', value: 2 },
      { t: '2026-12-31T09:00:00-05:00', value: 3 },
      { t: '2026-12-31T10:00:00-05:00', value: 4 },
    ];
    expect(intradayWindow(pts, 'day').map((p) => p.value)).toEqual([3, 4]);
    expect(intradayWindow(pts, 'week').map((p) => p.value)).toEqual([2, 3, 4]);
    expect(intradayWindow(pts, 'month').length).toBe(4);
    expect(intradayWindow([], 'day')).toEqual([]);
  });
});

describe('ExpandableCard — générique', () => {
  it('ouvre en plein écran, ne monte que l’onglet choisi, Échap rend le focus', async () => {
    const second = vi.fn(() => <p>deuxième</p>);
    wrap(
      <ExpandableCard
        title="Exemple"
        tabs={[
          { key: 'a', label: 'Premier', render: () => <p>premier</p> },
          { key: 'b', label: 'Second', render: second },
        ]}
      >
        <div>badge exemple</div>
      </ExpandableCard>
    );
    const trigger = screen.getByRole('button', { name: 'Agrandir « Exemple »' });
    expect(screen.queryByRole('dialog')).toBeNull();
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('premier')).toBeTruthy();
    expect(second).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Second' }));
    expect(within(dialog).getByText('deuxième')).toBeTruthy();
    expect(within(dialog).getByRole('tab', { name: 'Second' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
});

describe('l’onglet Matières premières', () => {
  it('quatre badges de catégorie, les badges des matières au clic', async () => {
    wrap(<CommoditiesTab />);
    const energy = await screen.findByRole('button', { name: /^Énergie/ });
    expect(screen.getByRole('button', { name: /^Métaux précieux/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pétrole Brent' })).toBeNull();
    expect(energy.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(energy);
    expect(energy.getAttribute('aria-expanded')).toBe('true');
    expect(await screen.findByRole('button', { name: 'Pétrole Brent' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Agrandir « Pétrole Brent »' })).toBeTruthy();
  });

  it('badge agrandi : le Brent n’a pas de positionnement CFTC, et la raison est dite', async () => {
    wrap(<CommoditiesTab />);
    fireEvent.click(await screen.findByRole('button', { name: /^Énergie/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Agrandir « Pétrole Brent »' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('tab', { name: 'Stocks (EIA)' })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Positionnement (CFTC)' }));
    expect(within(dialog).getByText(new RegExp(CFTC_ABSENT.BRENT.slice(0, 30)))).toBeTruthy();
    expect(fetchCftcHistory).not.toHaveBeenCalled();
  });

  it('badge agrandi de l’or : tableau CFTC daté, pas d’onglet Stocks', async () => {
    wrap(<CommoditiesTab />);
    fireEvent.click(await screen.findByRole('button', { name: /^Métaux précieux/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Agrandir « Or »' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('tab', { name: 'Stocks (EIA)' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Positionnement (CFTC)' }));
    expect(await within(dialog).findByRole('columnheader', { name: 'Variation 1 sem.' })).toBeTruthy();
    expect(fetchCftcHistory).toHaveBeenCalledWith('GC');
    expect(within(dialog).getAllByRole('row').length).toBe(badges.cftc_GC.data.count + 1);
  });

  it('courbe sans barre servie : « indisponible » dit, jamais une courbe inventée', async () => {
    wrap(<CommoditiesTab />);
    fireEvent.click(await screen.findByRole('button', { name: /^Métaux précieux/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Agrandir « Or »' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/Indisponible : la source de cours n’a servi aucune barre horaire/)).toBeTruthy();
    expect(fetchTickerData).toHaveBeenCalledWith('GC=F', 'ohlcv', { timeframe: '1hour', period: '1mo' });
  });

  it('horizons muets : les badges de catégorie restent, la raison est dite', async () => {
    fetchMarketsCommoditiesPerformance.mockResolvedValue(badges.performance_none);
    wrap(<CommoditiesTab />);
    expect(await screen.findByText(/Horizons des contrats cotés indisponibles/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Énergie/ })).toBeTruthy();
  });
});
