import { useQuery } from '@tanstack/react-query';
import { fetchEurUsd } from '../lib/api';

/** Taux EUR/USD du jour, aide à la saisie (F2-f). Le back le cache 1 h. */
export function useEurUsd(enabled = true) {
  return useQuery({
    queryKey: ['portfolio', 'fx', 'eurusd'],
    queryFn: fetchEurUsd,
    staleTime: 60 * 60 * 1000,
    enabled,
  });
}
