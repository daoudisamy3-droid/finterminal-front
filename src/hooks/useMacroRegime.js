/**
 * Hooks des deux axes du régime macro US.
 *
 * Les deux portent un `enabled` : la page Macro charge au DÉFILEMENT, et une
 * section ne coûte rien tant que le lecteur ne l'atteint pas.
 *
 * `staleTime` 6 h pour les deux, pour deux raisons différentes :
 * - l'axe stress est un calcul HEBDOMADAIRE (vendredi 05:00 UTC) relu en base ;
 *   demander plus souvent relirait la même ligne ;
 * - l'axe inflation-liquidité est calculé à l'appel sur des séries FRED que le
 *   back cache au TTL de leur fréquence (quotidienne au plus fin) ; mesuré
 *   côté back à 2,7 s au plus à froid, 120 ms à chaud.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroRegimeInflationLiquidity, fetchMacroRegimeStress } from '../lib/api';

const SIX_HOURS = 6 * 60 * 60 * 1000;

export function useMacroRegimeStress({ enabled = true, weeks = 52 } = {}) {
  return useQuery({
    queryKey: ['macro', 'regime', 'stress', weeks],
    queryFn: () => fetchMacroRegimeStress(weeks),
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}

export function useMacroRegimeInflationLiquidity({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'regime', 'inflation-liquidity'],
    queryFn: fetchMacroRegimeInflationLiquidity,
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}
