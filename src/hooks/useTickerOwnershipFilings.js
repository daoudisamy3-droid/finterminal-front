import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractOwnershipFilings } from '../utils/tickerData';

export function useTickerOwnershipFilings(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'ownership-filings'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.OWNERSHIP_FILINGS),
    enabled: !!symbol,
    select: extractOwnershipFilings,
    // Dépôts événementiels, cachés 24 h côté back.
    staleTime: 24 * 60 * 60 * 1000,
  });
}
