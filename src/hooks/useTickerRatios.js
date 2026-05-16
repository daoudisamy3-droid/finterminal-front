import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractRatios } from '../utils/tickerData';

export function useTickerRatios(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'ratios'],
    queryFn: () => fetchTickerData(symbol, 'ratios'),
    enabled: !!symbol,
    select: extractRatios,
    staleTime: 7 * 24 * 60 * 60 * 1000,
  });
}
