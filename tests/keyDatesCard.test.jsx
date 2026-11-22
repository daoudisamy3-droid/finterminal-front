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
    render(<KeyDatesCard symbol="EOG" currency="USD" variant="full" />);
    expect(screen.getByText('15/01/2027 (à venir)')).toBeTruthy();
    expect(screen.getByText('29/01/2027 (à venir)')).toBeTruthy();
    expect(screen.getByText('Aucune date de résultats à venir servie')).toBeTruthy();
    expect(screen.getByTestId('key-dates-history').textContent).toContain('passé');
  });

  it('RIO.L : une absence dit son motif, jamais un tiret nu', () => {
    state.current = { data: readCalendarDates(fx['RIO.L'].body), isLoading: false, isError: false };
    render(<KeyDatesCard symbol="RIO.L" currency="USD" variant="compact" />);
    expect(screen.getByText('— (non servi par la source)')).toBeTruthy();
    expect(screen.queryByTestId('key-dates-history')).toBeNull();
  });
});
