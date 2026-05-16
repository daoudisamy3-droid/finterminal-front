import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractQuote } from '../utils/tickerData';

export function useTickerQuote(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'quote'],
    queryFn: () => fetchTickerData(symbol, 'quote'),
    enabled: !!symbol,
    select: extractQuote,
    staleTime: 60 * 1000,
    refetchInterval: 60 * 1000,
  });
}
