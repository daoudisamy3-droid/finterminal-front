import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

/**
 * Étude d'événements d'un titre (`/event-study`), une requête par type choisi.
 * Rien ne bouge avant la séance close suivante : `staleTime` d'une heure.
 */
export function useTickerEventStudy(symbol, type) {
  return useQuery({
    queryKey: ['ticker', symbol, 'event-study', type],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.EVENT_STUDY, { type }),
    enabled: !!symbol,
    staleTime: 60 * 60 * 1000,
  });
}
