import { useQuery } from '@tanstack/react-query';
import { fetchMacroSeriesDetail } from '../lib/api';

/**
 * Une série de taux en détail (F183) : ne part qu'au clic (`key` non nul).
 * 6 h, comme les autres lectures macro : le back cache le payload calculé sur
 * le TTL de la série.
 */
export function useMacroSeriesDetail(key) {
  return useQuery({
    queryKey: ['macro', 'series-detail', key],
    queryFn: () => fetchMacroSeriesDetail(key),
    enabled: !!key,
    staleTime: 6 * 60 * 60 * 1000,
    retry: 1,
  });
}
