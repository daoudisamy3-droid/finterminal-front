/**
 * Hook des positions des primary dealers (`/macro/primary-dealers/positions`).
 *
 * `enabled` relaie la visibilité de la section : la page Macro charge au
 * DÉFILEMENT (19 appels NY Fed à froid côté back). `staleTime` 6 h : le back
 * cache chaque série 6 h et la donnée change une fois par semaine — relire
 * plus vite rendrait le même objet.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroPrimaryDealers } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useMacroPrimaryDealers({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'primary-dealers', 'positions'],
    queryFn: fetchMacroPrimaryDealers,
    enabled,
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
  });
}
