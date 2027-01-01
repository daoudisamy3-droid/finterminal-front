/**
 * Cours mensuels de la Banque mondiale. `enabled` relaie la visibilité du bloc ;
 * `staleTime` 6 h : le classeur change une fois par mois, le back le garde 24 h.
 */

import { useQueries, useQuery } from '@tanstack/react-query';

import { fetchPinkSheetCatalogue, fetchPinkSheetDefinitions, fetchPinkSheetSeries } from '../lib/api';
import { PS_BADGE_MONTHS, chunkKeys } from '../utils/pinkSheetBadges';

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

/**
 * Badges des matières premières : toutes les séries du catalogue, 61 mois
 * (le dernier mois et celui de cinq ans plus tôt), huit clés par appel — le
 * plafond du back. Rend `{ series, isLoading, failed }` : `series` clé →
 * série servie ; `failed` compte les appels en échec (jamais masqués).
 */
export function usePinkSheetBadges(keys, { enabled = true } = {}) {
  const chunks = chunkKeys(keys ?? []);
  const results = useQueries({
    queries: chunks.map((chunk) => {
      const joined = chunk.join(',');
      return {
        queryKey: ['markets', 'pink-sheet', 'series', joined, PS_BADGE_MONTHS],
        queryFn: () => fetchPinkSheetSeries(joined, PS_BADGE_MONTHS),
        enabled: enabled && chunk.length > 0,
        staleTime: SIX_HOURS,
      };
    }),
  });
  const series = {};
  let failed = 0;
  let refusal = null;
  for (const r of results) {
    if (r.isError) failed += 1;
    const body = r.data;
    if (body && body.data === null && body.source === 'none') {
      failed += 1;
      refusal = body.unavailable_reason ?? refusal;
    }
    Object.assign(series, body?.data?.series ?? {});
  }
  return {
    series,
    updatedOn: results.find((r) => r.data?.data?.updated_on)?.data.data.updated_on ?? null,
    isLoading: results.some((r) => r.isLoading),
    failed,
    calls: chunks.length,
    refusal,
  };
}
