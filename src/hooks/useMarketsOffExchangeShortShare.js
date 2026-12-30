import { useQuery } from '@tanstack/react-query';
import { fetchMarketsOffExchangeShortShare } from '../lib/api';

/**
 * Part du volume hors bourse déclarée vendue à découvert sur le S&P 500 (F182).
 *
 * `staleTime` de 30 minutes : le jeu n'est écrit qu'une fois par soir de
 * semaine (23:00 UTC) et la route le lit dans la base, sans source à la requête.
 */
export function useMarketsOffExchangeShortShare({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['markets', 'offexchange-short-share'],
    queryFn: fetchMarketsOffExchangeShortShare,
    enabled,
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });
}
