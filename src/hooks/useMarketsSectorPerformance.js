import { useQuery } from '@tanstack/react-query';
import { fetchMarketsSectorPerformance } from '../lib/api';

/**
 * Performances des onze secteurs (F14). Une requête pour les quatre horizons :
 * changer d'horizon ne relit rien. 15 min : la série est quotidienne et la
 * dernière séance complète ne change qu'une fois par jour, mais la bougie du
 * jour devient complète à minuit heure de New York.
 */
export function useMarketsSectorPerformance({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'sector-performance'],
    queryFn: fetchMarketsSectorPerformance,
    enabled,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
}
