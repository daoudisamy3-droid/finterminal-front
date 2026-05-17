import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractInsiderTransactions } from '../utils/tickerData';

export function useTickerInsiders(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'insiders'],
    queryFn: () => fetchTickerData(symbol, 'insiders'),
    enabled: !!symbol,
    select: extractInsiderTransactions,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
