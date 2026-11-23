import { useQuery } from '@tanstack/react-query';
import { fetchMarketsForex } from '../lib/api';

// `enabled` : le bandeau (F3-e) n'interroge qu'après le premier affichage. Même
// clé que l'onglet Change de Marchés : un seul appel pour les deux.
export function useMarketsForex({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'forex'],
    queryFn: fetchMarketsForex,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}
