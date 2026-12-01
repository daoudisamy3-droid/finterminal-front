// Portefeuille › DCA (F2-c) : l'objectif, les mois, la saisie, le calendrier.
// Les hooks sont simulés sur les corps des VRAIES routes (fixture du back) :
// aucun test n'appelle le PUT pour de vrai.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import DCA from '../scripts/fixtures/portfolio_dca_2026_11_28.json';
import OLD from '../scripts/fixtures/portfolio_dca_2026_11_21.json';

// Le DCA en forme v2 (F32) ; le calendrier reste celui de F2-c.
const FX = { ...OLD, ...DCA };

const { state } = vi.hoisted(() => ({
  state: { dca: null, calendar: null, summary: null, mutate: null, mutation: null, calendarEnabled: [] },
}));

vi.mock('../src/hooks/usePortfolioDca', () => ({
  usePortfolioDca: () => state.dca,
  useDcaTargetMutation: () => ({ mutate: state.mutate, isPending: false, isError: false, error: null, ...state.mutation }),
}));
vi.mock('../src/hooks/useDividendsCalendar', () => ({
  useDividendsCalendar: ({ enabled }) => {
    state.calendarEnabled.push(enabled);
    return state.calendar;
  },
}));
vi.mock('../src/hooks/usePortfolioSummary', () => ({ usePortfolioSummary: () => state.summary }));
vi.mock('../src/hooks/useUnrecordedDividends', () => ({
  useUnrecordedDividends: () => ({ data: undefined, isLoading: true, isError: false }),
}));

import PortfolioPage from '../src/pages/PortfolioPage';

const okq = (data) => ({ data, isLoading: false, isError: false });
const wrap = (ui) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>
);
const SUMMARY = { totals: { dividends_eur: 3.2 }, open_positions: [] };

beforeEach(() => {
  state.dca = okq(FX.dca_target.body);
  state.calendar = okq(FX.calendar.body);
  state.summary = okq(SUMMARY);
  state.mutate = vi.fn();
  state.mutation = {};
  state.calendarEnabled = [];
});

describe('Portefeuille › DCA', () => {
  it('l’objectif, puis les mois avec leurs statuts servis', () => {
    render(wrap(<PortfolioPage panel="dca" />));
    expect(screen.getByText(/150,00 € à 300,00 € par mois/)).toBeTruthy();
    const table = screen.getByTestId('dca-months');
    expect(within(table).getByText('août 2026')).toBeTruthy();
    expect(within(table).getByText('Sous l’objectif')).toBeTruthy();
    expect(within(table).getByText('Mois en cours')).toBeTruthy();
    expect(within(table).getByText(/-40,68/)).toBeTruthy();
  });

  it('les retraits du mois et l’apport net à côté des versements', () => {
    render(wrap(<PortfolioPage panel="dca" />));
    const table = screen.getByTestId('dca-months');
    expect(within(table).getByRole('columnheader', { name: 'Retiré' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: 'Apport net' })).toBeTruthy();
    const september = within(table).getByText('septembre 2026').closest('tr');
    expect(september.textContent).toContain('Dans l’objectif');
    expect(september.textContent).toMatch(/-50,00/);
    expect(september.textContent).toMatch(/retrait 05\/09\/2026/);
    expect(within(table).getByText(/1 retrait antérieur au premier mois/)).toBeTruthy();
  });

  it('sans objectif : le formulaire est ouvert, la saisie part au PUT', () => {
    state.dca = okq(FX.dca_no_target.body);
    render(wrap(<PortfolioPage panel="dca" />));
    expect(screen.getByText('Aucun objectif défini.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Minimum par mois/), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(state.mutate).toHaveBeenCalledTimes(1);
    expect(state.mutate.mock.calls[0][0]).toEqual({ min_eur: 150, max_eur: null });
  });

  it('une saisie refusée ne part pas, et dit le message du back', () => {
    state.dca = okq(FX.dca_no_target.body);
    render(wrap(<PortfolioPage panel="dca" />));
    fireEvent.change(screen.getByLabelText(/Minimum par mois/), { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText(/Plafond par mois/), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(state.mutate).not.toHaveBeenCalled();
    expect(screen.getByText('max_eur doit être supérieur ou égal à min_eur, ou absent')).toBeTruthy();
  });

  it('un refus du serveur s’affiche dans la page', () => {
    state.dca = okq(FX.dca_no_target.body);
    state.mutation = { isError: true, error: { response: { status: 422, data: FX.put_min_zero.body } } };
    render(wrap(<PortfolioPage panel="dca" />));
    expect(screen.getByRole('alert').textContent).toContain('min_eur doit être strictement positif');
  });

  it('modifier l’objectif rouvre le formulaire prérempli', () => {
    render(wrap(<PortfolioPage panel="dca" />));
    fireEvent.click(screen.getByRole('button', { name: 'Modifier l’objectif' }));
    expect(screen.getByLabelText(/Minimum par mois/).value).toBe('150');
    expect(screen.getByLabelText(/Plafond par mois/).value).toBe('300');
  });

  it('un versement sans taux se dit « taux de change inconnu », jamais 0', () => {
    state.dca = okq(FX.dca_fx_unknown.body);
    render(wrap(<PortfolioPage panel="dca" />));
    expect(screen.getAllByText(/taux de change inconnu/).length).toBeGreaterThan(0);
  });

  it('le calendrier : AIXA et AIXA.DE restent deux lignes, rien d’additionné', () => {
    render(wrap(<PortfolioPage panel="dca" />));
    const card = screen.getByTestId('dividends-calendar');
    expect(within(card).getByText('AIXA')).toBeTruthy();
    expect(within(card).getByText('AIXA.DE')).toBeTruthy();
    expect(within(card).getAllByText(/une seule date, pas deux dividendes/).length).toBe(2);
    // TMDX (aucun calendrier) et le paiement absent d'AIXA : la même raison servie.
    expect(within(card).getAllByText(/Non servi par la source/).length).toBe(3);
    expect(state.calendarEnabled).toContain(true);
  });

  it('une panne de /summary n’emporte ni l’objectif ni le calendrier', () => {
    state.summary = { data: undefined, isLoading: false, isError: true };
    render(wrap(<PortfolioPage panel="dca" />));
    expect(screen.getByTestId('dca-section')).toBeTruthy();
    expect(screen.getByTestId('dividends-calendar')).toBeTruthy();
    expect(screen.getByText('Impossible de charger les dividendes perçus')).toBeTruthy();
  });
});
