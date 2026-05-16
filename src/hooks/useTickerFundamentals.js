import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { normalizeFundamentals } from '../utils/tickerData';

export function useTickerFundamentals(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'fundamentals'],
    queryFn: () => fetchTickerData(symbol, 'fundamentals'),
    enabled: !!symbol,
    select: normalizeFundamentals,
    staleTime: 7 * 24 * 60 * 60 * 1000,
  });
}
