import { useQuery } from '@tanstack/react-query';
import { fetchCapitalGains } from '../lib/api';

/**
 * Plus-values au format 2074. La clé commence par `portfolio` : une saisie (qui
 * invalide `['portfolio']`) relit les ventes. `staleTime` 1 h : le back relit le
 * change et les splits.
 */
export function useCapitalGains() {
  return useQuery({
    queryKey: ['portfolio', 'capital-gains'],
    queryFn: fetchCapitalGains,
    staleTime: 60 * 60 * 1000,
  });
}
