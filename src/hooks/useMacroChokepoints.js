/**
 * Hook des passages dans les détroits (`/macro/portwatch/chokepoints`).
 *
 * `enabled` relaie la visibilité de la section : la page Macro charge au
 * DÉFILEMENT. `staleTime` 6 h : le back cache la réponse 6 h et PortWatch
 * publie par lots hebdomadaires — relire plus vite rendrait le même objet.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroChokepoints } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useMacroChokepoints({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'portwatch', 'chokepoints'],
    queryFn: fetchMacroChokepoints,
    enabled,
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
  });
}
