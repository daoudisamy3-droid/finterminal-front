import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractNextDividend } from '../utils/tickerData';

export function useTickerDividends(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'dividends-splits'],
    queryFn: () => fetchTickerData(symbol, 'dividends-splits'),
    enabled: !!symbol,
    select: extractNextDividend,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
