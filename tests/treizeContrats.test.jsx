/**
 * F207 — les treize contrats que la route du détail sert sans carte (back R164,
 * `#1621`) : une entrée chacun sous les cartes, la vue de F180 telle quelle.
 * Fixture des vraies routes : `gen_commodity_detail_treize_2027_01_02.py`
 * (détail des treize, Yahoo et Banque mondiale réels ; CFTC réelle pour le
 * cacao et le palladium) et `gen_commodities_contrat_2026_12_06.py` (la liste).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CommoditiesTab from '../src/components/markets/commodities/CommoditiesTab';
import {
  fetchCftcHistory,
  fetchMarketsCommodities,
  fetchMarketsCommoditiesPerformance,
  fetchMarketsCommodityDetail,
  fetchPortfolioMacroContext,
} from '../src/lib/api';
import {
  EXTRA_COMMODITIES,
  commodityCode,
  commodityDetailView,
  extraCommodity,
} from '../src/utils/commodityDetail';
import treize from '../scripts/fixtures/commodity_detail_treize_2027_01_02.json';
import liste from '../scripts/fixtures/commodities_contrat_2026_12_06.json';
import badges from '../scripts/fixtures/commodity_badges_2027_01_01.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchCftcHistory: vi.fn(),
  fetchMarketsCommodities: vi.fn(),
  fetchMarketsCommoditiesPerformance: vi.fn(),
  fetchMarketsCommodityDetail: vi.fn(),
  fetchPortfolioMacroContext: vi.fn(),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const CODES = EXTRA_COMMODITIES.map((c) => c.code);

function Address() {
  return <output data-testid="adresse">{useLocation().search}</output>;
}

function open(address = '/marches/matieres') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <CommoditiesTab />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  fetchMarketsCommodities.mockResolvedValue(liste.commodities.body);
  fetchMarketsCommoditiesPerformance.mockResolvedValue(badges.performance);
  fetchMarketsCommodityDetail.mockImplementation(async (code) => treize[code]);
  fetchCftcHistory.mockImplementation(async (c) => treize[`cftc_${c}`]);
  fetchPortfolioMacroContext.mockRejectedValue(new Error('hors sujet'));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F207 — les treize, sur la réponse de la vraie route', () => {
  it('chaque code envoyé est accepté par la route, et le nom affiché est celui servi', () => {
    expect(CODES).toHaveLength(13);
    for (const c of EXTRA_COMMODITIES) {
      const body = treize[c.code];
      expect(body, c.code).toBeTruthy();
      expect(commodityCode(c.code)).toBe(c.code);
      expect(body.data.name).toBe(c.label.replace('’', "'"));
    }
    // Les neuf noms gardent leur chemin ; un nom ou un code hors liste ne part pas.
    expect(commodityCode('BRENT')).toBe('BRENT');
    expect(commodityCode('COCOA')).toBeNull();
    expect(commodityCode('cc')).toBeNull();
    expect(extraCommodity('toString')).toBeNull();
  });

  it('onze ont la vue quotidienne ; cacao et coton la référence seule, échéances datées nommées', () => {
    const ready = CODES.filter((c) => commodityDetailView(treize[c]).state === 'ready');
    expect(ready).toEqual(CODES.filter((c) => c !== 'CC' && c !== 'CT'));
    for (const c of ['CC', 'CT']) {
      const view = commodityDetailView(treize[c]);
      expect(view.state).toBe('reference');
      expect(view.reason).toBe('no_continuous_series');
      expect(view.reasonLabel).toContain('Pas de courbe quotidienne');
      expect(view.datedContracts).toBe(treize[c].data.dated_contracts.measured);
      expect(view.contract).toBe(treize[c].data.contract);
      expect(view.reference.available).toBe(true);
      expect(view.reference.price).toBe(treize[c].data.reference_monthly_level.price);
    }
  });

  it('palladium, riz, bovins et porcs : aucune référence appariée, la raison servie', () => {
    const sans = CODES.filter((c) => treize[c].data.reference_monthly_level.unavailable_reason === 'not_paired');
    expect(sans).toEqual(['PA', 'ZR', 'LE', 'GF', 'HE']);
    for (const c of sans) {
      const ref = commodityDetailView(treize[c]).reference;
      expect(ref.available).toBe(false);
      expect(ref.reasonLabel).toContain('Aucune série de la Banque mondiale');
      expect(ref.notPaired).toBe(treize[c].data.reference_monthly_level.not_paired);
    }
  });

  it('les onze : la base chiffre les sauts, les allers-retours « non qualifié », saisonnalité sans test', () => {
    for (const c of CODES.filter((k) => k !== 'CC' && k !== 'CT')) {
      const view = commodityDetailView(treize[c]);
      expect(view.basis).toContain('séance');
      expect(view.seasonalityNote).toContain('Aucun test');
      for (const e of view.roundTrips.events) {
        expect(e.expiry).toBeNull();
        expect(e.note).toContain('non qualifié');
      }
    }
    expect(commodityDetailView(treize.TTF).basis).toContain('Calendar');
    expect(commodityDetailView(treize.TTF).roundTrips.events.map((e) => e.date)).toEqual(['12/01/2021', '24/02/2022']);
  });
});

// Délai de 15 s : l'onglet entier se rend (grille, badges, fiche, CFTC) ; mesuré
// 0,5 à 1,3 s seul, au-delà de 5 s dans la suite complète sur le poste chargé.
describe('F207 — l’entrée sous les cartes', { timeout: 15000 }, () => {
  it('treize boutons, rien de lu avant le clic ; un clic ouvre la fiche, écrit l’adresse, se referme', async () => {
    open();
    const groupe = await screen.findByRole('group', { name: 'Autres contrats à terme' });
    expect(within(groupe).getAllByRole('button')).toHaveLength(13);
    expect(fetchMarketsCommodityDetail).not.toHaveBeenCalled();
    fireEvent.click(within(groupe).getByRole('button', { name: 'Porcs maigres' }));
    const section = await screen.findByRole('region', { name: 'Détail de Porcs maigres' });
    await within(section).findByText(/Pire baisse/);
    expect(fetchMarketsCommodityDetail).toHaveBeenCalledWith('HE');
    expect(screen.getByTestId('adresse').textContent).toBe('?matiere=HE');
    expect(section.textContent).toContain('Le Pink Sheet ne publie aucune série du porc.');
    expect(section.textContent).toContain(treize.HE.data.reference_monthly_level.definition);
    // Porcs : aucun contrat CFTC lu, dit sans rien deviner.
    expect(screen.getByText(/Non lu par le terminal pour ce contrat/)).toBeTruthy();
    expect(fetchCftcHistory).not.toHaveBeenCalled();
    fireEvent.click(within(section).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('region', { name: 'Détail de Porcs maigres' })).toBeNull();
    expect(screen.getByTestId('adresse').textContent).toBe('');
  });

  it('cacao par un lien : pas de courbe, la référence mensuelle, et le positionnement CFTC servi', async () => {
    open('/marches/matieres?matiere=CC');
    const section = await screen.findByRole('region', { name: 'Détail de Cacao' });
    expect(await within(section).findByText(/Pas de courbe quotidienne/)).toBeTruthy();
    expect(section.textContent).toMatch(/Échéances datées : mesuré le 2027-01-02 : CC=F rend une seule ligne/);
    expect(section.textContent).toContain('Référence mensuelle de la Banque mondiale — Cocoa ($/kg)');
    expect(within(section).queryByText(/Pire baisse/)).toBeNull();
    expect(await screen.findByText('Cacao (ICE US)')).toBeTruthy();
    expect(fetchCftcHistory).toHaveBeenCalledWith('CC');
    expect(section.textContent).not.toMatch(/\b(cher|bulle|acheter|vendre|favorable|opportunité)\b/i);
  });

  it('palladium : vue quotidienne, sans référence appariée, positionnement CFTC', async () => {
    open('/marches/matieres?matiere=PA');
    const section = await screen.findByRole('region', { name: 'Détail de Palladium' });
    await within(section).findByText(/Pire baisse/);
    expect(section.textContent).toContain('Le Pink Sheet ne publie aucune série du palladium.');
    expect(section.textContent).not.toContain('Aucune série de la Banque mondiale n’est appariée');
    expect(await screen.findByText('Palladium (NYMEX)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Palladium' }).getAttribute('aria-pressed')).toBe('true');
  });
});
