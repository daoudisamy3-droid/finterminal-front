import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioMacroContext } from '../lib/api';

export function usePortfolioMacroContext() {
  return useQuery({
    queryKey: ['portfolio', 'macro-context'],
    queryFn: fetchPortfolioMacroContext,
    staleTime: 5 * 60 * 1000,
  });
}
