import { useQuery } from '@tanstack/react-query';
import { fetchTickerPeers } from '../lib/api';
import { extractPeers } from '../utils/tickerData';

export function useTickerPeers(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'peers'],
    queryFn: () => fetchTickerPeers(symbol),
    enabled: !!symbol,
    select: extractPeers,
    // L'univers n'est rafraîchi qu'à la main côté back : il ne bouge pas
    // dans la session d'un utilisateur.
    staleTime: 24 * 60 * 60 * 1000,
  });
}
