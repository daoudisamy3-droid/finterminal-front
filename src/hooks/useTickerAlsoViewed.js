import { useQuery } from '@tanstack/react-query';
import { fetchTickerAlsoViewed } from '../lib/api';

// Le back garde la lecture de Yahoo une heure (`yahoo_also_viewed`, 3 600 s) :
// redemander plus tôt rendrait le même objet. Monté au défilement, comme les
// autres sections lourdes de l'onglet.
export function useTickerAlsoViewed(symbol, enabled = true) {
  return useQuery({
    queryKey: ['ticker', symbol, 'also-viewed'],
    queryFn: () => fetchTickerAlsoViewed(symbol),
    enabled: !!symbol && enabled,
    staleTime: 60 * 60 * 1000,
  });
}
