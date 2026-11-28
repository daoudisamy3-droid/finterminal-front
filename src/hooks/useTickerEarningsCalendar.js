import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractNextEarnings } from '../utils/tickerData';
import { useEarningsFallback } from './useEarningsFallback';

export function useTickerEarningsCalendar(symbol) {
  const calendar = useQuery({
    queryKey: ['ticker', symbol, 'earnings-calendar'],
    queryFn: () => fetchTickerData(symbol, 'earnings-calendar'),
    enabled: !!symbol,
    select: extractNextEarnings,
    staleTime: 24 * 60 * 60 * 1000,
  });
  return useEarningsFallback(symbol, calendar);
}
