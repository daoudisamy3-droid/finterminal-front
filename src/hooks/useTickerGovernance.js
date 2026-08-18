import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractGovernance } from '../utils/tickerData';

export function useTickerGovernance(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'governance'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.GOVERNANCE),
    enabled: !!symbol,
    select: extractGovernance,
    // Aligné sur le TTL back : le proxy est annuel, mais son cache est calé
    // sur la fréquence de CHANGEMENT (saison janvier-mai), pas de publication.
    staleTime: 7 * 24 * 60 * 60 * 1000,
  });
}
