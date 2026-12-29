import { useQuery } from '@tanstack/react-query';
import { fetchMarketsForexDetail } from '../lib/api';

/**
 * Une paire de devises en détail (F179) : ne part qu'au clic (`pair` non nul).
 * 1 h : le back garde chaque série BCE une heure, le fixing du jour paraît vers
 * 16 h à Francfort.
 */
export function useMarketsForexDetail(pair) {
  return useQuery({
    // Pas `['markets', 'forex', …]` : ce serait la clé de la liste, que le
    // bandeau et l'onglet partagent, prolongée.
    queryKey: ['markets', 'forex-detail', pair],
    queryFn: () => fetchMarketsForexDetail(pair),
    enabled: !!pair,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}
