import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractAnalystEstimatesV2 } from '../utils/tickerData';

export function useTickerAnalystEstimates(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'analyst-estimates'],
    queryFn: () => fetchTickerData(symbol, 'analyst-estimates'),
    enabled: !!symbol,
    select: extractAnalystEstimatesV2,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
