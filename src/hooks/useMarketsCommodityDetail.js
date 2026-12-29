import { useQuery } from '@tanstack/react-query';
import { fetchMarketsCommodityDetail } from '../lib/api';

/**
 * Une matière première en détail (F180) : ne part qu'au clic (`code` non nul).
 * 1 h : la vue est faite de mois entiers et le classeur de la Banque mondiale
 * paraît une fois par mois.
 */
export function useMarketsCommodityDetail(code) {
  return useQuery({
    // Pas `['markets', 'commodities', …]` : ce serait la clé de la liste,
    // prolongée.
    queryKey: ['markets', 'commodity-detail', code],
    queryFn: () => fetchMarketsCommodityDetail(code),
    enabled: !!code,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}
