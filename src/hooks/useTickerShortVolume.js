import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// Publié une fois par jour de bourse, vers 22 h 18 UTC. Un titre hors des
// États-Unis rend `{unavailable, detail}` au lieu de lever.
export function useTickerShortVolume(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'short-volume'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.SHORT_VOLUME),
    enabled: !!symbol,
    staleTime: 60 * 60 * 1000,
  });
}
