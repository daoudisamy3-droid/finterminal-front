/**
 * Hooks de la BRI (`/macro/bis/policy-rates`, `/macro/bis/credit`, back #1450).
 *
 * `area` absent : la dernière valeur de chaque zone ; présent : l'historique
 * d'une zone. `enabled` relaie la visibilité de la section (la page Macro
 * charge au DÉFILEMENT) et, pour l'historique, le choix d'une zone.
 * `staleTime` 6 h : le back relit le fichier BRI une fois par jour.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchMacroBisCredit, fetchMacroBisPolicyRates } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useBisPolicyRates(area = null, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'bis', 'policy-rates', area ?? 'toutes'],
    queryFn: () => fetchMacroBisPolicyRates(area),
    enabled,
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
  });
}

export function useBisCredit(area = null, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'bis', 'credit', area ?? 'toutes'],
    queryFn: () => fetchMacroBisCredit(area),
    enabled,
    staleTime: 6 * ONE_HOUR,
    gcTime: 12 * ONE_HOUR,
  });
}
