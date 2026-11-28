// Portefeuille › Transactions et Risque (F2-f) : le taux du jour et les
// indices et matières des positions. Hooks simulés sur les corps des VRAIES
// routes (fixture du back) ; les sections voisines sont remplacées par des
// bouchons pour ne rien appeler.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import FX from '../scripts/fixtures/portfolio_fx_macro_2026_11_22.json';
import SPOT from '../scripts/fixtures/portfolio_fx_2026_11_28.json';

const { state } = vi.hoisted(() => ({
  state: { fx: null, macro: null, fxEnabled: [], macroEnabled: [] },
}));

vi.mock('../src/hooks/useEurUsd', () => ({
  useEurUsd: (enabled) => {
    state.fxEnabled.push(enabled);
    return state.fx;
  },
}));
vi.mock('../src/hooks/usePortfolioMacroContext', () => ({
  usePortfolioMacroContext: (enabled) => {
    state.macroEnabled.push(enabled);
    return state.macro;
  },
}));
vi.mock('../src/hooks/usePortfolioSummary', () => ({
  usePortfolioSummary: () => ({ data: { closed_positions: [] }, isLoading: false, isError: false }),
}));
vi.mock('../src/components/portfolio/RiskSection', () => ({ default: () => <div>bouchon risque</div> }));
vi.mock('../src/components/portfolio/StressHistoricalSection', () => ({ default: () => <div>bouchon stress</div> }));
vi.mock('../src/components/portfolio/TransactionsTable', () => ({ default: () => <div>bouchon registre</div> }));

import PortfolioPage from '../src/pages/PortfolioPage';

const okq = (data) => ({ data, isLoading: false, isError: false });
const wrap = (ui) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>
);

beforeEach(() => {
  state.fx = okq(SPOT.fx.body);
  state.macro = okq(FX.macro.body);
  state.fxEnabled = [];
  state.macroEnabled = [];
});

describe('Portefeuille › Transactions : taux EUR/USD du jour', () => {
  it('monte la carte dans une section au défilement, avec sa source et son heure', () => {
    const { container } = render(wrap(<PortfolioPage panel="transactions" />));
    const lazy = container.querySelector('#transactions-taux-eurusd');
    expect(lazy).toBeTruthy();
    const card = within(lazy).getByTestId('eurusd-card');
    expect(within(card).getByText(/1 EUR = 1,0939 USD · 1 USD = 0,9142 EUR/)).toBeTruthy();
    expect(card.textContent).toContain('Source : spot yfinance · relevé : 27/11/2026 à 22:29 UTC');
    expect(state.macroEnabled).toEqual([]);
  });

  it('source muette : une phrase, aucun 0', () => {
    state.fx = okq(SPOT.fx_silent.body);
    render(wrap(<PortfolioPage panel="transactions" />));
    const card = screen.getByTestId('eurusd-card');
    expect(within(card).getByText('Taux non servi par la source pour l’instant.')).toBeTruthy();
    expect(card.textContent).not.toMatch(/0,0000/);
    expect(card.textContent).toContain('Source : — · relevé : —');
  });

  it('panne : état d’erreur, le formulaire reste là', () => {
    state.fx = { data: undefined, isLoading: false, isError: true };
    render(wrap(<PortfolioPage panel="transactions" />));
    expect(screen.getByText('Impossible de charger le taux EUR/USD du jour')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Ajouter une transaction/ })).toBeTruthy();
  });
});

describe('Portefeuille › Risque : indices et matières des positions', () => {
  it('monte la carte après le stress, dans une section au défilement', () => {
    const { container } = render(wrap(<PortfolioPage panel="risque" />));
    const lazy = container.querySelector('#risque-indices-matieres');
    expect(lazy).toBeTruthy();
    const card = within(lazy).getByTestId('macro-context-card');
    expect(within(card).getByText('S&P 500')).toBeTruthy();
    expect(within(card).getByText('WTI')).toBeTruthy();
    expect(within(card).getByText('Sans indice ni matière servis : AIXA.DE, TMDX.')).toBeTruthy();
    expect(state.fxEnabled).toEqual([]);
    const text = container.textContent;
    expect(text.indexOf('bouchon stress')).toBeLessThan(text.indexOf('Mes titres face aux indices'));
  });

  it('cadre commun (F3-c) : la carte s’agrandit, une seule fois montée', async () => {
    render(wrap(<PortfolioPage panel="risque" />));
    expect(screen.getByRole('heading', { level: 2, name: 'Mes titres face aux indices et matières' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Agrandir « Mes titres face aux indices et matières »' }));
    const dlg = await screen.findByRole('dialog', { name: 'Mes titres face aux indices et matières' });
    expect(within(dlg).getByTestId('macro-context-card')).toBeTruthy();
    expect(screen.getAllByTestId('macro-context-card')).toHaveLength(1);
    expect(screen.getByText('Affiché en grand')).toBeTruthy();
  });

  it('bascule Tout / un seul (F3-d) : un bloc isolé est seul monté, la requête macro ne part plus', () => {
    render(wrap(<PortfolioPage panel="risque" />));
    expect(screen.getByRole('radiogroup', { name: 'Blocs du risque' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Stress tests historiques' }));
    expect(screen.getByText('bouchon stress')).toBeTruthy();
    expect(screen.queryByText('bouchon risque')).toBeNull();
    expect(screen.queryByTestId('macro-context-card')).toBeNull();
    state.macroEnabled = [];
    fireEvent.click(screen.getByRole('radio', { name: 'Tout' }));
    expect(screen.getByText('bouchon risque')).toBeTruthy();
  });

  it('aucune ligne ouverte : une phrase', () => {
    state.macro = okq(FX.macro_empty.body);
    render(wrap(<PortfolioPage panel="risque" />));
    expect(screen.getByText('Aucune ligne ouverte : aucun indice ni matière à rapprocher.')).toBeTruthy();
  });

  it('panne : n’emporte pas le risque', () => {
    state.macro = { data: undefined, isLoading: false, isError: true };
    render(wrap(<PortfolioPage panel="risque" />));
    expect(screen.getByText('Impossible de charger les indices et matières des positions')).toBeTruthy();
    expect(screen.getByText('bouchon risque')).toBeTruthy();
  });
});
