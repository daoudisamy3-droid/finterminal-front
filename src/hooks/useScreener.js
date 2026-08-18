import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchScreener } from '../lib/api';

export function useScreener(params) {
  return useQuery({
    queryKey: ['screener', params],
    queryFn: () => fetchScreener(params),
    // L'univers n'est rafraîchi qu'à la main côté back.
    staleTime: 24 * 60 * 60 * 1000,
    // Garde la page courante affichée pendant le chargement de la suivante :
    // sans ça, chaque changement de page repasse par le skeleton.
    placeholderData: keepPreviousData,
  });
}
