// F170 : le BPA et le chiffre d'affaires estimés de « Prochains résultats »
// restaient vides sur les titres US : la route `/earnings-calendar` les sert sous
// `estimatedEarning` et `revenueEstimate`, les cartes lisaient d'autres noms.
// Corps de la vraie route (fixture de F35), relevé au MCP le 2026-12-28 sur EOG.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import fx from '../scripts/fixtures/earnings_calendar_2026_11_28.json';
import { extractNextEarnings, extractNextEarningsV2 } from '../src/utils/tickerData.js';

const state = { next: null };
vi.mock('../src/hooks/useTickerNextEarnings', () => ({ useTickerNextEarnings: () => state.next }));

import NextEarningsCard from '../src/components/calendar/NextEarningsCard.jsx';

const body = (symbol) => fx[symbol].body;

describe('estimations de la prochaine publication', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 15, 0));
  });
  afterEach(() => vi.useRealTimers());

  it('TTAN : BPA et chiffre d’affaires lus sous les noms servis, sur les deux vues', () => {
    expect(extractNextEarnings(body('TTAN'))).toMatchObject({ eps: 0.2676, revenue: 292232611 });
    expect(extractNextEarningsV2(body('TTAN'))).toMatchObject({
      epsEstimated: 0.2676,
      revenueEstimated: 292232611,
    });
  });

  it('EOG : les estimations de la ligne la plus proche, pas d’une autre', () => {
    expect(extractNextEarningsV2(body('EOG'))).toMatchObject({
      date: '2027-02-22',
      epsEstimated: 5.5793,
      revenueEstimated: 8563953953,
    });
  });

  it('un zéro servi reste un zéro, une absence reste une absence', () => {
    const zero = { data: [{ date: '2026-12-03', estimatedEarning: 0, revenueEstimate: null }] };
    expect(extractNextEarningsV2(zero)).toMatchObject({ epsEstimated: 0, revenueEstimated: null });
  });

  it('les anciens noms (route des surprises) restent lus', () => {
    const old = { data: [{ date: '2026-12-03', epsEstimated: 1.5, revenueEstimated: 10 }] };
    expect(extractNextEarningsV2(old)).toMatchObject({ epsEstimated: 1.5, revenueEstimated: 10 });
  });

  it('la carte écrit le BPA et le chiffre d’affaires de TTAN', () => {
    state.next = { data: extractNextEarningsV2(body('TTAN')), isLoading: false, isError: false };
    render(<NextEarningsCard symbol="TTAN" currency="USD" />);
    expect(screen.getByText('0,27')).toBeTruthy();
    expect(screen.queryAllByText('—')).toHaveLength(0);
  });
});
