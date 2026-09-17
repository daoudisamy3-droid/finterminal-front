/**
 * Hooks de l'énergie EIA.
 *
 * LES DEUX PORTENT UN `enabled`, pour la même raison que les hooks de la macro
 * étendue : la page Macro charge au DÉFILEMENT. Sans lui, ajouter deux sections
 * à une page qui en compte déjà douze ajouterait deux requêtes au montage, sur
 * une page dont tout le dessin vient d'un budget réseau mesuré. Les sections
 * énergie ne coûtent RIEN tant que le lecteur ne les atteint pas.
 *
 * `staleTime` de 6 h : c'est exactement le TTL que le back pose sur les deux
 * rapports (`eia_petroleum` et `eia_gas_storage`). Le remonter n'apporterait
 * rien — le back rendrait la même entrée cachée ; le descendre ferait repayer
 * les appels à `ir.eia.gov`.
 *
 * Et 6 h et pas 7 jours côté back pour une raison qui vaut ici aussi : le TTL
 * se cale sur la fréquence de CHANGEMENT, pas de publication. Un TTL
 * hebdomadaire écrit le mardi servirait la semaine périmée pendant tout le
 * mercredi de publication — c'est-à-dire précisément le jour où elle change.
 *
 * `gcTime` à 6 h aussi : une section quittée par défilement puis revue ne doit
 * pas relancer sa requête, or le défaut de TanStack Query est de 5 minutes.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchEnergyGasStorage, fetchEnergyPetroleum } from '../lib/api';

const SIX_HOURS = 6 * 60 * 60 * 1000;

/**
 * Weekly Petroleum Status Report. Stocks, offre, raffinage — et un bloc
 * `seasonal` qui sort `unavailable` tant que `EIA_API_KEY` n'est pas posée.
 * C'est un 200 : le hook n'a donc rien à intercepter, la section lit `status`.
 */
export function useEnergyPetroleum({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'energy', 'petroleum'],
    queryFn: fetchEnergyPetroleum,
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}

/**
 * Weekly Natural Gas Storage Report. Huit lignes, dont trois sont les totaux
 * de trois autres, et la moyenne 5 ans que l'EIA publie elle-même.
 */
export function useEnergyGasStorage({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'energy', 'gas-storage'],
    queryFn: fetchEnergyGasStorage,
    enabled,
    staleTime: SIX_HOURS,
    gcTime: SIX_HOURS,
  });
}
