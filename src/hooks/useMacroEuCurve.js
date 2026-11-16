/**
 * Hook de la courbe des taux zone euro (`/macro/eu/curve`).
 *
 * `enabled` relaie la visibilité de la section : la page Macro charge au
 * DÉFILEMENT. `staleTime` 6 h, comme les autres sections macro : la BCE publie
 * la courbe une fois par jour ouvré, et le back la cache au TTL `macro`.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroEuCurve } from '../lib/api';

const SIX_HOURS = 6 * 60 * 60 * 1000;

export function useMacroEuCurve({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'eu', 'curve'],
    queryFn: fetchMacroEuCurve,
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}
