import { useQuery } from '@tanstack/react-query';
import { fetchMarketsIndustryRecessions } from '../lib/api';

// Historique mensuel : le back le garde 24 h.
export function useMarketsIndustryRecessions() {
  return useQuery({
    queryKey: ['markets', 'industry-recessions'],
    queryFn: fetchMarketsIndustryRecessions,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
