import { useQuery } from '@tanstack/react-query';
import { fetchTickerFundamentalsTtm } from '../lib/api';
import { extractTtm } from '../utils/tickerTtm';

/**
 * Agrégat glissant (TTM) et le statut de sa fenêtre — back PR #152.
 *
 * `staleTime` de 24 h, et NON les 7 jours de `fundamentals`. C'est le TTL que
 * le back s'est donné, pour une raison qu'il a mesurée : 40 cotations sur 43
 * portent un arrêté au même trimestre, donc **la colonne entière se décale d'un
 * coup** quand ce trimestre tombe. Sous 7 jours, la publication du jour
 * resterait invisible une semaine sur la grandeur dont la fraîcheur est la
 * seule raison d'être.
 *
 * Pas de `retry` particulier : le 404 (« la source ne sert aucune valeur ») est
 * déjà traduit en valeur par le fetcher, donc les retries de React Query ne
 * portent que sur ce qui se retente réellement — un 503 de source en panne.
 */
export function useTickerFundamentalsTtm(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'fundamentals-ttm'],
    queryFn: () => fetchTickerFundamentalsTtm(symbol),
    enabled: !!symbol,
    select: extractTtm,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
