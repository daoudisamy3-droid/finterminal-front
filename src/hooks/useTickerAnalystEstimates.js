import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractAnalystEstimates } from '../utils/tickerData';

export function useTickerAnalystEstimates(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'analyst-estimates'],
    queryFn: () => fetchTickerData(symbol, 'analyst-estimates'),
    enabled: !!symbol,
    select: extractAnalystEstimates,
    staleTime: 7 * 24 * 60 * 60 * 1000,
  });
}
