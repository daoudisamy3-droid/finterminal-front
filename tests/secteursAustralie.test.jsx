/**
 * P30 étape 2 — Marchés › Secteurs › Australie (même calcul, ASX, dollars
 * australiens ET euros, sociétés lues par pages comme le Japon).
 *
 * Fixture : `scripts/fixtures/markets_sector_performance_australie_2026_12_30.json`,
 * corps servis par la production le 30/12/2026 (back #1523), copiés sans
 * modification. Aucune capture australienne à ce jour (première le 30/12 à
 * 18:15 UTC) : la liste et les détails répondent `no_capture_yet`, et l'écran
 * doit le dire sans aucun chiffre. La lecture par pages elle-même est épinglée
 * sur la forme réelle de `companies_page` dans `secteursJaponPages.test.jsx`.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SectorsPanel } from '../src/pages/MarketsPage';
import CountrySectorDetail from '../src/components/markets/sectorPerformance/CountrySectorDetail';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import { countrySectorDetailView, countrySectorView } from '../src/utils/countrySectors';
import {
  COUNTRY_EXCLUDED_LABELS,
  ATTACHMENT_EXCLUDED_LABELS,
  SECTOR_MARKETS,
  sectorMarketFromAddress,
} from '../src/components/markets/sectorPerformance/sectorMarketLabels';
import usPerformance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';
import FX from '../scripts/fixtures/markets_sector_performance_australie_2026_12_30.json';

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

function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function open(address = '/marches/secteurs?marche=australie') {
  return render(
    <QueryClientProvider client={client()}>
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
    if (market === 'au') return FX.au.list;
    throw new Error(`marché inattendu ${market}`);
  });
  fetchMarketsSectorDetail.mockImplementation(async (key) => {
    if (key === 'materials') return FX.au.detail_materials_page0;
    if (key === 'communication-services') return FX.au.detail_communication;
    throw new Error(`secteur inattendu ${key}`);
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 Australie — le marché dans l’adresse', () => {
  it('« australie » → la route avec market=au, même calcul, lue par pages de 100', () => {
    const m = sectorMarketFromAddress('australie');
    expect(m.api).toBe('au');
    expect(m.kind).toBe('calcul');
    expect(m.label).toBe('Australie');
    expect(m.domicile).toBe('Australia');
    expect(m.companiesPageSize).toBe(100);
    for (const api of ['fr', 'de', 'uk']) expect(SECTOR_MARKETS.find((x) => x.api === api).companiesPageSize).toBeUndefined();
  });

  it('le bouton Australie suit Japon, écrit l’adresse, lit market=au et retire les blocs US', async () => {
    open('/marches/secteurs');
    await screen.findByText('Performance des onze secteurs');
    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels.indexOf('Australie')).toBe(labels.indexOf('Japon') + 1);
    fireEvent.click(screen.getByRole('button', { name: 'Australie' }));
    expect(address()).toBe('?marche=australie');
    expect(await screen.findByText(NO_CAPTURE)).toBeTruthy();
    expect(fetchMarketsSectorPerformance).toHaveBeenCalledWith('au');
    expect(screen.queryAllByTestId('bloc-us')).toEqual([]);
    expect(screen.getByRole('button', { name: 'Australie' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('le marché reste choisi quand on revient sur l’adresse', async () => {
    open('/marches/secteurs?marche=australie');
    await screen.findByText(NO_CAPTURE);
    expect(screen.getByRole('button', { name: 'Australie' }).getAttribute('aria-pressed')).toBe('true');
    expect(address()).toBe('?marche=australie');
  });
});

describe('P30 Australie — aucune capture : la vraie réponse du 30/12', () => {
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
    open('/marches/secteurs?marche=australie&secteur=materials');
    await screen.findByText(NO_CAPTURE);
    expect(screen.queryByRole('region', { name: /Détail du secteur/ })).toBeNull();
    expect(fetchMarketsSectorDetail).not.toHaveBeenCalled();
  });

  it('le détail Matériaux part en page de 100 et dit l’absence de capture, sans chiffre', async () => {
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter>
          <CountrySectorDetail sectorKey="materials" market="au" horizon="day" onClose={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(await screen.findByText(NO_CAPTURE)).toBeTruthy();
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['materials', 'au', { offset: 0, limit: 100 }]]);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('button', { name: /suivantes/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/chargées sur/);
  });

  it('la vue pure : état « none », raison traduite, aucune valeur', () => {
    const list = countrySectorView(FX.au.list);
    expect(list.state).toBe('none');
    expect(list.reason).toBe('no_capture_yet');
    expect(list.reasonLabel).toMatch(NO_CAPTURE);
    for (const body of [FX.au.detail_materials_page0, FX.au.detail_communication]) {
      const detail = countrySectorDetailView(body);
      expect(detail.state).toBe('none');
      expect(detail.reasonLabel).toMatch(NO_CAPTURE);
    }
  });
});

describe('P30 Australie — chaque motif que le back peut servir a son libellé', () => {
  // Back `sector_markets.py` (#1523) : AU_EXCLUSION_REASONS = EXCLUSION_REASONS + currency_not_local
  // (rattachement) ; motifs d'horizon communs, `currency_reason` = currency_not_local.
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
