import { useQuery } from '@tanstack/react-query';
import { fetchMarketsSectorPerformance } from '../lib/api';

/**
 * Performances des onze secteurs (F14). Une requête pour les quatre horizons :
 * changer d'horizon ne relit rien. 15 min : la série est quotidienne et la
 * dernière séance complète ne change qu'une fois par jour, mais la bougie du
 * jour devient complète à minuit heure de New York.
 *
 * P30 étape 1 : `market` (`us`, `world`, `europe`). La clé et la requête US
 * restent celles d'avant ; un autre marché a sa propre clé.
 */
export function useMarketsSectorPerformance({ enabled = true, market = 'us' } = {}) {
  const isUs = market === 'us';
  return useQuery({
    queryKey: isUs ? ['markets', 'sector-performance'] : ['markets', 'sector-performance', { market }],
    queryFn: isUs ? () => fetchMarketsSectorPerformance() : () => fetchMarketsSectorPerformance(market),
    enabled,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
}
