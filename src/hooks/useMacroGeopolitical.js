/**
 * Hook du risque géopolitique (`/macro/geopolitical-risk`, F119).
 *
 * `enabled` relaie la visibilité de la section. `staleTime` 6 h : les auteurs
 * publient au plus une fois par jour et le back cache la lecture.
 */
import { useQuery } from '@tanstack/react-query';

import { fetchMacroGeopolitical } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useMacroGeopolitical(frequency, points, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'geopolitical-risk', frequency, points],
    queryFn: () => fetchMacroGeopolitical(frequency, points),
    enabled,
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
  });
}
