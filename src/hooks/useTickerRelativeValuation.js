import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { relativeValuationView } from '../utils/valuation';

/**
 * Pairs et percentiles sectoriels (`/relative-valuation`).
 *
 * Aucun paramètre : le bloc pairs est caché 24 h côté back et les cadres
 * sectoriels 7 jours, sans symbole dans leur clé. `staleTime` de 3 h, même
 * raison que les bandes — les multiples des pairs portent un cours.
 */
export function useTickerRelativeValuation(symbol, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'relative-valuation'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.RELATIVE_VALUATION),
    enabled: !!symbol && enabled,
    select: relativeValuationView,
    staleTime: 3 * 60 * 60 * 1000,
  });
}
