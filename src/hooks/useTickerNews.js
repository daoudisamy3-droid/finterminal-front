import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractNews } from '../utils/tickerData';

export function useTickerNews(symbol, limit = 3) {
  return useQuery({
    queryKey: ['ticker', symbol, 'news', limit],
    queryFn: () => fetchTickerData(symbol, 'news'),
    enabled: !!symbol,
    select: (data) => extractNews(data, limit),
    staleTime: 60 * 60 * 1000,
  });
}
