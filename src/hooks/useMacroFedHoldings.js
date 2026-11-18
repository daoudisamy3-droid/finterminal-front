/**
 * Hook du portefeuille de titres de la Fed (`/macro/soma/holdings`).
 *
 * `enabled` relaie la visibilité de la section : la page Macro charge au
 * DÉFILEMENT (deux appels NY Fed à froid côté back). `staleTime` 6 h : la
 * donnée change une fois par semaine et le back la cache — relire plus vite
 * rendrait le même objet.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroFedHoldings } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useMacroFedHoldings({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'soma', 'holdings'],
    queryFn: fetchMacroFedHoldings,
    enabled,
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
  });
}
