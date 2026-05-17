import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractSplitsList } from '../utils/tickerData';

export function useTickerSplitsList(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'dividends-splits', 'splits'],
    queryFn: () => fetchTickerData(symbol, 'dividends-splits'),
    enabled: !!symbol,
    select: extractSplitsList,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
