import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractNextEarningsV2 } from '../utils/tickerData';

export function useTickerNextEarnings(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'next-earnings'],
    queryFn: () => fetchTickerData(symbol, 'earnings-calendar'),
    enabled: !!symbol,
    select: extractNextEarningsV2,
    staleTime: 12 * 60 * 60 * 1000,
  });
}
