import { useQuery } from '@tanstack/react-query';
import { fetchMarketsIndices } from '../lib/api';

export function useMarketsIndices() {
  return useQuery({
    queryKey: ['markets', 'indices'],
    queryFn: fetchMarketsIndices,
    staleTime: 5 * 60 * 1000,
  });
}
