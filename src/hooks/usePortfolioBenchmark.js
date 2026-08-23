import { useQuery } from '@tanstack/react-query';
import { fetchPortfolioBenchmark } from '../lib/api';
import { normalizePortfolioBenchmark } from '../utils/portfolioSeries';

// Même horizon que la courbe de valeur : le payload se date de
// `valuation_date`, qui est la date des PRIX et non le calendrier (back #73).
// Deux appels du même dimanche rendent le même objet au bit près — le back en
// fait un test. Un `staleTime` court ne ferait donc que redemander l'identique.
export function usePortfolioBenchmark() {
  return useQuery({
    queryKey: ['portfolio', 'benchmark'],
    queryFn: fetchPortfolioBenchmark,
    staleTime: 60 * 60 * 1000,
    select: normalizePortfolioBenchmark,
  });
}
