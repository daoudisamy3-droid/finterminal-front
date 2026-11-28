// F35 : la date de résultats annoncée est la plus proche à venir, le jour même
// compris, jamais la première ligne reçue (Finnhub rend de la plus lointaine à
// la plus ancienne). Corps de la vraie route du back.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import fx from '../scripts/fixtures/earnings_calendar_2026_11_28.json';
import { extractNextEarnings, extractNextEarningsV2 } from '../src/utils/tickerData.js';

const state = { earnings: null, dividends: null };
vi.mock('../src/hooks/useTickerEarningsCalendar', () => ({ useTickerEarningsCalendar: () => state.earnings }));
vi.mock('../src/hooks/useTickerDividends', () => ({ useTickerDividends: () => state.dividends }));

import UpcomingEventsCard from '../src/components/overview/UpcomingEventsCard.jsx';

const body = (symbol) => fx[symbol].body;

describe('prochaine date de résultats', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 15, 0));
    state.dividends = { data: null, isLoading: false };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['TTAN', '2026-12-03'],
    ['EOG', '2027-02-22'],
  ])('%s : la plus proche à venir, sur les deux vues', (symbol, date) => {
    expect(extractNextEarnings(body(symbol)).date).toBe(date);
    expect(extractNextEarningsV2(body(symbol)).date).toBe(date);
  });

  it('ARDX (une seule ligne, passée) et AIXA.DE (aucune ligne) : rien à venir', () => {
    for (const symbol of ['ARDX', 'AIXA.DE']) {
      expect(extractNextEarnings(body(symbol))).toBeNull();
      expect(extractNextEarningsV2(body(symbol))).toBeNull();
    }
  });

  it('le jour même compte encore comme à venir', () => {
    vi.setSystemTime(new Date(2026, 11, 3, 18, 0));
    expect(extractNextEarnings(body('TTAN')).date).toBe('2026-12-03');
    expect(extractNextEarningsV2(body('TTAN'))).toMatchObject({ date: '2026-12-03', daysUntil: 0 });
  });

  it('carte de la Synthèse sur TTAN : décembre, pas mars', () => {
    state.earnings = { data: extractNextEarnings(body('TTAN')), isLoading: false };
    render(<UpcomingEventsCard symbol="TTAN" />);
    expect(screen.getByText('jeudi 3 décembre 2026')).toBeTruthy();
    expect(screen.queryByText(/mars 2027/)).toBeNull();
  });

  it('carte le jour des résultats : « aujourd’hui », jamais « il y a »', () => {
    vi.setSystemTime(new Date(2026, 11, 3, 18, 0));
    state.earnings = { data: extractNextEarnings(body('TTAN')), isLoading: false };
    render(<UpcomingEventsCard symbol="TTAN" />);
    expect(screen.getByText('aujourd’hui')).toBeTruthy();
    expect(screen.queryByText(/il y a/)).toBeNull();
  });

  it('carte sur ARDX : aucune ligne de résultats présentée comme à venir', () => {
    state.earnings = { data: extractNextEarnings(body('ARDX')), isLoading: false };
    render(<UpcomingEventsCard symbol="ARDX" />);
    expect(screen.queryByText('Résultats trimestriels')).toBeNull();
    expect(screen.getByText("Pas d'événements à venir")).toBeTruthy();
  });
});
