// F2-d : la carte « Dates clés » dit ses quatre états, sur le corps de la vraie
// route (fixture produite par le back) lu par `readCalendarDates`.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import fx from '../scripts/fixtures/calendar_dates_2026_11_22.json';
import { readCalendarDates } from '../src/utils/calendarDates.js';

const state = { current: null };
vi.mock('../src/hooks/useTickerCalendarDates', () => ({ useTickerCalendarDates: () => state.current }));

import KeyDatesCard from '../src/components/calendar/KeyDatesCard.jsx';

describe('KeyDatesCard', () => {
  beforeEach(() => {
    state.current = null;
  });

  it('chargement : un squelette, aucune date', () => {
    state.current = { data: undefined, isLoading: true, isError: false };
    render(<KeyDatesCard symbol="EOG" />);
    expect(screen.queryByTestId('key-dates-card')).toBeNull();
  });

  it('erreur : le détail du back, mot pour mot', () => {
    state.current = { data: undefined, isLoading: false, isError: true, error: { response: { data: { detail: fx.ZZZZNOPE.body.detail } } } };
    render(<KeyDatesCard symbol="ZZZZNOPE" />);
    expect(screen.getByText('Ticker ZZZZNOPE introuvable')).toBeTruthy();
  });

  it('EOG : détachement et paiement à venir, aucun « prochains résultats » inventé', () => {
    state.current = { data: readCalendarDates(fx.EOG.body), isLoading: false, isError: false };
    render(<KeyDatesCard symbol="EOG" variant="full" />);
    expect(screen.getByText('15/01/2027 (à venir)')).toBeTruthy();
    expect(screen.getByText('29/01/2027 (à venir)')).toBeTruthy();
    expect(screen.getByText('Aucune date de résultats à venir servie')).toBeTruthy();
    expect(screen.getByTestId('key-dates-history').textContent).toContain('passé');
  });

  // F163-2 : la route ne sert aucune devise pour « CA attendu » ; ni la cotation
  // ni la devise des comptes ne sont supposées, le montant sort nu et le dit.
  it('« CA attendu » : montant sans symbole de devise, et la carte le dit', () => {
    const body = Object.values(fx).map((e) => e.body).find((b) => b?.data?.revenue_estimates?.average > 0);
    state.current = { data: readCalendarDates(body), isLoading: false, isError: false };
    const { container } = render(<KeyDatesCard symbol="X" variant="full" />);
    const text = container.textContent;
    expect(text).toContain('CA attendu');
    expect(text).not.toMatch(/\$|€|£|USD|EUR|GBP|DKK/);
    expect(text).toContain('Devise du chiffre d’affaires attendu non servie par la source.');
  });

  it('« CA attendu » absent : pas de note de devise sur un tiret', () => {
    const body = Object.values(fx).map((e) => e.body).find(
      (b) => b?.data && b.data.revenue_estimates?.average == null
    );
    state.current = { data: readCalendarDates(body), isLoading: false, isError: false };
    const { container } = render(<KeyDatesCard symbol="X" variant="full" />);
    expect(container.textContent).not.toContain('Devise du chiffre d’affaires attendu');
  });

  it('RIO.L : une absence dit son motif, jamais un tiret nu', () => {
    state.current = { data: readCalendarDates(fx['RIO.L'].body), isLoading: false, isError: false };
    render(<KeyDatesCard symbol="RIO.L" variant="compact" />);
    expect(screen.getByText('— (non servi par la source)')).toBeTruthy();
    expect(screen.queryByTestId('key-dates-history')).toBeNull();
  });
});
