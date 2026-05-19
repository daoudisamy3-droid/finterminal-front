import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractAnalystGrades } from '../utils/tickerData';

export function useTickerAnalystGrades(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'analyst-grades'],
    queryFn: () => fetchTickerData(symbol, 'analyst-grades'),
    enabled: !!symbol,
    select: extractAnalystGrades,
    staleTime: 12 * 60 * 60 * 1000,
  });
}
