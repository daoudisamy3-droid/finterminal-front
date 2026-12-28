/**
 * Hooks des deux sources du sous-onglet « Liquidité et stress » ajoutées le
 * 28/12/2026 : Trésor américain (`/macro/us/treasury/{dataset}`) et OFR
 * (`/macro/ofr/series`). Les deux routes LISENT une table remplie par un job
 * quotidien : `staleTime` 6 h, comme le reste de la macro.
 *
 * `enabled` relaie la visibilité de la section (ou l'ouverture d'une vue
 * détaillée) : rien ne part au montage de la page.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchMacroOfr, fetchMacroTreasury } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useMacroTreasury(dataset, start, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'treasury', dataset, start ?? null],
    queryFn: () => fetchMacroTreasury(dataset, start),
    enabled,
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
    placeholderData: keepPreviousData,
  });
}

export function useMacroOfr(series, points, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'ofr', series ?? null, points],
    queryFn: () => fetchMacroOfr(series, points),
    enabled,
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
    placeholderData: keepPreviousData,
  });
}
