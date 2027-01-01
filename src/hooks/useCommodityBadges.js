import { useQuery } from '@tanstack/react-query';
import { fetchCftcHistory, fetchMarketsCommoditiesPerformance } from '../lib/api';

/**
 * Badges de catégorie de Marchés › Matières premières : les quatre horizons
 * des neuf contrats, une requête. 5 min comme la liste des cartes.
 */
export function useMarketsCommoditiesPerformance({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'commodities-performance'],
    queryFn: fetchMarketsCommoditiesPerformance,
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Historique COT d'un contrat (onglet « Positionnement » d'un badge agrandi).
 * Ne part que si `contract` est nommé et l'onglet ouvert. 6 h : le TTL du back,
 * le rapport change une fois par semaine.
 */
export function useCftcHistory(contract, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'cftc', 'history', contract],
    queryFn: () => fetchCftcHistory(contract),
    enabled: enabled && !!contract,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
