import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchPortfolioDca, putDcaTarget } from '../lib/api';

/**
 * Objectif contre versements. `staleTime` 0, comme la liste des transactions :
 * la série est recalculée depuis ce que l'utilisateur saisit lui-même, et une
 * minute de cache y ferait douter de sa propre saisie.
 */
export function usePortfolioDca({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['portfolio', 'dca'],
    queryFn: fetchPortfolioDca,
    enabled,
    staleTime: 0,
  });
}

/**
 * Le PUT de l'objectif. N'invalide QUE `['portfolio', 'dca']` (exact) : la
 * cible n'entre dans aucun autre calcul du back — ni `/summary`, ni la
 * fourchette des versements, qui a sa propre saisie.
 */
export function useDcaTargetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: putDcaTarget,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['portfolio', 'dca'], exact: true }),
  });
}
