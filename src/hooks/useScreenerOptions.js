import { useQuery } from '@tanstack/react-query';
import { fetchScreenerOptions } from '../lib/api';

export function useScreenerOptions() {
  return useQuery({
    queryKey: ['screener', 'options'],
    queryFn: fetchScreenerOptions,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
