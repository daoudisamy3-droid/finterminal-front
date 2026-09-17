import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { qualityView } from '../utils/quality';

/**
 * Scores de qualité fondamentale par exercice (`/quality?years=N`).
 *
 * Le back cache le payload COMPLET 24 h et coupe à la sortie : changer
 * `years` ne relance aucun calcul, d'où `years` dans la clé et
 * `placeholderData` pour garder le tableau affiché pendant la bascule.
 * `staleTime` de 6 h : un 10-K ne paraît pas deux fois dans la journée.
 */
export function useTickerQuality(symbol, years) {
  return useQuery({
    queryKey: ['ticker', symbol, 'quality', years],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.QUALITY, { years }),
    enabled: !!symbol && !!years,
    select: qualityView,
    placeholderData: keepPreviousData,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
