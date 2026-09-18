import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { shareholderReturnsView } from '../utils/valuation';

/**
 * Rendement pour l'actionnaire et dilution par exercice
 * (`/shareholder-returns?years=`).
 *
 * Même entrée de cache côté back que `/valuation-bands` : les deux lisent
 * exactement les mêmes séries, et `years` coupe à la sortie. Changer `years`
 * ne relance donc aucun calcul, d'où `placeholderData`.
 */
export function useTickerShareholderReturns(symbol, years, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'shareholder-returns', years],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.SHAREHOLDER_RETURNS, { years }),
    enabled: !!symbol && !!years && enabled,
    select: shareholderReturnsView,
    placeholderData: keepPreviousData,
    staleTime: 3 * 60 * 60 * 1000,
  });
}
