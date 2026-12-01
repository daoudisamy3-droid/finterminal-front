import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// Le jeu des 6-K est relu le mardi. `all` demande jusqu'à 200 dépôts (le
// maximum de la route) ; la carte est montée par titre (`key`), donc les lignes
// gardées pendant le chargement sont bien celles du même titre.
export function useTickerForeignReports(symbol, all = false) {
  return useQuery({
    queryKey: ['ticker', symbol, 'earnings-documents', all ? 'all' : 'default'],
    queryFn: () =>
      fetchTickerData(symbol, TICKER_FAMILIES.EARNINGS_DOCUMENTS, all ? { foreign_limit: 200 } : undefined),
    enabled: !!symbol,
    placeholderData: keepPreviousData,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
