/**
 * Marchés › Matières premières — les 71 séries du Pink Sheet de la Banque
 * mondiale en badges, par catégorie. Fixture des VRAIES réponses de
 * production : `pink_sheet_badges_2027_01_01.json` (catalogue, 9 appels de
 * 8 séries sur 61 mois, une série depuis 1960).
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
import {
  PS_CATEGORIES,
  PS_MONTHLY_REASON,
  chunkKeys,
  groupCatalogue,
  monthlyChange,
  pinkBadgeView,
  pinkCategoryCells,
} from '../src/utils/pinkSheetBadges';
import { formatPercent } from '../src/utils/format';
import ps from '../scripts/fixtures/pink_sheet_badges_2027_01_01.json';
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

const catalogue = ps.catalogue.data.catalogue;
const allSeries = Object.assign({}, ...ps.chunks.map((c) => c.data.series));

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
  fetchPinkSheetCatalogue.mockResolvedValue(ps.catalogue);
  fetchPinkSheetSeries.mockImplementation(async (keys, months) => {
    if (months === 61) {
      const hit = ps.chunks.find((c) => Object.keys(c.data.series).join(',') === keys);
      if (hit) return hit;
    }
    if (keys === 'rice_thai_5_pct' && months === 1200) return ps.rice_max;
    return { source: 'none', data: null, unavailable_reason: 'network_error' };
  });
});

describe('rangement', () => {
  it('les 71 séries du catalogue servi sont rangées, une fois chacune, dans les dix catégories', () => {
    expect(catalogue.length).toBe(71);
    const { categories, missing } = groupCatalogue(catalogue);
    expect(missing).toEqual([]);
    expect(categories.map((c) => c.key)).toEqual(PS_CATEGORIES.map((c) => c.key));
    const placed = categories.flatMap((c) => c.members);
    expect(placed.length).toBe(71);
    expect(new Set(placed).size).toBe(71);
    expect(Object.fromEntries(categories.map((c) => [c.label, c.members.length]))).toEqual({
      Énergie: 9,
      Boissons: 7,
      'Huiles et farines': 11,
      Céréales: 9,
      'Autres aliments': 10,
      'Matières premières agricoles': 9,
      Engrais: 5,
      'Métaux et minerais': 7,
      'Métaux précieux': 3,
      'Indices de prix': 1,
    });
  });

  it('une série inconnue de la liste va dans « Autres séries », une série absente est comptée', () => {
    const extra = [...catalogue.filter((s) => s.key !== 'gold'), { key: 'nouvelle_serie', label: 'New series' }];
    const { categories, missing } = groupCatalogue(extra);
    expect(categories.at(-1).label).toMatch(/Autres séries/);
    expect(categories.at(-1).members).toEqual(['nouvelle_serie']);
    expect(missing).toEqual(['gold']);
  });

  it('huit clés au plus par appel : 9 appels pour 71 séries, 61 mois chacun', () => {
    const chunks = chunkKeys(catalogue.map((s) => s.key));
    expect(chunks.length).toBe(9);
    expect(Math.max(...chunks.map((c) => c.length))).toBe(8);
    expect(ps.chunks.every((c) => Object.values(c.data.series).every((s) => s.window.months_served === 61))).toBe(true);
  });
});

describe('horizons mensuels', () => {
  it('or : novembre contre octobre 2026, et contre novembre 2025, valeurs servies', () => {
    const gold = allSeries.gold;
    const m1 = monthlyChange(gold, 1);
    expect(m1.refPeriod).toBe('2026M10');
    expect(m1.value).toBeCloseTo(3821 / 4105 - 1, 12);
    expect(m1.text).toBe(formatPercent(3821 / 4105 - 1));
    expect(m1.tip).toBe('Moyenne mensuelle, novembre 2026 contre octobre 2026 (Banque mondiale).');
    expect(monthlyChange(gold, 12).refPeriod).toBe('2025M11');
    expect(monthlyChange(gold, 60).refPeriod).toBe('2021M11');
    expect(monthlyChange(gold, 60).value).not.toBeNull();
  });

  it('jour et semaine : « — » et la raison « série mensuelle », jamais 0', () => {
    const cells = pinkCategoryCells(allSeries.maize);
    expect(cells.map((c) => c.horizon)).toEqual(['day', 'week', 'month', 'year']);
    expect(cells[0]).toMatchObject({ value: null, text: '—', reason: PS_MONTHLY_REASON });
    expect(cells[1]).toMatchObject({ value: null, text: '—', reason: PS_MONTHLY_REASON });
    expect(cells[2].value).toBeCloseTo(211.8 / 220.3 - 1, 12);
  });

  it('mois absent, référence nulle, série trop courte : null et la raison (cas DÉRIVÉS d’une vraie série)', () => {
    const gold = allSeries.gold;
    const sansOctobre = { ...gold, history: gold.history.filter((p) => p.period !== '2026M10') };
    expect(monthlyChange(sansOctobre, 1)).toMatchObject({ value: null, text: '—' });
    expect(monthlyChange(sansOctobre, 1).reason).toMatch(/Pas de valeur publiée pour octobre 2026/);
    const zero = { ...gold, history: gold.history.map((p) => (p.period === '2026M10' ? { ...p, value: 0 } : p)) };
    expect(monthlyChange(zero, 1).reason).toMatch(/égale à zéro/);
    const rapeseed = allSeries.rapeseed_oil;
    const courte = { ...rapeseed, first_period: '2026M01', history: rapeseed.history.filter((p) => p.period >= '2026M01') };
    expect(monthlyChange(courte, 60).reason).toMatch(/Série trop courte : elle commence en janvier 2026/);
  });

  it('une série arrêtée (orge, août 2020) part de son dernier mois, et le dit', () => {
    const v = pinkBadgeView(allSeries.barley, { globalLast: '2026M11', updatedOn: 'December 02, 2026' });
    expect(v.lagging).toBe(true);
    expect(v.latestMonth).toBe('août 2020');
    expect(v.vintage).toBe('2 décembre 2026');
    expect(v.horizons.map((h) => h.label)).toEqual(['1 mois', '3 mois', '1 an', '5 ans']);
    expect(v.horizons[0].text).toBe('0,00 %');
  });

  it('unité qui n’est pas un prix en dollars : signalée', () => {
    expect(pinkBadgeView(allSeries.natural_gas_index).isUsdPrice).toBe(false);
    expect(pinkBadgeView(allSeries.plywood).unit).toBe('cents/sheet');
  });
});

describe('à l’écran', () => {
  const rowsOf = (btn) => within(btn.closest('div')).getAllByRole('rowheader');

  it('dix catégories, 71 lignes au total : toute la liste déroulante', async () => {
    wrap(<CommoditiesTab />);
    const names = ['Énergie', 'Boissons', 'Huiles et farines', 'Céréales', 'Autres aliments', 'Matières premières agricoles', 'Engrais', 'Métaux et minerais', 'Métaux précieux', 'Indices de prix'];
    const buttons = [];
    for (const n of names) buttons.push(await screen.findByRole('button', { name: new RegExp(`^${n}`) }));
    expect(fetchPinkSheetSeries).toHaveBeenCalledTimes(9);
    await waitFor(() => expect(rowsOf(buttons[3]).find((r) => r.textContent.startsWith('Barley')).textContent).toMatch(/dernier août 2020/));
    expect(buttons.reduce((n, b) => n + rowsOf(b).length, 0)).toBe(71);
    // Le maïs a deux séries : une seule ligne, sous son nom coté.
    const cereales = buttons[3];
    const rows = rowsOf(cereales).map((r) => r.textContent);
    expect(rows.some((t) => t.startsWith('Maïs'))).toBe(true);
    expect(rows.some((t) => t.startsWith('Maize'))).toBe(false);
    expect(rows.find((t) => t.startsWith('Barley'))).toMatch(/dernier août 2020/);
  });

  it('Céréales ouvertes : badges mensuels et badges cotés avec leur série mensuelle étiquetée', async () => {
    wrap(<CommoditiesTab />);
    fireEvent.click(await screen.findByRole('button', { name: /^Céréales/ }));
    expect(await screen.findByRole('button', { name: 'Agrandir « Rice, Thai 5% »' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Agrandir « Maïs »' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Agrandir « Maize »' })).toBeNull();
    expect(screen.getAllByText(/Moyenne mensuelle \(Banque mondiale, Pink Sheet\)/).length).toBe(2);
    expect(screen.getAllByText(/Jour, semaine : — \(série mensuelle\)/).length).toBe(7);
  });

  it('badge mensuel agrandi : courbe depuis 1960, sans onglet vide', async () => {
    wrap(<CommoditiesTab />);
    fireEvent.click(await screen.findByRole('button', { name: /^Céréales/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Agrandir « Rice, Thai 5% »' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('tab')).toBeNull();
    expect(await within(dialog).findByText(/de janvier 1960 à novembre 2026/)).toBeTruthy();
    expect(fetchPinkSheetSeries).toHaveBeenCalledWith('rice_thai_5_pct', 1200);
    expect(within(dialog).getByRole('button', { name: '5 ans' })).toBeTruthy();
    expect(fetchCftcHistory).not.toHaveBeenCalled();
  });

  it('énergie : le brut de Dubaï a les stocks EIA, le charbon non', async () => {
    wrap(<CommoditiesTab />);
    fireEvent.click(await screen.findByRole('button', { name: /^Énergie/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Agrandir « Crude oil, Dubai »' }));
    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('tab', { name: 'Stocks (EIA)' })).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Agrandir « Coal, Australian »' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('tab')).toBeNull();
  });

  it('Banque mondiale muette : les neuf contrats cotés restent rangés, la raison est dite', async () => {
    fetchPinkSheetCatalogue.mockResolvedValue({ source: 'none', data: null, unavailable_reason: 'network_error' });
    wrap(<CommoditiesTab />);
    expect(await screen.findByText(/Cours mensuels de la Banque mondiale indisponibles : La Banque mondiale n’a pas répondu/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Céréales/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Boissons/ })).toBeNull();
    expect(fetchPinkSheetSeries).not.toHaveBeenCalled();
  });
});
