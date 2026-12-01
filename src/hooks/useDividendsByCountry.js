import { useQuery } from '@tanstack/react-query';
import { fetchDividendsByCountry } from '../lib/api';

/**
 * Dividendes par pays (2047). La clé commence par `portfolio` : une saisie (qui
 * invalide `['portfolio']`) relit les dividendes. `staleTime` 1 h : le back relit
 * le change et les profils.
 */
export function useDividendsByCountry() {
  return useQuery({
    queryKey: ['portfolio', 'dividends-by-country'],
    queryFn: fetchDividendsByCountry,
    staleTime: 60 * 60 * 1000,
  });
}
