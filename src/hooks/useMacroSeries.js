/**
 * Hook de l'explorateur Macro › Séries (`/macro/us|eu/series/{clé}`).
 *
 * Une série, une requête. La clé porte les paramètres : changer d'unités ou
 * de fréquence est une autre question au back. `staleTime` 6 h : le TTL macro
 * du back.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroEuSeries, fetchMacroUsSeries } from '../lib/api';

const SIX_HOURS = 6 * 60 * 60 * 1000;

// Un refus 400/422 (clé inconnue, paramètre refusé par FRED) est définitif :
// le retenter rendrait le même refus. Une panne se retente une fois.
const retry = (count, error) => {
  const status = error?.response?.status;
  if (status >= 400 && status < 500) return false;
  return count < 1;
};

export function useMacroSeries(zone, key, params) {
  return useQuery({
    queryKey: ['macro', 'series', zone, key, params],
    queryFn: () => (zone === 'eu' ? fetchMacroEuSeries(key, params) : fetchMacroUsSeries(key, params)),
    enabled: Boolean(zone && key),
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
    retry,
  });
}
