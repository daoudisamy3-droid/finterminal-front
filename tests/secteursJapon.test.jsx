/**
 * P30 étape 2 — Marchés › Secteurs › Japon (même calcul, Tokyo, yens ET euros).
 *
 * Fixture : `scripts/fixtures/markets_sector_performance_japon_2026_12_30.json`,
 * corps servis par la production le 30/12/2026 (back #1473), copiés sans
 * modification. Aucune capture japonaise à ce jour (première le 30/12 à
 * 18:15 UTC) : la liste et le détail répondent `no_capture_yet`, et l'écran
 * doit le dire sans aucun chiffre. La lecture des sociétés par pages est
 * épinglée à part, sur la forme réelle de `companies_page`
 * (`secteursJaponPages.test.jsx`).
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SectorsPanel } from '../src/pages/MarketsPage';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import { countrySectorDetailView, countrySectorView } from '../src/utils/countrySectors';
import {
  COUNTRY_EXCLUDED_LABELS,
  ATTACHMENT_EXCLUDED_LABELS,
  sectorMarketFromAddress,
} from '../src/components/markets/sectorPerformance/sectorMarketLabels';
import usPerformance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';
import FX from '../scripts/fixtures/markets_sector_performance_japon_2026_12_30.json';

const { pane } = vi.hoisted(() => ({
  pane: (name) => ({ default: () => <p data-testid="bloc-us">{name}</p> }),
}));
vi.mock('../src/components/discovery/SectorsPane', () => pane('societes'));
vi.mock('../src/components/discovery/SectorFundamentalsPane', () => pane('cadres-sec'));
vi.mock('../src/components/macro/LazySection', () => ({
  default: ({ id, children }) => <div data-testid="bloc-us">{id}{children(false)}</div>,
}));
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

function Address() {
  return <span data-testid="adresse">{useLocation().search}</span>;
}

function open(address = '/marches/secteurs?marche=japon') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <SectorsPanel />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const address = () => screen.getByTestId('adresse').textContent;
const NO_CAPTURE = /Aucune capture des sociétés de ce marché n’a encore été prise/;

beforeEach(() => {
  fetchMarketsSectorPerformance.mockImplementation(async (market) => {
    if (market === undefined) return usPerformance.REEL;
    if (market === 'jp') return FX.jp.list;
    throw new Error(`marché inattendu ${market}`);
  });
  fetchMarketsSectorDetail.mockImplementation(async () => FX.jp.detail_industrials);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 Japon — le marché dans l’adresse', () => {
  it('« japon » → la route avec market=jp, même calcul que les trois autres pays', () => {
    const m = sectorMarketFromAddress('japon');
    expect(m.api).toBe('jp');
    expect(m.kind).toBe('calcul');
    expect(m.label).toBe('Japon');
    expect(m.domicile).toBe('Japan');
  });

  it('le bouton Japon suit Royaume-Uni, écrit l’adresse, lit market=jp et retire les blocs US', async () => {
    open('/marches/secteurs');
    await screen.findByText('Performance des onze secteurs');
    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels.indexOf('Japon')).toBe(labels.indexOf('Royaume-Uni') + 1);
    fireEvent.click(screen.getByRole('button', { name: 'Japon' }));
    expect(address()).toBe('?marche=japon');
    expect(await screen.findByText(NO_CAPTURE)).toBeTruthy();
    expect(fetchMarketsSectorPerformance).toHaveBeenCalledWith('jp');
    expect(screen.queryAllByTestId('bloc-us')).toEqual([]);
    expect(screen.getByRole('button', { name: 'Japon' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('le marché reste choisi quand on revient sur l’adresse', async () => {
    open('/marches/secteurs?marche=japon');
    await screen.findByText(NO_CAPTURE);
    expect(screen.getByRole('button', { name: 'Japon' }).getAttribute('aria-pressed')).toBe('true');
    expect(address()).toBe('?marche=japon');
  });
});

describe('P30 Japon — aucune capture : la vraie réponse du 30/12', () => {
  it('la carte dit qu’aucune capture n’existe, sans case, sans chiffre, sans zéro', async () => {
    open();
    await screen.findByText(NO_CAPTURE);
    expect(screen.queryAllByRole('button', { name: /^Secteur / })).toEqual([]);
    const text = document.body.textContent;
    expect(text).not.toMatch(/\d+,\d+\s%/);
    expect(text).not.toContain('no_capture_yet');
    expect(fetchMarketsSectorDetail).not.toHaveBeenCalled();
  });

  it('un secteur dans l’adresse n’ouvre aucun détail tant que la carte n’en sert pas', async () => {
    open('/marches/secteurs?marche=japon&secteur=industrials');
    await screen.findByText(NO_CAPTURE);
    expect(screen.queryByRole('region', { name: /Détail du secteur/ })).toBeNull();
    expect(fetchMarketsSectorDetail).not.toHaveBeenCalled();
  });

  it('la vue pure : état « none », raison traduite, aucune valeur', () => {
    const list = countrySectorView(FX.jp.list);
    expect(list.state).toBe('none');
    expect(list.reason).toBe('no_capture_yet');
    expect(list.reasonLabel).toMatch(NO_CAPTURE);
    const detail = countrySectorDetailView(FX.jp.detail_industrials);
    expect(detail.state).toBe('none');
    expect(detail.reasonLabel).toMatch(NO_CAPTURE);
  });
});

describe('P30 Japon — chaque motif que le back peut servir a son libellé', () => {
  // Back `sector_markets.py` : JP_EXCLUSION_REASONS = EXCLUSION_REASONS + currency_not_local
  // (rattachement) ; motifs d'horizon communs aux quatre pays, `currency_reason` = currency_not_local.
  it('motifs de rattachement', () => {
    for (const code of ['foreign_domicile', 'domicile_missing', 'unknown_in_universe', 'duplicate_isin', 'share_class_duplicate', 'currency_not_local']) {
      expect(ATTACHMENT_EXCLUDED_LABELS[code], code).toBeTruthy();
    }
  });
  it('motifs d’exclusion d’un horizon', () => {
    for (const code of ['absent_at_end', 'no_start_market_cap', 'no_price', 'price_unit_changed', 'currency_not_local', 'split_in_window']) {
      expect(COUNTRY_EXCLUDED_LABELS[code], code).toBeTruthy();
    }
  });
});
