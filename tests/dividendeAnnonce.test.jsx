// F37 : l'historique des dividendes ne porte que le passé (dict date → montant côté
// yfinance) ; le détachement annoncé se lit dans /calendar-dates. Corps des vraies routes.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fixture from '../scripts/fixtures/dividende_annonce_2026_11_28.json';

const state = { calendar: null, dividends: null, calls: [] };
vi.mock('../src/lib/api', () => ({
  TICKER_FAMILIES: { CALENDAR_DATES: 'calendar-dates' },
  fetchTickerData: async (symbol, family) => {
    state.calls.push(family);
    const answer = family === 'calendar-dates' ? state.calendar : state.dividends;
    if (answer instanceof Error) throw answer;
    return answer;
  },
}));
vi.mock('../src/hooks/useTickerEarningsCalendar', () => ({
  useTickerEarningsCalendar: () => ({ data: null, isLoading: false, isError: false }),
}));

import UpcomingEventsCard from '../src/components/overview/UpcomingEventsCard.jsx';

const SOURCE = 'Date annoncée, lue au calendrier de Yahoo Finance ; montant non servi';
const body = (symbol, family) => fixture[symbol][family].body;

function servir(symbol) {
  state.calendar = body(symbol, 'calendar-dates');
  state.dividends = body(symbol, 'dividends-splits');
}

function monter(symbol) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <UpcomingEventsCard symbol={symbol} currency="USD" />
    </QueryClientProvider>,
  );
}

const attendre = (text) => screen.findByText(text, {}, { timeout: 4000 });

describe('détachement de dividende annoncé', () => {
  beforeEach(() => {
    state.calls = [];
  });

  it('EOG : la date annoncée, sa source, aucun montant', async () => {
    servir('EOG');
    monter('EOG');
    expect(await attendre('vendredi 15 janvier 2027')).toBeTruthy();
    expect(screen.getByText('Détachement dividende')).toBeTruthy();
    expect(screen.getByText(SOURCE)).toBeTruthy();
    expect(screen.queryByText(/par action/)).toBeNull();
  });

  it.each(['RIO.L', 'TTAN'])('%s : rien d’annoncé, aucune ligne de dividende', async (symbol) => {
    servir(symbol);
    monter(symbol);
    expect(await attendre("Pas d'événements à venir")).toBeTruthy();
    expect(screen.queryByText('Détachement dividende')).toBeNull();
  });

  it('calendrier illisible : pas lu, et non « pas d’événements »', async () => {
    servir('EOG');
    state.calendar = new Error('404');
    monter('EOG');
    expect(await attendre('Dividende non lu')).toBeTruthy();
    expect(screen.queryByText("Pas d'événements à venir")).toBeNull();
  });

  it('historique illisible mais détachement annoncé : la date reste montrée', async () => {
    servir('EOG');
    state.dividends = new Error('503');
    monter('EOG');
    expect(await attendre('vendredi 15 janvier 2027')).toBeTruthy();
    expect(screen.queryByText('Dividende non lu')).toBeNull();
  });

  it('historique qui porte une date à venir (liste) : aucun second appel', async () => {
    state.dividends = { source: 'fmp', data: { dividends: [{ date: '2099-01-15', adjDividend: 1 }] } };
    state.calendar = new Error('ne doit pas être lu');
    monter('EOG');
    expect(await attendre('jeudi 15 janvier 2099')).toBeTruthy();
    expect(state.calls).toEqual(['dividends-splits']);
  });
});
