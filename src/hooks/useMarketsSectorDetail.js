import { useQuery } from '@tanstack/react-query';
import { fetchMarketsSectorDetail } from '../lib/api';

/**
 * Un secteur en détail (F128) : ne part qu'au clic (`symbol` non nul). 1 h : des
 * séances complètes, le back garde la série 24 h.
 *
 * P30 étape 1 : hors États-Unis, le marché part avec le symbole et entre dans
 * la clé ; la clé et la requête US restent celles d'avant.
 */
export function useMarketsSectorDetail(symbol, market = 'us') {
  const isUs = market === 'us';
  return useQuery({
    queryKey: isUs ? ['markets', 'sector-performance', symbol] : ['markets', 'sector-performance', symbol, { market }],
    queryFn: isUs ? () => fetchMarketsSectorDetail(symbol) : () => fetchMarketsSectorDetail(symbol, market),
    enabled: !!symbol,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}
