import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractVolatility } from '../utils/tickerData';

// Le payload ne bouge qu'à la séance close suivante : le back le cache sur une
// clé qui porte `as_of`. Rafraîchir plus vite rendrait le même objet.
export function useTickerVolatility(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'volatility'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.VOLATILITY),
    enabled: !!symbol,
    select: extractVolatility,
    staleTime: 60 * 60 * 1000,
  });
}
