import { useQuery } from '@tanstack/react-query';
import { fetchMarketsIndexDetail } from '../lib/api';

/**
 * Un indice de cours en détail (F192) : ne part qu'au clic (`code` non nul).
 * 1 h : la série est mensuelle hors du mois en cours, et la séance du jour
 * encore ouverte est écartée par le back (`excluded_partial`).
 */
export function useMarketsIndexDetail(code) {
  return useQuery({
    // Pas `['markets', 'indices', …]` : ce serait la clé de la liste, que le
    // bandeau et l'onglet partagent, prolongée.
    queryKey: ['markets', 'index-detail', code],
    queryFn: () => fetchMarketsIndexDetail(code),
    enabled: !!code,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}
