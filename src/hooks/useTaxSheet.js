import { useQuery } from '@tanstack/react-query';
import { fetchTaxSheet } from '../lib/api';

/**
 * Fiche fiscale du compte. La clé commence par `portfolio` : une saisie (qui
 * invalide `['portfolio']`) relit l'échéancier. `staleTime` 1 h : le back relit
 * les détachements à la source.
 */
export function useTaxSheet() {
  return useQuery({
    queryKey: ['portfolio', 'tax-sheet'],
    queryFn: fetchTaxSheet,
    staleTime: 60 * 60 * 1000,
  });
}
