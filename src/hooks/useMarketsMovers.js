import { useQuery } from '@tanstack/react-query';
import { fetchMarketsMovers } from '../lib/api';

/**
 * Un écran de mouvements du jour. Une requête par écran choisi, jamais les
 * quatre au montage.
 *
 * `staleTime` de 15 minutes : c'est le cache `yahoo_movers` du back (900 s),
 * calé sur la séance ; redemander plus souvent relirait la même réponse.
 */
export function useMarketsMovers(screen, { limit = 25, enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'movers', screen, limit],
    queryFn: () => fetchMarketsMovers(screen, limit),
    enabled: enabled && !!screen,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
}
