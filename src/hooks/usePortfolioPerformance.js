import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioPerformance } from '../lib/api';
import { portfolioPerformanceView } from '../utils/portfolioPerformance';

// Payload non caché côté back, reconstruit à chaque appel (~3 s mesurés) et
// arrêté à la dernière séance close : il ne change qu'une fois par jour ou à
// la saisie d'une transaction — qui invalide `['portfolio']` entier.
export function usePortfolioPerformance() {
  return useQuery({
    queryKey: ['portfolio', 'performance'],
    queryFn: fetchPortfolioPerformance,
    staleTime: 60 * 60 * 1000,
    select: portfolioPerformanceView,
  });
}
