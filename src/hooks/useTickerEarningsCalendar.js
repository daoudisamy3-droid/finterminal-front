import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractNextEarnings } from '../utils/tickerData';

export function useTickerEarningsCalendar(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'earnings-calendar'],
    queryFn: () => fetchTickerData(symbol, 'earnings-calendar'),
    enabled: !!symbol,
    select: extractNextEarnings,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
