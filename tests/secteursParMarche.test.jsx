/**
 * P30 étape 1 — Marchés › Secteurs par marché (États-Unis, Monde, Europe).
 *
 * Fixture : `scripts/fixtures/markets_sector_performance_marches_2026_12_28.json`,
 * réduite depuis la sortie de la VRAIE route écrite par le lot serveur
 * (`p30/fixture-etape1.json`) ; rien n'y est écrit à la main. La vue US est
 * épinglée à part, octet pour octet (`secteursMarcheUsInchange.test.jsx`).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SectorsPanel } from '../src/pages/MarketsPage';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import { marketSectorView } from '../src/utils/marketSectors';
import { sectorMarketFromAddress } from '../src/components/markets/sectorPerformance/sectorMarketLabels';
import usPerformance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';
import usDetail from '../scripts/fixtures/sector_detail_2026_12_13.json';
import FX from '../scripts/fixtures/markets_sector_performance_marches_2026_12_28.json';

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
  return <output data-testid="adresse">{useLocation().search}</output>;
}

function open(address = '/marches/secteurs') {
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
// L'en-tête est là dès le chargement : on attend les cases, pas le titre.
const tiles = () => screen.findAllByRole('button', { name: /ETF / });
const usBlocks = () => screen.queryAllByTestId('bloc-us').map((e) => e.textContent);

beforeEach(() => {
  fetchMarketsSectorPerformance.mockImplementation(async (market) => {
    if (market === undefined) return usPerformance.REEL;
    return FX.performance[market];
  });
  fetchMarketsSectorDetail.mockImplementation(async (symbol, market) => {
    if (market === undefined) return usDetail[symbol];
    return FX.detail[market]?.[symbol];
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 — le marché dans l’adresse', () => {
  it('absent ou inconnu → États-Unis', () => {
    expect(sectorMarketFromAddress(null).api).toBe('us');
    expect(sectorMarketFromAddress('mars').api).toBe('us');
    expect(sectorMarketFromAddress('monde').api).toBe('world');
    expect(sectorMarketFromAddress('europe').api).toBe('europe');
  });

  it('États-Unis : les blocs d’avant, aucune requête avec un marché', async () => {
    open();
    await screen.findByText('Performance des onze secteurs');
    expect(usBlocks()).toEqual(['societes', 'cadres-sec', 'secteurs-recessions']);
    expect(screen.getByRole('button', { name: 'États-Unis' }).getAttribute('aria-pressed')).toBe('true');
    expect(fetchMarketsSectorPerformance.mock.calls).toEqual([[]]);
  });

  it('choisir Monde écrit l’adresse, retire les blocs US et le dit', async () => {
    open('/marches/secteurs?secteur=XLK');
    await screen.findByText('Performance des onze secteurs');
    fireEvent.click(screen.getByRole('button', { name: 'Monde' }));
    // Le secteur US ouvert est fermé : son fonds n'est pas du panneau Monde.
    expect(address()).toBe('?marche=monde');
    await screen.findByText(/Performance des secteurs · Monde/);
    expect(usBlocks()).toEqual([]);
    expect(screen.getByText(/La liste des sociétés par pays arrive à l’étape 2/)).toBeTruthy();
    expect(fetchMarketsSectorPerformance).toHaveBeenCalledWith('world');
    fireEvent.click(screen.getByRole('button', { name: 'États-Unis' }));
    expect(address()).toBe('');
    await screen.findByText('Performance des onze secteurs');
  });

  it('le marché est gardé à l’ouverture d’un secteur et à son retour', async () => {
    open('/marches/secteurs?marche=europe');
    const first = FX.performance.europe.data.sectors.find((r) => r.served);
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(first.symbol.replace('.', '\\.')) }));
    expect(address()).toBe(`?marche=europe&secteur=${encodeURIComponent(first.symbol)}`);
    expect(fetchMarketsSectorDetail).toHaveBeenCalledWith(first.symbol, 'europe');
    fireEvent.click(await screen.findByRole('button', { name: 'Fermer' }));
    expect(address()).toBe('?marche=europe');
  });

  for (const [addressValue, market, symbol] of [['monde', 'world', 'XDWT.DE'], ['europe', 'europe', 'EXV1.DE']]) {
    it(`${addressValue} : un lien rouvre le détail de ${symbol}, lu sur son marché`, async () => {
      open(`/marches/secteurs?marche=${addressValue}&secteur=${symbol}`);
      expect(await screen.findByText(/Pire baisse/)).toBeTruthy();
      expect(fetchMarketsSectorDetail.mock.calls).toEqual([[symbol, market]]);
      const row = FX.performance[market].data.sectors.find((r) => r.symbol === symbol);
      const section = screen.getByRole('region', { name: `Détail du secteur ${symbol}` });
      expect(section.textContent).toContain(`${row.sector_label} · ${symbol} en détail`);
      expect(section.textContent).toContain(`${FX.performance[market].classification} · ${row.etf.currency}`);
      expect(section.textContent).toContain(FX.detail[market][symbol].data.seasonality.note);
    });
  }

  it('un fonds US dans une adresse Monde ne part pas au back', async () => {
    open('/marches/secteurs?marche=monde&secteur=XLK');
    await tiles();
    expect(fetchMarketsSectorDetail).not.toHaveBeenCalled();
  });
});

describe('P30 — la carte hors États-Unis, sur la réponse de la vraie route', () => {
  for (const [market, addressValue, classification] of [
    ['world', 'monde', 'GICS'],
    ['europe', 'europe', 'ICB'],
  ]) {
    it(`${addressValue} : chaque case dit performance, période, séance, ETF, classification, devise`, async () => {
      const body = FX.performance[market];
      const view = marketSectorView(body);
      expect(view.state).toBe('ready');
      expect(view.classification).toBe(classification);
      open(`/marches/secteurs?marche=${addressValue}`);
      await tiles();
      expect(screen.getByText(`Performance des secteurs · ${body.market_label}`)).toBeTruthy();
      for (const t of view.tiles) {
        const tile = screen.getByRole('button', { name: new RegExp(`ETF ${t.etf.symbol.replace('.', '\\.')}`) });
        const text = tile.textContent;
        expect(text).toContain(`ETF ${t.etf.symbol}`);
        expect(text).toContain(`${classification} · ${t.etf.currency}`);
        if (t.value != null) {
          expect(text).toContain(t.valueDisplay);
          expect(text).toContain(`Séance, depuis le ${t.refDate}`);
        } else {
          expect(text).toContain('—');
        }
        expect(text).toMatch(/séance du (\d{2}\/\d{2}\/\d{4}|—)/);
      }
    });

    it(`${addressValue} : un secteur absent est écrit avec sa raison servie`, async () => {
      const body = FX.performance[market];
      open(`/marches/secteurs?marche=${addressValue}`);
      await tiles();
      const list = screen.getByLabelText('Secteurs absents');
      for (const a of body.absent) {
        expect(within(list).getByText(a.label)).toBeTruthy();
        expect(list.textContent).toContain(a.reason);
      }
    });
  }

  it('la classification servie est écrite telle quelle ; ICB n’est jamais dit GICS', async () => {
    open('/marches/secteurs?marche=europe');
    const all = await tiles();
    expect(document.body.textContent).toContain(FX.performance.europe.classification_note);
    expect(all).toHaveLength(FX.performance.europe.data.sectors.length);
    for (const tile of all) {
      expect(tile.textContent).not.toContain('GICS ·');
    }
  });

  it('les quatre états : chargement, indisponible, erreur, contenu', async () => {
    fetchMarketsSectorPerformance.mockImplementation(() => new Promise(() => {}));
    const { container } = open('/marches/secteurs?marche=monde');
    expect(container.querySelector('.animate-pulse, [aria-busy="true"], [class*="skeleton" i]')).toBeTruthy();
    cleanup();
    // Dérivé du corps réel Monde par une modification nommée : la route sert
    // `source: "none"` et cette raison quand aucun fonds ne répond (aucune capture).
    fetchMarketsSectorPerformance.mockResolvedValue({
      ...FX.performance.world,
      source: 'none',
      unavailable_reason: 'no_etf_series_served',
    });
    open('/marches/secteurs?marche=monde');
    expect(await screen.findByText('Aucun des fonds sectoriels de ce marché n’a rendu de série de cours.')).toBeTruthy();
    cleanup();
    fetchMarketsSectorPerformance.mockRejectedValue(new Error('503'));
    open('/marches/secteurs?marche=monde');
    // La requête retente une fois (`retry: 1` du crochet) avant l'erreur.
    expect(await screen.findByText(/n’a pas pu être chargée/, {}, { timeout: 5000 })).toBeTruthy();
    cleanup();
    fetchMarketsSectorPerformance.mockResolvedValue(FX.performance.world);
    open('/marches/secteurs?marche=monde');
    expect(await tiles()).toHaveLength(FX.performance.world.data.sectors.length);
  });
});
