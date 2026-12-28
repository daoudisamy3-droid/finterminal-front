/**
 * Hook d'un indicateur Eurostat par pays (`/macro/eurostat/{indicateur}`).
 *
 * `enabled` relaie la visibilité de la section (la page Macro charge au
 * DÉFILEMENT) et, pour la vue détaillée, le choix d'une zone. `staleTime`
 * 1 h : le back ne fait que lire sa base, que le job remplit une fois par jour.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroEurostat } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useMacroEurostat(indicator, { geo = null, start = null, enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'eurostat', indicator, geo, start],
    queryFn: () => fetchMacroEurostat(indicator, { geo, start }),
    enabled: enabled && Boolean(indicator),
    staleTime: ONE_HOUR,
    gcTime: 6 * ONE_HOUR,
  });
}
