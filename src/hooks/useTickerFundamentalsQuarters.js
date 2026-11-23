import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';
import { extractQuarters10q, yahooQuarterIndex } from '../utils/quarters10q';

/**
 * Témoin trimestriel 10-Q (back `#495`), profondeur par défaut du back (12 fins
 * par poste, 17 Ko au pire mesuré). 24 h comme le TTL `fundamentals` du back :
 * un 10-Q déposé le matin doit se voir le jour même, pas une semaine après.
 */
export function useTickerFundamentalsQuarters(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'fundamentals-quarters'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.FUNDAMENTALS_QUARTERS),
    enabled: !!symbol,
    select: extractQuarters10q,
    staleTime: 24 * 60 * 60 * 1000,
  });
}

/**
 * Les trimestres Yahoo, la colonne d'à côté. Clé distincte de l'annuel
 * (`['ticker', s, 'fundamentals']`) : même route, autre période, autre
 * payload. `enabled` vient de l'appelant : on ne la lit que quand le témoin
 * 10-Q a quelque chose à mettre à côté (une cotation non US ne la lit pas).
 */
export function useTickerFundamentalsQuarterly(symbol, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'fundamentals', 'quarter'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.FUNDAMENTALS, { period: 'quarter' }),
    enabled: !!symbol && enabled,
    select: yahooQuarterIndex,
    staleTime: 24 * 60 * 60 * 1000,
  });
}
