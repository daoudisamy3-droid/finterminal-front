import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioHistory } from '../lib/api';
import { normalizePortfolioHistory } from '../utils/portfolioSeries';

// La courbe est reconstruite depuis les transactions à chaque appel, mais son
// contenu ne bouge qu'à la séance close suivante : les points sont valorisés à
// la clôture, pas au prix live. Même `staleTime` que `usePortfolioRisk`, et
// pour la même raison — rafraîchir plus vite rendrait exactement le même objet
// au prix d'un aller-retour.
//
// C'est délibérément PLUS LONG que le `staleTime` de `usePortfolioSummary`
// (60 s) : `/summary` valorise au marché de l'instant, cette courbe à la
// clôture. Les aligner ferait redemander une série figée au rythme d'un prix
// qui bouge.
export function usePortfolioHistory() {
  return useQuery({
    queryKey: ['portfolio', 'history'],
    queryFn: fetchPortfolioHistory,
    staleTime: 60 * 60 * 1000,
    select: normalizePortfolioHistory,
  });
}
