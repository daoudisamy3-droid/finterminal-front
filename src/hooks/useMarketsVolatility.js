import { useQuery } from '@tanstack/react-query';
import { fetchMarketsVolatility } from '../lib/api';

/**
 * Courbe des futures VIX, indices Cboe, SKEW. Un seul appel, trois blocs.
 *
 * `staleTime` de 5 minutes : les sept cotations sont différées par Cboe et le
 * back les relit sous son propre cache ; redemander plus souvent relirait la
 * même réponse. Le règlement et l'historique du SKEW, eux, ne bougent qu'une
 * fois par séance.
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
