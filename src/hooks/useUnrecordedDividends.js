import { useQuery } from '@tanstack/react-query';
import { fetchUnrecordedDividends } from '../lib/api';

/**
 * Dividendes versés mais pas saisis. La clé commence par `portfolio` : une
 * saisie (qui invalide `['portfolio']`) relit la liste. `staleTime` 1 h : le
 * back relit la source titre par titre.
 */
export function useUnrecordedDividends() {
  return useQuery({
    queryKey: ['portfolio', 'dividends', 'unrecorded'],
    queryFn: fetchUnrecordedDividends,
    staleTime: 60 * 60 * 1000,
  });
}
