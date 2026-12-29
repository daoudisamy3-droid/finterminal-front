import { useQuery } from '@tanstack/react-query';
import { fetchCloseCheck } from '../lib/api';

/**
 * Cours vérifiés (F176). La clé commence par `portfolio` : une saisie (qui
 * invalide `['portfolio']`) relit les lignes ouvertes. `staleTime` 6 h : le
 * contrôle porte sur des séances CLOSES, il ne change qu'une fois par jour.
 * `enabled` vient de `LazySection` : la route part quand le bloc est vu.
 */
export function useCloseCheck(enabled = true) {
  return useQuery({
    queryKey: ['portfolio', 'close-check'],
    queryFn: fetchCloseCheck,
    enabled,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
