import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// Le jeu est reconstruit le mercredi : redemander plus tôt ne change rien. Un
// titre hors des États-Unis rend `{unavailable, detail}` au lieu de lever.
export function useTickerFailsToDeliver(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'fails-to-deliver'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.FAILS_TO_DELIVER),
    enabled: !!symbol,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
