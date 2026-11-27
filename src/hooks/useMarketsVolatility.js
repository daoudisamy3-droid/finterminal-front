import { useQuery } from '@tanstack/react-query';
import { fetchMarketsVolatility } from '../lib/api';

/**
 * Courbe des futures VIX, indices Cboe, SKEW. Un seul appel, trois blocs.
 *
 * `staleTime` de 5 minutes : les trois blocs ne bougent qu'une fois par séance
 * et le back les relit sous son propre cache.
 */
export function useMarketsVolatility({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'volatility'],
    queryFn: fetchMarketsVolatility,
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
