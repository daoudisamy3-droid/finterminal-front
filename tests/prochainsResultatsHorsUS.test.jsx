// F36 : quand le calendrier ne donne aucune date à venir, les cartes lisent celle
// de l'historique des résultats et disent d'où elle vient. Corps des vraies routes.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import calendar from '../scripts/fixtures/earnings_calendar_2026_11_28.json';
import surprises from '../scripts/fixtures/earnings_surprises_2026_11_28.json';

const state = { calendar: null, surprises: null, calls: [] };
vi.mock('../src/lib/api', () => ({
  fetchTickerData: async (symbol, family) => {
    state.calls.push(family);
    const answer = family === 'earnings-calendar' ? state.calendar : state.surprises;
    if (answer instanceof Error) throw answer;
    return answer;
  },
}));
vi.mock('../src/hooks/useTickerDividends', () => ({
  useTickerDividends: () => ({ data: null, isLoading: false }),
}));
vi.mock('../src/hooks/useTickerDividendsList', () => ({
  useTickerDividendsList: () => ({ data: [] }),
}));

import UpcomingEventsCard from '../src/components/overview/UpcomingEventsCard.jsx';
import NextEarningsCard from '../src/components/calendar/NextEarningsCard.jsx';
import EventsTimeline from '../src/components/calendar/EventsTimeline.jsx';

const SOURCE = 'Date lue dans l’historique des résultats (Yahoo Finance) : une seule source, non confirmée';

function monter(Card, symbol) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <Card symbol={symbol} />
    </QueryClientProvider>,
  );
}

const empty = (symbol) => ({ ...calendar['AIXA.DE'].body, symbol });

describe('date de résultats quand le calendrier n’en donne pas', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 28, 15, 0));
    state.calls = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['AIXA.DE', 'jeudi 4 mars 2027', empty('AIXA.DE')],
    ['RIO.L', 'jeudi 18 février 2027', empty('RIO.L')],
    ['6525.T', 'vendredi 12 février 2027', empty('6525.T')],
    ['ARDX', 'jeudi 18 février 2027', calendar.ARDX.body],
  ])('%s : la Synthèse montre la date et sa source', async (symbol, date, body) => {
    state.calendar = body;
    state.surprises = surprises[symbol].body;
    monter(UpcomingEventsCard, symbol);
    expect(await screen.findByText(date)).toBeTruthy();
    expect(screen.getByText(SOURCE)).toBeTruthy();
  });

  it('Résultats & Calendrier : date, source, EPS attendu de la même source', async () => {
    state.calendar = empty('AIXA.DE');
    state.surprises = surprises['AIXA.DE'].body;
    monter(NextEarningsCard, 'AIXA.DE');
    expect(await screen.findByText('jeudi 4 mars 2027')).toBeTruthy();
    expect(screen.getByText(SOURCE)).toBeTruthy();
    expect(screen.getByText('0,36')).toBeTruthy();
    expect(screen.queryByText('Aucun prochain earnings annoncé')).toBeNull();
  });

  it('la frise des 90 jours nomme aussi la source', async () => {
    state.calendar = empty('6525.T');
    state.surprises = surprises['6525.T'].body;
    monter(EventsTimeline, '6525.T');
    expect(await screen.findByText('Résultats trimestriels')).toBeTruthy();
    expect(screen.getByText(new RegExp(SOURCE.replace(/[()]/g, '\\$&')))).toBeTruthy();
  });

  it('calendrier servi : sa date, aucune mention, aucune lecture de plus', async () => {
    state.calendar = calendar.TTAN.body;
    state.surprises = surprises['AIXA.DE'].body;
    monter(NextEarningsCard, 'TTAN');
    expect(await screen.findByText('jeudi 3 décembre 2026')).toBeTruthy();
    expect(screen.queryByText(SOURCE)).toBeNull();
    expect(state.calls).toEqual(['earnings-calendar']);
  });

  it('aucune date nulle part : la phrase actuelle reste', async () => {
    state.calendar = empty('AIXA.DE');
    state.surprises = empty('AIXA.DE');
    monter(NextEarningsCard, 'AIXA.DE');
    expect(await screen.findByText('Aucun prochain earnings annoncé')).toBeTruthy();
  });

  it.each([NextEarningsCard, UpcomingEventsCard])(
    'historique illisible : pas lu, et non « aucune date annoncée »',
    async (Card) => {
      state.calendar = empty('AIXA.DE');
      state.surprises = new Error('503');
      monter(Card, 'AIXA.DE');
      expect(await screen.findByText('Date de résultats non lue', {}, { timeout: 4000 })).toBeTruthy();
      expect(screen.queryByText('Aucun prochain earnings annoncé')).toBeNull();
      expect(screen.queryByText("Pas d'événements à venir")).toBeNull();
    },
  );
});
