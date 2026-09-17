import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { growthView } from '../utils/analysts';

/**
 * Croissance attendue du BPA, titre contre référence (`/growth-estimates`).
 *
 * `staleTime` de 12 h, calé sur le TTL back (`growth_estimates_v1`). Pas
 * d'erreur à traduire : 200 et `source: "none"` quand personne n'a servi.
 */
export function useTickerGrowthEstimates(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'growth-estimates'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.GROWTH_ESTIMATES),
    enabled: !!symbol,
    select: growthView,
    staleTime: 12 * 60 * 60 * 1000,
  });
}
