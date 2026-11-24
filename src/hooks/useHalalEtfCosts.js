import { useQuery } from '@tanstack/react-query';
import { fetchHalalEtfCosts } from '../lib/api';

/**
 * Frais et rendements publiés des fonds halal US (R52-2). Le back cache un
 * jour ; un rapport annuel change une fois par an : 6 h suffisent largement.
 */
export function useHalalEtfCosts(enabled = true) {
  return useQuery({
    queryKey: ['portfolio', 'halal-etf-costs'],
    queryFn: fetchHalalEtfCosts,
    staleTime: 6 * 60 * 60 * 1000,
    enabled,
  });
}
