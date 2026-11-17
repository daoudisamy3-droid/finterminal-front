/**
 * Hook de l'estimation GDPNow (`/macro/us/gdpnow`).
 *
 * `enabled` relaie la visibilité de la section : la page Macro charge au
 * DÉFILEMENT. `staleTime` 1 h : le back cache la valeur FRED 1 h et le
 * classeur 6 h, et une nouvelle estimation tombe le jour d'une statistique —
 * relire plus vite rendrait le même objet.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroGdpnow } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useMacroGdpnow({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'us', 'gdpnow'],
    queryFn: fetchMacroGdpnow,
    enabled,
    staleTime: ONE_HOUR,
    gcTime: 6 * ONE_HOUR,
  });
}
