/**
 * F192 — la fiche d'un indice sur tout son historique, au clic dans Marchés ›
 * Indices. Fixtures des vraies routes : `gen_index_detail_2027_01_01.py` (le
 * détail) et `gen_markets_session_2026_11_28.py` (la liste `/markets/indices`).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import IndicesTab from '../src/components/markets/indices/IndicesTab';
import { fetchMarketsIndexDetail, fetchMarketsIndices, fetchPortfolioMacroContext } from '../src/lib/api';
import detail from '../scripts/fixtures/index_detail_2027_01_01.json';
import liste from '../scripts/fixtures/markets_session_2026_11_28.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsIndices: vi.fn(),
  fetchMarketsIndexDetail: vi.fn(),
  fetchPortfolioMacroContext: vi.fn(),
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

function open(address = '/marches/indices', { withDetail = true } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <IndicesTab detail={withDetail} />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const tableOf = async () => (await screen.findByText('Tableau détaillé')).parentElement;

beforeEach(() => {
  fetchMarketsIndices.mockResolvedValue(liste.indices.body);
  fetchMarketsIndexDetail.mockImplementation(async (code) => detail[`^${code}`] ?? detail.SANS_YAHOO);
  fetchPortfolioMacroContext.mockRejectedValue(new Error('hors sujet'));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F192 — l’onglet Indices', () => {
  it('rien n’est lu avant le clic ; un clic ouvre la fiche et écrit l’adresse', async () => {
    open();
    const table = await tableOf();
    const sp = within(table).getByRole('button', { name: 'S&P 500' });
    expect(fetchMarketsIndexDetail).not.toHaveBeenCalled();
    fireEvent.click(sp);
    expect(await screen.findByText(/Séances du/)).toBeTruthy();
    expect(fetchMarketsIndexDetail).toHaveBeenCalledTimes(1);
    expect(fetchMarketsIndexDetail).toHaveBeenCalledWith('GSPC');
    expect(screen.getByTestId('adresse').textContent).toBe('?indice=GSPC');
    expect(screen.getByText(/Base : cours de l'indice, dividendes non réinvestis\./)).toBeTruthy();
    expect(screen.getByText(/du 16\/09\/1929 au 01\/06\/1932/)).toBeTruthy();
    expect(screen.getByText(/séance du 31\/12\/2026 en cours, écartée/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByText(/Séances du/)).toBeNull();
    expect(screen.getByTestId('adresse').textContent).toBe('');
  });

  it('le VIX n’ouvre rien : son nom reste un texte, et la phrase dit pourquoi', async () => {
    open();
    const table = await tableOf();
    expect(within(table).queryByRole('button', { name: 'VIX' })).toBeNull();
    expect(within(table).getByText('VIX')).toBeTruthy();
    expect(screen.getByText(/Le VIX\s+n’en a pas : c’est une volatilité/)).toBeTruthy();
  });

  it('un lien rouvre l’indice ; le VIX ou un code inventé ne part pas au back', async () => {
    open('/marches/indices?indice=FCHI');
    expect(await screen.findByText(/du 04\/09\/2000 au 12\/03\/2003/)).toBeTruthy();
    expect(fetchMarketsIndexDetail).toHaveBeenCalledWith('FCHI');
    for (const address of ['/marches/indices?indice=VIX', '/marches/indices?indice=XYZ']) {
      cleanup();
      fetchMarketsIndexDetail.mockClear();
      open(address);
      await tableOf();
      expect(fetchMarketsIndexDetail).not.toHaveBeenCalled();
    }
  });

  it('l’Aperçu monte le même écran sans la fiche : aucun bouton, aucune lecture', async () => {
    open('/marches?indice=GSPC', { withDetail: false });
    const table = await tableOf();
    expect(within(table).queryByRole('button', { name: 'S&P 500' })).toBeNull();
    expect(fetchMarketsIndexDetail).not.toHaveBeenCalled();
  });

  it('sans Yahoo : la raison, rien d’autre', async () => {
    fetchMarketsIndexDetail.mockResolvedValue(detail.SANS_YAHOO);
    open('/marches/indices?indice=DJI');
    expect(await screen.findByText(/aucune séance n’a été lue/)).toBeTruthy();
    expect(screen.queryByText(/Pire baisse/)).toBeNull();
  });

  it('aucune teinte ni mot de prévision dans la fiche', async () => {
    open('/marches/indices?indice=GSPC');
    const section = await screen.findByRole('region', { name: /Détail de l’indice S&P 500/ });
    await within(section).findByText(/Séances du/);
    expect(section.textContent).not.toMatch(/prévision|acheter|vendre|surévalu|sous-évalu/i);
    expect(section.innerHTML).not.toMatch(/semantic-(positive|negative)/);
  });
});
