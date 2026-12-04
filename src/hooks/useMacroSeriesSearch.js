/**
 * Hook de la recherche de séries FRED (`/macro/us/series/search`, F59).
 *
 * La question est la clé : rien ne part tant qu'elle est vide. `staleTime`
 * 5 min, le cache du back ; une source muette n'est pas gardée (le back ne la
 * cache pas non plus).
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroSeriesSearch } from '../lib/api';

const FIVE_MINUTES = 5 * 60 * 1000;

const retry = (count, error) => {
  const status = error?.response?.status;
  if (status >= 400 && status < 500) return false;
  return count < 1;
};

export function useMacroSeriesSearch(q) {
  return useQuery({
    queryKey: ['macro', 'series-search', q],
    queryFn: () => fetchMacroSeriesSearch(q),
    enabled: Boolean(q),
    staleTime: (query) => (query.state.data?.source === 'none' ? 0 : FIVE_MINUTES),
    retry,
  });
}
