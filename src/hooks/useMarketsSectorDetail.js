import { useQuery } from '@tanstack/react-query';
import { fetchMarketsSectorDetail } from '../lib/api';

/**
 * Un secteur en détail (F128) : ne part qu'au clic (`symbol` non nul). 1 h : des
 * séances complètes, le back garde la série 24 h.
 */
export function useMarketsSectorDetail(symbol) {
  return useQuery({
    queryKey: ['markets', 'sector-performance', symbol],
    queryFn: () => fetchMarketsSectorDetail(symbol),
    enabled: !!symbol,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}
