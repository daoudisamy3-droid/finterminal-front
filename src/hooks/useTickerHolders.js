import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractHolders } from '../utils/tickerData';

export function useTickerHolders(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'holders'],
    queryFn: () => fetchTickerData(symbol, 'holders'),
    enabled: !!symbol,
    select: extractHolders,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
