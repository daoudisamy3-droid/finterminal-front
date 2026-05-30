import { useQuery } from '@tanstack/react-query';
import { fetchMarketsForex } from '../lib/api';

export function useMarketsForex() {
  return useQuery({
    queryKey: ['markets', 'forex'],
    queryFn: fetchMarketsForex,
    staleTime: 5 * 60 * 1000,
  });
}
