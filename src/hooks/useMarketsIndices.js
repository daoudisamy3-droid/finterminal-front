import { useQuery } from '@tanstack/react-query';
import { fetchMarketsIndices } from '../lib/api';

// `enabled` : le bandeau (F3-e) n'interroge qu'après le premier affichage. Même
// clé que l'onglet Indices de Marchés : un seul appel pour les deux.
export function useMarketsIndices({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'indices'],
    queryFn: fetchMarketsIndices,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}
