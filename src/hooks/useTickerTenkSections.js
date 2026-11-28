import { useQuery } from '@tanstack/react-query';
import { fetchTickerData, TICKER_FAMILIES } from '../lib/api';

// Le jeu est reconstruit le samedi : redemander plus tôt ne change rien. Un
// titre sans dépôt SEC rend `{unavailable, detail}` au lieu de lever.
export function useTickerTenkSections(symbol) {
  return useQuery({
    queryKey: ['ticker', symbol, 'tenk-sections'],
    queryFn: () => fetchTickerData(symbol, TICKER_FAMILIES.TENK_SECTIONS),
    enabled: !!symbol,
    staleTime: 6 * 60 * 60 * 1000,
  });
}
