import { useQuery } from '@tanstack/react-query';
import { fetchMarketsCommodities } from '../lib/api';

// `enabled` : le bandeau (F3-e) n'interroge qu'après le premier affichage. Même
// clé que l'onglet Matières premières de Marchés : un seul appel pour les deux.
export function useMarketsCommodities({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'commodities'],
    queryFn: fetchMarketsCommodities,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}
