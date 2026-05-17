import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractNewsFull } from '../utils/tickerData';

export function useTickerNewsFull(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'news', 'full'],
    queryFn: () => fetchTickerData(symbol, 'news'),
    enabled: !!symbol,
    select: extractNewsFull,
    staleTime: 10 * 60 * 1000,
  });
}
