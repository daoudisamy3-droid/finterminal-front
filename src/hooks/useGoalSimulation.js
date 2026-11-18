import { useQuery } from '@tanstack/react-query';
import { fetchGoalSimulation } from '../lib/api';

/**
 * Simulateur d'objectif. La clé porte les paramètres SOUMIS, jamais la saisie
 * en cours : la requête ne part qu'au clic.
 *
 * `staleTime` infini : la route est un calcul pur, sans source ni date — les
 * mêmes paramètres rendent la même réponse, la redemander n'apprend rien.
 */
export function useGoalSimulation(params) {
  return useQuery({
    queryKey: ['goal', 'simulate', params],
    queryFn: () => fetchGoalSimulation(params),
    enabled: params !== null,
    staleTime: Infinity,
    retry: 1,
  });
}
