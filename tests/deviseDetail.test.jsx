/**
 * F179 — une paire de devises en détail, au clic dans « Toutes les paires ».
 * Fixtures des vraies routes : `gen_forex_detail_2026_12_29.py` (détail, BCE)
 * et `gen_forex_soir_2026_12_07.py` (la liste `/markets/forex`).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ForexTab from '../src/components/markets/forex/ForexTab';
import { JUMP_THRESHOLD_PCT } from '../src/components/markets/forex/forexDetailLabels';
import { fetchMarketsForex, fetchMarketsForexDetail, fetchPortfolioSummary } from '../src/lib/api';
import { fxDetailView, pairCode } from '../src/utils/fxDetail';
import { sectorDetailView } from '../src/utils/sectorDetail';
import detail from '../scripts/fixtures/forex_detail_2026_12_29.json';
import liste from '../scripts/fixtures/forex_soir_2026_12_07.json';
import marches from '../scripts/fixtures/markets_sector_performance_marches_2026_12_28.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsForex: vi.fn(),
  fetchMarketsForexDetail: vi.fn(),
  fetchPortfolioSummary: vi.fn(),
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

function open(address = '/marches/devises') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <ForexTab />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  fetchMarketsForex.mockResolvedValue(liste.forex.body);
  fetchMarketsForexDetail.mockImplementation(async (pair) => detail[pair]);
  fetchPortfolioSummary.mockRejectedValue(new Error('hors sujet'));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F179 — la vue, sur la réponse de la vraie route', () => {
  it('EUR/USD : les deux sens de baisse, servis, jamais un seul', () => {
    const view = fxDetailView(detail.EURUSD);
    expect(view.state).toBe('ready');
    expect(view.pair).toBe('EUR/USD');
    expect(view.quoteUnit).toBe('USD pour 1 EUR');
    expect(view.firstSession).toBe('04/01/1999');
    expect(view.basis).toBe(detail.EURUSD.data.basis);
    expect(view.level.line).toContain('source BCE · une valeur par mois');
    expect(view.drawdown.of).toBe('EUR exprimé en USD');
    expect(view.drawdown.max).toBe('-40,18 %');
    expect(view.drawdown.peak).toBe('15/07/2008');
    expect(view.drawdownInverse.of).toBe('USD exprimé en EUR');
    expect(view.drawdownInverse.max).toBe('-48,39 %');
    expect(view.crossed).toBe(false);
  });

  it('rendements glissants : « en baisse » se compte sur tous les mois, pas sur les points de la courbe', () => {
    const one = fxDetailView(detail.EURUSD).rolling[0];
    const served = detail.EURUSD.data.rolling_returns['1y'];
    expect(served.n).toBe(27);
    expect(served.months_computed).toBe(323);
    expect(one.negative).toBe(154);
    expect(one.n).toBe(323);
    expect(one.points).toHaveLength(27);
    expect(one.line).toContain('une valeur par fin d’année, plus le dernier mois');
  });

  it('le même défaut était sur les secteurs hors États-Unis (même moteur) : corrigé avec', () => {
    const body = marches.detail.world['XDWT.DE'];
    expect(body.data.rolling_returns['1y'].months_computed).toBeGreaterThan(body.data.rolling_returns['1y'].n);
    const row = sectorDetailView(body).rolling[0];
    expect(row.n).toBe(body.data.rolling_returns['1y'].months_computed);
    expect(row.line).not.toContain('annual_last');
  });

  it('croisement : la construction servie, et les dates à une seule devise comptées', () => {
    const view = fxDetailView(detail.USDCHF);
    expect(view.crossed).toBe(true);
    expect(view.construction).toBe(detail.USDCHF.data.construction);
    expect(view.oneLegDates).toBe(0);
    expect(view.jumps.items.map((j) => j.date)).toContain('15/01/2015');
  });

  it('EUR/CHF : sauts datés et suites figées nommées, sans rien retirer', () => {
    const view = fxDetailView(detail.EURCHF);
    expect(view.jumps.items).toEqual([
      { date: '06/09/2011', previous: '05/09/2011', change: '+8,33 %' },
      { date: '15/01/2015', previous: '14/01/2015', change: '-14,40 %' },
    ]);
    expect(view.staleRuns.items).toHaveLength(2);
    expect(view.staleRuns.items[1]).toEqual({ first: '08/01/2015', last: '14/01/2015', fixings: 5, value: '1,2010' });
  });

  it('le seuil écrit à l’écran est celui de la règle servie', () => {
    for (const pair of ['EURUSD', 'USDCHF', 'EURCHF']) {
      expect(detail[pair].data.jumps.rule.startsWith(`variation d'un fixing au suivant au-delà de ${JUMP_THRESHOLD_PCT} %`)).toBe(true);
    }
  });

  it('sans série : la raison et la devise non lue, jamais un zéro', () => {
    const muette = fxDetailView(detail.BCE_MUETTE);
    expect(muette.state).toBe('none');
    expect(muette.reasonLabel).toContain('BCE n’a pas répondu');
    expect(muette.missingLeg).toBe('USD');
    expect(fxDetailView(detail.SANS_BCE).reasonLabel).toContain('pas configuré');
    expect(fxDetailView(undefined, { isError: true }).state).toBe('failed');
    expect(fxDetailView(undefined, { isLoading: true }).state).toBe('pending');
  });

  it('le code d’une ligne de la liste est celui de la route', () => {
    expect(pairCode('EUR/USD', { symbol: 'EURUSD=X' })).toBe('EURUSD');
    expect(pairCode('USD/JPY', {})).toBe('USDJPY');
    expect(pairCode('???', {})).toBeNull();
  });
});

describe('F179 — l’onglet Devises', () => {
  it('rien n’est lu avant le clic ; un clic ouvre le détail et écrit l’adresse', async () => {
    open();
    const table = (await screen.findByText('Toutes les paires')).parentElement;
    const pair = within(table).getByRole('button', { name: 'EUR/USD' });
    expect(fetchMarketsForexDetail).not.toHaveBeenCalled();
    fireEvent.click(pair);
    expect(await screen.findByText(/Baisses depuis le plus haut — EUR exprimé en USD/)).toBeTruthy();
    expect(screen.getByText(/Baisses depuis le plus haut — USD exprimé en EUR/)).toBeTruthy();
    expect(screen.getByText(/taux de référence BCE \(14 h 15, Francfort\), sans portage de taux/)).toBeTruthy();
    expect(fetchMarketsForexDetail).toHaveBeenCalledTimes(1);
    expect(fetchMarketsForexDetail).toHaveBeenCalledWith('EURUSD');
    expect(screen.getByTestId('adresse').textContent).toBe('?paire=EURUSD');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByText(/EUR exprimé en USD/)).toBeNull();
    expect(screen.getByTestId('adresse').textContent).toBe('');
  });

  it('un lien rouvre la paire ; une paire hors du tableau ne part pas au back', async () => {
    open('/marches/devises?paire=EURCHF');
    expect(await screen.findByText(/Du 14\/01\/2015 au 15\/01\/2015/)).toBeTruthy();
    expect(screen.getByText(/Du 08\/01\/2015 au 14\/01\/2015 : 5 fixings à/)).toBeTruthy();
    cleanup();
    fetchMarketsForexDetail.mockClear();
    open('/marches/devises?paire=EURSEK');
    await screen.findByText('Toutes les paires');
    expect(fetchMarketsForexDetail).not.toHaveBeenCalled();
  });

  it('aucun mot de jugement sur les sauts', async () => {
    open('/marches/devises?paire=USDCHF');
    const block = (await screen.findByText(/Variations d’un fixing au suivant au-delà de 5 %/)).parentElement.parentElement;
    expect(block.textContent).not.toMatch(/erreur|marché|anomalie|défaut/i);
  });

  it('BCE muette : la raison, rien d’autre', async () => {
    fetchMarketsForexDetail.mockResolvedValue(detail.BCE_MUETTE);
    open('/marches/devises?paire=USDJPY');
    expect(await screen.findByText(/La BCE n’a pas répondu/)).toBeTruthy();
    expect(screen.queryByText(/Pire baisse/)).toBeNull();
  });
});
