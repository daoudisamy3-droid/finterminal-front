import { useQuery } from '@tanstack/react-query';
import { fetchTickerData } from '../lib/api';
import { extractProfile } from '../utils/tickerData';

export function useTickerProfile(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'profile'],
    queryFn: () => fetchTickerData(symbol, 'profile'),
    enabled: !!symbol,
    select: extractProfile,
    staleTime: 7 * 24 * 60 * 60 * 1000,
  });
}
