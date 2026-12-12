/**
 * Hook des positions vendeuses déclarées en Europe
 * (`/short-positions/aggregated`). `enabled` relaie la visibilité de la
 * section ; `staleTime` 1 h, comme le cache du back (le registre danois change
 * plusieurs fois par jour).
 */

import { useQuery } from '@tanstack/react-query';

import { fetchShortPositionsEurope } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useShortPositionsEurope(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'short-positions-europe', params],
    queryFn: () => fetchShortPositionsEurope(params),
    enabled,
    staleTime: ONE_HOUR,
  });
}
