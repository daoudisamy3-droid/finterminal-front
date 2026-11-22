import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { readCalendarDates } from '../utils/calendarDates';

// Dates clés yfinance. Les dates passent du futur au passé : 6 h suffisent.
export function useTickerCalendarDates(symbol, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'calendar-dates'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.CALENDAR_DATES),
    enabled: !!symbol && enabled,
    select: readCalendarDates,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
