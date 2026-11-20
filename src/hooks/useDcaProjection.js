import { useQuery } from '@tanstack/react-query';
import { fetchDcaProjection } from '../lib/api';

/**
 * Fourchette d'un plan de versements. La clé porte les paramètres SOUMIS,
 * jamais la saisie : la requête ne part qu'au clic (environ 0,4 s de calcul à
 * 36 mois côté back, 1,1 s à 120).
 *
 * `staleTime` d'une heure : graine fixe, donc mêmes paramètres et même série,
 * même réponse ; mais la série et le départ suivent les clôtures du jour.
 * `retry: 0` : un second essai repaierait le calcul pour la même panne.
 */
export function useDcaProjection(params) {
  return useQuery({
    queryKey: ['portfolio', 'dca', 'projection', params],
    queryFn: () => fetchDcaProjection(params),
    enabled: params !== null,
    staleTime: 60 * 60 * 1000,
    retry: 0,
  });
}
