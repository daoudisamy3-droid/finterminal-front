import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { computeDividendStats } from '../utils/tickerData';

export function useTickerDividendStats(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'dividends-splits', 'stats'],
    queryFn: () => fetchTickerData(symbol, 'dividends-splits'),
    enabled: !!symbol,
    select: computeDividendStats,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
