import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractRecommendations } from '../utils/tickerData';

// Famille `recommendations` (back #38) : le comptage d'avis d'analystes, servi
// pour ce qu'il est au lieu d'être glissé en fallback des estimations.
//
// Le back rend 200 avec `data: []` quand aucune source ne couvre le titre —
// une absence de couverture analyste est un fait, pas une panne. Rien à
// intercepter ici : `extractRecommendations` rend `null` et le composant
// affiche son état vide.
//
// 12 h de fraîcheur, aligné sur `useTickerAnalystGrades` : un consensus
// d'analystes ne bouge pas plus vite que ça.
export function useTickerRecommendations(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, TICKER_FAMILIES.RECOMMENDATIONS],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.RECOMMENDATIONS),
    enabled: !!symbol,
    select: extractRecommendations,
    staleTime: 12 * 60 * 60 * 1000,
  });
}
