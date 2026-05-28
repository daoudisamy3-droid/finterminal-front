import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioSummary } from '../lib/api';

export function usePortfolioSummary() {
  return useQuery({
    queryKey: ['portfolio', 'summary'],
    queryFn: fetchPortfolioSummary,
    staleTime: 60_000,
  });
}
