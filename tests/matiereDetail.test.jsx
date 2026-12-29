/**
 * F180 — une matière première en détail, au clic sur le nom d'une carte.
 * Fixtures des vraies routes : `gen_commodity_detail_2026_12_29.py` (détail,
 * Yahoo et Banque mondiale) et `gen_commodities_contrat_2026_12_06.py` (la
 * liste `/markets/commodities`).
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CommoditiesTab from '../src/components/markets/commodities/CommoditiesTab';
import {
  fetchMarketsCommodities,
  fetchMarketsCommodityDetail,
  fetchPortfolioMacroContext,
} from '../src/lib/api';
import { commodityCode, commodityDetailView, referenceNumber } from '../src/utils/commodityDetail';
import detail from '../scripts/fixtures/commodity_detail_2026_12_29.json';
import liste from '../scripts/fixtures/commodities_contrat_2026_12_06.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsCommodities: vi.fn(),
  fetchMarketsCommodityDetail: vi.fn(),
  fetchPortfolioMacroContext: vi.fn(),
}));

// jsdom n'a pas de ResizeObserver ; recharts en pose un sur son conteneur.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Code envoyé par l'écran → cas de la fixture.
const CAS = {
  BRENT: 'BZ=F',
  WHEAT: 'ZW=F',
  WTI: 'CL=F',
  GOLD: 'GC=F',
  COPPER: 'SANS_YAHOO',
  CORN: 'SANS_RIEN',
};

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
  fetchMarketsCommodityDetail.mockImplementation(async (code) => detail[CAS[code]]);
  fetchPortfolioMacroContext.mockRejectedValue(new Error('hors sujet'));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F180 — la vue, sur la réponse de la vraie route', () => {
  it('Brent : vue quotidienne servie, base et contrat nommés', () => {
    const view = commodityDetailView(detail['BZ=F']);
    expect(view.state).toBe('ready');
    expect(view.name).toBe('Pétrole Brent');
    expect(view.contract).toBe('Brent, ICE');
    expect(view.firstSession).toBe('30/07/2007');
    expect(view.basis).toBe(detail['BZ=F'].data.basis);
    expect(view.basis).toContain('changements d\'échéance sans raccord');
    expect(view.drawdown.max).toBe('-86,77 %');
    expect(view.drawdown.peak).toBe('03/07/2008');
    expect(view.drawdown.trough).toBe('21/04/2020');
    expect(view.drawdown.recovery).toBe('niveau d’avant la baisse pas encore retrouvé');
    expect(view.level.line).toContain('source Yahoo Finance · une valeur par mois');
  });

  it('rendements glissants : « en baisse » se compte sur tous les mois servis', () => {
    const ten = commodityDetailView(detail['BZ=F']).rolling.find((r) => r.key === '10y');
    const served = detail['BZ=F'].data.rolling_returns['10y'];
    expect(ten.n).toBe(served.months_computed);
    expect(ten.points).toHaveLength(served.n);
    expect(commodityDetailView(detail['BZ=F']).rollingSampled).toBe(true);
  });

  it('la référence de la Banque mondiale : un niveau dans son unité, à part', () => {
    const ref = commodityDetailView(detail['BZ=F']).reference;
    expect(ref.available).toBe(true);
    expect(ref.unit).toBe('($/bbl)');
    expect(ref.vintage).toBe('December 02, 2026');
    expect(ref.line).toContain('depuis 01/1960 · source Banque mondiale · une valeur par mois');
    expect(ref.points).toHaveLength(803);
    expect(ref.price).toBeNull();
    // Aucun rendement, aucune baisse : seulement des niveaux.
    expect(Object.keys(detail['BZ=F'].data.reference_monthly_level)).not.toContain('drawdown');
    expect(referenceNumber(1.6)).toBe('1,60');
    expect(referenceNumber(9000)).toBe('9\u202f000');
    expect(referenceNumber(null)).toBe('—');
  });

  it('blé : « Chicago » dans la base, et le prix à l’export dit comme un AUTRE prix', () => {
    const view = commodityDetailView(detail['ZW=F']);
    expect(view.basis).toContain('contrat à terme de Chicago');
    expect(view.reference.price).toContain('prix à l\'export (golfe du Mexique)');
    expect(view.reference.unit).toBe('($/mt)');
  });

  it('WTI et or : le refus servi, daté, et la référence ; jamais une courbe', () => {
    const wti = commodityDetailView(detail['CL=F']);
    expect(wti.state).toBe('refused');
    expect(wti.refusal).toBe(detail['CL=F'].data.refusal.detail);
    expect(wti.refusal).toContain('2020-04-20');
    expect(wti.level).toBeUndefined();
    expect(wti.reference.available).toBe(true);
    const or = commodityDetailView(detail['GC=F']);
    expect(or.state).toBe('refused');
    expect(or.refusal).toContain('25,2 %');
  });

  it('Yahoo muet : la raison, et la référence seule', () => {
    const view = commodityDetailView(detail.SANS_YAHOO);
    expect(view.state).toBe('reference');
    expect(view.reasonLabel).toContain('pas configuré');
    expect(view.reference.available).toBe(true);
  });

  it('rien de servi : les deux raisons, jamais un zéro', () => {
    const view = commodityDetailView(detail.SANS_RIEN);
    expect(view.state).toBe('none');
    expect(view.reasonLabel).toContain('pas configuré');
    expect(view.referenceReasonLabel).toContain('pas active');
    expect(commodityDetailView(undefined, { isError: true }).state).toBe('failed');
    expect(commodityDetailView(undefined, { isLoading: true }).state).toBe('pending');
  });

  it('référence absente dans une réponse servie : sa raison, même inconnue', () => {
    const body = structuredClone(detail['BZ=F']);
    body.data.reference_monthly_level = { key: 'crude_oil_brent', unavailable_reason: 'series_missing' };
    expect(commodityDetailView(body).reference.reasonLabel).toContain('ne contient pas cette série');
    body.data.reference_monthly_level.unavailable_reason = 'code_neuf';
    const ref = commodityDetailView(body).reference;
    expect(ref.reasonLabel).toBeNull();
    expect(ref.reason).toBe('code_neuf');
  });

  it('seuls les neuf noms de la liste partent au back', () => {
    expect(commodityCode('BRENT')).toBe('BRENT');
    expect(commodityCode('COCOA')).toBeNull();
    expect(commodityCode('toString')).toBeNull();
    expect(commodityCode(null)).toBeNull();
    expect(detail.HORS_PANNEAU.detail.error).toBe('unknown_commodity');
  });
});

describe('F180 — l’onglet Matières premières', () => {
  it('rien n’est lu avant le clic ; un clic ouvre le détail et écrit l’adresse', async () => {
    open();
    const brent = await screen.findByRole('button', { name: 'Pétrole Brent' });
    expect(fetchMarketsCommodityDetail).not.toHaveBeenCalled();
    fireEvent.click(brent);
    expect(await screen.findByText(/Pire baisse/)).toBeTruthy();
    expect(screen.getByText(/Base : contrat à terme le plus proche, changements d’échéance sans raccord|Base : contrat à terme le plus proche, changements d'échéance sans raccord/)).toBeTruthy();
    expect(screen.getByText(/Référence mensuelle de la Banque mondiale — Crude oil, Brent \(\$\/bbl\)/)).toBeTruthy();
    expect(fetchMarketsCommodityDetail).toHaveBeenCalledTimes(1);
    expect(fetchMarketsCommodityDetail).toHaveBeenCalledWith('BRENT');
    expect(screen.getByTestId('adresse').textContent).toBe('?matiere=BRENT');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByText(/Pire baisse/)).toBeNull();
    expect(screen.getByTestId('adresse').textContent).toBe('');
  });

  it('un lien rouvre le contrat ; un nom hors de la liste ne part pas au back', async () => {
    open('/marches/matieres?matiere=WHEAT');
    expect(await screen.findByText(/Prix à l'export \(golfe du Mexique\)/)).toBeTruthy();
    cleanup();
    fetchMarketsCommodityDetail.mockClear();
    open('/marches/matieres?matiere=COCOA');
    await screen.findByRole('button', { name: 'Pétrole Brent' });
    expect(fetchMarketsCommodityDetail).not.toHaveBeenCalled();
  });

  it('WTI refusé : la phrase servie, aucune courbe quotidienne, la référence quand même', async () => {
    open('/marches/matieres?matiere=WTI');
    expect(await screen.findByText(detail['CL=F'].data.refusal.detail)).toBeTruthy();
    expect(screen.getByText('Pas de vue quotidienne pour ce contrat')).toBeTruthy();
    expect(screen.queryByText(/Pire baisse/)).toBeNull();
    expect(screen.queryByText(/Courbe \(100/)).toBeNull();
    expect(screen.getByText(/Référence mensuelle de la Banque mondiale — Crude oil, WTI/)).toBeTruthy();
  });

  it('blé et maïs : jamais « le prix du blé », aucun mot de jugement', async () => {
    open('/marches/matieres?matiere=WHEAT');
    const section = await screen.findByRole('region', { name: 'Détail de Blé' });
    await screen.findByText(/Pire baisse/);
    expect(section.textContent).not.toMatch(/le prix du blé/i);
    expect(section.textContent).not.toMatch(/\b(cher|bon marché|surchauffe|bulle|opportunité|acheter|vendre|favorable)\b/i);
  });

  it('rien de servi : les deux raisons, rien d’autre', async () => {
    open('/marches/matieres?matiere=CORN');
    expect(await screen.findByText(/aucune séance n’a été lue/)).toBeTruthy();
    expect(screen.getByText(/Référence mensuelle : La lecture du classeur/)).toBeTruthy();
    expect(screen.queryByText(/Pire baisse/)).toBeNull();
  });
});
