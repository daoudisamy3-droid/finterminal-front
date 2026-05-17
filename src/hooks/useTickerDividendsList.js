import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractDividendsList } from '../utils/tickerData';

export function useTickerDividendsList(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'dividends-splits', 'list'],
    queryFn: () => fetchTickerData(symbol, 'dividends-splits'),
    enabled: !!symbol,
    select: extractDividendsList,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
