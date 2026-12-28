/**
 * Hooks de Macro › Pays (Banque mondiale, WDI — back #1451).
 *
 * `staleTime` 24 h : des séries ANNUELLES, relues par un job côté back ; les
 * redemander plus vite rendrait le même objet.
 */
import { useQuery } from '@tanstack/react-query';

import { fetchWorldBankCompare, fetchWorldBankCountry } from '../lib/api';

const ONE_HOUR = 60 * 60 * 1000;

export function useWorldBankCountry(code, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'world-bank', 'country', code],
    queryFn: () => fetchWorldBankCountry(code),
    enabled: enabled && !!code,
    staleTime: 24 * ONE_HOUR,
    gcTime: 48 * ONE_HOUR,
  });
}

export function useWorldBankCompare(indicator, countries, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['macro', 'world-bank', 'compare', indicator, countries.join(',')],
    queryFn: () => fetchWorldBankCompare(indicator, countries),
    enabled: enabled && !!indicator && countries.length > 0,
    staleTime: 24 * ONE_HOUR,
    gcTime: 48 * ONE_HOUR,
  });
}
