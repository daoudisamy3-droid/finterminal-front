import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioRisk } from '../lib/api';

// Le payload ne bouge qu'à la séance close suivante : le back le cache sur une
// clé qui porte `as_of`, et les poids sont valorisés à la clôture, pas au prix
// live. Rafraîchir plus vite que ça rendrait exactement le même objet.
export function usePortfolioRisk() {
  return useQuery({
    queryKey: ['portfolio', 'risk'],
    queryFn: fetchPortfolioRisk,
    staleTime: 60 * 60 * 1000,
  });
}
