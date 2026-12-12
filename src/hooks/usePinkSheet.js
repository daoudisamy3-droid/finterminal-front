/**
 * Cours mensuels de la Banque mondiale. `enabled` relaie la visibilité du bloc ;
 * `staleTime` 6 h : le classeur change une fois par mois, le back le garde 24 h.
 */

import { useQuery } from '@tanstack/react-query';

import { fetchPinkSheetCatalogue, fetchPinkSheetDefinitions, fetchPinkSheetSeries } from '../lib/api';

const SIX_HOURS = 6 * 60 * 60 * 1000;

export function usePinkSheetCatalogue({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'pink-sheet', 'catalogue'],
    queryFn: fetchPinkSheetCatalogue,
    enabled,
    staleTime: SIX_HOURS,
  });
}

export function usePinkSheetSeries(key, months, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'pink-sheet', 'series', key, months],
    queryFn: () => fetchPinkSheetSeries(key, months),
    enabled: enabled && !!key,
    staleTime: SIX_HOURS,
  });
}

export function usePinkSheetDefinitions({ enabled = false } = {}) {
  return useQuery({
    queryKey: ['markets', 'pink-sheet', 'definitions'],
    queryFn: fetchPinkSheetDefinitions,
    enabled,
    staleTime: SIX_HOURS,
  });
}
