import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractEarningsSurprises } from '../utils/tickerData';

export function useTickerEarningsSurprises(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'earnings-surprises'],
    queryFn: () => fetchTickerData(symbol, 'earnings-surprises'),
    enabled: !!symbol,
    select: extractEarningsSurprises,
    staleTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });
}
