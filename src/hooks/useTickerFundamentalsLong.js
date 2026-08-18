import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractFundamentalsLong } from '../utils/tickerData';

export function useTickerFundamentalsLong(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'fundamentals-long'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.FUNDAMENTALS_LONG),
    enabled: !!symbol,
    select: extractFundamentalsLong,
    // Des dépôts annuels : le back les cache 7 jours, le front n'a aucune
    // raison d'être plus pressé.
    staleTime: 7 * 24 * 60 * 60 * 1000,
  });
}
