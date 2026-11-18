/**
 * Hook des révisions d'une série (`/macro/us/revisions/{clé}`).
 *
 * `enabled` relaie la visibilité de la section : la page Macro charge au
 * DÉFILEMENT, et une seule série est demandée à la fois — changer de série en
 * coûte une de plus. `staleTime` 6 h : le back cache la réponse 6 h, et un
 * millésime ne paraît qu'au rythme de la publication de la série.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroRevisions } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useMacroRevisions(seriesKey, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'us', 'revisions', seriesKey],
    queryFn: () => fetchMacroRevisions(seriesKey),
    enabled: enabled && Boolean(seriesKey),
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
  });
}
