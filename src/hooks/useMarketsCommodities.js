import { useQuery } from '@tanstack/react-query';
import { fetchMarketsCommodities } from '../lib/api';

export function useMarketsCommodities() {
  return useQuery({
    queryKey: ['markets', 'commodities'],
    queryFn: fetchMarketsCommodities,
    staleTime: 5 * 60 * 1000,
  });
}
