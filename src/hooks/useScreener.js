import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchScreener } from '../lib/api';

// `enabled` : faux quand la vue ouverte du Screener n'est pas « US » (F1-f) —
// « Monde » et « Initiés » ont leurs propres routes.
export function useScreener(params, enabled = true) {
  return useQuery({
    queryKey: ['screener', params],
    queryFn: () => fetchScreener(params),
    enabled,
    // L'univers n'est rafraîchi qu'à la main côté back.
    staleTime: 24 * 60 * 60 * 1000,
    // Garde la page courante affichée pendant le chargement de la suivante :
    // sans ça, chaque changement de page repasse par le skeleton.
    placeholderData: keepPreviousData,
  });
}
